// 画面のテスト:デイリーミッションとウィークリーミッション.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("ミッション:日付で決まるデイリー3つ(やさしい・ふつう・むずかしい)とウィークリー4つ.記録から進み具合を数え,達成するとコインが入る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const k = dateKey(Date.now());
      // 3日前に文法5問を WA → 今日 AC(前に間違えた問題),単語25問を今日 AC
      const gs = GRAM.slice(0, 5), ws = WORDS.slice(0, 25), now = Date.now();
      gs.forEach((q, i) => record(q.id, false, now - 3 * DAY + i));
      gs.forEach((q, i) => record(q.id, true, now - 1000 + i));
      ws.forEach((w, i) => record(w.id, true, now - 500 + i));
      save(); checkBadges();
      const d = msDay(k), st = dailyState(k), mc = missionCoins("daily");
      const expect = st.filter(x => x.done).reduce((a, x) => a + x.m.c, 0) + (st.every(x => x.done) ? MS_ALL_D : 0);
      return {
        lv: dailyMissions(k).map(m => m.lv), same: JSON.stringify(dailyMissions("2026-12-10")) === JSON.stringify(dailyMissions("2026-12-10")),
        week: new Set(weeklyMissions().map(m => m.id)).size,
        d: [d.n, d.ac, d.word, d.grammar, d.fix], old: msDay("2026-11-01").n,
        coins: mc.c, expect,
        seen: Object.keys(S.prefs.msSeen || {}).length, done: st.filter(x => x.done).length,
        toasts: document.querySelectorAll(".toast:not(.out)").length
      };
    });
    assert.deepStrictEqual(r.lv, [0, 1, 2], "デイリーが難しさごとに1つずつでない");
    assert.ok(r.same, "同じ日のミッションが変わる");
    assert.strictEqual(r.week, 4);
    assert.deepStrictEqual(r.d, [30, 30, 25, 5, 5], "今日の数え方が違う");
    assert.strictEqual(r.old, 0, "始まる前の日まで数えている");
    // 実績とミッションを同時に達成しても,通知は1枚にまとめる(日によってミッションが変わり,2枚出ていたことがある)
    assert.strictEqual(r.toasts, 1, "通知が2枚に分かれた");
    assert.strictEqual(r.coins, r.expect, "デイリーのコインが合わない");
    assert.strictEqual(r.seen, r.done + (await p.evaluate(() => weeklyState().filter(x => x.done).length)), "達成のお知らせの印が合わない");
    // ホームの「今日」にカード.押すとミッションの画面
    await p.evaluate(() => go("home"));
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".mscard .msrow").length), 3);
    await p.click(".msweek");
    assert.strictEqual(await p.evaluate(() => view), "missions");
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".mslist:not(.nmlist) .msrow").length), 7);
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".nmlist .msrow").length), await p.evaluate(() => NORMAL_MISSIONS.length), "通常ミッションが並ばない");
    assert.ok(!(await overflowX(p)), "ミッションの画面が横にはみ出した");
    // お知らせ・すべての機能から行ける
    assert.ok(await p.evaluate(() => FEATURES.some(g => g.items.some(it => /missions/.test(it[4])))));
    await p.done();
  });

  T.test("通常ミッションとガチャチケット:合計で段階が進み,コインとチケットがもらえる.チケットで引くとコインは減らず,チケットが減る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const now = Date.now();
      WORDS.slice(0, 55).forEach((w, i) => record(w.id, true, now - 1000 + i)); // 単語 55 語 → 2段(20・50)
      save(); checkBadges();
      const w = normalState().find(s => s.id === "word"), rw = normalRewards();
      const t0 = tickets(), c0 = coins(), g0 = tutTickets().n;
      shopTab = "gacha"; go("shop");
      const btn = !!document.querySelector("#gacha-t1") && !document.querySelector("#gacha-t1").disabled;
      pullGacha(1, false, true);
      document.getElementById("gfx") && closeGachaFx();
      const last = Object.values(S.uses).pop();
      // はじめてガイドの「ガチャを1回引く」を達成した分(チケット +1)は除く
      return { done: w.done, next: w.next, ticketsFromWord: rw.t >= 1, t0, t1: tickets() - (tutTickets().n - g0), c0, c1: coins(), btn, last, seen: (S.prefs.nmSeen || {}).word };
    });
    assert.strictEqual(r.done, 2); assert.strictEqual(r.next, 100);
    assert.ok(r.ticketsFromWord && r.t0 >= 1, "2段目でチケットがもらえない");
    assert.ok(r.btn, "チケットで引くボタンが押せない");
    assert.strictEqual(r.t1, r.t0 - 1, "チケットが減らない");
    assert.ok(r.c1 >= r.c0, "チケットで引いたのにコインが減った");
    assert.match(r.last, /^gacha2:[^:]+:T:/);
    assert.strictEqual(r.seen, 2, "達成のお知らせの印が付かない");
    await p.done();
  });

  T.test("恒常ガチャ:季節の間も,限定と恒常を切り替えて引ける.恒常では季節の品は出ず,交換ポイントは別に数える", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      SHOP_NOW = new Date(2027, 3, 5, 12).getTime(); // 春のガチャの期間
      S.earn = { 1: "skill:2000-01-01:stamp:cat:30000" }; save();
      shopTab = "gacha"; go("shop");
      const tabs = document.querySelectorAll("[data-gsel]").length;
      document.querySelector('[data-gsel="std"]').click();
      const title = document.querySelector(".gtitle").textContent, key = activeKey(), run = activeRun();
      const stdPool = bannerPool("std").some(x => x.banner);
      pullGacha(10);
      document.getElementById("gfx") && closeGachaFx();
      const runs = Object.values(S.uses).filter(v => String(v).startsWith("gacha2:")).map(v => v.split(":")[1]);
      const sp = { std: sparkPoints("std"), spring: sparkPoints(bannerRun()) };
      gachaSel = "limited"; SHOP_NOW = null;
      return { tabs, title, key, run, stdPool, runs: [...new Set(runs)], sp };
    });
    assert.strictEqual(r.tabs, 2, "限定と恒常の切り替えが出ない");
    assert.strictEqual(r.title, "恒常ガチャ");
    assert.deepStrictEqual([r.key, r.run], ["std", "std"]);
    assert.ok(!r.stdPool, "恒常ガチャに季節の品が入っている");
    assert.deepStrictEqual(r.runs, ["std"], "恒常ガチャで引いたのに季節の回に記録された");
    assert.deepStrictEqual(r.sp, { std: 10, spring: 0 }, "交換ポイントが回ごとに分かれていない");
    await p.done();
  });
};
