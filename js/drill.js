"use strict";
/* 英語ジャッジ:解き直し・復習・未挑戦(練習モードの入口)
 *   - 間違えた問題(最後の結果が WA):総合(全分野を古い順に混ぜる)か,分野ごとに解き直す
 *   - 復習の時期が来た問題:単語と文法の間隔反復(S.srs)で,復習の日が来たもの
 *   - 未挑戦の問題:まだ一度も解いていない問題を,今の実力に近い難易度から
 *   - 苦手な単語:取り違えやすい語と一緒に(solve.js の startWeakWords)
 * どれも1回 DRILL_N 問(長文は DRILL_P 題)まで.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const DRILL_N = 20, DRILL_P = 5;
const DRILL_DOMS = { all: "総合", word: "単語", grammar: "文法", reading: "長文" };
const lastT = id => (S.res[id] && S.res[id].t) || 0;

// 間違えた問題(古い順).dom が all なら全分野を混ぜる
function waQueue(dom = "all") {
  const out = [];
  if (dom === "all" || dom === "word") out.push(...WORDS.filter(w => statusOf(w.id) === "WA").map(w => ({ dom: "word", id: w.id, t: lastT(w.id) })));
  if (dom === "all" || dom === "grammar") out.push(...GRAM.filter(q => statusOf(q.id) === "WA").map(q => ({ dom: "grammar", id: q.id, t: lastT(q.id) })));
  if (dom === "all" || dom === "reading") out.push(...READING.filter(p => passageStatus(p) === "WA").map(p => ({ dom: "reading", id: p.id, t: Math.max(...p.qs.map(q => lastT(q.id))) })));
  return out.sort((a, b) => a.t - b.t);
}
// 復習の時期が来た問題(単語と文法.復習の日の早い順)
function dueQueue(dom = "all") {
  const now = Date.now(), out = [];
  const add = (d, list) => list.forEach(q => { const s = S.srs[q.id]; if (s && s.due <= now) out.push({ dom: d, id: q.id, t: s.due }); });
  if (dom === "all" || dom === "word") add("word", WORDS);
  if (dom === "all" || dom === "grammar") add("grammar", GRAM);
  return out.sort((a, b) => a.t - b.t);
}
// 未挑戦の問題(今の実力に近い難易度から).総合は単語・文法・長文を交互に並べる
function unseenQueue(dom = "all") {
  const near = (list, key) => list.map(q => ({ q, s: Math.abs(q.d - estimate(key)) + Math.random() * 150 })).sort((a, b) => a.s - b.s).map(x => x.q);
  const w = () => near(WORDS.filter(q => !S.res[q.id]), "word").map(q => ({ dom: "word", id: q.id }));
  const g = () => near(GRAM.filter(q => !S.res[q.id]), "grammar").map(q => ({ dom: "grammar", id: q.id }));
  const r = () => near(READING.filter(p => !passageStatus(p)).map(p => ({ id: p.id, d: passageD(p) })), "reading").map(p => ({ dom: "reading", id: p.id }));
  if (dom === "word") return w();
  if (dom === "grammar") return g();
  if (dom === "reading") return r();
  // 総合:単語2・文法2・長文1 の割合で混ぜる
  const W = w(), G = g(), R = r(), out = [];
  while (W.length || G.length || R.length) {
    out.push(...W.splice(0, 2), ...G.splice(0, 2), ...R.splice(0, 1));
  }
  return out;
}
const unseenCount = dom => dom === "word" ? WORDS.filter(q => !S.res[q.id]).length : dom === "grammar" ? GRAM.filter(q => !S.res[q.id]).length
  : dom === "reading" ? READING.filter(p => !passageStatus(p)).length : unseenCount("word") + unseenCount("grammar") + unseenCount("reading");

const DRILLS = {
  wa: { name: "間違えた問題", q: waQueue, empty: "間違えた問題はありません." },
  due: { name: "復習の時期", q: dueQueue, empty: "復習の時期が来た問題はありません." },
  new: { name: "未挑戦", q: unseenQueue, empty: "未挑戦の問題はありません." }
};
// 1回分(問題は DRILL_N まで,長文は DRILL_P 題まで)を作って解き始める
function startDrill(kind, dom = "all", from = "drill") {
  const D = DRILLS[kind], all = D.q(dom), q = [];
  let p = 0;
  for (const x of all) {
    if (q.length >= DRILL_N) break;
    if (x.dom === "reading") { if (p >= DRILL_P) continue; p++; }
    q.push({ dom: x.dom, id: x.id });
  }
  if (!q.length) { toast(D.empty); return; }
  startQueue(q, q[0].dom, q[0].id, `${D.name}(${DRILL_DOMS[dom]})`, from);
}
/* ---------------- 今日のおすすめ(15分) ----------------
 * 復習の時期が来た問題(単語・文法)→ 苦手な定理のまだ AC でない問題 → 未挑戦(単語・文法・長文1題)の順に1つの流れにする.
 * 足りなければ間違えた問題で埋める.平日の15分(約15〜18問)に合わせる. */
