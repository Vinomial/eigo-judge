// 画面のテスト:解く速さで変わる復習の間隔,単語の発音,選んだ誤答の傾向,推定 TOEIC スコアのモデル.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("復習の間隔:即答の AC は大きく延び,時間がかかった AC はあまり延びない.判定の横に「次の復習は ◯ 日後」", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const [a, b, c] = WORDS.slice(0, 3).map(w => w.id);
      [a, b, c].forEach(id => { S.srs[id] = { box: 1, due: 0 }; });
      updateSrs(a, true, 0); updateSrs(b, true, 1); updateSrs(c, true, 2);
      const box = [a, b, c].map(id => S.srs[id].box);
      // 初めての問題は,即答でも1段だけ(当てずっぽうで大きく延ばさない)
      const d = WORDS[3].id; delete S.srs[d]; updateSrs(d, true, 0);
      // 時間がかかった AC でも,最初の1段には上がる
      const e = WORDS[4].id; delete S.srs[e]; updateSrs(e, true, 2);
      // 練習の判定の横
      const q = GRAM[2]; delete S.srs[q.id];
      startSolve("grammar", q.id, [q.id], "テスト", "list");
      pState.st.t0 = rtNow() - 2000;
      document.querySelectorAll(".choice")[pState.st.order.indexOf(q.a)].click();
      return { box, d: S.srs[d].box, e: S.srs[e].box, note: (document.querySelector(".srsnote") || {}).textContent || "" };
    });
    assert.deepStrictEqual(r.box, [3, 2, 1], "解く速さで間隔が変わらない");
    assert.strictEqual(r.d, 1); assert.strictEqual(r.e, 1);
    assert.match(r.note, /次の復習は 1 日後/);
    await p.done();
  });

  T.test("単語の発音:「判定のあとに発音」を入れると判定のあとに単語を読み上げ,解説の例文も聞ける", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const said = [];
      window.speechSynthesis.speak = u => said.push(u.text);
      const w = WORDS.find(x => !rootOf(x)) || WORDS[0];
      startSolve("word", w.id, [w.id], "テスト", "list");
      const box = document.getElementById("say-auto");
      if (!box) return { box: false };
      box.click(); said.length = 0;
      document.querySelectorAll(".choice")[0].click();
      const ex = document.querySelector('.exsay [data-say]');
      const exText = ex ? ex.dataset.say : "";
      if (ex) ex.click();
      return { box: true, pref: S.prefs.say, said, w: w.w, ex: w.ex, exText };
    });
    assert.ok(r.box, "「判定のあとに発音」がない");
    assert.strictEqual(r.pref, true);
    assert.strictEqual(r.said[0], r.w, "判定のあとに単語を読み上げない");
    assert.strictEqual(r.exText, r.ex, "解説に例文の読み上げがない");
    assert.strictEqual(r.said[1], r.ex);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("選んだ誤答の傾向:WA で選んだ選択肢から型を分けて残し,判定の下に出し,弱点の地図で数えて型ごとに解き直せる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      out.cls = [missGram("decision", "decide"), missGram("has been completed", "completed"), missGram("although", "despite"), missGram("who", "which"), missGram("is", "are"), missGram("reserve", "cancel")];
      // 文法:語形の取り違えになる誤答を選ぶ
      let hit = null;
      for (const q of GRAM) { const i = q.c.findIndex((c, k) => k !== q.a && missGram(q.c[q.a], c) === "form"); if (i >= 0) { hit = [q, i]; break; } }
      const [q, i] = hit;
      startSolve("grammar", q.id, [q.id], "テスト", "list");
      document.querySelectorAll(".choice")[pState.st.order.indexOf(i)].click();
      out.gk = (S.miss[q.id] || {}).k;
      out.note = (document.querySelector(".missnote") || {}).textContent || "";
      // 「わからない」は型を残さない
      const q2 = GRAM.find(x => x !== q);
      startSolve("grammar", q2.id, [q2.id], "テスト", "list");
      document.querySelector('.choice[data-i="-1"]').click();
      out.idk = !!S.miss[q2.id];
      // 単語:取り違えやすい語の組にある語を選ぶ
      const w = WORDS.find(x => confusables(x).length);
      startSolve("word", w.id, [w.id], "テスト", "list");
      const c = confusables(w)[0];
      pState.st.rev = true; pState.st.choices = [w.id, c.id, ...pState.st.choices.filter(id => id !== w.id && id !== c.id)].slice(0, 4);
      const st = pState.st; st.sel = 1;
      judgeSingle({ dom: "word", q: w }, st);
      out.wk = (S.miss[w.id] || {}).k;
      save(); go("weakmap");
      const sec = document.getElementById("missmap");
      out.map = sec ? sec.textContent : "";
      const b = sec && sec.querySelector('[data-missgo="form"]');
      if (b) b.click();
      out.queue = pState && pState.queue ? pState.queue.map(u => u.id) : [];
      out.qid = q.id;
      return out;
    });
    assert.deepStrictEqual(r.cls, ["form", "verb", "conn", "pron", "verb", "vocab"]);
    assert.strictEqual(r.gk, "form");
    assert.ok(r.note.includes("語形(品詞)の取り違え"), r.note);
    assert.ok(!r.idk, "「わからない」まで型を残した");
    assert.strictEqual(r.wk, "conf");
    assert.match(r.map, /選んだ誤答の傾向/); assert.match(r.map, /取り違えやすい語/);
    assert.deepStrictEqual(r.queue, [r.qid], "型ごとに解き直せない");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("推定 TOEIC スコア:レートが上がるほど点数も上がり,練習だけでも出る.L と R を記録すると合わせ直し,内訳を出す", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      out.mono = [0, 400, 800, 1200, 1600, 2000, 2400].map(x => Rating.toeic(x));
      out.inv = Rating.toeicInv(550);
      out.none = toeicEst();
      // 練習の最初の解答(実力 1000 くらいの人:難易度 1000 より易しい問題は AC,難しい問題は WA)
      const now = Date.now() - 3 * DAY;
      let i = 0;
      for (const dom of ["word", "grammar"]) {
        const qs = (dom === "word" ? WORDS : GRAM).filter(q => toeicOK(q)).slice(0, 80);
        qs.forEach(q => record(q.id, q.d0 < 1000, now + i++ * 1000));
      }
      save();
      const e = toeicEst();
      out.est = e && { score: e.score, R: e.R, L: e.L, lo: e.lo, hi: e.hi };
      // 実際の点数(L と R)を入れる
      go("record");
      document.getElementById("sc-l").value = "400";
      document.getElementById("sc-r").value = "300";
      document.getElementById("sc-add").click();
      out.saved = S.scores[S.scores.length - 1];
      const e2 = toeicEst();
      out.cal = { score: e2.score, R: e2.R, L: e2.L, gap: e2.cal.gap, n: e2.cal.n };
      go("home");
      out.home = (document.querySelector(".tlr") || {}).textContent || "";
      return out;
    });
    for (let k = 1; k < r.mono.length; k++) assert.ok(r.mono[k] >= r.mono[k - 1], "レートが上がっても点数が上がらない");
    assert.ok(r.mono[2] >= 400 && r.mono[2] <= 550, `緑の入り口の点数がおかしい(${r.mono[2]})`);
    assert.ok(r.mono[6] >= 970);
    assert.ok(r.inv >= 800 && r.inv <= 1000, `550点に当たる実力(${r.inv})`);
    assert.strictEqual(r.none, null);
    assert.ok(r.est && r.est.score > 300 && r.est.score < 900, `練習だけの推定(${JSON.stringify(r.est)})`);
    assert.ok(r.est.lo < r.est.score && r.est.score < r.est.hi);
    assert.deepStrictEqual([r.saved.score, r.saved.l, r.saved.r], [700, 400, 300]);
    assert.strictEqual(r.cal.n, 1); assert.strictEqual(r.cal.gap, 100);
    assert.ok(Math.abs(r.cal.R - 300) <= 10, `R が実際の点数に合わない(${r.cal.R})`);
    assert.ok(Math.abs(r.cal.score - 700) <= 20, `合計が実際の点数に合わない(${r.cal.score})`);
    // 本番がないとホームにレートの帯が出ないことがあるので,記録の画面で内訳を確かめる
    await p.evaluate(() => go("record"));
    const t = await p.evaluate(() => (document.querySelector(".tlr") || {}).textContent || "");
    assert.match(t, /リーディング/); assert.match(t, /リスニング/); assert.match(t, /L と R の差/);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });
};
