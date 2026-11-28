// 画面のテスト:問題一覧.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, visibleChips } = require("./helpers");

module.exports = T => {
  T.test("単語の検索:つづり・意味で絞り込め,見つからなければ案内が出て,空にすると戻る", async () => {
    const p = await open();
    await p.evaluate(() => { LIST.dom = "word"; LIST.filter = "all"; go("list"); });
    const all = await visibleChips(p);
    assert.strictEqual(all, await p.evaluate(() => WORDS.length));
    await p.fill("#wsearch", "inspect");
    const n1 = await visibleChips(p);
    assert.ok(n1 >= 1 && n1 < 10, `つづりで絞り込めない(${n1} 件)`);
    await p.fill("#wsearch", "検査");
    assert.ok((await visibleChips(p)) >= 1, "意味で探せない");
    await p.fill("#wsearch", "zzzzqq");
    assert.strictEqual(await visibleChips(p), 0);
    assert.ok(await p.isVisible("#wnone"), "見つからないときの案内が出ない");
    await p.fill("#wsearch", "");
    assert.strictEqual(await visibleChips(p), all);
    await p.done();
  });

  T.test("問題一覧:文法の定理別が描け,定理の問題から解き始められる", async () => {
    const p = await open();
    await p.evaluate(() => { LIST.dom = "grammar"; LIST.group = "thm"; LIST.filter = "all"; go("list"); });
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".band").length), await p.evaluate(() => Object.keys(THM).length));
    await p.evaluate(() => document.querySelector(".band").open = true);
    await p.click(".band .chip");
    // 一覧の定理の帯から選んだときは,その定理の問題を順に解く
    assert.ok(await p.evaluate(() => pState && pState.dom === "grammar" && pState.queue.length === GRAM.filter(q => q.t === Object.keys(THM)[0]).length));
    await p.done();
  });

  T.test("定理ごとの練習:問題が10問より多い定理でも1回は10問.まだ AC でない問題を先に出す", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const k = Object.keys(THM).find(t => GRAM.filter(q => q.t === t).length >= 20);
      const qs = GRAM.filter(q => q.t === k);
      qs.slice(0, 12).forEach(q => record(q.id, true)); save();
      startTheorem(k, "list");
      return { n: pState.queue.length, all: qs.length, notAC: pState.queue.filter(x => statusOf(x.id || x) !== "AC").length };
    });
    assert.ok(r.all >= 20);
    assert.strictEqual(r.n, 10, "1回の問題数が10問でない");
    assert.strictEqual(r.notAC, Math.min(10, r.all - 12), "まだ AC でない問題が先に出ない");
    await p.done();
  });
};