const MENU = { due: 8, weak: 4, word: 3, gram: 2, read: 1, min: 12 };
// 苦手な定理:解いた回数が3回以上で,正答率の低い順(記録の「苦手な定理」と同じ)
function weakTheorems(n = 5) {
  return Object.keys(THM).map(k => {
    let ac = 0, wa = 0;
    GRAM.forEach(q => { const r = q.t === k && S.res[q.id]; if (r) { ac += r.ac; wa += r.wa; } });
    return { k, n: ac + wa, rate: ac + wa ? ac / (ac + wa) : 1 };
  }).filter(x => x.n >= 3 && x.rate < 0.8).sort((a, b) => a.rate - b.rate || b.n - a.n).slice(0, n);
}
/* 長文で調べた単語を,別の長文の中で復習する.
 * まだの語:LOOK_DAYS 日以内に調べ,そのあと「その語が出る別の長文」の設問を AC していない語.
 * 今日のおすすめの長文は,まだの語を一番多く含む長文(調べた長文と,最近7日に解いた長文は除く.未挑戦 → WA → AC の順)にする */
const LOOK_DAYS = 30;
function lookedPending() {
  const now = Date.now(), lk = Object.entries(S.looked || {}).filter(([id, v]) => v && now - v.t < LOOK_DAYS * DAY && WORD_BY.has(id));
  if (!lk.length) return [];
  const acAt = new Map(); // 長文ごとの最後の AC の時刻
  for (const [id, t, ok] of S.att) { if (!ok) continue; const p = Q_PASSAGE.get(id); if (p && t > (acAt.get(p.id) || 0)) acAt.set(p.id, t); }
  return lk.filter(([id, v]) => !READING.some(p => p.id !== v.p && (acAt.get(p.id) || 0) > v.t && passageWords(p).some(w => w.id === id))).map(([id, v]) => ({ id, t: v.t, p: v.p }));
}
function lookedReading(pend = lookedPending()) {
  if (!pend.length) return null;
  const ids = new Set(pend.map(x => x.id)), from = new Set(pend.map(x => x.p)), recent = Date.now() - 7 * DAY;
  const last = new Map();
  for (const [id, t] of S.att) { const p = Q_PASSAGE.get(id); if (p && t > (last.get(p.id) || 0)) last.set(p.id, t); }
  const rank = p => { const s = passageStatus(p); return !s ? 0 : s === "WA" ? 1 : 2; };
  let best = null;
  for (const p of READING) {
    if (from.has(p.id) || (last.get(p.id) || 0) > recent) continue;
    const n = passageWords(p).filter(w => ids.has(w.id)).length;
    if (!n) continue;
    if (!best || n > best.n || (n === best.n && rank(p) < best.r)) best = { p, n, r: rank(p) };
  }
  return best;
}
function menuQueue() {
  const q = [], seen = new Set(), parts = { due: 0, weak: 0, new: 0, wa: 0, look: 0 };
  const add = (u, part) => { const k = u.dom + ":" + u.id; if (seen.has(k)) return; seen.add(k); q.push({ dom: u.dom, id: u.id }); parts[part]++; };
  dueQueue("all").slice(0, MENU.due).forEach(u => add(u, "due"));
  const wt = weakTheorems(1)[0];
  if (wt) GRAM.filter(x => x.t === wt.k && statusOf(x.id) !== "AC").sort((a, b) => a.d - b.d).slice(0, MENU.weak).forEach(x => add({ dom: "grammar", id: x.id }, "weak"));
  unseenQueue("word").slice(0, MENU.word).forEach(u => add(u, "new"));
  unseenQueue("grammar").slice(0, MENU.gram).forEach(u => add(u, "new"));
  const lr = lookedReading();
  if (lr) add({ dom: "reading", id: lr.p.id }, "look");
  else unseenQueue("reading").slice(0, MENU.read).forEach(u => add(u, "new"));
  if (q.length < MENU.min) waQueue("all").filter(u => u.dom !== "reading").slice(0, MENU.min - q.length).forEach(u => add(u, "wa"));
  return { q, parts, thm: wt ? THM[wt.k].name : null };
}
function startMenu(from = "home") {
  const m = menuQueue();
  if (!m.q.length) { toast("今日のおすすめにする問題がありません."); return; }
  startQueue(m.q, m.q[0].dom, m.q[0].id, "今日のおすすめ", from);
}
function menuTileText() {
  const { q, parts, thm } = menuQueue();
  return [parts.due ? `復習 ${parts.due}` : "", parts.weak ? `苦手な定理「${thm}」${parts.weak}` : "", parts.new ? `未挑戦 ${parts.new}` : "", parts.look ? "調べた単語が出る長文 1" : "", parts.wa ? `解き直し ${parts.wa}` : ""].filter(Boolean).join(" · ") + `(${q.length} 問)`;
}
// 互換:前のホームの「WA を解き直す」
function startWaReview(dom = "all") { startDrill("wa", dom, "home"); }

