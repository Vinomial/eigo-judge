// 画面のテスト:ソシャゲ風のホーム(ランチャー・バナー)・ボス戦・月のパス・図鑑・カムバックボーナス・ステップアップガチャ.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX, textOverlaps } = require("./helpers");

const giveCoins = (p, n) => p.evaluate(n => { S.earn = Object.assign({}, S.earn, { 1: `skill:2000-01-01:stamp:cat:${n}` }); save(); }, n);

module.exports = T => {
  T.test("ホーム:ランチャーのアイコンからそれぞれの画面へ移れ,横に送るバナーがあり,スマホで短くまとまる", async () => {
    for (const w of [320, 375]) {
      const p = await open({ width: w });
      await p.evaluate(() => { S.prefs.pet = "pet:cat"; save(); go("play"); });
      const r = await p.evaluate(() => {
        const out = [];
        [...document.querySelectorAll(".launch .lbtn")].map(b => [b.dataset.go, b.dataset.rtab]).forEach(([v, rt]) => {
          go("play"); document.querySelector(`.launch .lbtn[data-go="${v}"]`).click(); out.push(view === v || (v === "record" && view === "record" && recTab === rt));
        });
        go("play");
        const sc = document.getElementById("scroller"), stage = document.querySelector(".hstage").getBoundingClientRect(), launch = document.querySelector(".launch").getBoundingClientRect();
        return { n: out.length, ok: out.every(Boolean), banners: document.querySelectorAll(".hbanners > *").length, launchBottom: launch.bottom - sc.getBoundingClientRect().top, stageH: stage.height };
      });
      assert.strictEqual(r.n, 10); assert.ok(r.ok, "ランチャーから移れない画面がある");
      assert.ok(r.banners >= 5, "バナーが足りない");
      assert.ok(r.stageH < 420, `相棒のステージが縦に長い(${Math.round(r.stageH)}px)`);
      // バナーは1枚ずつ.下の点で切り替えられ,自動でも次へ送る
      const hb = await p.evaluate(() => ({ dots: document.querySelectorAll(".hbdot").length, n: document.querySelectorAll(".hbanners > *").length, full: Math.abs(document.querySelector(".hbanners > *").getBoundingClientRect().width - document.getElementById("hbanners").clientWidth) < 2 }));
      assert.ok(hb.dots === hb.n && hb.full, JSON.stringify(hb));
      await p.click('.hbdot[data-hb="2"]');
      await p.waitForFunction(() => document.querySelector('.hbdot[data-hb="2"]').getAttribute("aria-selected") === "true", null, { timeout: 3000 });
      assert.ok(!(await overflowX(p)), `${w}px でホームが横にはみ出した`);
      assert.deepStrictEqual(await textOverlaps(p), [], `${w}px でホームの文字が重なった`);
      await p.done();
    }
  });
  T.test("ボス戦:今週の苦手な定理がボスになり,AC でダメージ,WA で回復,倒すとガチャチケットとステッカー.練習の判定にもダメージが出る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const t0 = new Date(weekKey() + "T00:00:00").getTime() - 3 * DAY;
      // 先週までに T3 を何度も間違えておくと,今週のボスは T3
      GRAM.filter(q => q.t === "T3").slice(0, 4).forEach((q, i) => record(q.id, false, t0 + i));
      const s0 = bossState(), tk0 = tickets();
      const qs = GRAM.filter(q => q.t === s0.k);
      record(qs[0].id, false, Date.now() - 5000); // WA で回復(満タンなので 100 のまま)
      qs.slice(0, 5).forEach((q, i) => record(q.id, true, Date.now() - 4000 + i));
      const mid = bossState().hp;
      record(qs[5].id, false, Date.now() - 3000); // 回復
      const healed = bossState().hp;
      qs.slice(6, 12).forEach((q, i) => record(q.id, true, Date.now() - 2000 + i));
      const s1 = bossState();
      save(); go("boss");
      const shown = document.getElementById("main").textContent;
      return { k: s0.k, mid, healed, hp: s1.hp, win: !!s1.win, tk: tickets() - tk0, stk: ownsItem("stk:boss1"), shown: /勝ちました/.test(shown), home: (go("play"), document.querySelector(".hb-boss").textContent) };
    });
    assert.strictEqual(r.k, "T3", "苦手な定理がボスにならない");
    assert.deepStrictEqual([r.mid, r.healed, r.hp, r.win], [50, 55, 0, true]);
    assert.strictEqual(r.tk, 1, "勝ってもチケットが増えない"); assert.ok(r.stk && r.shown);
    assert.match(r.home, /倒しました/);
    // 練習の判定:ボスの定理の問題を解くとダメージが出る
    await p.evaluate(() => { S.att = []; S.res = {}; save(); startTheorem(bossState().k, "boss"); });
    await p.evaluate(() => { const q = pState.item.q; const i = pState.st.order.indexOf(q.a); document.querySelectorAll(".choice")[i].click(); });
    assert.match(await p.evaluate(() => document.querySelector(".bosshit").textContent), /10 ダメージ/);
    await p.done();
  });
  T.test("月のパス:その月の AC で EXP がたまって段が進み,コイン・チケット・ステッカー,30段目でその月の相棒", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const m = new Date().getMonth() + 1, ids = WORDS.slice(0, 225).map(w => w.id);
      const c0 = passTotals();
      ids.slice(0, 30).forEach((id, i) => record(id, true, Date.now() - 1000 + i)); // 初めての AC は 2 EXP → 60 EXP = 4段
      const mid = { tier: passTier(), coins: passTotals().c, t: passTotals().t, pet: ownsItem(passPetId(m)) };
      ids.slice(30).forEach((id, i) => record(id, true, Date.now() - 500 + i)); // 450 EXP = 30段
      save(); go("pass");
      return { c0, mid, tier: passTier(), t: passTotals().t, stk: ownsItem(passStkId(m)), pet: ownsItem(passPetId(m)), cells: document.querySelectorAll(".pcell.got").length, inShop: (shopTab = "pet", go("shop"), !!document.querySelector(`[data-item="${passPetId(m)}"] [data-use]`)) };
    });
    assert.deepStrictEqual(r.c0, { n: 0, c: 0, t: 0 });
    assert.deepStrictEqual(r.mid, { tier: 4, coins: 40, t: 0, pet: false });
    assert.strictEqual(r.tier, 30); assert.strictEqual(r.t, 5); assert.ok(r.stk && r.pet, "ステッカーか相棒がもらえない");
    assert.strictEqual(r.cells, 30); assert.ok(r.inShop, "もらった相棒をショップで選べない");
    await p.done();
  });
  T.test("図鑑:AC した単語がカードになり,3回続けて AC で光り,語根のセットと枚数の節目でチケット.アイテムはまだ来ていない品が ???", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const root = Object.keys(ROOT_SETS)[0], ids = ROOT_SETS[root];
      const t0 = zukanTickets();
      ids.forEach((id, i) => record(id, true, Date.now() - 9000 + i));
      const w = ids[0];
      record(w, true, Date.now() - 100); record(w, true, Date.now() - 50);
      const c = cardState();
      const shiny = c.shiny.has(w), sets = c.sets.includes(root);
      record(w, false, Date.now() - 10); // WA で光が消える(チケットは減らない)
      const after = { shiny: cardState().shiny.has(w), max: cardState().shinyMax };
      save(); zkMode = "root"; zkRoot = root; go("zukan");
      document.querySelector(`[data-card="${w}"]`).click();
      const pop = document.querySelector(".cardpop").textContent;
      document.getElementById("cp-close").click();
      SHOP_NOW = new Date(2026, 11, 10, 12).getTime(); zkTab = "items"; zkKind = "pet"; renderZukan();
      return { own: c.own.size, shiny, sets, after, pop, t0, t1: zukanTickets(), unknown: document.querySelectorAll(".zkitem.unknown").length, owned: document.querySelectorAll(".zkitem.own").length };
    });
    assert.ok(r.own >= 2 && r.shiny && r.sets, JSON.stringify(r));
    assert.deepStrictEqual(r.after, { shiny: false, max: 1 });
    assert.ok(/もう一度解く/.test(r.pop), "カードの詳しい表示が出ない");
    assert.ok(r.unknown > 0, "まだ来ていない品が ??? にならない");
    await p.done();
  });
  T.test("カムバックボーナス:4日以上あいて戻るとおかえりの知らせが出て,チケット2枚.1日1回.まとめて受け取るにも入る", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { record(WORDS[0].id, true, Date.now() - 6 * DAY); save(); });
    p.keepNews = true;
    await p.reload();
    assert.ok(await p.isVisible(".cbfx"), "おかえりの知らせが出ない");
    const t0 = await p.evaluate(() => tickets());
    await p.click("#cb-get");
    const r = await p.evaluate(() => ({ t: tickets(), again: comebackOk(), claim: claimables().includes("カムバックボーナス") }));
    assert.deepStrictEqual(r, { t: t0 + 2, again: false, claim: false });
    // 2日あいただけなら出ない
    const r2 = await p.evaluate(() => { S.uses = {}; S.att = [[WORDS[0].id, Date.now() - 2 * DAY, 1]]; return comebackOk(); });
    assert.strictEqual(r2, false);
    await p.done();
  });
  T.test("ステップアップガチャ:季節のガチャで5段,段ごとの回数と値段,5段目は SSR 確定.1周すると1段目に戻る", async () => {
    const p = await open({ width: 375 });
    await giveCoins(p, 20000);
    const r = await p.evaluate(() => {
      SHOP_NOW = new Date(2026, 11, 10, 12).getTime(); gachaSel = "limited"; gachaView = "pull";
      go("gacha"); document.querySelectorAll(".gfx").forEach(e => e.remove());
      const out = [];
      for (let i = 0; i < 6; i++) {
        const before = coinsSpent(), n0 = gachaPulls().length, st = stepNow();
        document.getElementById("gacha-step").click(); document.querySelectorAll(".gfx").forEach(e => e.remove());
        out.push({ st, n: gachaPulls().length - n0, c: coinsSpent() - before, ssr: gachaLast.some(x => x.x.gacha === "SSR"), sr: gachaLast.filter(x => x.x.gacha === "SR" || x.x.gacha === "SSR").length });
      }
      gachaSel = "std"; go("gacha");
      return { out, std: !!document.getElementById("gacha-step") };
    });
    assert.deepStrictEqual(r.out.map(x => [x.st, x.n, x.c]), [[0, 1, 75], [1, 3, 375], [2, 5, 600], [3, 10, 1200], [4, 10, 1350], [0, 1, 75]]);
    assert.ok(r.out[2].sr >= 1 && r.out[3].sr >= 2 && r.out[4].ssr, "確定の品が出ていない");
    assert.ok(!r.std, "恒常ガチャにステップアップが出た");
    await p.done();
  });
};
