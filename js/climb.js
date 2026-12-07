"use strict";
/* 英語ジャッジ:精進グラフ(AtCoder Problems の Climbing に当たる.記録の「学習」タブ)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 問題ごとに初めて AC した日を att から数え,日ごとの累計を色帯(TIERS)ごとに積み上げる.
 * 数える対象は「AC した問題の数」か「難易度の合計」(難易度は今の q.d).保存しない. */

const CLIMB = { metric: "n", dom: "all", span: 90 };
const CLIMB_M = { n: "AC した問題の数", d: "難易度の合計" };
const tierIdx = d => { let i = 0; TIERS.forEach((x, k) => { if (d >= x.min) i = k; }); return i; };
// 初めて AC した問題(時刻順)[時刻, 色帯, 難易度]
function climbEvents(dom = CLIMB.dom) {
  const first = new Map();
  for (const [id, t, ok] of S.att) if (ok && !first.has(id)) first.set(id, t);
  const ev = [];
  for (const [id, t] of first) {
    const x = Q_BY.get(id); if (!x || (dom !== "all" && x.dom !== dom)) continue;
    ev.push([t, tierIdx(x.q.d), x.q.d]);
  }
  return ev.sort((a, b) => a[0] - b[0]);
}
// 日ごとの累計(色帯ごと).span が 0 なら最初の AC の日から
function climbData() {
  const ev = climbEvents(), today = new Date(); today.setHours(12, 0, 0, 0);
  let n = CLIMB.span;
  if (!n) n = ev.length ? Math.max(14, Math.round((today.getTime() - new Date(dateKey(ev[0][0]) + "T12:00:00").getTime()) / DAY) + 1) : 14;
  const keys = []; for (let i = n - 1; i >= 0; i--) keys.push(dateKey(today.getTime() - i * DAY));
  const val = e => (CLIMB.metric === "d" ? Math.max(0, e[2]) : 1);
  const cum = TIERS.map(() => 0); let j = 0;
  while (j < ev.length && dateKey(ev[j][0]) < keys[0]) { cum[ev[j][1]] += val(ev[j]); j++; }
  return keys.map(k => {
    const add = TIERS.map(() => 0);
    while (j < ev.length && dateKey(ev[j][0]) === k) { cum[ev[j][1]] += val(ev[j]); add[ev[j][1]] += val(ev[j]); j++; }
    return { k, t: new Date(k + "T12:00:00").getTime(), v: cum.slice(), add, sum: cum.reduce((a, b) => a + b, 0) };
  });
}
const climbFmt = v => (CLIMB.metric === "d" && v >= 10000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1) + "k" : String(v));
function climbControlsHTML() {
  const seg = (k, opts, label) => `<div class="seg sm" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button data-clm="${k}:${v}" aria-pressed="${String(CLIMB[k]) === String(v)}">${t}</button>`).join("")}</div>`;
  return `<div class="dctl">${seg("metric", Object.entries(CLIMB_M), "数える対象")}${seg("dom", [["all", "すべて"], ...Object.entries(DOMAINS)], "分野")}${seg("span", [[30, "30日"], [90, "90日"], [365, "1年"], [0, "すべて"]], "期間")}</div>`;
}
function climbHTML() {
  return `${climbControlsHTML()}<div class="chart" id="climb"></div><div class="climbleg" id="climb-leg"></div><p class="small muted" id="climb-sum"></p>`;
}
function bindClimb(root) {
  root.querySelectorAll("[data-clm]").forEach(b => b.onclick = () => {
    const [k, v] = b.dataset.clm.split(":"); CLIMB[k] = k === "span" ? +v : v;
    b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    drawClimb($("#climb"));
  });
  const box = $("#climb");
  if (box) { box.dataset.w = box.clientWidth; drawClimb(box); if (chartRO) chartRO.observe(box); }
}
function drawClimb(box) {
  if (!box) return;
  const data = climbData(), NS = "http://www.w3.org/2000/svg";
  const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; };
  box.innerHTML = "";
  const W = Math.max(280, box.clientWidth), H = 210, M = { l: 40, r: 6, t: 12, b: 22 };
  const max = Math.max(1, ...data.map(d => d.sum));
  const mag = Math.pow(10, Math.floor(Math.log10(max))), top = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= max);
  const x = i => M.l + (data.length < 2 ? 0 : (i / (data.length - 1)) * (W - M.l - M.r));
  const y = v => M.t + (1 - v / top) * (H - M.t - M.b);
  const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: "0", "aria-label": `精進グラフ:${CLIMB_M[CLIMB.metric]}の累計を色ごとに積み上げ` }, box);
  [0, top / 2, top].forEach(v => {
    el("line", { x1: M.l, x2: W - M.r, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1 }, svg);
    el("text", { x: M.l - 6, y: y(v) + 4, "text-anchor": "end", class: "ax" }, svg).textContent = climbFmt(v);
  });
  const every = Math.max(1, Math.ceil(data.length / 5));
  data.forEach((d, i) => {
    if ((data.length - 1 - i) % every) return;
    el("text", { x: x(i), y: H - 6, "text-anchor": i === data.length - 1 ? "end" : i === 0 ? "start" : "middle", class: "ax" }, svg).textContent = fmtDate(d.t);
  });
  // 下から灰 → 赤の順に積み上げた面
  const base = data.map(() => 0);
  TIERS.forEach((tr, k) => {
    if (!data.some(d => d.v[k])) return;
    const lo = base.slice(), hi = data.map((d, i) => (base[i] += d.v[k]));
    const pts = hi.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).concat(lo.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).reverse());
    el("polygon", { points: pts.join(" "), fill: `var(${tr.color})`, "fill-opacity": 0.85, stroke: `var(${tr.color})`, "stroke-width": 1 }, svg);
  });
  const vline = el("line", { y1: M.t, y2: H - M.b, stroke: "var(--ink)", "stroke-width": 1, "stroke-dasharray": "3 3", visibility: "hidden" }, svg);
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; box.append(tip);
  let cur = -1;
  const show = i => {
    cur = i; const d = data[i];
    vline.setAttribute("x1", x(i)); vline.setAttribute("x2", x(i)); vline.setAttribute("visibility", "visible");
    tip.replaceChildren();
    const v = document.createElement("div"); v.className = "tv"; v.textContent = climbFmt(d.sum);
    const s1 = document.createElement("div"); s1.className = "small muted"; s1.textContent = `${fmtDate(d.t)}(${"日月火水木金土"[new Date(d.t).getDay()]})まで · ${CLIMB_M[CLIMB.metric]}`;
    const s2 = document.createElement("div"); s2.className = "small";
    const inc = d.add.reduce((a, b) => a + b, 0);
    s2.textContent = TIERS.map((tr, k) => (d.v[k] ? `${tr.name} ${climbFmt(d.v[k])}` : "")).filter(Boolean).join(" · ") + (inc ? `(この日 +${climbFmt(inc)})` : "");
    tip.append(v, s1, s2); tip.hidden = false;
    const tw = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(x(i) - tw / 2, 0), W - tw) + "px";
    tip.style.top = Math.max(0, y(d.sum) - tip.offsetHeight - 10) + "px";
  };
  const hide = () => { cur = -1; tip.hidden = true; vline.setAttribute("visibility", "hidden"); };
  const pick = ev => { const r = svg.getBoundingClientRect(); return Math.min(data.length - 1, Math.max(0, Math.round(((ev.clientX - r.left - M.l) / (W - M.l - M.r)) * (data.length - 1)))); };
  svg.addEventListener("pointermove", ev => show(pick(ev)));
  svg.addEventListener("pointerdown", ev => show(pick(ev)));
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("focus", () => show(data.length - 1));
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", ev => {
    if (ev.key === "ArrowLeft" && cur > 0) { show(cur - 1); ev.preventDefault(); }
    if (ev.key === "ArrowRight" && cur < data.length - 1) { show(cur + 1); ev.preventDefault(); }
  });
  // 色ごとの今の数(凡例を兼ねる)と,数字での要約
  const last = data[data.length - 1], wk = data.length > 7 ? last.sum - data[data.length - 8].sum : last.sum - (data[0].sum - data[0].add.reduce((a, b) => a + b, 0));
  const leg = $("#climb-leg");
  if (leg) leg.innerHTML = TIERS.map((tr, k) => `<span class="cl${last.v[k] ? "" : " zero"}"><i style="background:var(${tr.color})"></i>${tr.name} <b>${climbFmt(last.v[k])}</b></span>`).join("");
  const unit = CLIMB.metric === "d" ? "" : " 問";
  const sum = $("#climb-sum");
  if (sum) sum.textContent = last.sum
    ? `今までの合計 ${climbFmt(last.sum)}${unit} · 直近7日で +${climbFmt(wk)}${unit}.${CLIMB.metric === "d" ? "初めて AC した問題の難易度(今の推定)を足した値です.難しい問題を解くほど大きく伸びます." : "同じ問題は初めて AC した日に1回だけ数えます(練習も本番も)."}`
    : "まだ AC した問題がありません.解くと,ここに積み上がっていきます.";
}
