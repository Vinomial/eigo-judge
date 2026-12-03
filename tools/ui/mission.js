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
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".msrow").length), 7);
    assert.ok(!(await overflowX(p)), "ミッションの画面が横にはみ出した");
    // お知らせ・すべての機能から行ける
    assert.ok(await p.evaluate(() => FEATURES.some(g => g.items.some(it => /missions/.test(it[4])))));
    await p.done();
  });
};
