"use strict";
/* 英語ジャッジ:文法の「なぜ」を選ぶ(定理の選択)と,長文の読む速さ(語/分)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 定理の選択:練習で文法を AC したら,使った定理を4つから選ぶ(長文の根拠の文を選ぶ練習の文法版.当てずっぽうの AC を見分ける).
 *   誤りの候補は,その定理の前提・その定理を前提にする定理(THM_PRE)を除いた中から選ぶ(どちらも「使った」と言えてしまうため).
 *   選ぶまで解説はたたんでおく(解説の見出しに定理の名前が出るため).「とばす」で選ばずに解説を開ける.
 *   記録は S.tpk { 問題 id: { e: 定理も合っていたか 1 | 0, t } }(同期する).苦手をなくすの「傾向」で割合と,定理を選び違えた AC の解き直し.
 *   「AC なら自動で次へ」を入れているときと「定理も選ぶ」(S.prefs.thmPick.既定は入)を切ったときは出さない.本番では出さない.
 * 読む速さ:長文の練習で,本文の語数 ÷ 解いた時間(att の4つ目.1題の時間を設問の数で割ってある)で,1分あたりの語数(wpm).
 *   設問を解く時間も入るので「読んで解く速さ」.辞書を使った回・「わからない」だけの回は時間が残らないので数えない. */
const tpkOn = () => S.prefs.thmPick !== false;
function tpkChoices(q) {
  const pre = window.THM_PRE || {}, k = q.t;
  const near = new Set([k, ...(pre[k] || []), ...Object.keys(pre).filter(x => (pre[x] || []).includes(k))]);
  return shuffle([k, ...shuffle(Object.keys(THM).filter(x => !near.has(x))).slice(0, 3)]);
}
function tpkHTML(q) {
  return `<div class="tpick" id="tpick"><p class="small"><b>使った定理は?</b> <span class="muted">選ぶと解説が開きます(当てずっぽうの AC を見分けるため)</span></p>
    <div class="tpbtns">${tpkChoices(q).map(k => `<button class="tpb" data-tpk="${k}">${esc(THM[k].name)}</button>`).join("")}</div>
    <button class="linkbtn small" id="tpk-skip">とばして解説を見る</button></div>`;
}
// 判定のあとに出す(#result の中.解説をたたむ)
function tpkShow(q) {
  const r = $("#result"), ed = r && r.querySelector(".editorial"); if (!r || !ed) return;
  ed.hidden = true;
  $("#verdict").insertAdjacentHTML("afterend", tpkHTML(q));
  const box = $("#tpick"), open = () => { ed.hidden = false; };
  box.querySelectorAll("[data-tpk]").forEach(b => b.onclick = () => {
    const e = b.dataset.tpk === q.t ? 1 : 0;
    S.tpk = Object.assign({}, S.tpk, { [q.id]: { e, t: Date.now() } }); save();
    box.innerHTML = e ? `<p class="small tpres ok">✓ 定理も合っていました:<b>${esc(THM[q.t].name)}</b></p>`
      : `<p class="small tpres ng">✗ 使う定理は <b>${esc(THM[q.t].name)}</b> でした(選んだのは ${esc(THM[b.dataset.tpk].name)}).解説で確かめましょう.</p>`;
    open();
  });
  $("#tpk-skip").onclick = () => { box.remove(); open(); };
}
// 定理を選び違えた AC(最後の結果が AC のもの.新しい順)
const tpkMissIds = () => Object.entries(S.tpk || {}).filter(([id, v]) => v && !v.e && GRAM_BY.has(id)).sort((a, b) => b[1].t - a[1].t).map(([id]) => id);
function tpkMapHTML() {
  const vs = Object.entries(S.tpk || {}).filter(([id, v]) => v && GRAM_BY.has(id)), hit = vs.filter(([, v]) => v.e).length, miss = tpkMissIds();
  return `<section class="rsec" id="tpkmap"><h2>文法の「なぜ」</h2>
    ${vs.length ? `<p class="small">AC のあとに選んだ定理が合っていた:<b>${hit}</b> / ${vs.length} 問(${Math.round(100 * hit / vs.length)}%)</p>
      <p class="small muted">定理を選び違えた AC は,当てずっぽうか,理由があいまいなまま解けた問題です.</p>
      ${miss.length ? `<button class="btn ghost sm" id="tpk-go">定理を選び違えた問題を解き直す(${Math.min(miss.length, TK_WHY)} 問)</button>` : ""}`
    : `<p class="small muted">練習で文法を AC すると,使った定理を選ぶ欄が出ます.選んだ結果をここで数えます(練習の ⚙ で切れます).</p>`}
  </section>`;
}
function startTpkMiss(from = "trend") {
  const ids = tpkMissIds().slice(0, TK_WHY);
  if (!ids.length) { toast("当てはまる問題はありません."); return; }
  startSolve("grammar", ids[0], ids, "定理を選び違えた問題", from);
}

/* ---------------- 長文の読む速さ ---------------- */
const passWordN = p => p.s.filter(x => typeof x === "string").join(" ").replace(/\[\d\]/g, " ").split(/\s+/).filter(w => /[A-Za-z]/.test(w)).length;
const wpmOf = (p, sec) => (sec > 0 ? Math.round(passWordN(p) / (sec / 60)) : null);
// 練習の記録から1題ずつ:{ t, id, wpm }(古い順)
function wpmList() {
  const by = new Map();
  for (const [id, t, , ms] of S.att) {
    if (ms == null) continue;
    const p = Q_PASSAGE.get(id); if (!p) continue;
    const k = p.id + "|" + t, x = by.get(k) || { t, p, ms: 0 };
    x.ms += ms; by.set(k, x);
  }
  return [...by.values()].map(x => ({ t: x.t, id: x.p.id, wpm: wpmOf(x.p, x.ms / 1000) })).filter(x => x.wpm && x.wpm < 1000).sort((a, b) => a.t - b.t);
}
const WPM_GOAL = 150; // Part 7 を時間内に解き終えるのに要ると言われる速さの目安
function wpmHTML() {
  const xs = wpmList();
  if (!xs.length) return `<section class="rsec" id="wpm"><h2>長文の読む速さ</h2><p class="small muted">長文を練習で解くと,1分あたりに読んだ語数(設問を解く時間も含む)をここに並べます.</p></section>`;
  const last = xs.slice(-20), max = Math.max(WPM_GOAL * 1.3, ...last.map(x => x.wpm));
  const med = a => { const s = a.map(x => x.wpm).sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const now = med(xs.slice(-5)), before = xs.length >= 10 ? med(xs.slice(-10, -5)) : null;
  return `<section class="rsec" id="wpm"><h2>長文の読む速さ</h2>
    <p class="small">最近5題の中央値 <b>${now}</b> 語/分${before ? `(その前の5題 ${before} → <span class="${now >= before ? "up" : "down"}">${now >= before ? "+" : ""}${now - before}</span>)` : ""}</p>
    <div class="wpmbars" role="img" aria-label="最近 ${last.length} 題の読む速さ">${last.map(x => `<span style="height:${(100 * x.wpm / max).toFixed(0)}%" title="${dateKey(x.t)} ${x.wpm} 語/分"></span>`).join("")}<i style="bottom:${(100 * WPM_GOAL / max).toFixed(0)}%"></i></div>
    <p class="small muted">線は ${WPM_GOAL} 語/分(Part 7 を時間内に解き終えるのに要ると言われる目安).設問を解く時間も入るので,本文だけを読む速さより遅めに出ます.</p></section>`;
}
