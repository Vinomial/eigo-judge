"use strict";
/* 英語ジャッジ:弱点の地図(画面 weakmap)
 *   文法は定理ごと,単語は品詞 × 難易度の色帯ごと,長文は文書の種類ごとに,正答率を色の濃さで並べる.
 *   正答率は問題ごとの成績(S.res の AC と WA の回数)の合計から出す.解いた回数が WM_MIN 未満のところは灰色(まだ分からない).
 *   マスを押すと,そこのまだ AC でない問題(WA を先に)を練習で続けて解ける.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const WM_MIN = 3;
let wmSort = "order"; // 文法の並び:定理の順 / 苦手な順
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
  long: { name: "長い文書", f: p => /長文/.test(p.kind) || p.s.length >= 14 },
  one: { name: "ふつうの文書(1つ)", f: p => !p.part6 && !p.s.some(b => typeof b === "object") }
};
const wmCellAttr = (key, s) => `data-wm="${key}" class="wmc wl${wmLevel(s)}" title="${s.n ? `${s.ac} AC / ${s.wa} WA` : "まだ解いていない"}"`;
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
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">分析</div><b class="dtitle">弱点の地図</b></div><button class="btn ghost sm" data-go="record">← 記録</button></div>
    <p class="small muted">色が濃い赤ほど苦手,緑ほど得意です(AC と WA の回数から.${WM_MIN} 回未満は灰色).マスを押すと,そこのまだ AC でない問題を続けて解けます.全体の正答率は ${wmPct(total)}.</p>
    <div class="wmlegend">${WM_LEGEND.map((t, i) => `<span><i class="wmc wl${i}"></i>${t}</span>`).join("")}</div>
    <section class="rsec"><h2>文法(定理ごと)</h2>
      <div class="seg sm" role="group" style="margin-bottom:8px">${[["order", "定理の順"], ["weak", "苦手な順"]].map(([v, t]) => `<button data-wms="${v}" aria-pressed="${wmSort === v}">${t}</button>`).join("")}</div>
      <div class="wmthms">${thms.map(({ k, s }) => `<button ${wmCellAttr(`t:${k}`, s)}><b>${esc(THM[k].name)}</b><span class="small">${wmPct(s)}${s.n ? ` · ${s.n}回` : ""}</span></button>`).join("")}</div></section>
    <section class="rsec"><h2>単語(品詞 × 難易度)</h2>
      <div class="wmscroll"><table class="wmtable"><thead><tr><th></th>${TIERS.map(t => `<th><span class="dot" style="--rc:var(${t.color})"></span>${t.name}</th>`).join("")}</tr></thead><tbody>${wordRows}</tbody></table></div>
      <p class="small muted">数字は正答率(%).難易度は色帯(灰 0〜,茶 400〜,緑 800〜 …).</p></section>
    <section class="rsec"><h2>長文(文書の種類)</h2>
      <div class="wmthms">${reads.map(x => `<button ${wmCellAttr(`r:${x.k}`, x.s)}><b>${x.name}</b><span class="small">${wmPct(x.s)}${x.s.n ? ` · 設問 ${x.s.n}回` : ""} · ${x.ps.length}題</span></button>`).join("")}</div></section>`;
  $$("[data-wms]").forEach(b => b.onclick = () => { wmSort = b.dataset.wms; renderWeakMap(); });
  $$("[data-wm]").forEach(b => b.onclick = () => wmStart(b.dataset.wm));
  bindGo();
}
// マスのまだ AC でない問題を,WA → 未挑戦の順に続けて解く
function wmStart(key) {
  const [kind, a, b] = key.split(":");
  if (kind === "t") { startTheorem(a, "weakmap"); return; }
  const rank = s => (s === "WA" ? 0 : s ? 2 : 1);
  if (kind === "w") {
    const ws = WORDS.filter(w => wmPosOf(w) === a && tierIx(w.d) === +b && statusOf(w.id) !== "AC").sort((x, y) => rank(statusOf(x.id)) - rank(statusOf(y.id)) || x.d - y.d).slice(0, DRILL_N);
    if (!ws.length) { toast("このマスの単語はすべて AC です."); return; }
    startQueue(ws.map(w => ({ dom: "word", id: w.id })), "word", ws[0].id, `弱点:${WM_POS[a]} · ${TIERS[+b].name}色`, "weakmap");
    return;
  }
  const ps = READING.filter(WM_READ[a].f).filter(p => passageStatus(p) !== "AC").sort((x, y) => rank(passageStatus(x)) - rank(passageStatus(y)) || passageD(x) - passageD(y)).slice(0, DRILL_P);
  if (!ps.length) { toast("この種類の長文はすべて AC です."); return; }
  startQueue(ps.map(p => ({ dom: "reading", id: p.id })), "reading", ps[0].id, `弱点:${WM_READ[a].name}`, "weakmap");
}
