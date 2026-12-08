"use strict";
/* 英語ジャッジ:弱点の地図(画面 weakmap)
 *   文法は定理ごと,単語は品詞 × 難易度の色帯ごと,長文は文書の種類ごとに,正答率を色の濃さで並べる.
 *   正答率は問題ごとの成績(S.res の AC と WA の回数)の合計から出す.解いた回数が WM_MIN 未満のところは灰色(まだ分からない).
 *   特訓:マスを押して選び(いくつでも),「特訓を始める」で選んだマスの問題を混ぜて解く(startTraining).
 *     出す順は WA → 未挑戦(易しい順)→ 前に WA があった AC.間違えた単語・文法は TK_GAP 問あとにもう一度出す(1問1回).
 *     終わると(途中でやめても)結果の画面(view train)で,マスごとの正答率の変化と,もう一度で正解した問題を出す.
 *     結果は記録(att・res)から分かるので保存しない.選んだ問題数は S.prefs.tkn(端末ごと).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const WM_MIN = 3;
let wmSort = "order"; // 文法の並び:定理の順 / 苦手な順
const wmSel = new Set(); // 特訓に選んだマス
// 問題の一覧の成績の合計
function wmStat(ids) {
  let ac = 0, wa = 0, tried = 0;
  ids.forEach(id => { const r = S.res[id]; if (r) { ac += r.ac || 0; wa += r.wa || 0; tried++; } });
  const n = ac + wa;
  return { ac, wa, n, tried, all: ids.length, rate: n ? ac / n : null };
}
// 正答率 → 色の段階(0 まだ分からない,1 苦手 … 4 得意)
const wmLevel = s => (s.n < WM_MIN ? 0 : s.rate >= 0.85 ? 4 : s.rate >= 0.7 ? 3 : s.rate >= 0.55 ? 2 : 1);
const wmPct = s => (s.n ? `${Math.round(100 * s.rate)}%` : "-");
const WM_LEGEND = ["まだ分からない", "苦手(55% 未満)", "もう少し(55〜70%)", "まずまず(70〜85%)", "得意(85% 以上)"];
// 単語の品詞(熟語・前置詞などはまとめる)と,長文の種類
const WM_POS = { v: "動詞", n: "名詞", a: "形容詞", d: "副詞", x: "熟語など" };
const wmPosOf = w => { const p = posOf(w); return p === "p" ? "x" : p; };
const tierIx = d => { let i = 0; TIERS.forEach((t, k) => { if (d >= t.min) i = k; }); return i; };
const WM_READ = {
  p6: { name: "Part 6(穴埋め)", f: p => p.part6 },
  multi: { name: "複数の文書", f: p => !p.part6 && p.s.filter(b => typeof b === "object" && b.t === "doc").length >= 1 },
  fig: { name: "図表つき", f: p => !p.part6 && p.s.some(b => typeof b === "object" && (b.t === "table" || b.t === "bar")) },
  edu: { name: "教養", f: p => /教養/.test(p.kind) },
  gen: { name: "一般の文章", f: p => /^一般/.test(p.kind) },
  stmt: { name: "問題文", f: p => /^問題文/.test(p.kind) },
  long: { name: "長い文書", f: p => /長文/.test(p.kind) || p.s.length >= 14 },
  one: { name: "ふつうの文書(1つ)", f: p => !p.part6 && !/^(一般|問題文)/.test(p.kind) && !p.s.some(b => typeof b === "object") }
};
const wmCellAttr = (key, s) => `data-wm="${key}" class="wmc wl${wmLevel(s)}${wmSel.has(key) ? " sel" : ""}" aria-pressed="${wmSel.has(key)}" title="${s.n ? `${s.ac} AC / ${s.wa} WA` : "まだ解いていない"}"`;
function renderWeakMap() {
  // 文法:定理ごと
  let thms = Object.keys(THM).map(k => ({ k, s: wmStat(GRAM.filter(q => q.t === k).map(q => q.id)) }));
  if (wmSort === "weak") thms = thms.slice().sort((a, b) => (a.s.n < WM_MIN) - (b.s.n < WM_MIN) || (a.s.rate == null ? 2 : a.s.rate) - (b.s.rate == null ? 2 : b.s.rate));
  // 単語:品詞 × 色帯
  const cell = {};
  WORDS.forEach(w => { const k = `${wmPosOf(w)}:${tierIx(w.d)}`; (cell[k] = cell[k] || []).push(w.id); });
  const wordRows = Object.entries(WM_POS).map(([p, name]) => `<tr><th>${name}</th>${TIERS.map((t, i) => {
    const ids = cell[`${p}:${i}`] || [];
    if (!ids.length) return `<td class="wmc none"></td>`;
    const s = wmStat(ids);
    return `<td><button ${wmCellAttr(`w:${p}:${i}`, s)} aria-label="${name} ${t.name}色 ${wmPct(s)}">${s.n ? Math.round(100 * s.rate) : ""}</button></td>`;
  }).join("")}</tr>`).join("");
  // 長文:種類ごと(設問の成績)
  const reads = Object.entries(WM_READ).map(([k, r]) => { const ps = READING.filter(r.f); return { k, name: r.name, ps, s: wmStat(ps.flatMap(p => p.qs.map(q => q.id))) }; }).filter(x => x.ps.length);
  const total = wmStat([...WORDS.map(w => w.id), ...GRAM.map(q => q.id), ...READING.flatMap(p => p.qs.map(q => q.id))]);
  $("#main").innerHTML = `${weakHeadHTML("weakmap")}
    <p class="small muted">色が濃い赤ほど苦手,緑ほど得意です(AC と WA の回数から.${WM_MIN} 回未満は灰色).全体の正答率は ${wmPct(total)}.</p>
    ${trainCardHTML()}
    <div class="wmlegend">${WM_LEGEND.map((t, i) => `<span><i class="wmc wl${i}"></i>${t}</span>`).join("")}</div>
    <section class="rsec"><h2>文法(定理ごと)</h2>
      <p class="small"><button class="linkbtn" data-go="thmtree">🌳 定理の木で前提とのつながりを見る</button></p>
      <div class="seg sm" role="group" style="margin-bottom:8px">${[["order", "定理の順"], ["weak", "苦手な順"]].map(([v, t]) => `<button data-wms="${v}" aria-pressed="${wmSort === v}">${t}</button>`).join("")}</div>
      <div class="wmthms">${thms.map(({ k, s }) => `<button ${wmCellAttr(`t:${k}`, s)}><b>${esc(THM[k].name)}</b><span class="small">${wmPct(s)}${s.n ? ` · ${s.n}回` : ""}</span></button>`).join("")}</div></section>
    <section class="rsec"><h2>単語(品詞 × 難易度)</h2>
      <div class="wmscroll"><table class="wmtable"><thead><tr><th></th>${TIERS.map(t => `<th><span class="dot" style="--rc:var(${t.color})"></span>${t.name}</th>`).join("")}</tr></thead><tbody>${wordRows}</tbody></table></div>
      <p class="small muted">数字は正答率(%).難易度は色帯(灰 0〜,茶 400〜,緑 800〜 …).</p></section>
    <section class="rsec"><h2>長文(文書の種類)</h2>
      <div class="wmthms">${reads.map(x => `<button ${wmCellAttr(`r:${x.k}`, x.s)}><b>${x.name}</b><span class="small">${wmPct(x.s)}${x.s.n ? ` · 設問 ${x.s.n}回` : ""} · ${x.ps.length}題</span></button>`).join("")}</div>${evpHTML()}</section>`;
  $$("[data-wms]").forEach(b => b.onclick = () => { wmSort = b.dataset.wms; renderWeakMap(); });
  $("#main").insertAdjacentHTML("beforeend", `<div class="wmbar" id="wmbar"></div>`);
  $$("[data-wm]").forEach(b => b.onclick = () => wmToggle(b.dataset.wm));
  bindTrain();
  const eg = $("#evp-go"); if (eg) eg.onclick = startEvGuess;
  wmBar();
  bindGo();
}
// マスを選ぶ・外す(描き直さずに印だけ変える.表の位置がずれないように)
function wmToggle(key) {
  if (wmSel.has(key)) wmSel.delete(key); else wmSel.add(key);
  $$(`[data-wm="${key}"]`).forEach(b => { b.classList.toggle("sel", wmSel.has(key)); b.setAttribute("aria-pressed", wmSel.has(key)); });
  wmBar();
}
// 画面の下の帯:選んだマスと「特訓を始める」
function wmBar() {
  const bar = $("#wmbar"); if (!bar) return;
  const keys = [...wmSel];
  bar.hidden = !keys.length;
  if (!keys.length) { bar.innerHTML = ""; return; }
  bar.innerHTML = `<div class="wmbar-in"><div class="wmbar-t"><b>${keys.length} マスを選択中 · ${tkLen()} 問</b><span class="small">${keys.map(k => esc(wmName(k))).join(" · ")}</span></div>
    <button class="btn ghost sm" id="wm-clear">選び直す</button><button class="btn sm" id="wm-go">特訓を始める</button></div>`;
  $("#wm-clear").onclick = () => { wmSel.clear(); $$("[data-wm].sel").forEach(b => { b.classList.remove("sel"); b.setAttribute("aria-pressed", "false"); }); wmBar(); };
  $("#wm-go").onclick = () => startTraining(keys);
}
/* ---------------- 特訓 ---------------- */
const TK_LEN = [10, 20, 30], TK_GAP = 3, TK_READ = 3;
const tkLen = () => (TK_LEN.includes(S.prefs.tkn) ? S.prefs.tkn : 20);
let trainRes = null; // 結果の画面に出す今回の特訓(保存しない)
// マス(key)の問題の id(設問の id)と名前
function wmIds(key) {
  const [k, a, b] = key.split(":");
  if (k === "t") return GRAM.filter(q => q.t === a).map(q => q.id);
  if (k === "w") return WORDS.filter(w => wmPosOf(w) === a && tierIx(w.d) === +b).map(w => w.id);
  return READING.filter(WM_READ[a].f).flatMap(p => p.qs.map(q => q.id));
}
function wmName(key) {
  const [k, a, b] = key.split(":");
  return k === "t" ? THM[a].name : k === "w" ? `単語 ${WM_POS[a]} · ${TIERS[+b].name}色` : `長文 ${WM_READ[a].name}`;
}
// マスの問題を特訓で出す順に:WA(古い順)→ 未挑戦(易しい順)→ 前に WA があった AC(古い順)→ ほかの AC
function wmUnits(key) {
  const [k, a, b] = key.split(":");
  const one = (dom, id, d, ids) => {
    const s = dom === "reading" ? passageStatus(PASS_BY.get(id)) : statusOf(id);
    const had = ids.some(x => (S.res[x] || {}).wa), t = Math.max(0, ...ids.map(lastT));
    return { dom, id, d, t, r: s === "WA" ? 0 : !s ? 1 : had ? 2 : 3 };
  };
  let us;
  if (k === "t") us = GRAM.filter(q => q.t === a).map(q => one("grammar", q.id, q.d, [q.id]));
  else if (k === "w") us = WORDS.filter(w => wmPosOf(w) === a && tierIx(w.d) === +b).map(w => one("word", w.id, w.d, [w.id]));
  else us = READING.filter(WM_READ[a].f).map(p => one("reading", p.id, passageD(p), p.qs.map(q => q.id)));
  return us.sort((x, y) => x.r - y.r || (x.r === 1 ? x.d - y.d : x.t - y.t));
}
// 選んだマスから1つずつ順に取り,混ぜて n 問にする(長文は TK_READ 題まで)
function trainQueue(keys, n) {
  const lists = keys.map(wmUnits), q = [], seen = new Set();
  let reads = 0;
  while (q.length < n && lists.some(l => l.length)) {
    for (const l of lists) {
      while (l.length && q.length < n) {
        const x = l.shift();
        if (seen.has(x.id) || (x.dom === "reading" && reads >= TK_READ)) continue;
        seen.add(x.id); if (x.dom === "reading") reads++;
        q.push({ dom: x.dom, id: x.id });
        break;
      }
    }
  }
  return q;
}
// 苦手なマス(解いた回数が WM_MIN 以上で,正答率の低い順.得意なマスは選ばない)
function wmWeakest(n = 3) {
  const keys = [...Object.keys(THM).map(k => `t:${k}`), ...Object.keys(WM_POS).flatMap(p => TIERS.map((_, i) => `w:${p}:${i}`)), ...Object.keys(WM_READ).map(k => `r:${k}`)];
  return keys.map(k => ({ k, s: wmStat(wmIds(k)) })).filter(x => x.s.all && x.s.n >= WM_MIN && x.s.rate < 0.85)
    .sort((a, b) => a.s.rate - b.s.rate || b.s.n - a.s.n).slice(0, n).map(x => x.k);
}
function startTraining(keys, from = "weakmap") {
  const q = trainQueue(keys, tkLen());
  if (!q.length) { toast("このマスには出せる問題がありません."); return; }
  const before = Object.fromEntries(keys.map(k => [k, wmStat(wmIds(k))]));
  startQueue(q, q[0].dom, q[0].id, `特訓:${keys.length === 1 ? wmName(keys[0]) : `${keys.length} マス`}`, from);
  pState.train = { keys, before, retried: [], fixed: [], log: [] };
  render();
}
// 判定のたびに(solve.js の judgeSingle から).間違えた単語・文法は TK_GAP 問あとにもう一度並べる
function trainJudge(id, ok, dom) {
  const tr = pState.train, cur = pState.queue[pState.qi];
  tr.log.push({ id, ok, retry: !!(cur && cur.retry) });
  if (cur && cur.retry) { if (ok) tr.fixed.push(id); return; }
  if (!ok && (dom === "word" || dom === "grammar") && !tr.retried.includes(id)) {
    tr.retried.push(id);
    pState.queue.splice(Math.min(pState.queue.length, pState.qi + 1 + TK_GAP), 0, { dom, id, retry: true });
  }
}
// 特訓を終えたとき(solve.js の backToList から)
function trainShow(tr, z) { trainRes = Object.assign({}, tr, { sess: z }); go("train"); }
function trainCardHTML() {
  const weak = wmWeakest();
  return `<section class="rsec tkcard"><h2>🎯 特訓モード</h2>
    <p class="small muted">マスを押して選び(いくつでも),下に出る「特訓を始める」を押します.選んだマスの問題を混ぜて,WA → 未挑戦の順に出します.<b>間違えた問題は ${TK_GAP} 問あとにもう一度</b>出ます.終わると,マスごとの正答率の変化が分かります.</p>
    <div class="row tkrow"><span class="small">1回の問題数</span><div class="seg sm" role="group" aria-label="1回の問題数">${TK_LEN.map(n => `<button data-tkn="${n}" aria-pressed="${tkLen() === n}">${n}</button>`).join("")}</div></div>
    <button class="btn grow" id="tk-auto"${weak.length ? "" : " disabled"}>おまかせ特訓${weak.length ? `(苦手な ${weak.length} マス)` : ""}</button>
    <p class="small muted" style="margin:6px 0 0">${weak.length ? `苦手:${weak.map(k => esc(wmName(k))).join(" · ")}` : `どのマスもまだ ${WM_MIN} 回解いていないか,正答率が 85% 以上です.マスを選んで特訓できます.`}</p></section>`;
}
function bindTrain() {
  $$("[data-tkn]").forEach(b => b.onclick = () => { S.prefs.tkn = +b.dataset.tkn; save(); $$("[data-tkn]").forEach(x => x.setAttribute("aria-pressed", x === b)); wmBar(); });
  const a = $("#tk-auto"); if (a) a.onclick = () => { const w = wmWeakest(); if (w.length) startTraining(w); };
}
// 結果の画面:今回の成績・もう一度で正解した問題・マスごとの正答率の変化
function renderTrain() {
  const r = trainRes;
  if (!r) { go("weakmap"); return; }
  const z = r.sess, pct = Math.round(100 * z.ac / z.n);
  const last = new Map(); r.log.forEach(x => last.set(x.id, x.ok));
  const still = [...last].filter(([, ok]) => !ok).map(([id]) => id); // 最後の解答が WA のまま
  const rows = r.keys.map(k => {
    const a = r.before[k], b = wmStat(wmIds(k));
    const d = a.rate != null && b.rate != null ? Math.round(100 * b.rate) - Math.round(100 * a.rate) : null;
    return `<div class="tkrowr"><span class="tkname">${esc(wmName(k))}</span><span class="wmc wl${wmLevel(a)} tkpct">${wmPct(a)}</span><span aria-hidden="true">→</span><span class="wmc wl${wmLevel(b)} tkpct">${wmPct(b)}</span><span class="small ${d > 0 ? "up" : d < 0 ? "down" : "muted"}">${d == null ? "" : d > 0 ? `+${d}` : d}</span></div>`;
  }).join("");
  const label = id => { const x = Q_BY.get(id); if (!x) return id; return x.dom === "word" ? x.q.w : x.dom === "grammar" ? THM[x.q.t].name : "長文の設問"; };
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">弱点の地図</div><b class="dtitle">特訓の結果</b></div><button class="btn ghost sm" data-go="weakmap">← 地図</button></div>
    <section class="rsec tkres"><div class="tkbig"><b>${z.ac}</b> / ${z.n} 問 AC <span class="small muted">(${pct}%)</span></div>
      <p class="small">${r.fixed.length ? `<b class="up">間違えた問題のうち ${r.fixed.length} 問を,もう一度で正解しました.</b>` : r.retried.length ? "もう一度の問題は,まだ正解できていません.解説を読んでから解き直しましょう." : "間違えずに解けました."}</p></section>
    <section class="rsec"><h2>マスごとの正答率</h2><p class="small muted">特訓の前 → 今(これまでの全部の解答から)</p>${rows}</section>
    ${still.length ? `<section class="rsec"><h2>まだ正解していない問題(${still.length})</h2><div class="cwlist">${still.slice(0, 12).map(id => `<div class="cwrow"><b>${esc(label(id))}</b><span class="small muted">${id}</span></div>`).join("")}</div>
      <div class="row" style="margin-top:8px"><button class="btn ghost" id="tk-still">この問題だけ解き直す</button></div></section>` : ""}
    <div class="row tkacts"><button class="btn grow" id="tk-again">同じマスでもう一度特訓</button><button class="btn ghost" data-go="weakmap">弱点の地図へ</button></div>`;
  $("#tk-again").onclick = () => startTraining(r.keys);
  const s = $("#tk-still");
  if (s) s.onclick = () => {
    const units = [], seenP = new Set();
    still.forEach(id => { const u = unitOfId(id); if (u && !seenP.has(u.id)) { seenP.add(u.id); units.push(u); } });
    if (units.length) startQueue(units, units[0].dom, units[0].id, "特訓で間違えた問題", "weakmap");
  };
}

/* ---------------- 間違えた理由(WA のあとに選んだもの.js/marks.js の WHY) ----------------
 * 理由ごとの数と,その理由の問題を解き直すボタン.まだ AC していない問題を先に出す(長文は1題にまとめる).1回 TK_WHY 問まで */
const TK_WHY = 20;
function whyMapHTML() {
  const rows = Object.keys(WHY).map(r => { const ids = whyIds(r); return { r, n: ids.length, wa: ids.filter(id => statusOf(id) !== "AC").length }; }).filter(x => x.n);
  const all = rows.reduce((a, x) => a + x.n, 0), max = Math.max(1, ...rows.map(x => x.n));
  return `<section class="rsec" id="whymap"><h2>間違えた理由</h2>
    ${rows.length ? `<p class="small muted">WA のあとに選んだ理由です(${all} 問).多い理由から手を付けると効率よく伸びます.</p>
    <div class="whyrows">${rows.sort((a, b) => b.n - a.n).map(x => `<div class="whyrow"><span class="wyl">${WHY[x.r]}</span><span class="wyb"><span style="width:${(100 * x.n / max).toFixed(0)}%"></span></span><span class="small nw">${x.n} 問${x.wa ? ` · 未 AC ${x.wa}` : ""}</span><button class="btn ghost sm" data-whygo="${x.r}">解き直す</button></div>`).join("")}</div>
    ${rows.some(x => x.r === "vocab") ? `<p class="small muted">「知らない単語」が多いときは,単語の練習や長文の辞書で語彙を増やすのが近道です.</p>` : ""}`
    : `<p class="small muted">まだありません.WA のとき,判定の下で「知らない単語」「文法の誤解」などを選ぶと,ここで数えます.</p>`}</section>`;
}
function startWhy(r, from = "weakmap") {
  const seen = new Set(), us = [];
  const ids = whyIds(r).map((id, i) => ({ id, i, ac: statusOf(id) === "AC" })).sort((a, b) => a.ac - b.ac || a.i - b.i).map(x => x.id);
  for (const id of ids) { const u = unitOfId(id), k = u.dom + ":" + u.id; if (!seen.has(k) && us.length < TK_WHY) { seen.add(k); us.push(u); } }
  if (!us.length) { toast("当てはまる問題はありません."); return; }
  startQueue(us, us[0].dom, us[0].id, `間違えた理由:${WHY[r]}(${us.length} 問)`, from);
}

/* 根拠の文を選ぶ練習(js/solve.js)の集計:答えが合った設問のうち,根拠の文も合っていた割合 */
// 答えは合ったが根拠が違った設問の長文(当てずっぽうかもしれない AC)
const evGuessPassages = () => [...new Set(Object.entries(S.evp || {}).filter(([, v]) => v && v.a && !v.e).map(([id]) => Q_PASSAGE.get(id)).filter(Boolean).map(p => p.id))];
function evpHTML() {
  const vs = Object.values(S.evp || {}).filter(v => v && v.t), ea = vs.filter(v => v.a), eh = ea.filter(v => v.e), g = evGuessPassages();
  if (!vs.length) return `<p class="small muted evpsum">長文の練習で「根拠の文も選ぶ」を入れると,答えが合った設問のうち根拠の文まで合っていた割合がここに出ます.</p>`;
  return `<p class="small evpsum">📍 根拠の文の練習:答えが合った ${ea.length} 問のうち,根拠も合っていた <b>${eh.length}</b> 問(${ea.length ? Math.round(100 * eh.length / ea.length) : 0}%).根拠を選んだ設問は全部で ${vs.length} 問.</p>
    ${g.length ? `<button class="btn ghost sm" id="evp-go">根拠が違った AC の長文を解き直す(${g.length} 題)</button>` : ""}`;
}
function startEvGuess() {
  const ps = evGuessPassages().slice(0, 5);
  if (!ps.length) { toast("根拠が違った AC はありません."); return; }
  S.prefs.evPick = true; save();
  const q = ps.map(id => ({ dom: "reading", id }));
  startQueue(q, "reading", q[0].id, "根拠が違った AC", "weakmap");
}

/* 画面:間違いの傾向(苦手をなくすの「傾向」のタブ).間違えた理由・選んだ誤答の型(js/miss.js)・解く速さ(js/record.js の rtHTML)を並べ,それぞれから解き直せる */
function renderTrend() {
  $("#main").innerHTML = `${weakHeadHTML("trend")}
    <p class="small muted">どんな間違い方が多いかを見て,多いものから解き直すと効率よく伸びます.</p>
    ${whyMapHTML()}
    ${missMapHTML()}
    ${tpkMapHTML()}
    <section class="rsec" id="rt"><h2>解く速さ</h2><p class="small muted">練習で解いた時間から,即答できたか・考えたか・時間がかかったかを分けます(直近30日.長文は1題の時間を設問の数で割った値).時間がかかった AC は,まだ身についていない問題です.</p>${rtHTML()}</section>
    ${wpmHTML()}`;
  $$("[data-whygo]").forEach(b => b.onclick = () => startWhy(b.dataset.whygo, "trend"));
  $$("[data-missgo]").forEach(b => b.onclick = () => startMiss(b.dataset.missgo, "trend"));
  const rs = $("#rt-slow"); if (rs) rs.onclick = () => startSlow("trend");
  const tg = $("#tpk-go"); if (tg) tg.onclick = () => startTpkMiss("trend");
  bindGo();
}
