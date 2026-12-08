// 画面のテスト:すっきりさせた作り(苦手をなくすの3つのタブ・練習の ⚙ 設定・いろいろな練習の「くわしく」・たたんだ所へのジャンプ).tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("苦手をなくす:今やる・地図・傾向を上のタブで行き来でき,今やるは1行ずつ数と ▶ が並ぶ.傾向に間違えた理由・誤答の型・文法の「なぜ」・解く速さ・読む速さ", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const t = Date.now() - DAY;
      WORDS.slice(0, 6).forEach((w, i) => record(w.id, false, t + i));
      save(); go("home");
      const out = {};
      document.querySelector("#hs-weak .weakgo").click(); out.v0 = view;
      out.tabs = [...document.querySelectorAll(".wtabs button")].map(b => b.textContent);
      out.rows = [...document.querySelectorAll(".drow")].map(s => s.id);
      out.wa = document.querySelector('#dr-wa .dgo').textContent;
      document.querySelector('.wtabs [data-go="weakmap"]').click(); out.v1 = view; out.map = !!document.querySelector(".wmthms");
      document.querySelector('.wtabs [data-go="trend"]').click(); out.v2 = view;
      out.secs = [...document.querySelectorAll("#main section.rsec")].map(s => s.id);
      out.tab = document.querySelector('#nav [data-v="home"]').classList.contains("parent");
      document.querySelector('.wtabs [data-go="drill"]').click();
      document.querySelector('#dr-wa .dgo').click(); out.q = pState && pState.queue.length;
      return out;
    });
    assert.strictEqual(r.v0, "drill");
    assert.deepStrictEqual(r.tabs, ["今やる", "地図", "傾向"]);
    assert.deepStrictEqual(r.rows, ["dr-wa", "dr-due", "dr-map", "dr-slow", "dr-weak", "dr-new"]);
    assert.match(r.wa, /6 問/);
    assert.deepStrictEqual([r.v1, r.map, r.v2], ["weakmap", true, "trend"]);
    assert.deepStrictEqual(r.secs, ["whymap", "missmap", "tpkmap", "rt", "wpm"]);
    assert.ok(r.tab, "傾向の画面でホームのタブが光らない");
    assert.strictEqual(r.q, 6, "間違えた問題を解き始められない");
    for (const v of ["drill", "weakmap", "trend"]) { await p.evaluate(v => { pState = null; go(v); }, v); assert.ok(!(await overflowX(p)), `${v} が横にはみ出した`); }
    await p.done();
  });

  T.test("練習の設定:「AC なら自動で次へ」「判定のあとに発音」は ⚙ を押したときだけ開き,開いたかどうかを覚える.入っている設定は ⚙ の横に出る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const q = GRAM[0];
      startSolve("grammar", q.id, [q.id, GRAM[1].id], "テスト", "list");
      const d = document.querySelector(".psets"), out = { closed: !d.open, label: d.querySelector("summary").textContent };
      return out;
    });
    assert.ok(r.closed, "最初から開いている");
    assert.match(r.label, /設定/);
    assert.ok(!(await p.isVisible("#auto-next")));
    await p.click(".psets > summary");
    await p.check("#auto-next");
    const r2 = await p.evaluate(() => { const q = GRAM[2]; startSolve("grammar", q.id, [q.id], "テスト", "list"); const d = document.querySelector(".psets"); return { open: d.open, pref: S.prefs.autoNext, label: d.querySelector("summary").textContent }; });
    assert.deepStrictEqual([r2.open, r2.pref], [true, true]);
    assert.match(r2.label, /自動で次へ/);
    await p.done();
  });

  T.test("いろいろな練習:説明は1行で「くわしく」で開き,ミッションから飛ぶとたたんだ所も開く", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      go("modes");
      const long = document.querySelector("#md-speed .mdlong"), out = { hidden: long.hidden };
      document.querySelector("#md-speed .mdmore").click(); out.shown = !long.hidden;
      document.querySelector(".mdhist").open = false;
      jumpTo(".mdhist .dhrow, .mdhist > div, .mdhist *:not(summary)"); out.histOpen = document.querySelector(".mdhist").open;
      return out;
    });
    assert.deepStrictEqual(r, { hidden: true, shown: true, histOpen: true });
    assert.ok(!(await overflowX(p)));
    await p.done();
  });
};
