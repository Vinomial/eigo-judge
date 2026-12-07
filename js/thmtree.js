"use strict";
/* 英語ジャッジ:定理の木(画面 thmtree)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 文法の定理を,前提(data/grammar.js の THM_PRE)でつないで段に並べる.段は「前提をたどった一番長い道の長さ」.
 * 色は弱点の地図と同じ正答率の段階(wmStat・wmLevel).定理を押すと,前提の定理と,その定理を前提にする定理を光らせ,
 * 下の帯に正答率・苦手な前提(根本の原因)・練習のボタンを出す.どれも S.res から計算するので保存しない. */

let ttSel = null; // 選んだ定理
const thmPre = k => (window.THM_PRE && THM_PRE[k]) || [];
// 段(土台 = 0).前提をたどった一番長い道
function thmDepth() {
  const memo = {};
  const dep = (k, seen = new Set()) => {
    if (memo[k] != null) return memo[k];
    if (seen.has(k)) return 0; seen.add(k);
    const ps = thmPre(k).filter(x => THM[x]);
    return (memo[k] = ps.length ? 1 + Math.max(...ps.map(x => dep(x, seen))) : 0);
  };
  Object.keys(THM).forEach(k => dep(k));
  return memo;
}
// その定理を前提にする定理
const thmPost = k => Object.keys(THM).filter(x => thmPre(x).includes(k));
const thmStat = k => wmStat(GRAM.filter(q => q.t === k).map(q => q.id));
// すべての前提(さかのぼって)
function thmAncestors(k) {
  const out = new Set(), st = [...thmPre(k)];
  while (st.length) { const x = st.pop(); if (!THM[x] || out.has(x)) continue; out.add(x); st.push(...thmPre(x)); }
  return [...out];
}
// 苦手の根本:その定理が苦手(段階1・2)で,さかのぼった前提にも苦手がある → 一番土台に近い苦手な前提
function thmRoot(k, lv) {
  if (!(lv[k] === 1 || lv[k] === 2)) return null;
  const dp = thmDepth(), weak = thmAncestors(k).filter(x => lv[x] === 1 || lv[x] === 2);
  return weak.sort((a, b) => dp[a] - dp[b] || lv[a] - lv[b])[0] || null;
}
// 次に固める定理:まだ固まっていない(未挑戦・苦手・もう少し)が,前提はすべて固まっている(まずまず以上)
function thmNext(lv, n = 3) {
  const dp = thmDepth();
  return Object.keys(THM).filter(k => lv[k] <= 2 && thmPre(k).every(x => lv[x] >= 3))
    .sort((a, b) => (lv[a] === 0) - (lv[b] === 0) || lv[a] - lv[b] || dp[a] - dp[b]).slice(0, n);
}
const TT_LV = ["まだ分からない", "苦手", "もう少し", "まずまず", "得意"];
function renderThmTree() {
  const dp = thmDepth(), st = {}, lv = {};
  Object.keys(THM).forEach(k => { st[k] = thmStat(k); lv[k] = wmLevel(st[k]); });
  const max = Math.max(...Object.values(dp)), rows = [];
  for (let d = 0; d <= max; d++) {
    const ks = Object.keys(THM).filter(k => dp[k] === d);
    rows.push(`<div class="ttrow"><div class="ttlab">${d === 0 ? "土台" : `${d} 段目`}</div><div class="ttnodes">${ks.map(k => `<button class="wmc wl${lv[k]} ttn" data-tt="${k}" aria-pressed="false" title="${esc(THM[k].name)}"><b>${esc(THM[k].name)}</b><span class="small">${wmPct(st[k])}</span></button>`).join("")}</div></div>`);
  }
  const next = thmNext(lv), good = Object.keys(THM).filter(k => lv[k] >= 3).length;
  const roots = Object.keys(THM).map(k => [k, thmRoot(k, lv)]).filter(([, r]) => r);
  const rootCnt = {}; roots.forEach(([, r]) => { rootCnt[r] = (rootCnt[r] || 0) + 1; });
  const topRoots = Object.entries(rootCnt).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">定義 → 定理のつながり</div><b class="dtitle">🌳 定理の木</b></div><button class="btn ghost sm" data-go="defs">← 定義集</button></div>
    <p class="small muted">文法の ${Object.keys(THM).length} の定理を,前提の定理の上に積み上げて並べました.色は正答率(弱点の地図と同じ.${WM_MIN} 回未満は灰色).定理を押すと,前提(下の段)とその先(上の段)が光ります.固まった定理 <b>${good}</b> / ${Object.keys(THM).length}.</p>
    <section class="rsec"><h2>次に固める定理</h2>
      ${next.length ? `<p class="small muted">前提がすべて固まっていて,まだ固まっていない定理です.</p><div class="ttnext">${next.map(k => `<div class="ttnx"><span class="wmc wl${lv[k]} ttdot"></span><span><b>${esc(THM[k].name)}</b><span class="small muted">${lv[k] ? `正答率 ${wmPct(st[k])}(${st[k].n}回)` : "まだほとんど解いていない"}</span></span><button class="btn ghost sm" data-go="thm" data-thm="${k}">練習</button></div>`).join("")}</div>` : `<p class="small muted">前提が固まっている定理はすべて固まっています.</p>`}
      ${topRoots.length ? `<h3>苦手の根本</h3><p class="small muted">苦手な定理をさかのぼると,前提にも苦手がありました.先に土台を固めると,上の定理も解きやすくなります.</p><div class="ttnext">${topRoots.map(([k, c]) => `<div class="ttnx"><span class="wmc wl${lv[k]} ttdot"></span><span><b>${esc(THM[k].name)}</b><span class="small muted">正答率 ${wmPct(st[k])} · この定理の上の苦手 ${c} 個</span></span><button class="btn ghost sm" data-go="thm" data-thm="${k}">練習</button></div>`).join("")}</div>` : ""}
    </section>
    <div class="wmlegend">${WM_LEGEND.map((t, i) => `<span><i class="wmc wl${i}"></i>${t}</span>`).join("")}</div>
    <section class="rsec tttree">${rows.reverse().join("")}</section>
    <div class="wmbar" id="ttbar" hidden></div>`;
  $$("[data-tt]").forEach(b => b.onclick = () => { ttSel = ttSel === b.dataset.tt ? null : b.dataset.tt; ttShow(lv, st); });
  ttShow(lv, st);
  bindGo();
}
// 選んだ定理の前提・その先を光らせ,下の帯に詳しく出す
function ttShow(lv, st) {
  const k = ttSel && THM[ttSel] ? ttSel : null, pre = k ? thmPre(k) : [], post = k ? thmPost(k) : [];
  $$("[data-tt]").forEach(b => {
    const x = b.dataset.tt;
    b.classList.toggle("sel", x === k); b.setAttribute("aria-pressed", String(x === k));
    b.classList.toggle("ttpre", pre.includes(x)); b.classList.toggle("ttpost", post.includes(x));
    b.classList.toggle("ttdim", !!k && x !== k && !pre.includes(x) && !post.includes(x));
  });
  const bar = $("#ttbar"); if (!bar) return;
  bar.hidden = !k;
  if (!k) { bar.innerHTML = ""; return; }
  const n = GRAM.filter(q => q.t === k).length, root = thmRoot(k, lv);
  const li = xs => xs.map(x => `<button class="linkbtn" data-ttgo="${x}">${esc(THM[x].name)}</button><span class="small muted">(${wmPct(st[x])})</span>`).join(" · ");
  bar.innerHTML = `<div class="wmbar-in ttinfo"><div class="wmbar-t"><b>${esc(THM[k].name)}</b><span class="small">${TT_LV[lv[k]]} · 正答率 ${wmPct(st[k])}${st[k].n ? `(${st[k].n}回)` : ""} · ${n} 問</span></div>
    <p class="small ttdef">前提の定義:${esc(THM[k].def)}</p>
    ${pre.length ? `<p class="small"><span class="ttk pre">前提</span> ${li(pre)}</p>` : `<p class="small muted">土台の定理です(前提の定理はありません).</p>`}
    ${post.length ? `<p class="small"><span class="ttk post">この先</span> ${li(post)}</p>` : ""}
    ${root ? `<p class="small ttroot">💡 前提の「${esc(THM[root].name)}」も苦手です(${wmPct(st[root])}).先にそちらを固めると解きやすくなります.</p>` : ""}
    <div class="row"><button class="btn sm" data-go="thm" data-thm="${k}">この定理を練習(${Math.min(THM_N, n)} 問)</button>${root ? `<button class="btn ghost sm" data-go="thm" data-thm="${root}">前提から練習</button>` : ""}<button class="btn ghost sm" id="tt-close">閉じる</button></div></div>`;
  bar.querySelectorAll("[data-ttgo]").forEach(b => b.onclick = () => {
    ttSel = b.dataset.ttgo; ttShow(lv, st);
    const el = document.querySelector(`[data-tt="${ttSel}"]`); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
  });
  $("#tt-close").onclick = () => { ttSel = null; ttShow(lv, st); };
  bindGo();
}
