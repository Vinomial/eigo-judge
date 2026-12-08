// 画面のテスト:イベントの種類・ログインボーナス・カレンダー,ガチャの画面,iPhone・iPad の幅.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("イベント:12/7 の週から9種類を順に回す.それより前の週は前と同じイベントのまま(もらった品が消えない)", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const old = ["word", "grammar", "reading", "root", "all"], wk = i => weekKey(new Date("2026-11-30T12:00:00").getTime() + i * 7 * DAY);
      const past = Array.from({ length: 12 }, (_, i) => eventOf(wk(-i)).id === old[((-i % 5) + 5) % 5]).every(Boolean);
      const next = Array.from({ length: 9 }, (_, i) => eventOf(wk(i + 1)).id);
      const items = EVENTS.map(e => ["stk:ev", "stamp:ev", "pet:ev"].every(pre => ITEM_BY.has(pre + e.id)) && !!THEME_BY.get("ev" + e.id) && GACHA_POOL.some(x => x.evg === e.id));
      const go = Object.keys(EV_GO).length === EVENTS.length ? EVENTS.length : -1;
      return { past, next, items, go, n: EVENTS.length };
    });
    assert.ok(r.past, "前の週のイベントが変わった");
    assert.deepStrictEqual(r.next, ["grammar", "challenge", "christmas", "newyear", "root", "review", "usage", "all", "word"], "クリスマスとお正月の週がフェスにならない");
    assert.ok(r.items.every(Boolean), "イベントの品がそろっていない");
    assert.strictEqual(r.go, r.n, "「解く」ボタンのないイベントがある");
    await p.done();
  });

  T.test("復習ウィーク:前に間違えた問題の AC だけがポイントになる(2pt,初めての AC は +1)", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      let wk = "2026-12-07"; while (eventOf(wk).id !== "review") wk = nextWeek(wk);
      const t = new Date(wk + "T12:00:00").getTime();
      record(WORDS[0].id, false, t); record(WORDS[0].id, true, t + 1000); // 前に WA → AC
      record(WORDS[1].id, true, t + 2000); // いきなり AC(ポイントにならない)
      return evPoints().get(wk) || 0;
    });
    assert.strictEqual(r, 3);
    await p.done();
  });

  T.test("イベントのログインボーナス:1日1回受け取れ,何回目かでコインかガチャチケット.あそぶの上に出る", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => go("play"));
    const c0 = await p.evaluate(() => coinsEarned());
    assert.ok(await p.isVisible("#evl-home"), "あそぶに受け取るボタンが出ない");
    await p.click("#evl-home");
    const r = await p.evaluate(c0 => ({ coins: coinsEarned() - c0, again: (() => { const n = Object.keys(S.uses).length; claimEvLogin(); return Object.keys(S.uses).length === n; })(), home: !!document.querySelector("#evl-home") }), c0);
    assert.strictEqual(r.coins, 20); assert.ok(r.again, "同じ日に2回受け取れた"); assert.ok(!r.home, "受け取ったのにボタンが残る");
    // 3回目はガチャチケット(週の日をずらして記録)
    const t = await p.evaluate(() => { const ds = weekDays(weekKey()); S.uses = {}; ds.slice(0, 3).forEach((d, i) => { S.uses[1000 + i] = "evlogin:" + d; }); save(); return evLoginTotals(); });
    assert.deepStrictEqual([t.c, t.t], [40, 1]);
    await p.done();
  });

  T.test("イベントカレンダー:2か月の表と10週の一覧.季節のガチャも出る.イベントの画面とホームから開ける", async () => {
    const p = await open({ width: 320 });
    await p.evaluate(() => go("event"));
    await p.click('[data-go="evcal"]');
    const r = await p.evaluate(() => ({ view, months: document.querySelectorAll(".calm").length, weeks: document.querySelectorAll(".calw").length, today: document.querySelectorAll(".cd.today").length }));
    assert.deepStrictEqual(r, { view: "evcal", months: 2, weeks: 10, today: 1 });
    assert.ok(!(await overflowX(p)), "カレンダーが横にはみ出した(320px)");
    await p.done();
  });

  T.test("ガチャの画面:あそぶのアイコンから開き,ショップに行かなくても引ける", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { S.earn = { 1: "skill:2000-01-01:stamp:cat:3000" }; save(); go("play"); });
    await p.click('.lbtn[data-go="gacha"]');
    assert.strictEqual(await p.evaluate(() => view), "gacha");
    await p.click("#gacha-1");
    assert.ok(await p.evaluate(() => Object.values(S.uses).some(v => String(v).startsWith("gacha2:"))), "引けない");
    await p.evaluate(() => closeGachaFx());
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  // 幅ごとに別のテストにする(同時に動かせるように)
  for (const w of [320, 768, 1024, 1366]) T.test(`iPhone・iPad の幅(${w}px):主な画面が横にはみ出さず,広い画面ではホームが2列になる`, async () => {
    const p = await open({ width: w });
    for (const v of ["home", "event", "evcal", "gacha", "missions", "drill", "shop", "record", "list", "features", "closet", "modes", "weakmap"]) {
      await p.evaluate(v => go(v), v);
      assert.ok(!(await overflowX(p)), `${w}px の ${v} が横にはみ出した`);
    }
    await p.evaluate(() => go("play"));
    const cols = await p.evaluate(() => getComputedStyle(document.querySelector(".hgrid")).gridTemplateColumns.split(" ").length);
    assert.strictEqual(cols > 1, w >= 1024, `${w}px でホームの列の数が違う(${cols})`);
    await p.done();
  });
};
