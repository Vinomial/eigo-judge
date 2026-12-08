// 画面のテスト:下のタブ「着せ替え」(相棒の部屋のお世話・テーマ),定義集の入口,ガチャの限定品の「持っている」の印,文字の重なり.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX, textOverlaps } = require("./helpers");

const giveCoins = (p, n) => p.evaluate(n => { S.earn = Object.assign({}, S.earn, { 1: `skill:2000-01-01:stamp:cat:${n}` }); save(); }, n);

module.exports = T => {
  T.test("着せ替えのタブ:下のタブから相棒の部屋が開き,定義集はホームと問題一覧から開ける", async () => {
    const p = await open({ width: 375 });
    const tabs = await p.evaluate(() => [...document.querySelectorAll("#nav button")].map(b => b.dataset.v + ":" + b.textContent.trim()));
    assert.deepStrictEqual(tabs, ["home:ホーム", "list:問題", "contest:本番", "record:記録", "play:あそぶ"]);
    await p.click('#nav button[data-v="play"]');
    assert.strictEqual(await p.evaluate(() => view), "play");
    assert.ok(await p.evaluate(() => document.querySelector('#nav button[data-v="play"]').getAttribute("aria-current") === "page"));
    // 相棒の部屋・ショップ・ガチャは「あそぶ」のタブを光らせる
    await p.click('#main .lbtn[data-go="closet"]');
    assert.strictEqual(await p.evaluate(() => view), "closet");
    assert.ok(await p.evaluate(() => document.querySelector('#nav button[data-v="play"]').classList.contains("parent")), "相棒の部屋であそぶのタブが光らない");
    await p.evaluate(() => go("shop"));
    assert.ok(await p.evaluate(() => document.querySelector('#nav button[data-v="play"]').classList.contains("parent")), "ショップであそぶのタブが光らない");
    // 定義集:ホームの「学ぶ」から
    await p.evaluate(() => go("home"));
    await p.click('#hs-learn [data-go="defs"]');
    assert.strictEqual(await p.evaluate(() => view), "defs");
    assert.ok(await p.evaluate(() => document.querySelector('#nav button[data-v="list"]').classList.contains("parent")), "定義集で問題のタブが光らない");
    // 問題一覧の上から
    await p.evaluate(() => go("list"));
    await p.click('#main [data-go="defs"]');
    assert.strictEqual(await p.evaluate(() => view), "defs");
    await p.done();
  });
  T.test("着せ替え:お世話のタブでおやつをあげられ,テーマのタブで持っているテーマに切り替えられる", async () => {
    const p = await open({ width: 375 });
    await giveCoins(p, 2000);
    // 相棒がいないときは選ぶ案内
    await p.evaluate(() => { closetTab = "care"; go("closet"); });
    assert.ok(await p.evaluate(() => !document.querySelector("[data-feed]") && /相棒をえらぶ/.test(document.getElementById("main").textContent)));
    await p.evaluate(() => { S.prefs.pet = "pet:cat"; save(); renderCloset(); });
    const n0 = await p.evaluate(() => treatsEaten().length);
    await p.click('[data-feed="treat:cookie"]');
    assert.strictEqual(await p.evaluate(() => treatsEaten().length), n0 + 1, "おやつをあげられない");
    assert.strictEqual(await p.evaluate(() => [view, closetTab].join()), "closet,care", "おやつのあと画面が変わった");
    // 話しかける
    await p.click("#care-talk");
    assert.ok(await p.evaluate(() => document.getElementById("pet-say").textContent.length > 3));
    // テーマ:買ったテーマに切り替える
    const r = await p.evaluate(() => {
      const t = THEMES.find(x => x.price > 0 && !x.lux && !x.season && !x.evshop && !x.weekly);
      S.owned = Object.assign({}, S.owned, { [t.id]: Date.now() }); save();
      closetTab = "look"; renderCloset();
      const kinds = [...document.querySelectorAll("#main h3")].map(h => h.textContent);
      document.querySelector(`[data-cuse="theme|${t.id}"]`).click();
      return { id: t.id, cur: currentTheme(), kinds, sel: !!document.querySelector(`[data-cuse="theme|${t.id}"].sel`) };
    });
    assert.strictEqual(r.cur, r.id, "テーマが切り替わらない");
    assert.ok(r.sel, "選んだテーマに印がない");
    for (const k of ["テーマ", "背景の柄", "フォント", "アイコン"]) assert.ok(r.kinds.includes(k), `テーマのタブに「${k}」がない`);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });
  T.test("ガチャ:このガチャだけの品とイベントの品に,持っているかの印が付く", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      SHOP_NOW = new Date(2026, 11, 10, 12).getTime(); // 冬のガチャの間
      gachaSel = "limited"; gachaView = "pull";
      const k = activeKey(), lim = bannerPool(k).filter(x => x.banner === k || x.evg);
      const got = lim[0];
      S.uses = Object.assign({}, S.uses, { 21: `gacha2:${activeRun()}:100:${got.id}` }); save();
      go("gacha");
      const cards = [...document.querySelectorAll(".glim .gcard")];
      return { n: lim.length, cards: cards.length, owned: cards.filter(c => c.classList.contains("owned")).length, text: cards.filter(c => c.classList.contains("owned")).map(c => c.textContent).join(), head: document.querySelector(".glim").previousElementSibling.textContent };
    });
    assert.ok(r.n > 0, "このガチャだけの品がない");
    assert.strictEqual(r.cards, r.n);
    assert.strictEqual(r.owned, 1, "持っている印の数が合わない");
    assert.ok(/持っている/.test(r.text));
    assert.ok(new RegExp(`持っている 1/${r.n}`).test(r.head), "見出しに持っている数がない:" + r.head);
    await p.done();
  });
  T.test("ガチャ:まだ来ていないガチャの品はショップと集めた数に出ず,来たら出る.持っている品はいつでも出る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const shown = (tab, id) => { shopTab = tab; go("shop"); return !!document.querySelector(`[data-item="${CSS.escape(id)}"]`); };
      const ny = GACHA_POOL.find(x => x.banner === "newyear" && kindOf(x.id) === "pet"), wi = GACHA_POOL.find(x => x.banner === "winter" && kindOf(x.id) === "pet");
      SHOP_NOW = new Date(2026, 11, 10, 12).getTime(); // 冬.お正月のガチャはまだ
      const a = { ny: shown("pet", ny.id), wi: shown("pet", wi.id), arrived: gachaArrived(ny) };
      gachaView = "pull"; go("gacha");
      const total = +document.querySelector(".gcounts").textContent.match(/\d+\/(\d+)/g).map(s => +s.split("/")[1]).reduce((x, y) => x + y, 0);
      const all = GACHA_POOL.length;
      SHOP_NOW = new Date(2027, 0, 2, 12).getTime(); // お正月が来た
      const b = { ny: shown("pet", ny.id) };
      // 一度来れば,季節が過ぎても並ぶ
      SHOP_NOW = new Date(2027, 1, 10, 12).getTime();
      b.after = shown("pet", ny.id);
      // まだ来ていない春の品も,持っていれば出る
      SHOP_NOW = new Date(2026, 11, 10, 12).getTime();
      const sp = GACHA_POOL.find(x => x.banner === "spring" && kindOf(x.id) === "pet");
      S.uses = Object.assign({}, S.uses, { 31: `gacha2:std:100:${sp.id}` }); save();
      b.own = shown("pet", sp.id);
      return { a, b, total, all };
    });
    assert.deepStrictEqual(r.a, { ny: false, wi: true, arrived: false });
    assert.ok(r.total < r.all, "集めた数にまだ来ていない品が入っている");
    assert.deepStrictEqual(r.b, { ny: true, after: true, own: true });
    await p.done();
  });
  T.test("新しいガチャの告知:季節のガチャが始まると新マスコット登場を1回だけ知らせ,ホームとお知らせに出る.ガチャを開くと消える", async () => {
    const p = await open({ width: 375 });
    // アプリを開いたときに知らせる(記録を作って開き直す.日付は冬に固定)
    await p.evaluate(() => { S.att = [[WORDS[0].id, Date.now() - 1000, 1]]; save(); });
    p.keepNews = true;
    await p.reload();
    // 開いたとき:今日に新しいガチャがあれば知らせが出ている
    assert.strictEqual(await p.evaluate(() => !!document.querySelector(".gnfx")), await p.evaluate(() => !!gachaNews()), "開いたときに知らせが出ない");
    const r = await p.evaluate(() => {
      document.querySelectorAll(".gnfx").forEach(e => e.remove());
      SHOP_NOW = new Date(2026, 11, 10, 12).getTime(); S.prefs.gnSeen = S.prefs.gnVisit = ""; // 冬のガチャが来た日として
      gachaNewsFx();
      const fx = document.querySelector(".gnfx"), text = fx && fx.textContent;
      document.getElementById("gn-close").click();
      gachaNewsFx(); go("play");
      const again = !!document.querySelector(".gnfx"), card = !!document.querySelector(".gnews"), bell = notices().some(n => n.id === "gacha");
      go("gacha"); go("play");
      return { text, again, card, bell, cardAfter: !!document.querySelector(".gnews"), bellAfter: notices().some(n => n.id === "gacha") };
    });
    assert.ok(r.text && /新マスコット「ゆきうさぎ」登場/.test(r.text), "告知が出ない:" + r.text);
    assert.deepStrictEqual([r.again, r.card, r.bell, r.cardAfter, r.bellAfter], [false, true, true, false, false]);
    await p.done();
  });
  for (const w of [320, 375]) {
    T.test(`文字の重なり(${w}px):ホーム・着せ替え・ショップ・ガチャ・記録で,文字どうしが重ならない`, async () => {
      const p = await open({ width: w });
      await giveCoins(p, 500);
      // ガチャの相棒も持たせる(珍しさの札となかよし度が重なったことがある)
      await p.evaluate(() => { S.prefs.pet = "pet:cat"; GACHA_POOL.filter(x => kindOf(x.id) === "pet").slice(0, 4).forEach((x, i) => { S.uses[50 + i] = `gacha2:std:100:${x.id}`; }); save(); });
      const scenes = [
        ["ホーム", 'go("home")'], ["定義集", 'go("defs")'],
        ...["care", "pet", "wear", "title", "look"].map(t => [`着せ替え ${t}`, `closetTab="${t}";go("closet")`]),
        ...["theme", "treat", "sticker", "tpre", "tsuf", "title", "limited"].map(t => [`ショップ ${t}`, `shopTab="${t}";go("shop")`]),
        ["ガチャ", 'gachaView="pull";go("gacha")'], ["ガチャの中身", 'gachaView="list";go("gacha")'],
        ...["score", "study", "badge"].map(t => [`記録 ${t}`, `recTab="${t}";go("record")`])
      ];
      const bad = [];
      for (const [name, js] of scenes) {
        await p.evaluate(js => (0, eval)(js), js);
        const o = await textOverlaps(p);
        if (o.length) bad.push(`${name}:${o.join(" / ")}`);
      }
      assert.deepStrictEqual(bad, [], "文字が重なっている");
      await p.done();
    });
  }
};
