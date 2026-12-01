// 画面のテスト:弱点の地図・お知らせ(ベル)・毎日のリマインダー.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("弱点の地図:定理・品詞 × 難易度・長文の種類ごとに正答率を色で出し,押して選んだマスを特訓できる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const t0 = Date.now() - DAY;
      GRAM.filter(q => q.t === "T1").slice(0, 4).forEach((q, i) => record(q.id, false, t0 + i));      // T1 は 0%(苦手)
      GRAM.filter(q => q.t === "T2").slice(0, 4).forEach((q, i) => record(q.id, true, t0 + 10 + i));  // T2 は 100%(得意)
      const ws = WORDS.filter(w => wmPosOf(w) === "v" && tierIx(w.d) === 1).slice(0, 4);
      ws.forEach((w, i) => record(w.id, i === 0, t0 + 20 + i));                                         // 動詞・茶色は 25%
      save(); go("record"); recTab = "est"; render();
      const entry = !!document.querySelector('[data-go="weakmap"]');
      go("weakmap");
      const lv = k => document.querySelector(`[data-wm="${k}"]`).className.match(/wl(\d)/)[1];
      const res = { entry, t1: lv("t:T1"), t2: lv("t:T2"), t3: lv("t:T3"), w: lv("w:v:1"), reads: document.querySelectorAll('[data-wm^="r:"]').length };
      document.querySelector('[data-wms="weak"]').click();
      res.first = document.querySelector("[data-wm^='t:']").dataset.wm;
      document.querySelector('[data-wm="w:v:1"]').click(); // 押すと選ぶ(すぐには始めない)
      res.sel = document.querySelector('[data-wm="w:v:1"]').classList.contains("sel") && !$("#wmbar").hidden && !pState;
      document.querySelector("#wm-go").click();
      res.queue = pState.queue.map(u => u.id);
      res.firstIsWA = statusOf(res.queue[0]) === "WA";
      res.noAC = res.queue.slice(0, 10).every(id => statusOf(id) !== "AC");
      res.from = pState.from; res.train = !!pState.train;
      return res;
    });
    assert.ok(r.entry, "記録の分析タブに入口がない");
    assert.deepStrictEqual([r.t1, r.t2, r.t3, r.w], ["1", "4", "0", "1"], "色の段階が違う");
    assert.ok(r.reads >= 4, "長文の種類が出ない");
    assert.strictEqual(r.first, "t:T1", "苦手な順に並ばない");
    assert.ok(r.sel, "マスを押しても選ばれない");
    assert.ok(r.firstIsWA && r.noAC, "WA を先に,AC でない問題だけを出していない");
    assert.ok(r.train, "特訓にならない");
    assert.strictEqual(r.from, "weakmap");
    await p.evaluate(() => { pState = null; go("weakmap"); });
    assert.ok(!(await overflowX(p)), "弱点の地図が横にはみ出した");
    await p.done();
  });

  T.test("お知らせ:ベルにやることの数を出し,開くとその日は見たことになる.押すとそこへ移る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const night = new Date(); night.setHours(20, 0, 0, 0);
      // おととい・昨日と学習して,今日はまだ(夜なら連続日数が途切れそうと出る)
      S.days[dateKey(Date.now() - DAY)] = 3; S.days[dateKey(Date.now() - 2 * DAY)] = 3; save();
      const ids = notices(night.getTime()).map(n => n.id), urgent = notices(night.getTime()).filter(n => n.urgent).map(n => n.id);
      render();
      const badge = document.querySelector("#hdr-bell .nbadge").textContent;
      return { ids, urgent, badge: +badge, n: notices().length };
    });
    assert.ok(["streak", "daily", "weekly", "event", "stamp"].every(id => r.ids.includes(id)), JSON.stringify(r.ids));
    assert.ok(r.urgent.includes("streak"), "連続日数が途切れそうなのに急ぎにならない");
    assert.strictEqual(r.badge, r.n);
    await p.click("#hdr-bell");
    const after = await p.evaluate(() => ({ rows: document.querySelectorAll(".ntrow").length, badge: !!document.querySelector("#hdr-bell .nbadge") }));
    assert.strictEqual(after.rows, r.n); assert.ok(!after.badge, "開いたのに数が消えない");
    assert.ok(!(await overflowX(p)), "お知らせが横にはみ出した");
    await p.click('.ntrow[data-nt="daily"]');
    assert.match(await p.evaluate(() => pState && pState.label), /今日の問題/);
    await p.done();
  });

  T.test("毎日のリマインダー:時刻と曜日を入れたカレンダーの予定(.ics)を作る", async () => {
    const p = await open();
    const r = await p.evaluate(() => ({ all: icsText("21:30", true), wd: icsText("07:05", false) }));
    assert.match(r.all, /BEGIN:VCALENDAR/); assert.match(r.all, /DTSTART:\d{8}T213000\r\n/); assert.match(r.all, /RRULE:FREQ=DAILY/); assert.match(r.all, /BEGIN:VALARM/);
    assert.match(r.wd, /DTSTART:\d{8}T070500/); assert.match(r.wd, /BYDAY=MO,TU,WE,TH,FR/);
    assert.ok(!/@gmail|uid=/i.test(r.all), "個人の情報を入れていない");
    await p.done();
  });
};