/* ---------------- 難易度を選んでランダム ----------------
 * 難易度の幅 [lo, hi] と対象(未 AC / 未挑戦 / すべて)から,ランダムに1回分を出す.問題一覧の色帯の「ランダム」もこれを使う. */
const RND_TGT = { notac: "未 AC", new: "未挑戦", all: "すべて" };
function rangeUnits(dom, lo, hi, tgt) {
  const inR = d => d >= lo && d <= hi;
  const okS = s => tgt === "all" || (tgt === "notac" && s !== "AC") || (tgt === "new" && !s);
  const out = [];
  if (dom === "all" || dom === "word") out.push(...WORDS.filter(q => inR(q.d) && okS(statusOf(q.id))).map(q => ({ dom: "word", id: q.id })));
  if (dom === "all" || dom === "grammar") out.push(...GRAM.filter(q => inR(q.d) && okS(statusOf(q.id))).map(q => ({ dom: "grammar", id: q.id })));
  if (dom === "all" || dom === "reading") out.push(...READING.filter(p => inR(passageD(p)) && okS(passageStatus(p))).map(p => ({ dom: "reading", id: p.id })));
  return out;
}
function startRandom(dom, lo, hi, tgt, from = "drill", label = "") {
  let list = shuffle(rangeUnits(dom, lo, hi, tgt));
  if (dom === "all") { // 総合は単語2・文法2・長文1 の割合で混ぜる(長文ばかりにならないように)
    const by = d => list.filter(x => x.dom === d), W = by("word"), G = by("grammar"), R = by("reading");
    list = [];
    while (W.length || G.length || R.length) list.push(...W.splice(0, 2), ...G.splice(0, 2), ...R.splice(0, 1));
  }
  const q = []; let p = 0;
  for (const x of list) {
    if (q.length >= DRILL_N) break;
    if (x.dom === "reading") { if (p >= DRILL_P) continue; p++; }
    q.push(x);
  }
  if (!q.length) { toast("この範囲に当てはまる問題はありません."); return; }
  startQueue(q, q[0].dom, q[0].id, label || `ランダム ${lo}〜${hi}(${RND_TGT[tgt]})`, from);
}
// 選んだ幅と対象は端末ごとに覚える.初めは今の実力の前後
function rndPref() {
  const e = Math.round(estimate("all") / 100) * 100;
  return Object.assign({ dom: "all", lo: Math.max(0, e - 200), hi: e + 200, tgt: "notac" }, S.prefs.rnd || {});
}
function rndHTML() {
  const r = rndPref(), n = rangeUnits(r.dom, r.lo, r.hi, r.tgt).length;
  const opts = v => Array.from({ length: 33 }, (_, i) => i * 100).map(x => `<option value="${x}"${x === v ? " selected" : ""}>${x}</option>`).join("");
  const seg = (k, list) => `<div class="seg sm" role="group">${list.map(([v, t]) => `<button data-rd="${k}:${v}" aria-pressed="${r[k] === v}">${t}</button>`).join("")}</div>`;
  return `<section class="rsec drill" id="rnd"><h2>難易度を選んでランダム</h2>
    <p class="small muted rnote">難易度の幅と対象を選ぶと,その中からランダムに出します(1回 ${DRILL_N} 問まで,長文は ${DRILL_P} 題まで).色を押すと,その色の幅になります.</p>
    ${seg("dom", Object.entries(DRILL_DOMS))}
    <div class="rndtiers">${TIERS.map((t, i) => { const hi = TIERS[i + 1] ? TIERS[i + 1].min - 1 : 3200; return `<button class="rtier${r.lo === t.min && r.hi === hi ? " on" : ""}" data-rt="${t.min}:${hi}"><span class="dot" style="--rc:var(${t.color})"></span>${t.name}</button>`; }).join("")}</div>
    <div class="row rndrange"><label class="small muted" for="rnd-lo">難易度</label><select id="rnd-lo" aria-label="下限">${opts(r.lo)}</select><span>〜</span><select id="rnd-hi" aria-label="上限">${opts(r.hi)}</select></div>
    ${seg("tgt", Object.entries(RND_TGT))}
    <div class="row" style="margin-top:8px"><button class="btn grow" id="rnd-go"${n ? "" : " disabled"}>ランダムに解く</button><span class="small muted" id="rnd-n">対象 ${n} 問</span></div>
  </section>`;
}
function bindRnd() {
  const box = $("#rnd"); if (!box) return;
  const set = o => {
    const r = Object.assign(rndPref(), o);
    if (r.lo > r.hi) [r.lo, r.hi] = [r.hi, r.lo];
    S.prefs.rnd = r; save();
    box.outerHTML = rndHTML(); bindRnd();
  };
  box.querySelectorAll("[data-rd]").forEach(b => b.onclick = () => { const [k, v] = b.dataset.rd.split(":"); set({ [k]: v }); });
  box.querySelectorAll("[data-rt]").forEach(b => b.onclick = () => { const [lo, hi] = b.dataset.rt.split(":").map(Number); set({ lo, hi }); });
  $("#rnd-lo").onchange = e => set({ lo: +e.target.value });
  $("#rnd-hi").onchange = e => set({ hi: +e.target.value });
  $("#rnd-go").onclick = () => { const r = rndPref(); startRandom(r.dom, r.lo, r.hi, r.tgt, "drill"); };
}

