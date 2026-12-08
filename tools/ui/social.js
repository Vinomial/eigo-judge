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
    await p.click('#marks [data-go="marks"]');
    await p.click("#mk-go");
    assert.strictEqual(await p.evaluate(() => pState && pState.label), "ブックマーク(1 問)");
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
      const pool = { word: WORDS, grammar: GRAM, reading: READING.flatMap(p => p.qs), root: ROOTQ, all: WORDS, spell: WORDS.map(w => ({ id: "sp_" + w.id })), usage: USAGE_Q, review: WORDS, challenge: GRAM.filter(q => q.d0 >= 1200) }[ev.id];
      const t0 = Date.now();
      if (ev.id === "review") pool.slice(0, 60).forEach((q, i) => record(q.id, false, t0 - 5000 + i)); // 復習ウィークは前に間違えた問題だけ
      pool.slice(0, 60).forEach((q, i) => record(q.id, true, t0 + i));
      record(pool[0].id, true, t0 + 100); // 同じ日の同じ問題は数えない
      save();
      const pt = evPointsNow(), stk = EV_ALL.find(x => x.ev === ev.id && x.id.startsWith("stk:")), pet = EV_ALL.find(x => x.ev === ev.id && x.id.startsWith("pet:"));
      const coin = coinParts().find(x => x.name === "イベントのごほうび");
      const th = EV_ALL.find(x => x.evshop === ev.id), other = EV_ALL.find(x => x.evshop && x.evshop !== ev.id);
      go("play");
      const home = !!document.querySelector(".evcard");
      go("event");
      return { seq, first, pt, ownsStk: ownsItem(stk.id), ownsPet: ownsItem(pet.id), buyable: buyItem(pet.id) === undefined && !ownsItem(pet.id), coin: coin.sum, sale: onSale(th), otherSale: onSale(other),
        home, steps: document.querySelectorAll(".evstep").length, got: document.querySelectorAll(".evstep.got").length, evg: bannerPool().filter(x => x.evg).every(x => x.evg === ev.id) && bannerPool().some(x => x.evg === ev.id) };
    });
    assert.strictEqual(r.first, "word", "最初のイベントが単語ウィークでない");
    assert.ok(new Set(r.seq).size >= 5, "週ごとにイベントが替わらない"); // 9種類の順番は tools/ui/event2.js で調べる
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

  T.test("おやつ:おなかはおやつで増え,時間と AC で減る.まんぷくだとあげられず,ぺこぺこのときはなかよしが2倍", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      S.prefs.pet = "pet:cat"; S.earn = { 1: "skill:2000-01-01:stamp:cat:3000" }; save();
      const now = Date.now(), H = 3600000;
      const love0 = petLove().p;
      // 10時間前にパフェ(100)→ 今は 100 − 50 = 50.その間に AC 10問で −10 → 40
      S.uses = { [now - 10 * H]: "treat:parfait" };
      for (let i = 0; i < 10; i++) record(WORDS[i].id, true, now - 5 * H + i);
      const b1 = petBelly(now).now;
      // からっぽのときにあげたパフェは,なかよしが2倍(10 のおまけ)
      const bonus = petBelly(now).bonus;
      // まんぷくならあげられない
      S.uses = { [now - 60000]: "treat:parfait" }; save();
      const full = petBelly().now, before = Object.keys(S.uses).length;
      feedPet("treat:cookie");
      const blocked = Object.keys(S.uses).length === before;
      // 24時間たつとからっぽ.ホームにおなかとおやつのボタンが出る
      S.uses = { [now - 24 * H]: "treat:cookie" }; save(); go("play");
      const empty = petBelly().now, bar = !!document.querySelector(".petcard .belly"), quick = document.querySelectorAll(".petcard [data-feed]").length;
      return { b1, bonus, love0, full, blocked, empty, bar, quick };
    });
    assert.strictEqual(r.b1, 40, `おなかの計算が違う(${r.b1})`);
    assert.strictEqual(r.bonus, 10, "ぺこぺこのときのおまけがない");
    assert.ok(r.full >= 90 && r.blocked, "まんぷくなのにあげられた");
    assert.strictEqual(r.empty, 0);
    assert.ok(r.bar && r.quick === 3, "ホームにおなかとおやつが出ない");
    assert.ok(!(await overflowX(p)), "ホームが横にはみ出した");
    await p.done();
  });

  T.test("今日のおすすめ:復習の時期 → 苦手な定理 → 未挑戦の順に1つの流れにして,ボタン1つで始まる", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const t0 = Date.now() - 3 * DAY;
      // 単語を間違えて復習の時期にする.定理 T1 を3回以上間違えて苦手にする
      WORDS.slice(0, 3).forEach((w, i) => { record(w.id, false, t0 + i); S.srs[w.id] = { box: 0, due: t0, t: t0 }; });
      GRAM.filter(q => q.t === "T1").slice(0, 4).forEach((q, i) => record(q.id, false, t0 + 10 + i));
      save(); go("home");
      const tile = document.querySelector('[data-go="menu"]').textContent;
      document.querySelector('[data-go="menu"]').click();
      const q = pState.queue;
      const firstDue = q.slice(0, 3).every(u => u.dom === "word" && WORDS.slice(0, 3).some(w => w.id === u.id));
      const weak = q.filter(u => u.dom === "grammar" && GRAM_BY.get(u.id).t === "T1").length;
      return { tile, n: q.length, firstDue, weak, label: pState.label, read: q.filter(u => u.dom === "reading").length, uniq: new Set(q.map(u => u.dom + u.id)).size === q.length };
    });
    assert.match(r.tile, /復習 3/); assert.match(r.tile, /苦手な定理/);
    assert.ok(r.firstDue, "復習の時期の問題が最初に来ない");
    assert.ok(r.weak >= 1, "苦手な定理の問題が入らない");
    assert.ok(r.n >= 12 && r.n <= 20, `問題数が ${r.n}`);
    assert.strictEqual(r.read, 1); assert.ok(r.uniq);
    assert.strictEqual(r.label, "今日のおすすめ");
    await p.done();
  });

  T.test("実績:週間コンテスト・イベント・ブックマーク・メモ・ランキング・おやつの実績とステッカーがある", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      go("contest"); startContest("weekly"); cState.sts.forEach((s, i) => { s.sel = cState.items[i].dom === "word" ? null : cState.items[i].q.a; }); finishContest(); cState = null;
      GRAM.slice(0, 10).forEach(q => setMark(q.id, { on: 1 }));
      GRAM.slice(0, 5).forEach(q => setMark(q.id, { memo: "メモ" }));
      setProfile("たろう", true);
      checkBadges();
      const b = S.badges;
      return { wk1: !!b.wk1, mark10: !!b.mark10, memo5: !!b.memo5, rank1: !!b.rank1, wkac: !!b.wkac, stk: STICKERS_EARN.filter(x => ["e_weekly", "e_mark"].includes(x.id)).map(x => { const [n, m] = x.p(badgeCtx(), streaks()); return n >= m; }) };
    });
    assert.ok(r.wk1 && r.mark10 && r.memo5 && r.rank1, JSON.stringify(r));
    assert.ok(!r.wkac, "全問 AC でないのに全完の実績が付いた");
    assert.deepStrictEqual(r.stk, [true, true], "ステッカーが届かない");
    await p.done();
  });

  T.test("週間コンテスト:結果に問題ごとの正誤 r を付けて送り,順位表に問題ごとの正答率を出す", async () => {
    const p = await open({ width: 375 });
    await fakeLogin(p, { weekly: [{ me: false, nick: "はなこ", ac: 2, n: 11, sec: 400, perf: 900, t: 1, r: "11000000000" }, { me: false, nick: "じろう", ac: 1, n: 11, sec: 500, perf: 800, t: 2, r: "10000000000" }, { me: false, nick: "古い版", ac: 5, n: 11, sec: 300, perf: 1000, t: 3 }] });
    await p.evaluate(() => { setProfile("たろう", true); go("contest"); startContest("weekly"); cState.sts.forEach((s, i) => { s.sel = i === 0 ? cState.items[0].dom === "word" ? null : 0 : -1; }); finishContest(); cState = null; go("rank"); });
    await sleep(200);
    const r = await p.evaluate(() => ({ r: window.SENT.weekly[0][1].r, rows: document.querySelectorAll(".wkp").length, first: document.querySelector(".wkp").textContent, rates: weeklyRates([{ r: "110" }, { r: "100" }, {}]) }));
    assert.match(r.r, /^[01]{11,}$/, "問題ごとの正誤を送っていない");
    assert.ok(r.rows >= 11, "問題ごとの正答率が出ない");
    assert.match(r.first, /100%/);
    assert.deepStrictEqual(r.rates, [{ ac: 2, n: 2 }, { ac: 1, n: 2 }, { ac: 0, n: 2 }]);
    assert.ok(!(await overflowX(p)), "順位表が横にはみ出した");
    await p.done();
  });

  T.test("ブックマークの画面:上限なしで全部続けて解ける.分野・メモ・順番で絞れ,★で外せる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const t0 = Date.now();
      WORDS.slice(0, 30).forEach((w, i) => { S.marks[w.id] = { on: 1, memo: "", t: t0 + i }; });
      GRAM.slice(0, 15).forEach((q, i) => { S.marks[q.id] = { on: 1, memo: i < 3 ? "要注意" : "", t: t0 + 100 + i }; });
      const ps = READING[0]; ps.qs.forEach((q, i) => { S.marks[q.id] = { on: 1, memo: "", t: t0 + 200 + i }; });
      record(WORDS[29].id, true); record(WORDS[0].id, false);
      save(); go("home");
      const tile = !!document.querySelector('#hs-weak [data-go="marks"]');
      go("marks");
      const all = marksUnits().length, rows = document.querySelectorAll(".mkrow").length;
      S.prefs.mk = { dom: "word", order: "notac", tgt: "on" };
      const words = marksUnits(), wordAcLast = words[words.length - 1].id === WORDS[29].id;
      S.prefs.mk = { dom: "all", order: "new", tgt: "memo" };
      const memo = marksUnits().length;
      S.prefs.mk = { dom: "all", order: "new", tgt: "on" }; save(); renderMarks();
      document.querySelector("#mk-go").click();
      const q = pState.queue.length, label = pState.label;
      pState = null; go("marks");
      document.querySelector(`[data-mkoff="${WORDS[5].id}"]`).click(); // 長文は設問を1つ外しても,ほかの設問が残るので単語で確かめる
      return { tile, all, rows, words: words.length, wordAcLast, memo, q, label, after: marksUnits().length };
    });
    assert.ok(r.tile, "ホームにブックマークの入口がない");
    assert.strictEqual(r.all, 46, "長文は1題にまとめて,全部で 30 + 15 + 1");
    assert.strictEqual(r.rows, 30 + 15 + await p.evaluate(() => READING[0].qs.length));
    assert.strictEqual(r.words, 30); assert.ok(r.wordAcLast, "未 AC を先にしていない");
    assert.strictEqual(r.memo, 3);
    assert.strictEqual(r.q, 46, "上限なしで全部出ない"); assert.match(r.label, /46 問/);
    assert.strictEqual(r.after, 45, "★で外せない");
    assert.ok(!(await overflowX(p)), "ブックマークの画面が横にはみ出した");
    await p.done();
  });
};
