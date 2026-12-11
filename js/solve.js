"use strict";
/* 英語ジャッジ:練習モード(1問を解く)と,問題・解説の描画(本番でも使う)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 練習モード(1問を解く) ---------------- */
// ids があれば一覧の並びで次へ進む.なければおまかせで次を選ぶ
// label: 何を解いているかの表示(定理名など).from: 「戻る」で戻る画面
function startSolve(dom, id, ids, label, from) {
  startQueue(ids ? ids.map(x => ({ dom, id: x })) : null, dom, id || (ids ? ids[0] : autoPick(dom)), label, from);
}
// queue: [{dom, id}] の順に解く(分野が混ざっていてもよい).null ならおまかせ
function startQueue(queue, dom, id, label, from) {
  stopTimer();
  // qi:今の問題の位置(特訓では同じ問題がもう一度並ぶので,id で探さずに位置で持つ)
  pState = { queue, dom, id, label: label || "", from: from || "list", sess: { n: 0, ac: 0, hist: [] }, qi: queue ? Math.max(0, queue.findIndex(x => x.dom === dom && x.id === id)) : -1 };
  setupItem();
  view = "list"; pendingNav = null; render(); toTop();
}
// 苦手な単語:最後が WA か,WA の回数が AC 以上(2回以上)の単語.WA の多い順
function weakWords() {
  return WORDS.filter(w => { const r = S.res[w.id]; return r && (r.last === "WA" || (r.wa >= 2 && r.wa >= r.ac)); })
    .sort((a, b) => (S.res[b.id].wa - S.res[b.id].ac) - (S.res[a.id].wa - S.res[a.id].ac) || S.res[a.id].t - S.res[b.id].t);
}
// 苦手な単語を最大15語.取り違えやすい語があれば,すぐ後に並べて見比べられるようにする
function startWeakWords() {
  const q = [], seen = new Set();
  const add = w => { if (!seen.has(w.id) && q.length < 20) { seen.add(w.id); q.push({ dom: "word", id: w.id }); } };
  weakWords().slice(0, 15).forEach(w => { add(w); confusables(w).forEach(add); });
  if (!q.length) { toast("苦手な単語はありません."); return; }
  startQueue(q, "word", q[0].id, "苦手な単語", view === "drill" ? "drill" : "home");
}
// 1つの定理の問題を続けて解く(未 AC を先に,易しい順)
// 定理ごとの練習:1回は THM_N 問まで(1つの定理は10〜50問).まだ AC でない問題を先に,易しい順に出す
const THM_N = 10;
function startTheorem(k, from) {
  const qs = GRAM.filter(q => q.t === k).sort((a, b) => (statusOf(a.id) === "AC") - (statusOf(b.id) === "AC") || a.d - b.d).slice(0, THM_N);
  startSolve("grammar", qs[0].id, qs.map(q => q.id), THM[k].name, from);
}
function setupItem() {
  const { dom, id } = pState;
  S.prefs.notes = (S.prefs.notes || 0) + 1;
  pState.prev = dom === "spell" ? statusOf(SPELL(id)) : dom === "order" ? statusOf(ORDER(id)) : dom === "listen" ? statusOf(LISTEN(id)) : unitStatus(dom, id); // 開いた時点の結果(解いた後も「前回」として表示する)
  if (dom === "root") { const q = ROOTQ_BY.get(id); pState.item = { dom, q }; pState.st = rootSt(q); pState.done = false; return; }
  if (dom === "usage") { const q = USAGE_BY.get(id); pState.item = { dom, q }; pState.st = usageSt(q); pState.done = false; return; }
  if (dom === "order") { const q = WORD_BY.get(id); pState.item = { dom, q }; pState.st = ordSt(q); pState.done = false; return; } // 語順の並べかえ(js/order.js)
  if (dom === "listen") { const q = WORD_BY.get(id); pState.item = { dom, q }; pState.st = listenSt(q); pState.done = false; return; } // 音を聞いて選ぶ(js/listen.js)
  if (dom === "spell") { pState.item = { dom, q: WORD_BY.get(id) }; pState.st = { sel: null, ans: "", idk: false, done: false }; pState.done = false; return; }
  if (dom === "reading") {
    const p = PASS_BY.get(id);
    Object.assign(pState, { passage: p, sts: p.qs.map(q => newSt({ dom, q })), start: Date.now(), done: false, st: null, item: { dom, p }, dict: false, dictUsed: false, looked: null, evq: null });
  } else {
    const q = dom === "word" ? WORD_BY.get(id) : GRAM_BY.get(id);
    pState.item = { dom, q }; pState.st = newSt(pState.item); pState.done = false;
  }
}
let autoT = null; // 「AC なら自動で次へ」のタイマー
// 自動で次へ進むまでの待ち時間(S.prefs.autoMs.この間に「☆ ブックマークして止める」を押せる).短いと止めるボタンは出さず,次の問題の上の「☆ 前の問題」で付ける
const AUTO_OPTS = [[300, "すぐ"], [700, "0.7秒"], [1200, "1.2秒"], [2000, "2秒"]], AUTO_DEF = 700, AUTO_HOLD_MIN = 1000;
const autoMs = () => (AUTO_OPTS.some(([v]) => v === S.prefs.autoMs) ? S.prefs.autoMs : AUTO_DEF);
// 自動で次へ進むのを止める(☆ を押したときも.js/marks.js)
function stopAuto(msg) {
  if (!autoT) return;
  clearTimeout(autoT); autoT = null;
  const h = $("#autohold"); if (h) h.remove();
  if (msg) toast(msg);
}
// auto:「AC なら自動で次へ」で進んだとき.次の問題の上に「☆ 前の問題」を出す(すぐ進むので解説の帯を押せないため)
function nextSolve(auto) {
  stopTimer(); clearTimeout(autoT);
  const { dom, queue, id } = pState;
  pState.autoPrev = auto === true && pState.item ? itemId(pState.item) : null;
  if (queue) {
    const i = queuePos();
    if (i < 0 || i + 1 >= queue.length) { backToList(true); return; }
    pState.qi = i + 1; pState.dom = queue[i + 1].dom; pState.id = queue[i + 1].id;
  } else pState.id = autoPick(dom, id);
  setupItem(); render(); toTop();
}
const queuePos = () => pState.qi;
// やめるとき(最後まで解いたときも),今回の成績を知らせる
function backToList(finished) {
  stopTimer(); clearTimeout(autoT);
  const to = pState ? pState.from : "list", z = pState && pState.sess, tr = pState && pState.train;
  pState = null;
  if (tr && z && z.n) { trainShow(tr, z); return; } // 特訓は結果の画面へ(js/weakmap.js)
  go(to);
  if (z && z.n) toast(`${finished === true ? "最後まで解きました." : ""}今回は ${z.n} 問中 <b>${z.ac} 問 AC</b>(${Math.round(100 * z.ac / z.n)}%)でした.`);
  else if (finished === true) toast("最後まで解きました.");
}
// 最後の問題では「結果を見る」(特訓)・「終わる」にする
const nextLabel = s => (pState.queue && pState.qi + 1 >= pState.queue.length ? (pState.train ? "結果を見る" : "終わる") : s);
// 今回(続けて解いている間)の成績
function sessText() {
  const z = pState.sess;
  if (!z.n) return "練習モード";
  return `今回 ${z.n} 問 · <b class="up">AC ${z.ac}</b>${z.n - z.ac ? ` · <span class="down">WA ${z.n - z.ac}</span>` : ""} <button class="linkbtn small sesslist" data-sesslist="1">📋 今回の問題</button>`;
}
function solveTop() {
  const { dom, queue, label } = pState;
  const pos = queue ? `${queuePos() + 1} / ${queue.length}` : "おまかせ";
  const s = pState.prev;
  const bar = queue ? `<div class="qprog"><span style="width:${(100 * (queuePos() + (pState.done || (pState.st && pState.st.done) ? 1 : 0)) / queue.length).toFixed(1)}%"></span></div>` : "";
  return `<div class="row" style="justify-content:space-between;margin-bottom:${queue ? 6 : 12}px">
    <button class="btn ghost sm" id="back-btn">← ${pState.from === "list" ? "一覧" : "戻る"}</button>
    <span class="small muted">${queue && queue[pState.qi] && queue[pState.qi].retry ? `<b class="retry">もう一度</b> · ` : ""}${label ? `${esc(label)} · ` : `${DOMAINS[dom]} · `}${pos}${s ? ` · 前回 <span class="verdict ${s.toLowerCase()} xs">${s}</span>` : ""}</span>
  </div>${bar}`;
}
function renderSolve() {
  const m = $("#main");
  // 説明は最初の数問だけ詳しく出し,慣れたら1行にする(問題を画面の上の方に出すため)
  const long = (S.prefs.notes || 0) < 5;
  const note = long
    ? `練習モード:${pState.dom === "reading" ? "全問に答えて提出すると判定します" : "1問ごとにすぐ判定します"}.分からないときは「わからない」を選ぶと,当てずっぽうの AC を防げます.レートは動きません.`
    : "";
  // 単語・文法は「AC なら自動で次へ」を選べる(テンポよく解くため.WA のときは解説を読めるよう止まる)
  const auto = pState.dom !== "reading" ? `<span class="autonext"><label><input type="checkbox" id="auto-next"${S.prefs.autoNext ? " checked" : ""}> AC なら自動で次へ</label><select id="auto-ms" class="automs" aria-label="次へ進むまでの時間"${S.prefs.autoNext ? "" : " hidden"}>${AUTO_OPTS.map(([v, t]) => `<option value="${v}"${v === autoMs() ? " selected" : ""}>${t}</option>`).join("")}</select></span>` : "";
  // 単語・つづりは「判定のあとに発音」を選べる(音とつづりを一緒に覚えるため.S.prefs.say)
  const tpOpt = pState.dom === "grammar" ? `<label class="autonext"><input type="checkbox" id="tp-auto"${tpkOn() ? " checked" : ""}> AC のあと使った定理も選ぶ</label>` : "";
  const sayOpt = SPEAK && pState.dom !== "reading" && pState.dom !== "grammar" ? `<label class="autonext sayopt"><input type="checkbox" id="say-auto"${S.prefs.say ? " checked" : ""}> 🔊 判定のあとに発音</label>` : "";
  m.innerHTML = solveTop() + `<div class="notebar">${note && !pState.sess.n ? `<p class="mode-note">${note}</p>` : `<span class="small muted" id="sess">${sessText()}</span>`}${auto || sayOpt || tpOpt ? `<details class="psets"${S.prefs.psetOpen ? " open" : ""}><summary aria-label="練習の設定">⚙<span class="small">${[S.prefs.autoNext ? "自動で次へ" : "", S.prefs.say ? "発音" : ""].filter(Boolean).join("・") || "設定"}</span></summary><div class="psbody">${auto}${tpOpt}${sayOpt}</div></details>` : ""}</div>${pState.autoPrev ? `<div class="prevmark small muted">前の問題(自動で進みました)${qMarkHTML(pState.autoPrev, "前の問題をブックマーク")}</div>` : ""}<div class="card" id="qcard"></div>`;
  const ps = $(".psets"); if (ps) ps.ontoggle = () => { S.prefs.psetOpen = ps.open; save(); };
  const an = $("#auto-next");
  if (an) an.onchange = () => { S.prefs.autoNext = an.checked; $("#auto-ms").hidden = !an.checked; save(); };
  const tp = $("#tp-auto");
  if (tp) tp.onchange = () => { S.prefs.thmPick = tp.checked; save(); };
  const sa = $("#say-auto");
  if (sa) sa.onchange = () => { S.prefs.say = sa.checked; save(); if (sa.checked) say("Hello"); };
  const am = $("#auto-ms");
  if (am) am.onchange = () => { S.prefs.autoMs = +am.value; save(); };
  $("#back-btn").onclick = backToList;
  if (pState.dom === "reading") renderSolveReading(); else renderSolveSingle();
}
// 1問を判定して記録する(単語・文法・語根・つづり).単語・文法・語根・つづりは間隔反復も進める
function judgeSingle(item, st) {
  st.done = true;
  const ok = isCorrect(item, st), id = itemId(item);
  const q0 = Q_BY.get(id), before = q0 ? q0.q.d : null;
  pState.sess.n++; if (ok) pState.sess.ac++; pState.sess.hist.push({ id, ok });
  st.ms = st.t0 ? rtNow() - st.t0 : null;
  record(id, ok, Date.now(), st.sel === IDK || st.idk ? null : st.ms); // 「わからない」は速さを残さない
  st.miss = ok ? null : noteMiss(item.dom, item.q, answerOf(item, st)); // 選んだ誤答の型(js/miss.js)
  updateSrs(id, ok, ok ? rtClass(id, st.ms) : null); // 解く速さで復習の間隔を変える(即答は大きく,時間がかかった AC はあまり延ばさない)
  if (pState.train) trainJudge(id, ok, item.dom); // 特訓:間違えた問題を少しあとにもう一度出す(js/weakmap.js)
  dailyTick(id, ok);
  save();
  if (ok && (item.dom === "spell" || item.dom === "root" || item.dom === "usage")) skillTick(item.dom); // 相棒の特技
  checkBadges();
  const se = $("#sess"); if (se) se.innerHTML = sessText();
  // 難易度の推定は,判定を出したあとに裏で行う(show の中.解答が多いと数十ミリ秒かかるため,押してすぐ判定を出す)
  st.dBefore = before; st.dId = id;
  return ok;
}
// 判定を出したあとに難易度を推定し直し,変わったら知らせる(最初の解答だけが推定に使われるので,変わるのは初めて解いた問題だけ)
function afterJudgeEst(st) {
  if (st.dBefore == null) return;
  setTimeout(() => {
    refreshEst();
    const q = Q_BY.get(st.dId);
    if (!q || q.q.d === st.dBefore) return;
    st.dMove = [st.dBefore, q.q.d];
    const r = $("#result");
    const v = r && r.querySelector("#verdict");
    if (v && pState && pState.st === st && !r.querySelector(".dmove")) v.insertAdjacentHTML("afterend", dMoveHTML(st));
    // 解説の下の「難易度の推移」も,今の変化を入れて書き直す
    if (r && pState && pState.st === st) { const h = r.querySelector(".dhist"); if (h) h.remove(); r.insertAdjacentHTML("beforeend", dHistHTML(st.dId)); }
  }, 30);
}
// 判定の横の「3.2秒 · 即答」(解く速さ.js/core.js の rtClass)
function rtTagHTML(id, ms, idk) {
  if (idk || ms == null) return "";
  const c = rtClass(id, ms);
  return ` <span class="rtag rt${c}" title="解くのにかかった時間">${fmtMs(ms)}${c == null ? "" : ` · ${RT_NAME[c]}`}</span>`;
}
// AC のあとの「次の復習は ◯日後」(解く速さで変わる.js/pick.js の updateSrs)
function srsNoteHTML(id) {
  const s = S.srs[id]; if (!s) return "";
  const d = Math.round((s.due - Date.now()) / DAY);
  return d >= 1 ? ` <span class="small muted srsnote">次の復習は ${d} 日後</span>` : "";
}
// 判定のあとに出す「難易度の推定」の変化
function dMoveHTML(st) {
  if (!st.dMove) return "";
  const [a, b] = st.dMove, up = b > a;
  return `<p class="small dmove">難易度 <span style="${rc(a)}" class="rate">${a}</span> → <b style="${rc(b)}" class="rate">${b}</b> <span class="${up ? "down" : "up"}">${up ? "↑" : "↓"}${Math.abs(b - a)}</span> <span class="muted">あなたの解答で推定し直しました(${up ? "WA なので難しめに" : "AC なので易しめに"})</span></p>`;
}
function renderSolveSingle() {
  const item = pState.item, st = pState.st, card = $("#qcard");
  card.innerHTML = itemHTML(item, st) + `<div id="result"></div><div class="row actions" id="actions"></div>`;
  const show = fresh => {
    const ok = isCorrect(item, st);
    const idk = st.sel === IDK || st.idk;
    $("#result").innerHTML = `<p style="margin-top:16px" id="verdict"><span class="verdict ${ok ? "ac" : "wa"}">${ok ? "AC" : "WA"}</span>${rtTagHTML(itemId(item), st.ms, idk)}${ok && fresh ? srsNoteHTML(itemId(item)) : ""}${idk ? ` <span class="small muted">「わからない」を選びました.解説で確認しましょう.</span>` : ""}</p>` + (ok ? "" : missNoteHTML(st.miss) + whyBarHTML(itemId(item), item.dom)) + editorialHTML(item, st);
    if (st.dMove) $("#verdict").insertAdjacentHTML("afterend", dMoveHTML(st));
    if (item.dom === "spell") markSpell(card, item, st); else if (item.dom === "order") markOrder(card, item, st); else markChoices(card, item.dom === "listen" ? { dom: "word", q: item.q } : item, st); // 聞き取りは単語の問題と同じ表示
    // 次へ進むボタンは,解説を読んでいる間も画面の下に残す
    const a = $("#actions");
    a.classList.add("stick");
    a.innerHTML = `<button class="btn grow" id="next-btn">${nextLabel("次の問題")}</button><button class="btn ghost" id="list-btn">やめる</button>`;
    $("#next-btn").onclick = nextSolve;
    $("#list-btn").onclick = backToList;
    $("#next-btn").focus({ preventScroll: true });
    const bar = $(".qprog > span");
    if (bar && pState.queue) bar.style.width = (100 * (queuePos() + 1) / pState.queue.length).toFixed(1) + "%";
    if (fresh) $("#verdict").scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (fresh && ok) { // ショップで買った正解の演出・スタンプ(js/shop.js)と,マスコット(js/pet.js)
      playFx();
      $("#verdict").insertAdjacentHTML("beforeend", stampHTML());
      petPop();
    }
    if (fresh && (item.dom === "listen" || (S.prefs.say && (item.dom === "word" || item.dom === "spell")))) say(item.q.w); // 判定のあとに発音
    if (fresh && S.prefs.say && item.dom === "order") say(item.q.ex);
    if (fresh && ok && !idk && item.dom === "grammar" && tpkOn() && !S.prefs.autoNext) tpkShow(item.q); // 文法の「なぜ」を選ぶ(js/thmpick.js)
    if (fresh && item.dom === "grammar") { const h = bossHitHTML(item.q, ok); if (h) $("#verdict").insertAdjacentHTML("afterend", h); } // ボス戦(js/boss.js)
    if (fresh) afterJudgeEst(st);
    // 最後の問題は自動で終えない(次の問題の上に「☆ 前の問題」を出せないので,ここで ☆ を付けられるように止まる)
    const last = pState.queue && pState.qi + 1 >= pState.queue.length;
    if (fresh && ok && S.prefs.autoNext && last) $("#verdict").insertAdjacentHTML("afterend", `<p class="small muted autolast">最後の問題なので止まりました.自信がなければ上の ☆ でブックマークできます.</p>`);
    if (fresh && ok && S.prefs.autoNext && !last) {
      const me = pState, ms = autoMs();
      clearTimeout(autoT);
      $("#verdict").insertAdjacentHTML("afterend", `<div class="autohold" id="autohold"><span class="ahbar" style="--t:${ms}ms"></span>${ms >= AUTO_HOLD_MIN ? `<button class="btn ghost sm" id="auto-hold">☆ ブックマークして止める</button><span class="small muted">なんとなく合っていたら</span>` : `<span class="small muted">次へ進みます(前の問題の ☆ は次の問題の上に出ます)</span>`}</div>`);
      const ah = $("#auto-hold");
      if (ah) ah.onclick = () => { const id = itemId(item); if (!marked(id)) setMark(id, { on: 1 }); refreshBar(id); stopAuto("ブックマークしました.ここで止めたので,解説を読んでから次へ進めます."); };
      autoT = setTimeout(() => { if (pState === me && pState.st === st && view === "list") nextSolve(true); }, ms);
    }
  };
  if (st.done) { show(false); return; }
  if (!st.t0) st.t0 = rtNow(); // 解く速さを測り始める(js/core.js)
  if (item.dom === "spell") { bindSpell(card, st, () => { judgeSingle(item, st); show(true); }); return; }
  if (item.dom === "order") { bindOrder(card, item, st, () => { judgeSingle(item, st); show(true); }); return; }
  if (item.dom === "listen") bindListen(card, item, st);
  bindChoices(card, st, () => { judgeSingle(item, st); show(true); });
}
// つづり入力:Enter か「答える」で判定.空のままでは答えられない
function bindSpell(card, st, onDone) {
  const inp = card.querySelector("#sp-in");
  inp.focus({ preventScroll: true });
  card.querySelector("#sp-form").onsubmit = e => {
    e.preventDefault();
    if (!normSpell(inp.value)) { inp.focus(); return; }
    st.ans = inp.value; onDone();
  };
  card.querySelector("#sp-idk").onclick = () => { st.idk = true; st.ans = inp.value; onDone(); };
}
function markSpell(card, item, st) {
  card.querySelectorAll("input, button").forEach(b => { if (!b.closest("#result") && !b.classList.contains("qmark")) b.disabled = true; });
  const inp = card.querySelector("#sp-in"), ok = isCorrect(item, st);
  if (inp) inp.classList.add(ok ? "right" : "wrong");
}
function renderSolveReading() {
  const p = pState.passage, sts = pState.sts, card = $("#qcard");
  const done = pState.done;
  const evs = done ? p.qs.flatMap(q => q.ev) : [];
  // 単語を調べる(辞書):解答中に入れると,この長文は全問 WA として記録する.判定後はいつでも押せる
  const dict = done || !!pState.dict;
  // 根拠の文を選ぶ練習(練習だけ.Part 6 は除く).設問ごとに本文の文を1つ選ぶ(sts[k].ev は本文の添字)
  const evOn = !p.part6 && !!S.prefs.evPick, mine = evMine(sts);
  if (pState.evq == null) pState.evq = 0;
  card.innerHTML = `
    <div class="timebar"><span class="muted">${esc(p.kind)} · 目標 ${fmtSec(p.target)}</span><span class="timer" id="ptimer"></span></div>
    ${done ? `<p class="small muted dictnote">本文の単語を押すと意味が出ます.</p>` : pState.dict ? `<p class="small dictnote on">📖 単語を調べています(本文の単語を押すと意味が出ます).この長文は全問 WA として記録します.</p>` : `<button class="linkbtn small dictbtn" id="dict-btn">📖 単語を調べる(この長文は WA になります)</button>`}
    ${done ? "" : lookedNoteHTML(p)}
    ${!done && !p.part6 ? `<label class="evtoggle small"><input type="checkbox" id="ev-on"${evOn ? " checked" : ""}> 根拠の文も選ぶ(答えの理由になる文を本文から1つ押す)</label>` : ""}
    ${!done && evOn ? `<p class="small evhint" id="ev-hint"></p>` : ""}
    ${passageHTML(p, evs, { fill: done, box: !done, dict, pick: evOn, mine })}
    ${p.qs.map((q, k) => `<div class="rq${!done && evOn && pState.evq === k ? " evcur" : ""}" data-k="${k}">${metaHTML("reading", q.d, q.id)}<p class="qtext en">${qLabel(p, k)}</p>${choicesHTML(q.c, sts[k], true)}${evOn && !done ? `<p class="small evline"><button class="linkbtn" data-evk="${k}">根拠:<span class="evsel"></span></button></p>` : ""}<div class="rres"></div></div>`).join("")}
    <div id="rsum"></div>
    <div class="row actions" id="actions"></div>`;
  const blocks = card.querySelectorAll(".rq");
  if (done) {
    const sec = pState.elapsed;
    $("#ptimer").textContent = fmtSec(sec);
    let score = 0;
    const used = !!pState.dictUsed;
    blocks.forEach((el, k) => {
      const item = { dom: "reading", p, q: p.qs[k] }, ok = isCorrect(item, sts[k]);
      if (ok) score++;
      markChoices(el, item, sts[k]);
      if (item.q.qj && !el.querySelector(".qj")) el.querySelector(".qtext").insertAdjacentHTML("afterend", `<p class="qj small muted">${esc(item.q.qj)}</p>`);
      el.querySelector(".rres").innerHTML = `<p style="margin-top:12px"><span class="verdict ${ok && !used ? "ac" : "wa"}">${ok && !used ? "AC" : "WA"}</span>${used && ok ? ` <span class="small muted">答えは合っています(単語を調べたので WA)</span>` : ""}</p>` + evResHTML(item.q, sts[k], ok) + (ok ? "" : whyBarHTML(item.q.id, "reading")) + editorialHTML(item);
    });
    const diff = sec - p.target;
    const looked = [...(pState.looked || [])].map(id => WORD_BY.get(id)).filter(Boolean);
    const lookedHTML = used ? `<h3>単語を調べたので,全問 WA として記録しました</h3><p class="small">選んだ答えは ${score} / ${p.qs.length} 問合っていました.${looked.length ? `調べた単語は復習に回します(10分後から).` : ""}</p>
      ${looked.length ? `<div class="cwlist">${looked.map(w => `<div class="cwrow"><b class="en">${esc(w.w)}</b><span>${esc(stripM(w.m))}</span></div>`).join("")}</div><div class="row" style="margin-top:8px"><button class="btn ghost sm" id="looked-go">調べた単語を練習する(${looked.length} 語)</button></div>` : ""}` : "";
    const evN = sts.filter(s => s.evOk != null), evHit = evN.filter(s => s.evOk).length;
    $("#rsum").innerHTML = `<div class="editorial"><h3>結果</h3><p>${used ? `WA(単語を調べた) · 選んだ答えは ${score} / ${p.qs.length} 問正解` : `${score} / ${p.qs.length} 問正解`}${evN.length ? ` · 根拠の文 ${evHit} / ${evN.length} 問正解` : ""} · 所要時間 ${fmtSec(sec)}${!used && wpmOf(p, sec) ? `(約 ${wpmOf(p, sec)} 語/分)` : ""}(目標より ${diff <= 0 ? `<span class="up">${fmtSec(-diff)} 速い</span>` : `<span class="down">${fmtSec(diff)} 遅い</span>`})</p>
      ${lookedHTML}<h3>本文の訳</h3><p>${p.ja}</p></div>${passageVocabHTML(p)}`;
    const lg = $("#looked-go");
    if (lg) lg.onclick = () => { const q = looked.map(w => ({ dom: "word", id: w.id })); startQueue(q, "word", q[0].id, "長文で調べた単語", pState.from); };
    $("#actions").classList.add("stick");
    $("#actions").innerHTML = `<button class="btn grow" id="next-btn">${nextLabel(pState.queue ? "次の問題" : "次の長文")}</button><button class="btn ghost" id="list-btn">やめる</button>`;
    $("#next-btn").onclick = nextSolve;
    $("#list-btn").onclick = backToList;
    return;
  }
  bindPbox(card);
  const db = $("#dict-btn");
  if (db) db.onclick = () => {
    if (!confirm("単語を調べると,この長文は答えが合っていても全問 WA として記録します(練習なのでレートは動きません).\n調べますか?")) return;
    pState.dict = true; renderSolveReading();
  };
  blocks.forEach((el, k) => bindChoices(el, sts[k], refresh));
  const eo = $("#ev-on");
  if (eo) eo.onchange = () => { S.prefs.evPick = eo.checked; save(); pState.evq = 0; renderSolveReading(); };
  if (evOn) bindEvPick(card, sts, refresh);
  $("#actions").innerHTML = `<button class="btn" id="submit-btn">提出する</button><span class="small muted" id="left"></span>`;
  function refresh() {
    const left = sts.filter(s => s.sel == null).length, evLeft = evOn ? sts.filter(s => s.sel !== IDK && s.ev == null).length : 0;
    $("#submit-btn").disabled = left > 0 || evLeft > 0;
    $("#left").textContent = left ? `あと ${left} 問` : evLeft ? `根拠の文があと ${evLeft} 問` : "";
  }
  refresh();
  $("#submit-btn").onclick = () => {
    stopTimer();
    pState.elapsed = (Date.now() - pState.start) / 1000;
    pState.done = true;
    // 単語を調べたときは,答えが合っていても WA として記録する(調べて解いた AC でレートの推定や復習の間隔が狂わないように)
    const used = pState.dictUsed = !!pState.dict;
    if (evOn) p.qs.forEach((q, k) => { // 根拠の文(答えの AC / WA とは別に残す.「わからない」は数えない)
      const s = sts[k]; if (s.sel === IDK || s.ev == null) return;
      s.evOk = q.ev.some(e => evKey(e) === s.ev);
      (S.evp = S.evp || {})[q.id] = { a: isCorrect({ dom: "reading", q }, s) && !used ? 1 : 0, e: s.evOk ? 1 : 0, t: Date.now() };
    });
    const per = pState.elapsed * 1000 / p.qs.length; // 長文の速さは1題の時間を設問の数で割った値
    p.qs.forEach((q, k) => { const ok = !used && isCorrect({ dom: "reading", q }, sts[k]); pState.sess.n++; if (ok) pState.sess.ac++; pState.sess.hist.push({ id: q.id, ok }); record(q.id, ok, Date.now(), used || sts[k].sel === IDK ? null : per); dailyTick(q.id, ok); if (pState.train) pState.train.log.push({ id: q.id, ok }); });
    if (used) (pState.looked || new Set()).forEach(id => updateSrs(id, false)); // 調べた単語は復習に回す
    else if (p.qs.every((q, k) => isCorrect({ dom: "reading", q }, sts[k]))) skillTick("reading"); // 相棒の特技(長文を全問 AC)
    (S.readTimes[p.id] = S.readTimes[p.id] || []).push(Math.round(pState.elapsed));
    save(); renderSolve(); checkBadges();
    const sum = $("#rsum"); if (sum) sum.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const tick = () => { const el = $("#ptimer"); if (el) el.textContent = fmtSec((Date.now() - pState.start) / 1000); };
  tick(); stopTimer(); timerId = setInterval(tick, 1000);
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
/* ---------------- 根拠の文を選ぶ練習(長文・練習だけ) ---------------- */
// 本文の添字 → それを根拠に選んだ設問の番号
function evMine(sts) {
  const m = new Map();
  (sts || []).forEach((s, k) => { if (s.ev != null) { if (!m.has(s.ev)) m.set(s.ev, []); m.get(s.ev).push(k + 1); } });
  return m;
}
const evSnippet = (p, i) => { const b = p.s[i]; const t = typeof b === "string" ? b : blockText(b); return t.length > 38 ? t.slice(0, 36) + "…" : t; };
function bindEvPick(card, sts, refresh) {
  const p = pState.passage;
  const paint = () => {
    const mine = evMine(sts);
    card.querySelectorAll(".evb").forEach(el => {
      const ks = mine.get(+el.dataset.bi);
      el.classList.toggle("mine", !!ks); el.querySelector(".evtag").textContent = ks ? ks.map(n => `(${n})`).join("") : "";
    });
    card.querySelectorAll(".rq").forEach(el => {
      const k = +el.dataset.k, s = sts[k];
      el.classList.toggle("evcur", pState.evq === k);
      const sp = el.querySelector(".evsel");
      if (sp) sp.textContent = s.sel === IDK ? "(「わからない」なので不要)" : s.ev != null ? `「${evSnippet(p, s.ev)}」(変える)` : pState.evq === k ? "本文の文を押してください" : "まだ(押して選ぶ)";
    });
    const h = $("#ev-hint"); if (h) h.textContent = `今は (${pState.evq + 1}) の根拠を選んでいます.本文の文(表やグラフ)を押してください.`;
  };
  card.querySelectorAll(".evb").forEach(el => el.addEventListener("click", e => {
    if (e.target.closest(".lw, button")) return; // 辞書の語を押したときは選ばない
    const k = pState.evq; sts[k].ev = +el.dataset.bi;
    const nx = sts.findIndex((s, j) => j > k && s.ev == null && s.sel !== IDK);
    if (nx >= 0) pState.evq = nx;
    paint(); refresh();
  }));
  card.querySelectorAll("[data-evk]").forEach(b => b.onclick = () => {
    pState.evq = +b.dataset.evk; paint();
    const box = card.querySelector(".pwrap"); if (box) box.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  paint();
}
// 判定のあと:根拠の文が合っていたか
function evResHTML(q, s, ok) {
  if (!s || s.evOk == null) return "";
  const p = pState.passage, mineTxt = `「${esc(evSnippet(p, s.ev))}」`;
  if (s.evOk) return `<p class="small evres ok">📍 根拠の文も合っています${ok ? "(読めて解けた AC)" : ""}.</p>`;
  return `<p class="small evres ng">📍 根拠の文が違います(選んだのは ${mineTxt}).正しい根拠は下の解説の黄色の文です.${ok ? `<br>答えは合っていますが,なんとなく選んだなら上の ☆ でブックマークしておきましょう.` : ""}</p>`;
}

/* ---------------- 問題と解説の描画 ---------------- */
// id があれば右に ☆(解く前・本番の途中でも,自信のない問題をブックマークできる.js/marks.js の qMarkHTML)
function metaHTML(dom, d, id) {
  const x = id && (WORD_BY.get(id) || Q_PASSAGE.get(id)), tg = x && x.tag ? `<span class="wtag" title="TOEIC では一般的でない語(本番には出ません)">${TAG_NAME[x.tag] || x.tag}</span>` : "";
  return `<div class="qmeta"><span>${DOMAINS[dom]}${tg}</span><span class="qmr"><span><span class="dot" style="${rc(d)}"></span>難易度 ${d}</span>${id ? qMarkHTML(id) : ""}</span></div>`;
}
// list は元の並び.st.order があればその順に表示する(data-i は元の添字なので,判定はそのまま)
function choicesHTML(list, st, en) {
  const order = st.order || list.map((_, i) => i);
  // 最後の「わからない」は,当てずっぽうで AC にしないための選択肢(WA になる)
  return `<div class="choices">${order.map((i, k) => `<button class="choice${en ? " en" : ""}" data-i="${i}" aria-pressed="${st.sel === i}"><span class="key">${"ABCD"[k]}</span><span class="ct">${esc(list[i])}</span></button>`).join("")}
    <button class="choice idk" data-i="${IDK}" aria-pressed="${st.sel === IDK}"><span class="key">?</span>わからない</button></div>`;
}
// opt.cur: 今の設問の空所(Part 6),opt.fill: 空所に正解を入れて表示する
function passageHTML(p, evs, opt = {}) {
  const ev = evMap(evs);
  // opt.pick:根拠の文を選ぶ練習.文・図表を押せるように包む(opt.mine は 添字 → 選んだ設問の番号)
  let html = p.s.map((b, i) => {
    const h = blockHTML(b, ev.get(i), opt.dict);
    if (!opt.pick || (b && b.t === "doc")) return h;
    const mine = opt.mine && opt.mine.get(i);
    return `<div class="evb${mine ? " mine" : ""}" data-bi="${i}"><span class="evtag">${mine ? mine.map(n => `(${n})`).join("") : ""}</span>${h}</div>`;
  }).join("");
  html = p6Blanks(html, p, opt);
  const body = `<div class="passage en${opt.box ? " pbox" : ""}" style="--pfs:${pFont()}"><div class="ptitle">${esc(p.kind)}:${esc(p.title)}</div>${html}</div>`;
  // 解答中:本文の枠は画面の上に残り(スクロールしても設問と一緒に見える),下の帯をドラッグして高さを変えられる.文字の大きさも変えられる
  return opt.box ? `<div class="pwrap pin" style="--pbh:${pHeight()}dvh">${body}<div class="pgrip"><span class="pgh" role="separator" aria-orientation="horizontal" aria-label="本文の高さ(上下にドラッグ)" title="上下にドラッグして本文の高さを変える"><i></i></span>
    <span class="pgbtns"><button type="button" class="pgb" data-pfs="-1" aria-label="本文の文字を小さく">A−</button><button type="button" class="pgb" data-pfs="1" aria-label="本文の文字を大きく">A+</button><button class="pmore pgb" type="button" hidden>全文 ▼</button></span></div></div>` : body;
}
// 本文の枠の高さ(画面の高さに対する %)と文字の大きさ(端末ごと.S.prefs.pbh・pfs)
const PB_MIN = 20, PB_MAX = 75, PB_DEF = 42, PF_STEPS = [0.85, 0.92, 1, 1.08, 1.17, 1.27];
const pHeight = () => Math.max(PB_MIN, Math.min(PB_MAX, +S.prefs.pbh || PB_DEF));
const pFont = () => PF_STEPS[Math.max(0, Math.min(PF_STEPS.length - 1, S.prefs.pfs == null ? 2 : +S.prefs.pfs))];
// 本文の枠:はみ出すときだけ「本文を広げる」を出す(広げると上に残すのをやめて全体を出す).帯のドラッグで高さ,A− A+ で文字の大きさ
function bindPbox(root) {
  (root || document).querySelectorAll(".pwrap").forEach(w => {
    const box = w.querySelector(".pbox"), btn = w.querySelector(".pmore");
    if (!box || !btn) return;
    const fit = () => { btn.hidden = !(box.classList.contains("open") || box.scrollHeight > box.clientHeight + 4); };
    fit();
    btn.onclick = () => { const open = box.classList.toggle("open"); w.classList.toggle("pin", !open); btn.textContent = open ? "たたむ ▲" : "全文 ▼"; };
    w.querySelectorAll("[data-pfs]").forEach(b => b.onclick = () => {
      const i = Math.max(0, Math.min(PF_STEPS.length - 1, (S.prefs.pfs == null ? 2 : +S.prefs.pfs) + +b.dataset.pfs));
      S.prefs.pfs = i; save();
      document.querySelectorAll(".passage.pbox").forEach(x => x.style.setProperty("--pfs", PF_STEPS[i]));
      fit();
    });
    const grip = w.querySelector(".pgh");
    grip.onpointerdown = e => {
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const y0 = e.clientY, h0 = box.getBoundingClientRect().height, vh = innerHeight / 100;
      let v = pHeight();
      grip.onpointermove = m => { v = Math.max(PB_MIN, Math.min(PB_MAX, (h0 + m.clientY - y0) / vh)); w.style.setProperty("--pbh", v.toFixed(1) + "dvh"); };
      grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; S.prefs.pbh = Math.round(v); save(); fit(); };
    };
  });
}
// Part 6 の空所 [n] を描く(fill なら正解を入れる)
function p6Blanks(html, p, opt) {
  if (!p.part6) return html;
  return html.replace(/\[(\d)\]/g, (_, n) => {
    const q = p.qs[n - 1];
    return opt.fill && q ? `<span class="p6b done">${esc(q.c[q.a])}</span>` : `<span class="p6b${+n === opt.cur ? " cur" : ""}">(${n})</span>`;
  });
}
const qLabel = (p, k) => (p.part6 ? `(${k + 1}) に入る最も適切なものは?` : `${k + 1}. ${esc(p.qs[k].q)}`);
const SPEAK = typeof window.speechSynthesis !== "undefined";
// 発音する(端末の読み上げ機能.英語・少しゆっくり)
function say(text, rate = 0.9) {
  if (!SPEAK || !text) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = rate; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* 読み上げに対応していない端末 */ }
}
const speakBtn = (text, label = "発音を聞く") => (SPEAK ? `<button class="speak" data-say="${esc(text)}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/></svg></button>` : "");
function itemHTML(item, st) {
  const q = item.q;
  if (item.dom === "root") return rootItemHTML(item, st);
  if (item.dom === "usage") return usageItemHTML(item, st);
  if (item.dom === "spell") return spellItemHTML(item, st);
  if (item.dom === "order") return orderItemHTML(item, st);
  if (item.dom === "listen") return listenItemHTML(item, st);
  if (item.dom === "word") {
    const ex = esc(q.ex).replace(new RegExp("\\b(" + q.w.slice(0, -1) + "\\w*)", "i"), "<b>$1</b>");
    if (st.rev) { // 意味 → 英単語.例文の単語は空所にする
      const blank = esc(q.ex).replace(new RegExp("\\b(" + q.w.slice(0, -1) + "\\w*)", "i"), '<span class="blank">&nbsp;</span>');
      return metaHTML("word", q.d, q.id) + `<p class="small muted" style="margin:0">意味から英単語を選ぶ</p><p class="word jm">${esc(maskM(q.m, q))}</p><p class="sentence en">${blank}</p><p class="small muted">この意味の英単語は?</p>` + choicesHTML(st.choices.map(id => WORD_BY.get(id).w), st, true);
    }
    return metaHTML("word", q.d, q.id) + `<p class="word en">${esc(q.w)}${speakBtn(q.w)}</p><p class="sentence en">${ex}</p><p class="small muted">この単語の意味は?</p>` + choicesHTML(st.choices.map(m => stripM(m)), st, false);
  }
  if (item.dom === "grammar") {
    return metaHTML("grammar", q.d, q.id) + `<p class="sentence en">${esc(q.q).replace("____", '<span class="blank">&nbsp;</span>')}</p>` + choicesHTML(q.c, st, true);
  }
  const k = item.p.qs.indexOf(q);
  return metaHTML("reading", q.d, q.id) + passageHTML(item.p, null, { cur: k + 1, box: true }) + `<p class="qtext en"><b>${qLabel(item.p, k)}</b></p>` + choicesHTML(q.c, st, true);
}
// 解説(問題ごとの難易度の推移を最後に付ける)
// ブックマーク・メモ・報告の帯(js/marks.js)を解説のすぐ下に出す
function editorialHTML(item, st) { return editorialMain(item, st) + markBarHTML(itemId(item)) + dHistHTML(itemId(item)); }
function editorialMain(item, st) {
  if (item.dom === "root") return rootEditorialHTML(item);
  if (item.dom === "usage") return usageEditorialHTML(item);
  if (item.dom === "order") return orderEditorialHTML(item, st);
  if (item.dom === "listen") return listenEditorialHTML(item);
  if (item.dom === "spell") {
    const q = item.q, mine = st && normSpell(st.ans) && !spellRight(item, st) ? `<p class="small">あなたの解答:<span class="en down">${esc(st.ans)}</span></p>` : "";
    return `<div class="editorial"><h3>正しいつづり</h3><p class="word en">${esc(q.w)}${speakBtn(q.w)}</p>${mine}</div>` + editorialBody({ dom: "word", q });
  }
  return editorialBody(item).replace(/<\/div>$/, commHTML(item.q.id) + "</div>");
}
// 解説の例文(英文と訳.英文は読み上げられる.意味→英語では問題の例文が空所なので,ここで全文を見て聞ける)
const exSayHTML = q => `<h3>例文</h3><p class="en exsay">${esc(q.ex)}${speakBtn(q.ex, "例文を聞く")}</p><p>${q.ja}</p>`;
function editorialBody(item) {
  const q = item.q;
  if (item.dom === "word") {
    const root = rootOf(q);
    if (!root) { // 語根から導けない単語:意味と覚え方のメモを示す
      return `<div class="editorial"><h3>意味</h3><p class="derive"><b class="en">${esc(q.w)}</b>${speakBtn(q.w)} <b>${esc(q.m)}</b> <span class="small muted">${POS[posOf(q)] || ""}</span></p>${q.n ? `<p>${q.n}</p>` : ""}
        ${exSayHTML(q)}${confHTML(q)}</div>`;
    }
    const chain = q.p.map(partHTML).join(" + ");
    const sib = WORDS.filter(w => w.id !== q.id && rootOf(w) === root).map(w => `${w.w}(${w.m})`).join(", ");
    return `<div class="editorial"><h3>導出</h3><p class="derive">${chain} → <b>${q.m}</b></p><p>${q.n}</p>
      ${exSayHTML(q)}${confHTML(q)}${sib ? `<h3>同じ語根から導ける単語</h3><p class="en">${esc(sib)}</p>` : ""}</div>`;
  }
  if (item.dom === "grammar") {
    const t = THM[q.t];
    return `<div class="editorial"><h3>使う定理:${t.name}</h3><div class="thm">${t.s}</div>
      <p class="small muted">前提の定義:${t.def}</p><h3>この問題では</h3><p>${q.why}</p>${xHTML(q)}<h3>訳</h3><p>${q.ja}</p></div>`;
  }
  const evText = q.ev.map(e => {
    const b = item.p.s[evKey(e)];
    if (typeof b === "string") return `<p class="en"><span class="ev" style="background:var(--hl)">${p6Blanks(esc(b), item.p, { fill: true })}</span></p>`;
    // 図表が根拠のとき:行の指定があればその行だけを抜き出して示す
    const sub = !Array.isArray(e) ? b : Object.assign({}, b, b.t === "table" ? { rows: [b.rows[e[1]]] } : { items: [b.items[e[1]]] });
    return `<div class="en evfig">${blockHTML(sub)}</div>`;
  }).join("");
  return `<div class="editorial"><h3>根拠</h3>${evText}<h3>解き方</h3><p>${q.why}</p>${xHTML(q)}</div>`;
}
function confHTML(q) {
  const cs = confusables(q);
  return cs.length ? `<h3>取り違えやすい語</h3><div class="cwlist">${cs.map(w => `<div class="cwrow"><b class="en">${esc(w.w)}</b><span>${esc(w.m)}</span></div>`).join("")}</div>` : "";
}
// 誤答の選択肢ごとの説明(q.x は選択肢と同じ並び.正解の位置は空でよい)
function xHTML(q) {
  if (!q.x) return "";
  return `<h3>ほかの選択肢</h3><div class="xlist">${q.c.map((c, i) => (i === q.a || !q.x[i] ? "" : `<div class="xrow"><b class="en">${esc(c)}</b><span>${q.x[i]}</span></div>`)).join("")}</div>`;
}
function markChoices(root, item, st) {
  root.querySelectorAll(".choice").forEach(b => {
    const i = +b.dataset.i;
    b.disabled = true;
    const right = i >= 0 && (item.dom === "word" ? wordRight(item, st, i) : item.dom === "root" ? rootRight(item, st, i) : item.dom === "usage" ? usageRight(item, st, i) : i === item.q.a);
    if (right) b.classList.add("right"); else if (i === st.sel) b.classList.add("wrong");
    // 単語:判定後,各選択肢がどの単語か(逆向きならその意味)を示す.誤答の選択肢もついでに覚えられる
    const w = item.dom === "word" && i >= 0 && (st.rev ? WORD_BY.get(st.choices[i]) : WORD_BY_M.get(st.choices[i]));
    if (w && !b.querySelector(".cw")) b.insertAdjacentHTML("beforeend", choiceWordHTML(w, st.rev));
    // 長文:判定後,各選択肢の訳を出す(選んだ選択肢が何を言っていたか分かるように)
    const cj = item.dom === "reading" && i >= 0 && item.q.cj && item.q.cj[i];
    if (cj && !b.querySelector(".cj")) (b.querySelector(".ct") || b).insertAdjacentHTML("beforeend", `<span class="cj">${esc(cj)}</span>`);
    // 正解と自分の解答を文字でも示す(色だけに頼らない)
    if (!b.querySelector(".cmark") && (right || i === st.sel)) {
      b.insertAdjacentHTML("beforeend", `<span class="cmark ${right ? "ok" : "ng"}">${right ? "正解" : "あなたの解答"}</span>`);
    }
  });
}
// 誤答の選択肢には,その単語の過去の状態(AC / WA)を付けない.今回の正誤と紛らわしいため
function choiceWordHTML(w, rev) {
  return `<span class="cw">${rev ? `<span class="jm">${esc(w.m)}</span>` : `<b class="en">${esc(w.w)}</b>`}</span>`;
}
// 本番の結果など,選択肢を表示しない画面で使う一覧
function choiceWordsHTML(item, st) {
  return `<div class="cwlist">${st.choices.map((c, i) => {
    const w = st.rev ? WORD_BY.get(c) : WORD_BY_M.get(c), cls = wordRight(item, st, i) ? " right" : i === st.sel ? " wrong" : "";
    return `<div class="cwrow${cls}"><b class="en">${esc(w ? w.w : "")}</b><span>${esc(w ? w.m : c)}</span></div>`;
  }).join("")}</div>`;
}
function bindChoices(root, st, onPick) {
  root.querySelectorAll(".choice").forEach(b => b.onclick = () => {
    st.sel = +b.dataset.i;
    root.querySelectorAll(".choice").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    if (onPick) onPick();
  });
}
