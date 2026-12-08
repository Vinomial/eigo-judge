// 画面のテスト:ミッションの「やる」でそのモードへ飛ぶ,解く速さ(判定の横・記録の分析・時間がかかった問題の解き直し).tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("ミッションの「やる」:つづり入力のミッションならつづり入力が始まり,早解きはいろいろな練習の早解きへ飛ぶ.どのボタンでも移れる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      runAct("spell", "missions"); out.spell = view === "list" && pState && pState.dom === "spell";
      pState = null; runAct("modes:#md-speed", "missions"); out.speed = view === "modes" && document.getElementById("md-speed").classList.contains("jumpflash");
      pState = null; runAct("auto:grammar", "missions"); out.gram = pState && pState.dom === "grammar";
      pState = null; runAct("thm", "missions"); out.thm = pState && pState.dom === "grammar";
      pState = null; runAct("play:.stampcard", "missions"); out.stamp = view === "play" && document.querySelector(".stampcard").classList.contains("jumpflash");
      // ミッションの画面の「やる」をすべて押して移れるか(デイリー・ウィークリー・通常)
      pState = null; go("missions");
      const n = document.querySelectorAll(".msgo").length, bad = [];
      for (let i = 0; i < n; i++) {
        closeNotices(); pState = null; go("missions");
        const b = document.querySelectorAll(".msgo")[i], k = b.dataset.act;
        b.click();
        if (view === "missions" && !pState) bad.push(k);
      }
      out.n = n; out.bad = bad;
      out.spellMs = MS_DAILY.find(m => m.id === "d_spell5").go;
      return out;
    });
    assert.ok(r.spell, "つづり入力が始まらない");
    assert.ok(r.speed, "早解きへ飛ばない");
    assert.ok(r.gram && r.thm, "文法・定理が始まらない");
    assert.ok(r.stamp, "ログインスタンプへ飛ばない");
    assert.strictEqual(r.spellMs, "spell");
    assert.ok(r.n >= 10, `「やる」のボタンが少ない(${r.n})`);
    assert.deepStrictEqual(r.bad, [], "押しても移らない「やる」がある");
    await p.done();
  });
  T.test("解く速さ:練習で解くと時間を att に残して判定の横に出し,記録の分析で分野ごとに即答・考えた・時間がかかったを数え,時間がかかった AC を解き直せる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const q = GRAM[0];
      startSolve("grammar", q.id, [q.id], "テスト", "list");
      pState.st.t0 = rtNow() - 3000; // 3秒かけて解いたことにする
      document.querySelectorAll(".choice")[pState.st.order.indexOf(q.a)].click();
      const last = S.att[S.att.length - 1];
      const tag = (document.querySelector("#verdict .rtag") || {}).textContent || "";
      // 「わからない」は残さない
      const q2 = GRAM[1]; startSolve("grammar", q2.id, [q2.id], "テスト", "list");
      document.querySelector('.choice[data-i="-1"]').click();
      const idk = S.att[S.att.length - 1].length;
      // 時間がかかった AC を作る(単語 15 秒)
      const now = Date.now();
      WORDS.slice(0, 3).forEach((w, i) => record(w.id, true, now - 5000 + i, 15000));
      record(WORDS[3].id, true, now - 4000, 2000);
      save(); recTab = "est"; go("record");
      const sec = document.getElementById("rt"), text = sec ? sec.textContent : "";
      document.getElementById("rt-slow").click();
      return { last, tag, idk, text, slow: pState && pState.queue ? pState.queue.map(u => u.id) : [] };
    });
    assert.strictEqual(r.last.length, 4, "att にかかった時間が残らない");
    assert.ok(r.last[3] >= 2900 && r.last[3] <= 3500, `時間が違う(${r.last[3]})`);
    assert.match(r.tag, /秒 · 即答/);
    assert.strictEqual(r.idk, 3, "「わからない」の時間まで残した");
    assert.match(r.text, /単語/); assert.match(r.text, /時間がかかった 3/);
    assert.deepStrictEqual(r.slow.slice().sort(), r.slow.slice().sort().filter(id => /^w|^v_/.test(id)));
    assert.strictEqual(r.slow.length, 3, "時間がかかった AC を解き直せない");
    assert.ok(!(await overflowX(p)));
    // 同期で送るときの圧縮でも,かかった時間が戻る(古い版の記録には4つ目がない)
    const z = await p.evaluate(async () => {
      if (!window.Sync || !Sync._pack) return true;
      const plain = JSON.stringify({ ver: 2, att: [["g5", 1000, 1], ["w1", 2000, 0, 3200], ["g5", 3000, 1, 400]] });
      const old = JSON.stringify({ ver: 2, att: [["g5", 1000, 1], ["w1", 2000, 0]] });
      return await Sync._unpack(await Sync._pack(plain)) === plain && await Sync._unpack(await Sync._pack(old)) === old;
    });
    assert.ok(z, "圧縮して戻すと,かかった時間が消える");
    await p.done();
  });
};
