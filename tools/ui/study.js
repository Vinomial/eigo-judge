// 画面のテスト:問題の上の ☆(解く前・本番の途中・自動で次へ進んだあと),間違えた理由,長文で調べた単語の復習,ゲームの機能の段階的な解放.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX, textOverlaps } = require("./helpers");

module.exports = T => {
  T.test("ブックマーク:問題の上の ☆ は解く前でも押せ,自動で次へ進んだあとは「前の問題」を,本番の途中でも付けられる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const ids = GRAM.slice(0, 3).map(q => q.id);
      startSolve("grammar", ids[0], ids, "テスト", "list");
      document.querySelector("#qcard .qmark").click(); // 解く前に ☆
      const before = marked(ids[0]) && document.querySelector("#qcard .qmark").classList.contains("on");
      // AC なら自動で次へ:前の問題の ☆ が次の問題の上に出る
      S.prefs.autoNext = true;
      const q = pState.item.q; document.querySelectorAll(".choice")[pState.st.order.indexOf(q.a)].click();
      clearTimeout(autoT); nextSolve(true);
      const prev = document.querySelector(".prevmark .qmark");
      const prevId = prev && prev.dataset.mark, wasOn = prev.classList.contains("on");
      prev.click(); // もう一度押すと外れる(1問目は解く前に付けてある)
      const off = !marked(ids[0]) && !document.querySelector(".prevmark .qmark").classList.contains("on");
      return { before, prevOk: prevId === ids[0] && wasOn && off, shown: !!document.querySelector(".prevmark") };
    });
    assert.ok(r.before, "解く前に ☆ を押せない");
    assert.ok(r.shown && r.prevOk, "自動で次へ進んだあとに前の問題を ☆ できない");
    // 本番の途中
    const c = await p.evaluate(() => {
      S.prefs.autoNext = false; pState = null; startContest("grammar");
      const id = cState.items[0].q.id; document.querySelector("#qcard .qmark").click();
      return { id, on: marked(id) };
    });
    assert.ok(c.on, "本番の途中で ☆ を付けられない");
    await p.done();
  });
  T.test("間違えた理由:WA のあとに一押しで残り,もう一度で取り消し.弱点の地図で数え,理由ごとに解き直せる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const ids = GRAM.slice(0, 2).map(q => q.id);
      startSolve("grammar", ids[0], ids, "テスト", "list");
      const q = pState.item.q, wrong = pState.st.order.find(i => i !== q.a);
      document.querySelectorAll(".choice")[pState.st.order.indexOf(wrong)].click();
      const bar = !!document.querySelector(".whybar");
      document.querySelector('[data-why$="|gram"]').click();
      const a = whyOf(q.id), pressed = document.querySelector('[data-why$="|gram"]').getAttribute("aria-pressed");
      document.querySelector('[data-why$="|gram"]').click();
      const b = whyOf(q.id);
      document.querySelector('[data-why$="|vocab"]').click();
      // AC のときは出ない
      nextSolve(); const q2 = pState.item.q; document.querySelectorAll(".choice")[pState.st.order.indexOf(q2.a)].click();
      const acBar = !!document.querySelector(".whybar");
      backToList(); go("trend");
      const map = document.getElementById("whymap").textContent;
      document.querySelector('[data-whygo="vocab"]').click();
      return { bar, a, pressed, b, acBar, map, label: pState && pState.label, id: pState && pState.id, qid: q.id };
    });
    assert.ok(r.bar, "WA のあとに理由の帯が出ない");
    assert.deepStrictEqual([r.a, r.pressed, r.b], ["gram", "true", ""]);
    assert.ok(!r.acBar, "AC のときに理由の帯が出た");
    assert.match(r.map, /知らない単語/);
    assert.match(r.label, /知らない単語/); assert.strictEqual(r.id, r.qid);
    await p.done();
  });
  T.test("長文で調べた単語:今日のおすすめに,その語が出る別の長文が入り,解く前に知らせる.その長文で AC すると外れる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      // 単語を2つ以上の長文で含むものを探す
      const w = WORDS.find(x => READING.filter(p => passageWords(p).some(y => y.id === x.id)).length >= 2);
      const ps = READING.filter(p => passageWords(p).some(y => y.id === w.id));
      startSolve("reading", ps[0].id, null, "", "list");
      pState.dict = true; wordPopup(w.id); closeWordPopup(); backToList();
      const pend = lookedPending().map(x => x.id), m = menuQueue(), rd = m.q.find(u => u.dom === "reading");
      const target = rd && PASS_BY.get(rd.id), has = target && passageWords(target).some(y => y.id === w.id);
      startQueue([rd], "reading", rd.id, "今日のおすすめ", "home");
      const note = document.querySelector(".lookednote") && document.querySelector(".lookednote").textContent;
      // その長文の設問を AC すると,まだの語から外れる
      target.qs.forEach(q => record(q.id, true, Date.now() + 10));
      return { w: w.w, pend, from: ps[0].id, rd: rd && rd.id, has, part: m.parts.look, note, after: lookedPending().map(x => x.id) };
    });
    assert.ok(r.pend.length === 1, "調べた単語が残らない");
    assert.ok(r.rd && r.rd !== r.from && r.has, "調べた語が出る別の長文が選ばれない:" + JSON.stringify(r));
    assert.strictEqual(r.part, 1);
    assert.ok(r.note && r.note.includes(r.w), "解く前の知らせがない");
    assert.deepStrictEqual(r.after, [], "別の長文で AC しても外れない");
    await p.done();
  });
  T.test("はじめてガイド:ゲームの機能に鍵がかかり,ミッション(解く → ガチャ → イベント → ボス → パス)を順に達成すると1つずつ解放し(前より後の行動だけ数える),チケットをもらえる", async () => {
    const p = await open({ width: 375, locked: true });
    const r = await p.evaluate(() => {
      go("play");
      const lockedOf = () => [...document.querySelectorAll(".launch .lbtn.locked")].map(b => b.dataset.go).sort();
      const out = { locked: lockedOf(), guide: !!document.querySelector(".hguide .tutdots"), hdr: !document.getElementById("hdr-gacha"), banners: document.querySelectorAll(".hbanners > *").length };
      go("gacha"); out.blocked = view === "play" && /まだ解放されていません/.test([...document.querySelectorAll(".toast")].map(t => t.textContent).join());
      // 1. 3問解く → ガチャ・ショップが解放,チケット1枚
      const t0 = tickets();
      WORDS.slice(0, 3).forEach((w, i) => record(w.id, true, Date.now() - 100 + i));
      checkBadges();
      out.msg = [...document.querySelectorAll(".toast")].map(t => t.textContent).join();
      out.tk = tickets() - t0;
      go("play"); out.locked1 = lockedOf();
      out.again = (checkBadges(), unlockCheck());
      // 2. ガチャを1回引く(もらったチケットで)→ イベント
      go("gacha"); out.opened = view === "gacha";
      pullGacha(1, false, true); closeGachaFx();
      go("play"); out.locked2 = lockedOf();
      // 3 から 5 を飛ばさずに:イベントのポイントがないとボスは解放しない
      out.lv2 = unlockLevel();
      // 3. ガチャを引いたあとに,今週のイベントの問題を AC → ボスが解放(引く前に解いた分では進まない)
      const evId = [...Q_BY.keys()].find(id => !S.res[id] && eventOf().match(id, { wasWA: false }));
      if (evId) { record(evId, true, Date.now() + 5); out.lv3 = unlockLevel(); } else out.lv3 = 3;
      return out;
    });
    assert.deepStrictEqual(r.locked, ["boss", "evcal", "event", "gacha", "pass", "rank", "shop", "zukan"]);
    assert.ok(r.guide && r.hdr && r.banners === 0, JSON.stringify(r));
    assert.ok(r.blocked, "鍵のかかった画面へ移れてしまう");
    assert.match(r.msg, /ガチャ・ショップ を解放/);
    assert.strictEqual(r.tk, 1, "ミッションのチケットがもらえない");
    assert.deepStrictEqual(r.locked1, ["boss", "evcal", "event", "pass", "rank", "zukan"]);
    assert.strictEqual(r.again, "", "解放の知らせが2回出た");
    assert.ok(r.opened);
    assert.deepStrictEqual(r.locked2, ["boss", "pass", "rank", "zukan"]);
    assert.strictEqual(r.lv2, 2, "先に解いていた分でイベントのミッションが進んだ");
    assert.strictEqual(r.lv3, 3, "ガチャのあとにイベントの問題を AC してもボスが解放されない");
    assert.ok(!(await overflowX(p)));
    assert.deepStrictEqual(await textOverlaps(p), []);
    // たくさん解いている人は全部解放.「すべて今すぐ表示する」でも出る
    assert.strictEqual(await p.evaluate(() => { S.att = WORDS.slice(0, 150).map((w, i) => [w.id, Date.now() - 1000 + i, 1]); return unlockLevel(); }), 5);
    await p.evaluate(() => { S.att = []; S.uses = {}; save(); go("play"); });
    await p.click("#unl-all");
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".launch .lbtn.locked").length), 0);
    await p.done();
  });
  T.test("数学・プログラミングの語と問題文:練習では解けて印が出るが,本番・今日の問題・週間コンテストには出ない.問題一覧の種類別にやさしい文章と問題文がある", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const tw = WORDS.filter(w => w.tag), tp = READING.filter(p => p.tag);
      startSolve("word", "v_integer", ["v_integer"], "", "list");
      const chip = document.querySelector(".wtag") && document.querySelector(".wtag").textContent;
      backToList();
      const tags = new Set([...tw.map(w => w.id), ...tp.flatMap(p => p.qs.map(q => q.id))]);
      let bad = 0;
      for (let i = 0; i < 15; i++) { startContest("all"); bad += cState.items.filter(x => tags.has(x.q.id)).length; cState = null; S.live = null; }
      const daily = dailySet ? dailySet() : [], wk = weeklySet();
      LIST.dom = "reading"; LIST.group = "kind"; go("list");
      const txt = document.getElementById("main").textContent;
      return { nw: tw.length, np: tp.length, chip, bad, daily: daily.filter(u => tags.has(u.id) || (PASS_BY.get(u.id) || {}).tag).length, weekly: wk.filter(x => tags.has(x.id || (x.q && x.q.id))).length, easy: /やさしい一般の文章/.test(txt), stmt: /問題文/.test(txt) };
    });
    assert.ok(r.nw >= 30 && r.np >= 5, JSON.stringify(r));
    assert.strictEqual(r.chip, "数学");
    assert.strictEqual(r.bad, 0, "本番に数学・プログラミングの問題が出た");
    assert.strictEqual(r.daily, 0); assert.strictEqual(r.weekly, 0);
    assert.ok(r.easy && r.stmt, "問題一覧の種類別に新しい種類がない");
    await p.done();
  });
  T.test("ブックマーク:自動で次へ進む前に「☆ ブックマークして止める」,続けて解いた問題は「今回の問題」から,あとからは「最近解いた問題」から ☆ を付けられる", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => {
      S.prefs.autoNext = true; S.prefs.autoMs = 2000; S.prefs.notes = 10; save();
      const ids = GRAM.slice(0, 4).map(q => q.id);
      startSolve("grammar", ids[0], ids, "テスト", "list");
      const q = pState.item.q; document.querySelectorAll(".choice")[pState.st.order.indexOf(q.a)].click();
    });
    assert.ok(await p.isVisible("#auto-hold"), "自動で次へ進む前に止めるボタンが出ない");
    await p.click("#auto-hold");
    await p.waitForTimeout(2000);
    const r = await p.evaluate(() => ({ stay: pState.qi === 0, on: marked(GRAM[0].id) }));
    assert.deepStrictEqual(r, { stay: true, on: true }, "止まらないかブックマークされない");
    // 2問目・3問目を解いてから「今回の問題」で1問目と2問目に ☆
    await p.evaluate(() => { S.prefs.autoNext = false; for (let i = 0; i < 2; i++) { nextSolve(); const q = pState.item.q; document.querySelectorAll(".choice")[pState.st.order.indexOf(q.a)].click(); } });
    await p.click("[data-sesslist]");
    const n = await p.evaluate(() => document.querySelectorAll("#sesspop .mkrow").length);
    assert.strictEqual(n, 3, "今回の問題が3つ並ばない");
    await p.click(`#sesspop .qmark[data-mark="${await p.evaluate(() => GRAM[1].id)}"]`);
    assert.ok(await p.evaluate(() => marked(GRAM[1].id) && document.querySelector(`#sesspop .qmark[data-mark="${GRAM[1].id}"]`).classList.contains("on")));
    await p.click("#sp-close");
    // あとから:ブックマークの画面の「最近解いた問題」
    await p.evaluate(() => { backToList(); S.prefs.mkRecent = true; go("marks"); });
    const id3 = await p.evaluate(() => GRAM[2].id);
    await p.click(`.recentmk .qmark[data-mark="${id3}"]`);
    assert.ok(await p.evaluate(id => marked(id), id3), "最近解いた問題から ☆ を付けられない");
    await p.done();
  });
};
