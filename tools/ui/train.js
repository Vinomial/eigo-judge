// 画面のテスト:弱点の特訓・すべての機能・ホームの区切りと目次.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

// 今の問題を正解(ok = true)か不正解で答える
const answer = (p, ok) => p.evaluate(ok => {
  const it = pState.item, st = pState.st;
  const right = i => (it.dom === "word" ? wordRight(it, st, i) : i === it.q.a);
  [...document.querySelectorAll("#qcard .choice")].find(b => +b.dataset.i >= 0 && right(+b.dataset.i) === ok).click();
}, ok);

module.exports = T => {
  T.test("特訓:苦手なマスを混ぜて出し,間違えた問題は3問あとにもう一度.終わるとマスごとの正答率の変化を出す", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const t0 = Date.now() - DAY;
      GRAM.filter(q => q.t === "T1").slice(0, 4).forEach((q, i) => record(q.id, false, t0 + i));
      GRAM.filter(q => q.t === "T2").slice(0, 4).forEach((q, i) => record(q.id, i === 0, t0 + 10 + i));
      GRAM.filter(q => q.t === "T3").slice(0, 4).forEach((q, i) => record(q.id, true, t0 + 20 + i));
      save();
      const weak = wmWeakest();
      S.prefs.tkn = 10; go("weakmap");
      document.querySelector("#tk-auto").click();
      const q = pState.queue.map(u => u.id);
      return { weak, n: q.length, mix: q.slice(0, 2).map(id => GRAM_BY.get(id).t), first: statusOf(q[0]) };
    });
    assert.deepStrictEqual(r.weak, ["t:T1", "t:T2"], "得意なマス(T3)を選んだか,苦手な順でない");
    assert.strictEqual(r.n, 10);
    assert.deepStrictEqual(r.mix, ["T1", "T2"], "マスを交互に混ぜていない");
    assert.strictEqual(r.first, "WA");
    // 1問目を間違えると,3問あとに同じ問題がもう一度並ぶ
    const id0 = await p.evaluate(() => pState.id);
    await answer(p, false);
    assert.deepStrictEqual(await p.evaluate(() => ({ len: pState.queue.length, at: pState.queue[4] })), { len: 11, at: { dom: "grammar", id: id0, retry: true } });
    for (let i = 0; i < 3; i++) { await p.click("#next-btn"); await answer(p, true); }
    await p.click("#next-btn");
    assert.match(await p.textContent(".retry"), /もう一度/, "もう一度の印が出ない");
    await answer(p, true);
    assert.strictEqual(await p.evaluate(() => pState.queue.length), 11, "もう一度の問題をさらに並べた");
    await p.click("#list-btn"); // 途中でやめても結果の画面へ
    const res = await p.evaluate(() => ({ view, rows: document.querySelectorAll(".tkrowr").length, txt: $("#main").textContent }));
    assert.strictEqual(res.view, "train");
    assert.strictEqual(res.rows, 2);
    assert.match(res.txt, /4 \/ 5 問 AC/); assert.match(res.txt, /1 問を,もう一度で正解/);
    assert.ok(!(await overflowX(p)), "特訓の結果が横にはみ出した");
    await p.click("#tk-again");
    assert.ok(await p.evaluate(() => pState && pState.train && pState.train.keys.join() === "t:T1,t:T2"), "同じマスでもう一度特訓できない");
    await p.done();
  });

  T.test("すべての機能:全部の項目から画面へ移れ,検索で絞れる.ホームから開ける", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { record(WORDS[0].id, false); save(); render(); }); // 苦手な単語があるように
    await p.evaluate(() => go("home"));
    await p.click('#main [data-go="features"]');
    assert.strictEqual(await p.evaluate(() => view), "features");
    assert.ok(!(await overflowX(p)), "すべての機能が横にはみ出した");
    const n = await p.evaluate(() => document.querySelectorAll(".ftrow").length);
    assert.strictEqual(n, await p.evaluate(() => FEATURES.reduce((s, g) => s + g.items.length, 0)));
    // 1つずつ押して,エラーなく移れるか
    for (let i = 0; i < n; i++) {
      const moved = await p.evaluate(i => {
        closeNotices(); pState = null; go("features");
        const b = document.querySelectorAll(".ftrow")[i], name = b.querySelector("b").textContent;
        b.click();
        return { name, view, ok: view !== "features" || !!document.getElementById("ntp") || !!pState };
      }, i);
      assert.ok(moved.ok, `「${moved.name}」を押しても移らない`);
    }
    await p.evaluate(() => { closeNotices(); pState = null; go("features"); });
    await p.fill("#ft-q", "ガチャ");
    const names = await p.evaluate(() => [...document.querySelectorAll(".ftrow b")].map(b => b.textContent));
    assert.ok(names.includes("ガチャ") && names.length < 5, JSON.stringify(names));
    await p.fill("#ft-q", "zzzz");
    assert.match(await p.textContent("#ft-list"), /当てはまる機能はありません/);
    await p.done();
  });

  T.test("ホーム:勉強の区切り(学ぶ・苦手をなくす・力を試す・成績)だけを上から並べ,ゲームの部分はあそぶのタブにまとめる.下のタブは入口のタブを光らせる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => ({ secs: [...document.querySelectorAll(".hsec")].map(s => s.id), game: [".launch", ".hbanners", ".petcard", ".petinv", ".stampcard", ".mscard"].filter(q => document.querySelector(q)), link: !!document.querySelector('.playlink[data-go="play"]') }));
    assert.deepStrictEqual(r.secs, ["hs-learn", "hs-weak", "hs-test", "hs-score"]);
    assert.deepStrictEqual(r.game, [], "ホームにゲームの部分が残っている");
    assert.ok(r.link, "ホームにあそぶへの入口がない");
    assert.ok(!(await overflowX(p)), "ホームが横にはみ出した");
    await p.click('.playlink');
    const g = await p.evaluate(() => ({ view, secs: [...document.querySelectorAll(".hsec")].map(s => s.id), launch: !!document.querySelector(".launch"), pet: !!document.querySelector(".petcard, .petinv") }));
    assert.deepStrictEqual(g, { view: "play", secs: ["hs-today", "hs-fun"], launch: true, pet: true });
    assert.ok(!(await overflowX(p)), "あそぶが横にはみ出した");
    await p.evaluate(() => go("gacha"));
    assert.ok(await p.evaluate(() => document.querySelector('#nav [data-v="play"]').classList.contains("parent")), "ガチャの画面であそぶのタブが光らない");
    await p.evaluate(() => go("drill"));
    assert.ok(await p.evaluate(() => document.querySelector('#nav [data-v="home"]').classList.contains("parent")), "解き直しの画面でホームのタブが光らない");
    await p.evaluate(() => go("rank"));
    assert.ok(await p.evaluate(() => document.querySelector('#nav [data-v="contest"]').classList.contains("parent")));
    await p.done();
  });
};