/* 苦手をなくす:3つの画面を上のタブで切り替える(今やる = drill,地図 = weakmap,傾向 = trend.js/weakmap.js)
 * 前は解き直し・弱点の地図・定理の木・記録の分析(解く速さ)に入口が分かれていて,どこを見ればよいか分かりにくかった */
const WEAK_TABS = [["drill", "今やる"], ["weakmap", "地図"], ["trend", "傾向"]];
const WEAK_TITLE = { drill: "今やること", weakmap: "弱点の地図", trend: "間違いの傾向" };
function weakHeadHTML(cur) {
  return `<div class="shophead"><div><div class="lab">苦手をなくす</div><b class="dtitle">${WEAK_TITLE[cur]}</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
  <div class="seg wtabs" role="group" aria-label="苦手をなくす">${WEAK_TABS.map(([v, t]) => `<button data-go="${v}" aria-pressed="${v === cur}">${t}</button>`).join("")}</div>`;
}
/* 画面:今やること(解き直し・復習・特訓・未挑戦を1行ずつ.数の横の ▶ で総合,下の小さいボタンで分野ごと) */
function drillHTML() {
  const weak = weakWords().length, slow = slowIds().length, wk = wmWeakest();
  const wa = waQueue("all").length, due = dueQueue("all").length, nw = unseenCount("all");
  const chips = (kind, doms, count) => doms.map(d => { const n = count(d); return `<button class="dchip" data-drill="${kind}:${d}" ${n ? "" : "disabled"}>${DRILL_DOMS[d]} ${n}</button>`; }).join("");
  const go = (attrs, n, unit) => `<button class="btn sm dgo" ${attrs} ${n ? "" : "disabled"}>▶ ${n} ${unit}</button>`;
  const row = (id, title, n, btn, sub, ch = "") => `<section class="drow${n ? "" : " empty"}" id="${id}"><div class="drh"><div class="drt"><b>${title}</b><span class="small muted">${sub}</span></div>${btn}</div>${ch && n ? `<div class="dchips">${ch}</div>` : ""}</section>`;
  return weakHeadHTML("drill") + `<p class="small muted">上から順に解くと,効率よく苦手が減ります(1回 ${DRILL_N} 問まで.長文は ${DRILL_P} 題まで).</p>
    <div class="drows">
    ${row("dr-wa", "間違えた問題", wa, go('data-drill="wa:all"', wa, "問"), "最後が WA の問題を古い順に", chips("wa", ["word", "grammar", "reading"], d => waQueue(d).length))}
    ${row("dr-due", "復習の時期", due, go('data-drill="due:all"', due, "問"), "単語と文法.間を空けてもう一度", chips("due", ["word", "grammar"], d => dueQueue(d).length))}
    ${row("dr-map", "おまかせ特訓", wk.length, go('id="dr-tk"', wk.length, "マス"), wk.length ? `苦手:${wk.map(k => esc(wmName(k))).join(" · ")}` : "苦手なマスはまだありません(「地図」で選べます)")}
    ${row("dr-slow", "時間がかかった問題", slow, go('data-act="slow"', slow, "問"), "AC だけれど時間がかかった問題")}
    ${row("dr-weak", "苦手な単語", weak, go('data-go="weak"', weak, "語"), "何度も間違えた単語を,似た語と並べて")}
    ${row("dr-new", "未挑戦の問題", nw, go('data-drill="new:all"', nw, "問"), "今の実力に近い難易度から", chips("new", ["word", "grammar", "reading"], unseenCount))}
    </div>
    <div id="rnd">${rndHTML()}</div>
    <div id="dr-marks">${marksHTML()}</div>`;
}
function bindDrill() {
  $$("[data-drill]").forEach(b => b.onclick = () => { const [k, d] = b.dataset.drill.split(":"); startDrill(k, d, "drill"); });
  bindRnd();
  bindMarks();
  const tk = $("#dr-tk"); if (tk) tk.onclick = () => startTraining(wmWeakest(), "drill");
}
// 長文を解く前に:前に別の長文で調べた単語がこの長文に出ることを知らせる(意味は出さない)
function lookedNoteHTML(p) {
  const pend = lookedPending().filter(x => x.p !== p.id);
  if (!pend.length) return "";
  const ws = passageWords(p).filter(w => pend.some(x => x.id === w.id));
  return ws.length ? `<p class="small lookednote">📖 前に調べた単語が出てきます:${ws.slice(0, 6).map(w => `<b class="en">${esc(w.w)}</b>`).join(", ")}${ws.length > 6 ? ` ほか ${ws.length - 6} 語` : ""}.意味を思い出しながら読みましょう.</p>` : "";
}
