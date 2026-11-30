// 画面のテスト:ブックマークとメモ・問題の報告・長文の辞書・週間コンテストとランキング・イベント・ショップの絞り込み.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

// ログインしている状態をまねる(Firestore には通信しない.送った中身を window.SENT に集める)
const fakeLogin = (p, lists = {}) => p.evaluate(lists => {
  window.SENT = { report: [], weekly: [], rank: [], del: [] };
  const st = Sync.state();
  Sync.state = () => Object.assign({}, st, { user: { uid: "me" } });
  Sync.uid = () => "me";
  Sync.report = async r => { window.SENT.report.push(r); };
  Sync.weeklySubmit = async (wk, e) => { window.SENT.weekly.push([wk, e]); return true; };
  Sync.weeklyDelete = async wk => { window.SENT.del.push(wk); };
  Sync.weeklyList = async () => lists.weekly || [];
  Sync.rankSubmit = async d => { window.SENT.rank.push(d); return true; };
  Sync.rankDelete = async () => { window.SENT.del.push("rank"); };
  Sync.rankList = async () => lists.rank || [];
}, lists);
const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = T => {
  T.test("ブックマークとメモ:解説の下から付けられ,解き直しの画面に並び,続けて解ける.メモは保存される", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { startSolve("grammar", GRAM[0].id, [GRAM[0].id, GRAM[1].id], "", "list"); });
    await p.click("#qcard .choice.idk");
    await p.click(`[data-mark="${await p.evaluate(() => GRAM[0].id)}"]`);
    await p.click("[data-memo]");
    await p.fill("#memo-in", "a と an の区別");
    await p.click("#memo-save");
    const r = await p.evaluate(() => ({ m: S.marks[GRAM[0].id], memo: !!document.querySelector(".markbar .memo"), on: document.querySelector(".mbtn.on") != null }));
    assert.strictEqual(r.m.on, 1); assert.strictEqual(r.m.memo, "a と an の区別");
    assert.ok(r.memo && r.on, "解説の下にブックマークとメモが出ない");
    const d = await p.evaluate(() => { pState = null; go("drill"); return { rows: document.querySelectorAll(".mkrow").length, memo: document.querySelector(".mkrow .memo").textContent }; });
    assert.strictEqual(d.rows, 1); assert.match(d.memo, /a と an/);
    assert.ok(!(await overflowX(p)), "解き直しの画面が横にはみ出した");
    await p.click("#marks-go");
    assert.strictEqual(await p.evaluate(() => pState && pState.label), "ブックマーク");
    // 外すと t を残して on が 0 になる(同期で他の端末に伝える)
    const off = await p.evaluate(() => { setMark(GRAM[0].id, { on: 0 }); return [S.marks[GRAM[0].id].on, !!S.marks[GRAM[0].id].t, markedIds().length]; });
    assert.deepStrictEqual(off, [0, true, 1], "外したあともメモは残る");
    await p.done();
  });

  T.test("問題の報告:ログインしていなければ送れない.ログインしていれば理由と文を送り,報告済みになる", async () => {
    const p = await open();
    const id = await p.evaluate(() => { startSolve("grammar", GRAM[2].id, [GRAM[2].id], "", "list"); return GRAM[2].id; });
    await p.click("#qcard .choice.idk");
    await p.click(`[data-report="${id}"]`);
    assert.ok(await p.evaluate(() => document.querySelector("#rpt-send").disabled), "ログインしていないのに送れる");
    await p.click("#rpt-close");
    await fakeLogin(p);
    await p.click(`[data-report="${id}"]`);
    await p.check('input[name=rwhy][value="answer"]');
    await p.fill("#rpt-text", "B も正解では");
    await p.click("#rpt-send");
    await sleep(100);
    const r = await p.evaluate(() => ({ sent: window.SENT.report, closed: !document.getElementById("rpt"), label: document.querySelector(`[data-report]`).textContent }));
    assert.strictEqual(r.sent.length, 1);
    assert.strictEqual(r.sent[0].id, id); assert.strictEqual(r.sent[0].why, "answer"); assert.strictEqual(r.sent[0].text, "B も正解では");
    assert.ok(r.sent[0].ver > 0, "アプリの版を送っていない");
    assert.ok(r.closed); assert.match(r.label, /報告済み/);
    await p.done();
  });

  T.test("長文の辞書:単語を押すと意味が出る.解答中に調べると,答えが合っていても全問 WA になり,調べた単語は復習に回る", async () => {
    const p = await open({ width: 375 });
    const pid = await p.evaluate(() => { const ps = READING.find(p => !p.part6 && passageWords(p).length > 3); startSolve("reading", ps.id, [ps.id], "", "list"); return ps.id; });
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".passage .lw").length), 0, "調べる前から単語が押せる");
    await p.click("#dict-btn"); // 確認は自動で「OK」
    const n = await p.evaluate(() => document.querySelectorAll(".passage .lw").length);
    assert.ok(n > 3, "単語が押せるようにならない");
    await p.click(".passage .lw");
    const pop = await p.evaluate(() => ({ shown: !!document.getElementById("wpop"), id: [...pState.looked][0] }));
    assert.ok(pop.shown, "意味が出ない");
    assert.ok(!(await overflowX(p)), "意味の表示で横にはみ出した");
    // 全問正解を選んで提出する
    await p.evaluate(() => { pState.passage.qs.forEach((q, k) => { pState.sts[k].sel = q.a; }); });
    await p.evaluate(() => { document.querySelector(".wpx").click(); renderSolveReading(); });
    await p.click("#submit-btn");
    const r = await p.evaluate(pid => ({ st: PASS_BY.get(pid).qs.map(q => statusOf(q.id)), srs: !!S.srs[[...pState.looked][0]], note: document.querySelector("#rsum").textContent, lw: document.querySelectorAll(".passage .lw").length }), pid);
    assert.ok(r.st.every(x => x === "WA"), "調べたのに AC になった");
    assert.ok(r.srs, "調べた単語が復習に回らない");
    assert.match(r.note, /全問 WA/);
    assert.ok(r.lw > 0, "判定後に単語が押せない");
    // 次の長文では,調べる設定は元に戻る
    await p.evaluate(() => { const q = READING.find(x => x.id !== pState.passage.id && !x.part6); pState.queue = null; pState.id = q.id; pState.dom = "reading"; setupItem(); render(); });
    assert.strictEqual(await p.evaluate(() => [pState.dict, document.querySelectorAll(".passage .lw").length].join()), "false,0");
    await p.done();
  });

  T.test("週間コンテスト:週ごとに全員同じ問題(単語4・文法4・長文1題).1週に1回だけ,レートは動かない.結果に順位表への入口", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const a = weeklySet("2026-11-30").map(x => x.q.id), b = weeklySet("2026-11-30").map(x => x.q.id), c = weeklySet("2026-12-07").map(x => x.q.id);
      go("contest"); startContest("weekly");
      const doms = cState.items.map(x => x.dom);
      cState.sts.forEach((s, i) => { s.sel = cState.items[i].dom === "word" ? null : 0; });
      finishContest(); renderContest();
      const rec = S.contests[0];
      const res = { same: a.join() === b.join(), diff: a.join() !== c.join(), uniq: new Set(a).size === a.length, w: doms.filter(d => d === "word").length, g: doms.filter(d => d === "grammar").length, rd: doms.filter(d => d === "reading").length,
        kind: rec.kind, wk: rec.wk === weekKey(), sec: rec.sec >= 0 && rec.sec <= 720, all: ratingOf("all"), word: ratingOf("word"), perf: rec.perf.weekly != null, box: !!document.querySelector(".wkres") };
      cState = null; startContest("weekly");
      res.again = S.contests.length; res.view = view;
      return res;
    });
    assert.ok(r.same && r.diff && r.uniq, "週の問題が日付から決まらない");
    assert.deepStrictEqual([r.w, r.g], [4, 4]); assert.ok(r.rd >= 3);
    assert.strictEqual(r.kind, "weekly"); assert.ok(r.wk && r.sec && r.perf && r.box);
    assert.strictEqual(r.all, null, "総合レートが動いた"); assert.strictEqual(r.word, null, "単語レートが動いた");
    assert.strictEqual(r.again, 1, "同じ週に2回参加できた"); assert.strictEqual(r.view, "rank");
    assert.ok(!(await overflowX(p)), "ランキングの画面が横にはみ出した");
    await p.done();
  });

  T.test("ランキング:ニックネームを付けて出すと,週間コンテストの結果とレートを送る(1回だけ).外すとサーバーから消す", async () => {
    const p = await open();
    await fakeLogin(p, { weekly: [{ me: false, nick: "はなこ", ac: 9, n: 11, sec: 400, perf: 1300, t: 1 }, { me: true, nick: "たろう", ac: 7, n: 11, sec: 500, perf: 1000, t: 2 }], rank: [{ me: false, nick: "はなこ", all: 1200, word: null, grammar: 900, reading: null, n: 3 }] });
    await p.evaluate(() => { go("contest"); startContest("all"); cState.sts.forEach(s => { s.sel = 0; }); finishContest(); cState = null; startContest("weekly"); cState.sts.forEach(s => { s.sel = 0; }); finishContest(); cState = null; go("rank"); });
    await p.fill("#nick-in", "た<ろ>う");
    await p.check("#nick-on");
    await p.click("#nick-save");
    await sleep(200);
    let r = await p.evaluate(() => ({ prof: S.profile, wk: window.SENT.weekly.length, wkNick: window.SENT.weekly[0] && window.SENT.weekly[0][1].nick, rank: window.SENT.rank.length, all: window.SENT.rank[0] && window.SENT.rank[0].all, rows: document.querySelectorAll(".rktable tbody tr").length, me: !!document.querySelector(".rktable tr.me") }));
    assert.strictEqual(r.prof.nick, "たろう", "名前の記号を取り除かない"); assert.strictEqual(r.prof.on, 1);
    assert.strictEqual(r.wk, 1); assert.strictEqual(r.wkNick, "たろう");
    assert.strictEqual(r.rank, 1); assert.ok(r.all != null);
    assert.strictEqual(r.rows, 2, "今週の順位表が出ない"); assert.ok(r.me);
    // 同期のたびに呼ばれても,変わっていなければ送らない
    await p.evaluate(() => App.social()); await sleep(100);
    assert.deepStrictEqual(await p.evaluate(() => [window.SENT.weekly.length, window.SENT.rank.length]), [1, 1], "同じ内容をもう一度送った");
    await p.click('[data-rk="rate"]'); await sleep(100);
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll(".rktable tbody tr").length), 1, "レートのランキングが出ない");
    await p.uncheck("#nick-on");
    await p.click("#nick-save"); await sleep(100);
    assert.ok(await p.evaluate(() => window.SENT.del.includes("rank") && window.SENT.del.length === 2), "出さないにしたのにサーバーから消さない");
    await p.done();
  });

  T.test("イベント:週ごとに順に回る.分野の AC でポイントがたまり,節目でコインとイベントだけの品がもらえる.テーマはその週だけ買える", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const wk = weekKey(), ev = eventOf(wk), seq = [0, 1, 2, 3, 4, 5].map(i => eventOf(weekKey(Date.now() + i * 7 * DAY)).id);
      const first = eventOf("2026-11-30").id;
      // その週の分野の問題を 60 問 AC(初めての AC なので 2pt ずつ.長文は 3pt)
      const pool = { word: WORDS, grammar: GRAM, reading: READING.flatMap(p => p.qs), root: ROOTQ, all: WORDS }[ev.id];
      const t0 = Date.now();
      pool.slice(0, 60).forEach((q, i) => record(q.id, true, t0 + i));
      record(pool[0].id, true, t0 + 100); // 同じ日の同じ問題は数えない
      save();
      const pt = evPointsNow(), stk = EV_ALL.find(x => x.ev === ev.id && x.id.startsWith("stk:")), pet = EV_ALL.find(x => x.ev === ev.id && x.id.startsWith("pet:"));
      const coin = coinParts().find(x => x.name === "イベントのごほうび");
      const th = EV_ALL.find(x => x.evshop === ev.id), other = EV_ALL.find(x => x.evshop && x.evshop !== ev.id);
      go("home");
      const home = !!document.querySelector(".evcard");
      go("event");
      return { seq, first, pt, ownsStk: ownsItem(stk.id), ownsPet: ownsItem(pet.id), buyable: buyItem(pet.id) === undefined && !ownsItem(pet.id), coin: coin.sum, sale: onSale(th), otherSale: onSale(other),
        home, steps: document.querySelectorAll(".evstep").length, got: document.querySelectorAll(".evstep.got").length, evg: bannerPool().filter(x => x.evg).every(x => x.evg === ev.id) && bannerPool().some(x => x.evg === ev.id) };
    });
    assert.strictEqual(r.first, "word", "最初のイベントが単語ウィークでない");
    assert.strictEqual(new Set(r.seq.slice(0, 5)).size, 5, "5週で5つのイベントが回らない"); assert.strictEqual(r.seq[0], r.seq[5]);
    assert.ok(r.pt >= 120 && r.pt <= 180, `ポイントが ${r.pt}`);
    assert.ok(r.ownsStk, "50 pt のステッカーがもらえない"); assert.ok(!r.ownsPet, "360 pt の相棒がもらえてしまった"); assert.ok(r.buyable);
    assert.ok(r.coin >= 80, "節目のコインがない");
    assert.ok(r.sale && !r.otherSale, "イベントのテーマがその週だけ並ばない");
    assert.ok(r.home, "ホームにイベントが出ない");
    assert.strictEqual(r.steps, 7); assert.ok(r.got >= 3);
    assert.ok(r.evg, "イベントのガチャの品がその週だけ出ない");
    assert.ok(!(await overflowX(p)), "イベントの画面が横にはみ出した");
    await p.done();
  });

  T.test("ショップ:持っていない品・持っている品で絞り込める(設定は覚える)", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      S.owned = { floss: 1 }; shopTab = "theme"; go("shop");
      const all = document.querySelectorAll(".items .item").length;
      document.querySelector('[data-ownf="own"]').click();
      const own = [...document.querySelectorAll(".items .item")].map(x => x.dataset.item);
      document.querySelector('[data-ownf="no"]').click();
      const no = [...document.querySelectorAll(".items .item")].map(x => x.dataset.item);
      return { all, own, no, ownsAll: own.every(id => ownsItem(id)), noneOwned: no.every(id => !ownsItem(id)), pref: S.prefs.shopF };
    });
    assert.ok(r.own.includes("floss") && r.ownsAll, "持っている品で絞れない");
    assert.ok(!r.no.includes("floss") && r.noneOwned, "持っていない品で絞れない");
    assert.strictEqual(r.own.length + r.no.length, r.all);
    assert.strictEqual(r.pref, "no");
    await p.done();
  });
};
