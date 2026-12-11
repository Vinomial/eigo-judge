// 画面のテスト:背景の柄・動く背景・カード・草・スタンプ・マスコット・ステッカー帳・季節の限定品.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

// コインをためる(問題ごとに AC 1枚.20問以上の日・実績のコインも付く)
const rich = p => p.evaluate(() => { const now = Date.now(); for (let i = 0; i < 1500; i++) record(ALLQ[i][1].id, true, now - i); save(); });

module.exports = T => {
  T.test("今日の問題:解き終えていない日はホームの上に出て,押すと今日の問題が始まる.解き終えると消える", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => go("home"));
    const top = await p.evaluate(() => { const o = document.querySelector(".daily-todo"), h = document.querySelector(".hero, .hero0, .today"); return !!o && !!h && (o.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; });
    assert.ok(top, "解いていない今日の問題が上に出ない");
    await p.click(".daily-todo");
    assert.ok(await p.evaluate(() => !!(pState && pState.daily)), "押しても今日の問題が始まらない");
    await p.evaluate(() => { S.daily = Object.assign({}, S.daily, { [dateKey(Date.now())]: { t: Date.now(), n: 5, ac: 5 } }); save(); go("home"); });
    assert.strictEqual(await p.$(".daily-todo"), null, "解き終えたのにまだ出ている");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("おみくじ:今日まだ引いていなければホームの上に出て,その場で引ける.引いたあとは結果とことわざを出し,押すとショップのおみくじへ", async () => {
    const p = await open({ width: 375 });
    // コインがないうちは押せない
    await p.evaluate(() => go("play"));
    assert.ok(await p.evaluate(() => { const b = document.querySelector("#omikuji-home"); return b && b.disabled; }), "コインがないのに引ける(または出ていない)");
    await rich(p);
    await p.evaluate(() => go("play"));
    const top = await p.evaluate(() => { const o = document.querySelector(".okhome.todo:not(.daily-todo)"), h = document.querySelector(".hstage"); return !!o && !!h && (o.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; });
    assert.ok(top, "引いていないおみくじが上に出ない");
    await p.click("#omikuji-home");
    const r = await p.evaluate(() => ({ drawn: !!omikujiToday(), todo: !!document.querySelector("#omikuji-home"), done: (document.querySelector(".okhome.done") || {}).textContent || "" }));
    assert.ok(r.drawn, "引けていない");
    assert.ok(!r.todo, "引いたのに「引く」が残っている");
    assert.match(r.done, /今日のおみくじ:/);
    assert.ok(!(await overflowX(p)), "横にはみ出した");
    // 引くと演出が出る:箱を振って棒が出て,紙が開く.押すと飛ばせ,OK で閉じる
    assert.ok(await p.isVisible("#ofx .obox.shake"), "おみくじの演出が出ない");
    await p.click("#ofx");
    const slip = await p.evaluate(() => ({ kind: $("#ofx .okind").textContent, ok: !$("#ofx-ok").hidden, name: omikujiToday().f.name }));
    assert.ok(slip.ok && slip.kind === slip.name, "結果の紙が出ない");
    await p.click("#ofx-ok");
    assert.strictEqual(await p.$("#ofx"), null, "OK で閉じない");
    await p.click(".okhome.done");
    assert.ok(await p.evaluate(() => view === "shop" && shopTab === "omikuji" && !!document.querySelector(".okres")), "ショップのおみくじに移らない");
    await p.done();
  });

  T.test("ショップ:買ったあと「今すぐ使うか」を選べる.使わなければ見た目はそのままで,あとで「使う」から使える", async () => {
    const p = await open();
    await rich(p);
    // 「今すぐ使いますか」だけ断る(買うかの確認は受ける)
    await p.evaluate(() => { window.confirm = m => !/今すぐ/.test(m); shopTab = "bg"; go("shop"); });
    await p.click('[data-buy="bg:heart"]');
    let r = await p.evaluate(() => ({ owned: !!S.owned["bg:heart"], bg: document.documentElement.dataset.bg || "", pref: S.prefs.bg || "", use: !!document.querySelector('[data-use="bg:heart"]') }));
    assert.ok(r.owned, "買えていない");
    assert.notStrictEqual(r.bg, "heart", "断ったのに使われた");
    assert.notStrictEqual(r.pref, "bg:heart");
    assert.ok(r.use, "買ったあとに「使う」がない");
    await p.click('[data-use="bg:heart"]');
    r = await p.evaluate(() => document.documentElement.dataset.bg);
    assert.strictEqual(r, "heart", "「使う」で使えない");
    // 着せ替えも,断れば着ない
    await p.evaluate(() => buyItem("wear:ribbon"));
    r = await p.evaluate(() => ({ owned: !!S.owned["wear:ribbon"], worn: Object.values(S.prefs.wear || {}).includes("wear:ribbon") }));
    assert.ok(r.owned && !r.worn, "断ったのに着せ替えを着た");
    // 受ければすぐ使う
    await p.evaluate(() => { window.confirm = () => true; shopTab = "card"; renderShop(); });
    await p.click('[data-buy="card:pop"]');
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.card), "pop", "受けたのに使われない");
    await p.done();
  });

  T.test("ショップ:背景の柄・動く背景・カード・草を買うと画面に反映され,再読み込みしても残る.動きを減らす設定では止まる", async () => {
    const p = await open();
    await rich(p);
    await p.evaluate(() => { shopTab = "bg"; go("shop"); });
    await p.click('[data-buy="bg:heart"]');
    await p.click('[data-stab="motion"]'); await p.click('[data-buy="motion:snow"]');
    await p.click('[data-stab="card"]'); await p.click('[data-buy="card:pop"]');
    await p.click('[data-stab="grass"]'); await p.click('[data-buy="grass:star"]');
    const look = () => p.evaluate(() => ({
      bg: document.documentElement.dataset.bg, card: document.documentElement.dataset.card, grass: document.documentElement.dataset.grass,
      pat: getComputedStyle(document.querySelector(".app"), "::before").display,
      motion: document.querySelectorAll(".app > .motion i").length,
      radius: getComputedStyle(document.documentElement).getPropertyValue("--shadow").trim()
    }));
    let r = await look();
    assert.deepStrictEqual([r.bg, r.card, r.grass, r.pat], ["heart", "pop", "star", "block"]);
    assert.ok(r.motion > 10, "動く背景の粒がない");
    assert.match(r.radius, /^3px 3px 0/, "カードの形の影がテーマの影に負けている");
    await p.reload();
    r = await look();
    assert.deepStrictEqual([r.bg, r.card, r.grass], ["heart", "pop", "star"], "再読み込みで見た目が戻った");
    assert.ok(r.motion > 10, "再読み込みで動く背景が消えた");
    // 草のマスが星の形(マスク)になる
    await p.evaluate(() => { recTab = "study"; go("record"); });
    assert.match(await p.evaluate(() => getComputedStyle(document.querySelector(".hm i")).maskImage || getComputedStyle(document.querySelector(".hm i")).webkitMaskImage), /svg/);
    // 動きを減らす設定の端末では出さない
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector(".motion")).display), "none");
    // 「なし」に戻せる
    await p.evaluate(() => { useItem("motion", "motion:none"); useItem("bg", "bg:none"); });
    assert.deepStrictEqual(await p.evaluate(() => [document.querySelectorAll(".motion").length, getComputedStyle(document.querySelector(".app"), "::before").display]), [0, "none"]);
    await p.done();
  });

  T.test("季節の限定品:その季節だけ並んで買え,季節が過ぎても買った物は使える", async () => {
    const p = await open();
    await rich(p);
    // 6月:冬の品は並ばず,買えない
    await p.evaluate(() => { SHOP_NOW = new Date(2026, 5, 10, 12).getTime(); shopTab = "wear"; go("shop"); });
    assert.strictEqual(await p.$('[data-item="wear:santa"]'), null, "季節外の限定品が並んでいる");
    assert.strictEqual(await p.$(".seasonnote"), null);
    await p.evaluate(() => buyItem("wear:santa"));
    assert.ok(!(await p.evaluate(() => !!S.owned["wear:santa"])), "季節外に買えた");
    // 12月:並んで買え,印が付く
    await p.evaluate(() => { SHOP_NOW = new Date(2026, 11, 3, 12).getTime(); go("shop"); });
    assert.match(await p.textContent('[data-item="wear:santa"]'), /冬の限定品 · 12\/25 まで/);
    assert.ok(await p.isVisible('[data-stab="wear"] .sdot'), "限定品があるタブに印がない");
    await p.click('[data-buy="wear:santa"]');
    // 年をまたぐ季節(お正月 12/26〜1/15)
    assert.deepStrictEqual(await p.evaluate(() => [inSeason("newyear", new Date(2027, 0, 3).getTime()), inSeason("newyear", new Date(2026, 11, 30).getTime()), inSeason("newyear", new Date(2027, 0, 20).getTime())]), [true, true, false]);
    // 6月に戻っても,買った物は並び,着られる
    await p.evaluate(() => { SHOP_NOW = new Date(2027, 5, 10, 12).getTime(); go("shop"); });
    assert.ok(await p.$('[data-item="wear:santa"]'), "買った限定品が季節外に消えた");
    assert.deepStrictEqual(await p.evaluate(() => currentWear()), { head: "wear:santa" });
    await p.done();
  });

  T.test("マスコット:迎えるとホームにいて,学習日数で育ち,今日の数で表情が変わる.着せ替えは部位ごとに1つ.AC で顔を出し,スタンプが押される", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => go("play"));
    // まだ選んでいなければ案内が出て,押すと相棒の部屋(相棒を選ぶタブ)が開く
    assert.ok(await p.isVisible(".petinv"), "マスコットを迎える案内がない");
    await p.click(".petinv");
    assert.deepStrictEqual(await p.evaluate(() => [view, closetTab]), ["closet", "pet"]);
    await p.click('[data-cuse="pet|pet:penguin"]');
    await p.evaluate(() => go("play"));
    assert.ok(await p.isVisible(".petcard svg.pet"), "ホームにマスコットがいない");
    assert.match(await p.textContent(".petcard"), /ペンギン · ちび · 学習 0 日/);
    assert.match(await p.textContent(".petcard .bubble"), /zzz/, "まだ解いていないのに眠そうでない");
    // 30日学習して今日の目標を達成すると,おとなになってにっこり
    await p.evaluate(() => {
      for (let i = 1; i <= 30; i++) S.days[dateKey(Date.now() - i * DAY)] = 3;
      const now = Date.now(); for (let i = 0; i < GOAL + 80; i++) record(ALLQ[i][1].id, true, now - i); save(); go("play");
    });
    assert.match(await p.textContent(".petcard"), /おとな/);
    assert.match(await p.textContent(".petcard .bubble"), /達成/);
    assert.ok(!(await overflowX(p)), "幅 375px でホームがはみ出した");
    // 着せ替え:同じ部位は入れ替わり,もう一度押すと外す
    await p.evaluate(() => { shopTab = "wear"; go("shop"); });
    await p.click('[data-buy="wear:ribbon"]');
    await p.click('[data-buy="wear:glasses"]');
    await p.click('[data-buy="wear:beret"]');
    assert.deepStrictEqual(await p.evaluate(() => currentWear()), { head: "wear:beret", face: "wear:glasses" });
    await p.click('[data-use="wear:beret"]');
    assert.deepStrictEqual(await p.evaluate(() => currentWear()), { face: "wear:glasses" });
    assert.ok(!(await overflowX(p)), "幅 375px でショップがはみ出した");
    // 練習で AC すると,スタンプが押され,マスコットが顔を出す(WA では出ない)
    await p.evaluate(() => { shopTab = "stamp"; go("shop"); });
    await p.click('[data-buy="stamp:good"]');
    await p.evaluate(() => { S.prefs.wdir = "ej"; startSolve("word", WORDS[2000].id, null); const it = pState.item, st = pState.st; [...document.querySelectorAll("#qcard .choice")].find(b => +b.dataset.i >= 0 && !wordRight(it, st, +b.dataset.i)).click(); });
    assert.deepStrictEqual(await p.evaluate(() => [!!document.querySelector("#verdict .stamp"), !!document.querySelector(".petpop")]), [false, false], "WA でスタンプやマスコットが出た");
    await p.evaluate(() => { startSolve("word", WORDS[2001].id, null); const it = pState.item, st = pState.st; [...document.querySelectorAll("#qcard .choice")].find(b => +b.dataset.i >= 0 && wordRight(it, st, +b.dataset.i)).click(); });
    assert.match(await p.textContent("#verdict .stamp"), /よくできました/);
    assert.ok(await p.evaluate(() => !!document.querySelector(".petpop svg.pet")), "AC でマスコットが顔を出さない");
    // 「なし」を選ぶとホームから消え,案内も出ない
    await p.evaluate(() => { useItem("pet", "pet:none"); pState = null; go("play"); });
    assert.deepStrictEqual(await p.evaluate(() => [!!document.querySelector(".petcard"), !!document.querySelector(".petinv")]), [false, false]);
    await p.done();
  });

  T.test("ステッカー帳:学習の節目でもらえ,ショップで買ったものも貼られる", async () => {
    const p = await open();
    await p.evaluate(() => { recTab = "badge"; go("record"); });
    const n0 = await p.evaluate(() => document.querySelectorAll(".stk.got").length);
    assert.strictEqual(n0, 0);
    await rich(p);
    await p.evaluate(() => { shopTab = "sticker"; go("shop"); });
    await p.click('[data-buy="stk:cake"]');
    assert.match(await p.textContent('[data-item="stk:cake"]'), /帳に貼った/);
    await p.evaluate(() => { recTab = "badge"; go("record"); });
    const got = await p.evaluate(() => [...document.querySelectorAll(".stk.got .sn")].map(e => e.textContent));
    assert.ok(got.includes("はじめの一歩"), "学習1日のステッカーがない");
    assert.ok(got.includes("100問"), "100問 AC のステッカーがない");
    assert.ok(got.includes("ケーキ"), "買ったステッカーが貼られていない");
    assert.match(await p.textContent(".rsec h2"), /ステッカー帳 \d+\/\d+/);
    await p.done();
  });

  T.test("背景の柄・カード・草・動く背景のどの組み合わせでも,主な画面が横にはみ出さない", async () => {
    const p = await open({ width: 375 });
    const bad = await p.evaluate(() => {
      const out = []; S.owned = Object.fromEntries([...ITEM_BY.keys()].map(k => [k, 1])); S.prefs.pet = "pet:owl"; S.prefs.wear = { head: "wear:crown", neck: "wear:bell", face: "wear:shades" };
      const kinds = ["bg", "card", "grass", "motion"], n = Math.max(...kinds.map(k => ITEMS[k].length));
      for (let i = 0; i < n; i++) {
        kinds.forEach(k => { const xs = ITEMS[k]; useItem(k, xs[i % xs.length].id); });
        for (const v of ["home", "record", "shop"]) { go(v); const sc = document.getElementById("scroller"); if (sc.scrollWidth > sc.clientWidth) out.push(i + ":" + v); }
      }
      for (const t of Object.keys(SHOP_TABS)) { shopTab = t; go("shop"); const sc = document.getElementById("scroller"); if (sc.scrollWidth > sc.clientWidth) out.push("shop:" + t); }
      return out;
    });
    assert.deepStrictEqual(bad, []);
    await p.done();
  });

  T.test("マスコット:名前を付けられ,話しかけると単語を聞いてきて,おやつでなかよし度が上がる(コインを使い,同期する記録に残る)", async () => {
    const p = await open({ width: 375 });
    await rich(p);
    // 相棒がいないとおやつはあげられない
    await p.evaluate(() => { shopTab = "treat"; go("shop"); });
    assert.strictEqual(await p.$('[data-feed="treat:cookie"]'), null, "相棒がいないのにおやつをあげられる");
    await p.evaluate(() => { useItem("pet", "pet:cat"); S.prefs.petName = "タマ"; save(); go("play"); });
    assert.match(await p.textContent(".petcard"), /タマ/);
    // 話しかけると単語を聞き,答えを見られ,問題で解ける(WA の単語を先に聞く)
    const weak = await p.evaluate(() => { const w = WORDS[3000]; record(w.id, false); save(); go("play"); return w; });
    await p.click("#pet-tap"); // 押すと話しかけてくる → 単語クイズ
    await p.click("#pq-quiz");
    assert.match(await p.textContent("#pet-say"), new RegExp(weak.w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    await p.click("#pq-ans");
    assert.ok((await p.textContent("#pet-say")).includes(weak.m), "答えを見ても意味が出ない");
    await p.click("#pq-solve");
    assert.deepStrictEqual(await p.evaluate(() => [view, pState && pState.id]), ["list", weak.id], "問題で解くを押しても解けない");
    // おやつ:コインが減り,S.uses に残り,なかよし度が上がる
    const r = await p.evaluate(() => {
      pState = null; checkBadges(); const c0 = coinsSpent(), l0 = petLove().p;
      shopTab = "treat"; go("shop"); document.querySelector('[data-feed="treat:cake"]').click();
      return { spent: coinsSpent() - c0, love: petLove().p - l0, uses: Object.values(S.uses), owned: !!S.owned["treat:cake"] };
    });
    // 最初はおなかがからっぽ(ぺこぺこ)なので,なかよしは2倍の +10
    assert.deepStrictEqual(r, { spent: await p.evaluate(() => ITEM_BY.get("treat:cake").price), love: 10, uses: ["treat:cake@pet:cat"], owned: false });
    await p.evaluate(() => go("play"));
    assert.match(await p.textContent(".petcard .bubble"), /おいしかった/);
    // 同期:おやつの記録は合わせても消えず,コインの使った分も一致する
    const m = await p.evaluate(() => { const other = Object.assign(freshState(), { uses: { 1: "treat:cookie" } }); const x = Merge.merge(S, other); return Object.values(x.uses).sort(); });
    assert.deepStrictEqual(m, ["treat:cake@pet:cat", "treat:cookie"]);
    await p.done();
  });

  T.test("部屋と称号:部屋は相棒の後ろに描かれ,称号は条件を満たすと買えてホームに出る", async () => {
    const p = await open();
    await rich(p);
    await p.evaluate(() => { useItem("pet", "pet:owl"); shopTab = "room"; go("shop"); });
    await p.click('[data-buy="room:night"]');
    await p.evaluate(() => go("play"));
    assert.ok(await p.isVisible(".petbox.room svg.pet.inroom"), "部屋が描かれない");
    // 条件を満たさない称号は買えない(本番10回)
    await p.evaluate(() => { shopTab = "title"; go("shop"); });
    assert.strictEqual(await p.$('[data-buy="title:hero"]'), null, "条件を満たさない称号が買える");
    assert.match(await p.textContent('[data-item="title:hero"]'), /条件:本番を10回/);
    await p.evaluate(() => buyItem("title:hero"));
    assert.ok(!(await p.evaluate(() => !!S.owned["title:hero"])), "条件を満たさないのに買えた");
    await p.click('[data-buy="title:wordhunter"]');
    await p.evaluate(() => go("play"));
    assert.match(await p.textContent(".titlechip"), /単語ハンター/);
    await p.done();
  });

  T.test("お守り:昨日休んでおとといは学習した日だけ使え,連続日数がつながる(学習した日数は増えない)", async () => {
    const p = await open();
    await rich(p);
    const r0 = await p.evaluate(() => {
      // 今日・昨日以外で,3日前〜おとといに学習した(昨日は休み)
      S.days = {}; for (let i = 2; i <= 4; i++) S.days[dateKey(Date.now() - i * DAY)] = 25;
      save(); go("play"); return { sk: streaks(), t: charmTarget() };
    });
    assert.strictEqual(r0.sk.cur, 0);
    assert.strictEqual(r0.t.n, 3);
    assert.ok(await p.isVisible(".charmbar"), "お守りの案内が出ない");
    await p.click("#charm-go");
    const r1 = await p.evaluate(() => ({ sk: streaks(), uses: Object.values(S.uses), t: charmTarget(), spent: coinsSpent() }));
    assert.strictEqual(r1.sk.cur, 4, "お守りで連続日数がつながらない");
    assert.strictEqual(r1.sk.total, 3, "お守りの日が学習した日数に入った");
    assert.ok(r1.uses[0].startsWith("charm:"));
    assert.strictEqual(r1.t, null, "同じ日を2回守れる");
    assert.strictEqual(r1.spent, await p.evaluate(() => CHARM_PRICE));
    assert.ok(!(await p.isVisible(".charmbar")), "守ったあとも案内が出る");
    // 昨日学習していれば使えない
    assert.strictEqual(await p.evaluate(() => { S.days[dateKey(Date.now() - DAY)] = 1; S.uses = {}; return charmTarget(); }), null);
    await p.done();
  });

  T.test("問題一覧:長文を種類別(教養・Part 6・複数の文書など)に並べられ,教養は題で出る", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { LIST.dom = "reading"; LIST.filter = "all"; go("list"); });
    await p.click('[data-g="kind"]');
    const r = await p.evaluate(() => [...document.querySelectorAll(".band")].map(b => [b.querySelector(".bname").textContent, b.querySelectorAll(".chip").length]));
    assert.match(r[0][0], /教養/);
    assert.ok(r[0][1] >= 13, "教養の長文が少ない");
    assert.strictEqual(r.reduce((a, x) => a + x[1], 0), await p.evaluate(() => READING.length), "種類別で数が合わない");
    assert.match(await p.textContent(".band .chip"), /[A-Z][a-z]/, "教養の長文に題が出ない");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("ログインスタンプ:1日1回押せてコインが増え,7個でカードが満タンになり,3枚目でスタンプカード限定の相棒が届く", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => go("play"));
    assert.ok(await p.isVisible("#stamp-go"), "スタンプを押すボタンがない");
    // ミッションのコインは除く(その日のデイリーミッションが「ログインスタンプを押す」だと +10 が足され,日付で落ちた)
    const c0 = await p.evaluate(() => coinsEarned() - missionCoins("daily").c);
    await p.click("#stamp-go");
    assert.deepStrictEqual(await p.evaluate(c0 => [stampedToday(), coinsEarned() - missionCoins("daily").c - c0], c0), [true, 5]);
    assert.strictEqual(await p.$("#stamp-go"), null, "同じ日に2回押せる");
    // 20日分押してあれば,今日で21個=カード3枚 → ドラゴンが届く(買わなくても持っている)
    const r = await p.evaluate(() => {
      S.stamps = {}; for (let i = 1; i <= 20; i++) S.stamps[dateKey(Date.now() - i * DAY)] = Date.now() - i * DAY;
      save(); go("play"); const before = ownsItem("pet:dragon");
      document.getElementById("stamp-go").click();
      return { before, after: ownsItem("pet:dragon"), cards: stampCards(), coins: stampCoins(), owned: !!S.owned["pet:dragon"] };
    });
    assert.deepStrictEqual(r, { before: false, after: true, cards: 3, coins: 70 * 3, owned: false });
    await p.evaluate(() => { shopTab = "pet"; go("shop"); });
    assert.strictEqual(await p.$('[data-buy="pet:dragon"]'), null, "ごほうびの相棒が買える");
    assert.ok(await p.$('[data-use="pet:dragon"]'), "届いたドラゴンを選べない");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("限定品:週替わりは週ごとに3つだけ並び,本日限定セールは30%引きで買える(引いた分もコインの計算に入る)", async () => {
    const p = await open();
    await rich(p);
    const r = await p.evaluate(() => {
      SHOP_NOW = new Date(2026, 11, 2, 12).getTime();
      const a = weeklyItems().map(x => x.id), b = weeklyItems(new Date(2026, 11, 6, 12).getTime()).map(x => x.id);
      const weeks = new Set(Array.from({ length: 8 }, (_, i) => weeklyItems(new Date(2026, 11, 2 + i * 7, 12).getTime()).map(x => x.id).join()));
      const out = [...ITEM_BY.values()].find(x => x.weekly && !a.includes(x.id));
      return { n: a.length, sameWeek: a.join() === b.join(), weeks: weeks.size, outSale: onSale(out) };
    });
    assert.strictEqual(r.n, 3); assert.ok(r.sameWeek, "同じ週で並びが変わる"); assert.ok(r.weeks >= 3, "週が変わっても同じ品"); assert.strictEqual(r.outSale, false, "今週でない限定品が買える");
    await p.evaluate(() => go("shop"));
    assert.ok(await p.isVisible(".limited .lim"), "ショップの上に限定品がない");
    const s = await p.evaluate(() => {
      const x = saleItem(), price = priceNow(x), spent0 = coinsSpent();
      buyItem(x.id);
      return { list: x.price, price, spent: coinsSpent() - spent0, owned: ownsItem(x.id) };
    });
    assert.strictEqual(s.price, Math.max(5, Math.round(s.list * 0.7 / 5) * 5));
    assert.deepStrictEqual([s.spent, s.owned], [s.price, true], "セールの値段でコインが減らない");
    await p.done();
  });

  T.test("おみくじ:1日1回だけ引け,コインを使い,結果とことわざが出る.大吉・中吉はコインが戻る", async () => {
    const p = await open();
    await rich(p);
    await p.evaluate(() => { shopTab = "omikuji"; go("shop"); });
    await p.click("#omikuji-go");
    const r = await p.evaluate(() => ({ t: omikujiToday(), n: omikujiDraws().length, spent: coinsSpent(), ok: FORTUNES.some(f => f.name === omikujiToday().f.name) }));
    assert.ok(r.t && r.ok);
    assert.strictEqual(r.spent, 10);
    assert.match(await p.textContent(".okres"), new RegExp(r.t.f.name));
    assert.strictEqual(await p.$("#omikuji-go"), null, "同じ日に2回引ける");
    assert.strictEqual(await p.evaluate(() => { drawOmikuji(); return omikujiDraws().length; }), 1);
    // 戻るコインの計算(同じ時刻なら同じ結果)
    assert.ok(await p.evaluate(() => { let big = 0; for (let t = 0; t < 400; t++) { const x = omikujiResult(t); if (x.f.back) big++; if (JSON.stringify(x) !== JSON.stringify(omikujiResult(t))) return false; } return big > 60 && big < 180; }));
    await p.done();
  });

  T.test("マスコット:表情を選べ(自動・にっこり・ウインクなど),話しかけるといろいろな言葉と単語クイズ", async () => {
    const p = await open();
    await rich(p);
    await p.evaluate(() => { useItem("pet", "pet:cat"); shopTab = "face"; go("shop"); });
    await p.click('[data-buy="face:wink"]');
    await p.evaluate(() => go("play"));
    const html = await p.evaluate(() => document.querySelector(".petbox svg").innerHTML);
    assert.strictEqual(html, await p.evaluate(() => { const t = document.createElement("div"); t.innerHTML = petSVG("pet:cat", { stage: petStage(), mood: "wink", wear: currentWear(), room: currentItem("room") }); return t.querySelector("svg").innerHTML; }), "選んだ表情にならない");
    const lines = new Set();
    for (let i = 0; i < 12; i++) { await p.click("#pet-tap"); lines.add(await p.evaluate(() => document.getElementById("pet-say").firstChild.textContent)); }
    assert.ok(lines.size >= 5, `話す言葉が少ない(${lines.size})`);
    await p.click("#pq-quiz");
    assert.match(await p.textContent("#pet-say"), /どういう意味/);
    await p.done();
  });

  T.test("ゴージャスな品:圧倒的に高く(2500枚以上),本日限定セールには出ない.買うと使え,大花火の演出も動く", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const lux = [...ITEM_BY.values()].filter(x => x.lux);
      const sales = Array.from({ length: 60 }, (_, i) => saleItem(new Date(2026, 0, 1 + i, 12).getTime()));
      return { n: lux.length, kinds: [...new Set(lux.map(x => kindOf(x.id)))].sort(), cheap: lux.filter(x => x.price < 2500).map(x => x.id), onSale: sales.filter(x => x && x.lux).length, max: Math.max(...lux.map(x => x.price)) };
    });
    assert.ok(r.n >= 15, "ゴージャスな品が少ない");
    assert.deepStrictEqual(r.cheap, []);
    assert.strictEqual(r.onSale, 0, "ゴージャスな品がセールに出た");
    assert.ok(r.max >= 30000);
    for (const k of ["theme", "bg", "motion", "card", "fx", "stamp", "pet", "wear", "room", "title"]) assert.ok(r.kinds.includes(k), k + " のゴージャスな品がない");
    // 十分なコインがあれば買えて使える(黄金のドラゴン)
    await p.evaluate(() => { S.stamps = {}; for (let i = 0; i < 7000; i++) S.stamps["2000-01-01".replace("01-01", String(i))] = i; save(); shopTab = "pet"; go("shop"); });
    assert.ok(await p.evaluate(() => coins() >= 30000), "テストの準備でコインが足りない");
    await p.click('[data-buy="pet:golddragon"]');
    await p.evaluate(() => { useItem("pet", "pet:golddragon"); go("play"); });
    assert.ok(await p.isVisible(".petcard svg.pet.glow"), "黄金のドラゴンが光っていない");
    await p.evaluate(() => playFx("fx:fireworks"));
    assert.ok(await p.evaluate(() => document.querySelectorAll(".fx-fireworks i.fw").length >= 60), "大花火が出ない");
    assert.match(await p.evaluate(() => { shopTab = "bg"; go("shop"); return document.querySelector('[data-item="bg:goldleaf"]').textContent; }), /ゴージャス/);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("限定品:週替わりのおやつ(限定ドーナツ)は限定品の枠から押すとあげられる(以前は押しても反応しなかった)", async () => {
    const p = await open();
    await rich(p);
    const ok = await p.evaluate(() => {
      useItem("pet", "pet:cat");
      for (let w = 0; w < 200; w++) { const t = new Date(2026, 0, 5 + w * 7, 12).getTime(); if (weeklyItems(t).some(x => x.id === "treat:donut")) { SHOP_NOW = t; return true; } }
      return false;
    });
    assert.ok(ok, "限定ドーナツが並ぶ週が見つからない");
    await p.evaluate(() => { shopTab = "theme"; go("shop"); });
    await p.click('.limited [data-feed="treat:donut"]');
    assert.ok(await p.evaluate(() => Object.values(S.uses).includes("treat:donut@pet:cat")), "限定ドーナツをあげられない");
    // buyItem に渡しても,おやつならあげる
    await p.evaluate(() => buyItem("treat:donut"));
    assert.strictEqual(await p.evaluate(() => Object.values(S.uses).filter(v => treatOf(v) === "treat:donut").length), 2);
    await p.done();
  });

  T.test("ショップ:分類(ガチャ・見た目・演出・マスコット・そのほか)で種類を切り替え,品物は2列のカード.更新履歴は日付ごとのカード", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { shopTab = "theme"; go("shop"); });
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".sgroups button").length), 6); // ガチャ・期間限定・見た目・演出・マスコット・そのほか
    await p.click('[data-sgroup="pet"]');
    assert.deepStrictEqual(await p.evaluate(() => [shopTab, [...document.querySelectorAll(".shoptabs button")].map(b => b.dataset.stab).join()]), ["pet", "pet,face,wear,room,furn,treat"]);
    assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector(".items")).gridTemplateColumns.split(" ").length), 2, "品物が2列に並ばない");
    await p.click("#coin-how");
    assert.ok(await p.evaluate(() => document.getElementById("coinsec").open), "コインのもらい方が開かない");
    assert.ok(!(await overflowX(p)));
    await p.evaluate(() => go("log"));
    assert.ok(await p.evaluate(() => document.querySelectorAll(".logday").length >= 1 && document.querySelectorAll(".logent").length === LOG.length), "更新履歴がカードで並ばない");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });
};
