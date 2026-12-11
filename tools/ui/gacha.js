// 画面のテスト:ガチャ・相棒の特技・今日の問題の履歴・過去の本番.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

// コインを持たせる(特技でもらった記録として足す.記録から数えるので,これで残高が増える)
const giveCoins = (p, n) => p.evaluate(n => { S.earn = Object.assign({}, S.earn, { 1: `skill:2000-01-01:stamp:cat:${n}` }); save(); }, n);

module.exports = T => {
  T.test("ガチャ:10連でコインが減り,10個出て(SR 以上1つ確定),出た品を持てる.ガチャ限定の品は買えない.ダブりはコインが戻る", async () => {
    const p = await open({ width: 375 });
    await giveCoins(p, 5000);
    await p.evaluate(() => { shopTab = "gacha"; go("shop"); });
    assert.ok(!(await overflowX(p)), "ガチャの画面が横にはみ出した");
    const before = await p.evaluate(() => coinsSpent());
    await p.click("#gacha-10");
    const r = await p.evaluate(() => ({ n: gachaPulls().length, spent: coinsSpent(), cards: document.querySelector(".gres").children.length, hi: gachaLast.some(x => x.x.gacha === "SR" || x.x.gacha === "SSR"), owns: gachaLast.every(x => ownsItem(x.x.id)) }));
    assert.strictEqual(r.n, 10); assert.strictEqual(r.cards, 10);
    assert.ok(r.hi, "10連で SR 以上が出ていない");
    assert.ok(r.owns, "出た品を持っていない");
    assert.strictEqual(r.spent, before + await p.evaluate(() => GACHA_TEN), "10連の枚数を使っていない");
    // ガチャ限定の品は買えない
    const notBought = await p.evaluate(() => { const x = GACHA_POOL.find(x => !ownsItem(x.id)); if (!x) return true; buyItem(x.id); return !ownsItem(x.id); });
    assert.ok(notBought, "ガチャ限定の品が買えてしまった");
    // ガチャ限定のテーマも,出ていなければ使えない(値段 0 でも持っていることにならない)
    assert.strictEqual(await p.evaluate(() => { const t = GACHA_THEMES.find(t => !ownsGacha(t.id)); return t ? setTheme(t.id) : false; }), false, "ガチャ限定のテーマが出ていないのに使えた");
    // ダブりはコインが戻る
    const dup = await p.evaluate(() => { const id = GACHA_POOL[0].id; S.uses = Object.assign({}, S.uses, { 5: `gacha:${id}:60`, 6: `gacha:${id}:60` }); return gachaBack().n >= 1; });
    assert.ok(dup, "ダブりが数えられない");
    await p.done();
  });

  T.test("ガチャ:SSR 確定の天井とアプリのアイコン", async () => {
    const p = await open();
    await giveCoins(p, 5000);
    const r = await p.evaluate(() => {
      const n = GACHA_POOL.find(x => x.gacha === "N"), u = {};
      for (let i = 0; i < GACHA_PITY - 1; i++) u[100 + i] = `gacha:${n.id}:60`;
      S.uses = Object.assign({}, S.uses, u);
      pullGacha(1);
      return gachaLast[0].x.gacha;
    });
    assert.strictEqual(r, "SSR", "天井で SSR にならない");
    const icon = await p.evaluate(() => { const id = "appicon:mint"; S.uses = Object.assign({}, S.uses, { 9: `gacha:${id}:60` }); useItem("appicon", id); return document.querySelector('link[rel="icon"]').href; });
    assert.match(icon, /^data:image\/svg\+xml/, "アプリのアイコンが変わらない");
    await p.done();
  });

  T.test("相棒の特技:ねこはスタンプでコイン +2(1日1回),きつねはガチャが1割引き,ふくろうは1日の目標で +3", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      S.prefs.pet = "pet:cat"; save();
      const c0 = coins(); pressStamp(); const c1 = coins(); skillTick("stamp"); const c2 = coins();
      S.owned = Object.assign({}, S.owned, { "pet:fox": 1 }); S.prefs.pet = "pet:fox"; const fox = gachaCost(1);
      S.prefs.pet = "pet:owl";
      const ws = WORDS.slice(0, GOAL); ws.forEach(w => record(w.id, false)); save(); checkBadges();
      const owl = skillEarns().filter(e => e.on === "goal").length;
      return { stamp: c1 - c0, again: c2 - c1, fox, owl, line: (petCardHTML().match(/特技/) || []).length };
    });
    assert.strictEqual(r.again, 0, "特技のコインが1日に2回もらえた");
    assert.ok(r.stamp >= 2 + 5, `スタンプと特技のコインが足りない(${r.stamp})`);
    assert.strictEqual(r.fox, Math.round(await p.evaluate(() => GACHA_PRICE) * 0.9), "きつねの特技で1割引きにならない");
    assert.strictEqual(r.owl, 1, "1日の目標で特技が働かない");
    assert.ok(r.line >= 1, "ホームの相棒に特技が出ない");
    await p.done();
  });

  T.test("今日の問題の履歴:直近14日が並び,「見る」でその日の5題を開ける(解いても,その日の記録にはならない)", async () => {
    const p = await open();
    await p.evaluate(() => go("modes"));
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".dhrow").length), 14);
    const k = await p.evaluate(() => document.querySelector("[data-dailyrev]").dataset.dailyrev);
    await p.evaluate(() => { document.querySelector(".dhist").open = true; document.querySelector("[data-dailyrev]").click(); });
    const r = await p.evaluate(k => ({ label: pState.label, ids: pState.queue.map(x => x.id).join(","), want: dailySet(k).map(x => x.id).join(","), daily: !!pState.daily }), k);
    assert.match(r.label, /振り返り/);
    assert.strictEqual(r.ids, r.want, "その日の5題と違う");
    assert.strictEqual(r.daily, false, "振り返りなのに今日の問題として数えている");
    await p.done();
  });

  T.test("過去の本番:記録から問題と解説を開け,選んだ答えが残る(古い回は正誤だけ).解き直しもできる", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { go("contest"); startContest("all"); cState.sts.forEach(s => { s.sel = 0; }); finishContest(); cState = null; save(); });
    const s = await p.evaluate(() => S.contests[0].items.every(x => "s" in x));
    assert.ok(s, "選んだ答えが記録されていない");
    await p.evaluate(() => { go("record"); [...document.querySelectorAll("[data-rtab]")].find(b => /成績/.test(b.textContent)).click(); });
    await p.click("[data-pastc]");
    assert.match(await p.textContent("#main"), /過去の本番[\s\S]*あなたの解答/);
    assert.ok(!(await overflowX(p)), "過去の本番の画面がはみ出した");
    // 古い回(答えの記録なし)
    await p.evaluate(() => { S.contests[0].items.forEach(x => { delete x.s; }); render(); });
    assert.match(await p.textContent("#main"), /記録していない/);
    await p.click("#pastc-redo");
    assert.match(await p.evaluate(() => pState.label), /過去の本番/);
    await p.done();
  });
  T.test("ガチャの回:季節で目玉と限定品が変わり,目玉と交換でき(天井),今日の1回は半額で1日1回.相棒は出にくい", async () => {
    const p = await open();
    await giveCoins(p, 20000);
    const r = await p.evaluate(() => {
      SHOP_NOW = new Date("2027-04-01T12:00:00").getTime(); // 春
      const spring = { key: bannerKey(), run: bannerRun(), pick: bannerPick().id, hasSpring: bannerPool().some(x => x.banner === "spring"), hasWinter: bannerPool().some(x => x.banner === "winter") };
      SHOP_NOW = new Date("2027-12-28T12:00:00").getTime(); // お正月(年をまたぐので翌年の回)
      const ny = bannerRun();
      SHOP_NOW = new Date("2027-06-10T12:00:00").getTime(); // 季節の外
      const std = bannerKey();
      // 天井:この回で GACHA_SPARK 回引いたら交換できる
      const u = {}, run = bannerRun(), n = GACHA_POOL.find(x => x.gacha === "N" && !x.banner);
      for (let i = 0; i < GACHA_SPARK; i++) u[1000 + i] = `gacha2:${run}:100:${n.id}`;
      S.uses = Object.assign({}, S.uses, u);
      const before = sparkPoints();
      window.confirm = () => true; swapPick();
      const swapped = ownsItem(bannerPick().id), after = sparkPoints();
      // 今日の1回(半額)
      const c0 = coinsSpent(); pullGacha(1, true); const c1 = coinsSpent(); pullGacha(1, true); const c2 = coinsSpent();
      const petShare = gachaWeight(GACHA_POOL.find(x => kindOf(x.id) === "pet")) < gachaWeight(GACHA_POOL.find(x => kindOf(x.id) === "sticker"));
      SHOP_NOW = 0;
      return { spring, ny, std, before, swapped, after, half: c1 - c0, again: c2 - c1, petShare };
    });
    assert.deepStrictEqual(r.spring, { key: "spring", run: "spring-2027", pick: "pet:sakurausagi", hasSpring: true, hasWinter: false });
    assert.strictEqual(r.ny, "newyear-2028");
    assert.strictEqual(r.std, "std");
    assert.ok(r.before >= 100 && r.swapped && r.after === r.before - 100, `交換できない ${JSON.stringify(r)}`);
    assert.strictEqual(r.half, await p.evaluate(() => GACHA_DAILY)); assert.strictEqual(r.again, 0, "半額が1日に2回引けた");
    assert.ok(r.petShare, "相棒が出にくくなっていない");
    await p.done();
  });

  T.test("相棒の特技:種で特技の種類が決まり,黄金や色ちがいは同じ種類で量が多い.すべての相棒に特技がある", async () => {
    const p = await open();
    const r = await p.evaluate(() => ({
      cat: skillOf("pet:cat"), gold: skillOf("pet:goldcat"), kuro: skillOf("pet:kuroneko"), sora: skillOf("pet:sorairo"),
      dragon: skillOf("pet:dragon"), gdragon: skillOf("pet:golddragon"),
      missing: ITEMS.pet.filter(x => x.id !== "pet:none" && !skillOf(x.id).desc).map(x => x.id)
    }));
    assert.deepStrictEqual([r.cat.on, r.gold.on, r.kuro.on, r.sora.on], ["stamp", "stamp", "stamp", "stamp"], "ねこの仲間の特技の種類がそろっていない");
    assert.ok(r.gold.c > r.kuro.c && r.kuro.c > r.cat.c, "黄金のねこが強くない");
    assert.ok(r.dragon.gacha === "luck" && r.gdragon.x > r.dragon.x, "黄金のドラゴンの方が SSR が出やすくない");
    assert.deepStrictEqual(r.missing, [], "特技のない相棒がいる");
    await p.done();
  });
  T.test("相棒の部屋:あそぶから開け,持っている品だけが並び,相棒・着せ替え・称号(上の句と下の句の組み合わせ)を選べる", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { S.prefs.pet = "pet:cat"; save(); go("play"); });
    await p.click('[data-go="closet"][data-ctab="wear"]');
    assert.strictEqual(await p.evaluate(() => [view, closetTab].join()), "closet,wear");
    assert.ok(!(await overflowX(p)), "相棒の部屋が横にはみ出した");
    const r = await p.evaluate(() => {
      // 持っていない品は並ばない
      const notOwned = [...document.querySelectorAll("[data-cuse]")].map(b => b.dataset.cuse.split("|")[1]).filter(id => !ownsItem(id));
      // ガチャで上の句・下の句・着せ替えが出たことにする
      S.uses = Object.assign({}, S.uses, { 11: "gacha2:std:100:tpre:nemureru", 12: "gacha2:std:100:tsuf:tango", 13: "gacha2:std:100:wear:gnekomimi" });
      closetTab = "wear"; renderCloset();
      document.querySelector('[data-cuse="wear|wear:gnekomimi"]').click();
      const wore = currentWear().head;
      closetTab = "title"; renderCloset();
      document.querySelector('[data-cuse="tpre|tpre:nemureru"]').click();
      document.querySelector('[data-cuse="tsuf|tsuf:tango"]').click();
      const combo = titleText(), chip = titleChipHTML();
      document.querySelector('[data-cuse="title|title:none"]').click();
      const after = [S.prefs.tpre, S.prefs.tsuf].join();
      closetTab = "pet"; renderCloset();
      document.querySelector('[data-cuse="pet|pet:penguin"]').click();
      return { notOwned, wore, combo, chip: /ねむれる 単語コレクター/.test(chip), after, pet: currentPet() };
    });
    assert.deepStrictEqual(r.notOwned, [], "持っていない品が並んだ");
    assert.strictEqual(r.wore, "wear:gnekomimi");
    assert.strictEqual(r.combo, "ねむれる 単語コレクター");
    assert.ok(r.chip, "ホームの称号に組み合わせが出ない");
    assert.strictEqual(r.after, "tpre:none,tsuf:none", "1つの称号を選んでも組み合わせが外れない");
    assert.strictEqual(r.pet, "pet:penguin");
    await p.done();
  });

  T.test("ガチャの品は,同じ種類のショップの品と名前も絵も重ならない(サンタの帽子などを2つ作らない)", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      // 同じ種類(着せ替えどうし・部屋どうしなど)で名前が重なるもの.称号は,1つの称号と上の句・下の句を同じ種類とみなす
      const kindKey = x => { const k = kindOf(x.id); return k === "tpre" || k === "tsuf" ? "title" : k; };
      const all = [...ITEM_BY.values()], shopNames = new Set(all.filter(x => !x.gacha).map(x => kindKey(x) + ":" + x.name));
      const shopEmoji = new Set(all.filter(x => !x.gacha && x.e).map(x => x.e));
      return { names: GACHA_POOL.filter(x => shopNames.has(kindKey(x) + ":" + x.name)).map(x => x.id + " " + x.name), emoji: GACHA_POOL.filter(x => x.e && shopEmoji.has(x.e)).map(x => x.id + " " + x.e),
        dup: GACHA_POOL.filter((x, i) => GACHA_POOL.findIndex(y => y.name === x.name && kindOf(y.id) === kindOf(x.id)) !== i).map(x => x.id) };
    });
    assert.deepStrictEqual(r.names, [], "ショップの品と同じ名前のガチャの品がある");
    assert.deepStrictEqual(r.emoji, [], "ショップの品と同じ絵のガチャのステッカーがある");
    assert.deepStrictEqual(r.dup, [], "ガチャの中で同じ名前の品がある");
    await p.done();
  });
  T.test("ガチャの演出:引くとカプセルが出て,押すと飛ばしてカードが並び,OK で閉じる.SR・SSR はときどき昇格演出(色が段階的に上がる)", async () => {
    const p = await open({ width: 375 });
    await giveCoins(p, 5000);
    await p.evaluate(() => { shopTab = "gacha"; go("shop"); });
    await p.click("#gacha-10");
    assert.ok(await p.isVisible("#gfx .gcap"), "カプセルが出ない");
    await p.click("#gfx"); // 1回目:カプセルを飛ばすと,裏向きのカードが10枚並び,順にめくれていく
    const dealt = await p.evaluate(() => ({ backs: document.querySelectorAll("#gfx .gcback").length, open: document.querySelectorAll("#gfx .gflip").length, ok: !document.getElementById("gfxok").hidden }));
    assert.deepStrictEqual(dealt, { backs: 10, open: 0, ok: false }, "裏向きのカードが並ばない");
    await p.waitForFunction(() => document.querySelectorAll("#gfx .gflip").length >= 1 && document.querySelectorAll("#gfx .gflip").length < 10, null, { timeout: 3000 });
    assert.ok(await p.evaluate(() => { const n = document.querySelectorAll("#gfx .gflip").length; document.querySelector("#gfx .gcback").click(); return document.querySelectorAll("#gfx .gflip").length === n + 1; }), "裏のカードを押してもめくれない");
    await p.click("#gfx .gfxcount"); // 外を押すと全部めくる
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll("#gfx .gflip").length), 10, "カードが10枚並ばない");
    assert.match(await p.evaluate(() => document.getElementById("gfxcount").textContent), /10 \/ 10/);
    await p.click("#gfxok");
    assert.strictEqual(await p.evaluate(() => !!document.getElementById("gfx")), false, "OK で閉じない");
    const steps = await p.evaluate(() => { const r = Math.random; Math.random = () => 0.1; const a = gfxSteps("SSR"), b = gfxSteps("SR"), c = gfxSteps("N"); Math.random = () => 0.9; const d = gfxSteps("SSR"); Math.random = r; return { a, b, c, d }; });
    assert.deepStrictEqual(steps, { a: ["R", "SR", "SSR"], b: ["R", "SR"], c: ["N"], d: ["SSR"] });
    // 演出は待たずに自動でもカードまで進む
    await p.evaluate(() => pullGacha(1));
    await p.waitForSelector("#gfx .gflip", { timeout: 5000 });
    await p.done();
  });

  T.test("昇格の演出:本番でレートの色が上がると,新しい色と称号を大きく出す", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => new Promise(res => {
      const orig = Rating.rating; Rating.rating = () => 850; // 本番のあとのレートを緑色にする
      go("contest"); startContest("all"); cState.sts.forEach(s => { s.sel = 0; }); finishContest();
      Rating.rating = orig;
      setTimeout(() => res({ on: !!document.getElementById("pfx"), text: (document.getElementById("pfx") || {}).textContent || "" }), 600);
    }));
    assert.ok(r.on, "昇格の演出が出ない");
    assert.match(r.text, /昇格[\s\S]*緑色/);
    assert.ok(!(await p.evaluate(() => { const b = document.querySelector(".pfxbox").getBoundingClientRect(); return b.right > innerWidth; })), "演出が画面からはみ出した");
    await p.click("#pfxok");
    assert.strictEqual(await p.evaluate(() => !!document.getElementById("pfx")), false);
    await p.done();
  });
};
