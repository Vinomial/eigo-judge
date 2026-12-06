"use strict";
/* 英語ジャッジ:1週間のふりかえり(画面 review)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 先週(月曜〜日曜)の AC 数・解いた数・学習した日数・新しく AC した問題,分野ごとの正答率と前の週との差(伸びた分野),
 *   間違えた理由(S.why の t がその週のもの)の集計,来週のおすすめ(理由ごとの解き直し・苦手な定理・復習・弱い分野)を1枚のカードにする.
 *   どれも att と why から計算する(保存しない).
 * 週の最初に開いたとき(先週に解答があれば)1回だけ画面いっぱいに出す(reviewFx.見た印は S.prefs.revSeen = 今週).
 *   出せなかったとき(おかえり・新しいガチャが出ていた)は,ホームの「やること」とお知らせに出す(ふりかえりの画面を開くまで). */
const REV_MIN = 5; // 分野の正答率を比べるのに要る解答の数
const REV_DOMS = { word: "単語", grammar: "文法", reading: "長文", other: "語根・語法・つづり" };
const REV_TIP = {
  vocab: "単語の練習を毎日少しずつ.長文の辞書で調べた語は,別の長文で復習できます.",
  conf: "「苦手な単語」で,取り違えやすい語と並べて解き直すと見分けられるようになります.",
  gram: "定義集で定理を読み直してから,定理ごとに続けて解くと定着します.",
  read: "解説の根拠の文を確かめ,設問の「何を聞いているか」に線を引くつもりで読みましょう.",
  time: "早解きで1問あたりの時間を縮めましょう.",
  slip: "選んだあと1秒だけ,問題文と選択肢を見直しましょう."
};
const revDom = id => { const d = idDom(id); return d === "word" || d === "grammar" || d === "reading" ? d : d ? "other" : null; };
let revView = null; // 画面で見ている週(null なら先週)
// その週の数え上げ
function reviewData(wk = prevWeek(weekKey())) {
  const first = new Map(); // 問題ごとの最初の AC の時刻
  for (const [id, t, ok] of S.att) if (ok && (!first.has(id) || t < first.get(id))) first.set(id, t);
  const pw = prevWeek(wk);
  const one = k => {
    const z = { n: 0, ac: 0, days: new Set(), fresh: 0, dom: {} };
    for (const [id, t, ok] of S.att) {
      if (weekKey(t) !== k) continue;
      const d = revDom(id); if (!d) continue;
      z.n++; if (ok) z.ac++; z.days.add(dateKey(t));
      if (ok && first.get(id) === t) z.fresh++;
      const o = z.dom[d] || (z.dom[d] = { n: 0, ac: 0 }); o.n++; if (ok) o.ac++;
    }
    z.days = z.days.size;
    return z;
  };
  const cur = one(wk), prev = one(pw);
  const rate = o => (o && o.n ? o.ac / o.n : null);
  const doms = Object.keys(REV_DOMS).filter(d => cur.dom[d]).map(d => {
    const r = rate(cur.dom[d]), p = prev.dom[d] && prev.dom[d].n >= REV_MIN ? rate(prev.dom[d]) : null;
    return { d, n: cur.dom[d].n, ac: cur.dom[d].ac, r, p, up: p != null && cur.dom[d].n >= REV_MIN ? r - p : null, dac: cur.dom[d].ac - ((prev.dom[d] || {}).ac || 0) };
  });
  // 伸びた分野:正答率がいちばん上がった分野(どちらの週も REV_MIN 回以上).なければ AC がいちばん増えた分野
  let grow = doms.filter(x => x.up != null && x.up > 0).sort((a, b) => b.up - a.up)[0] || null;
  if (grow) grow = { ...grow, how: "rate" };
  else { const g = doms.filter(x => x.dac > 0).sort((a, b) => b.dac - a.dac)[0]; if (g) grow = { ...g, how: "ac" }; }
  // 間違えた理由(その週に選んだもの)
  const why = {};
  for (const [id, w] of Object.entries(S.why || {})) if (w && WHY[w.r] && weekKey(w.t) === wk && unitOfId(id)) why[w.r] = (why[w.r] || 0) + 1;
  const whys = Object.entries(why).sort((a, b) => b[1] - a[1]);
  const contests = (S.contests || []).filter(c => weekKey(c.t) === wk).length;
  return { wk, cur, prev, doms, grow, whys, contests };
}
// 来週のおすすめ(3つまで)
function reviewRecs(z) {
  const out = [];
  if (z.whys.length) { const [r, n] = z.whys[0]; out.push({ k: "why:" + r, e: "🧭", t: `「${WHY[r]}」の問題を解き直す`, s: `先週いちばん多かった間違えた理由(${n} 問).${REV_TIP[r] || ""}` }); }
  const wt = weakTheorems(1)[0];
  if (wt) out.push({ k: "thm:" + wt.k, e: "📐", t: `苦手な定理「${THM[wt.k].name}」`, s: `正答率 ${Math.round(wt.rate * 100)}%(${wt.n} 回).まだ AC でない問題から続けて解きます` });
  const weak = z.doms.filter(x => x.d !== "other" && x.n >= REV_MIN && x.r < 0.7).sort((a, b) => a.r - b.r)[0];
  if (weak) out.push({ k: "auto:" + weak.d, e: "🎯", t: `${REV_DOMS[weak.d]}をおまかせで`, s: `先週の正答率は ${Math.round(weak.r * 100)}% でした` });
  const due = dueQueue("all").length;
  if (due) out.push({ k: "due", e: "🔁", t: `復習の時期が来た問題(${due} 問)`, s: "忘れかけたころに解き直すと,長く覚えていられます" });
  out.push({ k: "menu", e: "▶", t: "今日のおすすめ(15分)", s: "復習・苦手・未挑戦をまとめて" });
  return out.slice(0, 3);
}
// 来週の目標の AC 数(週の目標の次の段か,先週より少し多く)
function reviewGoal(z) {
  const g = WEEK_GOALS.map(([n]) => n).find(n => n > z.cur.ac);
  return g || Math.ceil(z.cur.ac * 1.1 / 10) * 10;
}
const revDiff = (a, b, unit = "") => { const d = a - b; return d > 0 ? `<span class="up">+${d}${unit}</span>` : d < 0 ? `<span class="down">${d}${unit}</span>` : `<span class="muted">±0</span>`; };
const revPct = r => (r == null ? "—" : Math.round(r * 100) + "%");
function reviewCardHTML(z, full) {
  const c = z.cur, p = z.prev, hasPrev = p.n > 0;
  const g = z.grow;
  const growText = !g ? (c.n ? "先週と同じくらいでした.来週は1つの分野にしぼってみましょう." : "")
    : g.how === "rate" ? `<b>${REV_DOMS[g.d]}</b> 正答率 ${revPct(g.p)} → <b class="up">${revPct(g.r)}</b>(+${Math.round(g.up * 100)} ポイント)`
    : `<b>${REV_DOMS[g.d]}</b> AC ${g.ac} 問(前の週より <b class="up">+${g.dac}</b>)`;
  const maxW = Math.max(1, ...z.whys.map(x => x[1]));
  return `<div class="revcard">
    <div class="revstats">
      <div><span class="small muted">AC</span><b>${c.ac}</b>${hasPrev ? `<span class="small">${revDiff(c.ac, p.ac)}</span>` : ""}</div>
      <div><span class="small muted">解いた</span><b>${c.n}</b>${hasPrev ? `<span class="small">${revDiff(c.n, p.n)}</span>` : ""}</div>
      <div><span class="small muted">学習した日</span><b>${c.days}<small>/7</small></b></div>
      <div><span class="small muted">新しく AC</span><b>${c.fresh}</b></div>
    </div>
    ${full && z.doms.length ? `<table class="revdoms"><thead><tr><th>分野</th><th>AC</th><th>正答率</th><th>前の週</th></tr></thead><tbody>${z.doms.map(x => `<tr${g && g.d === x.d ? ' class="grow"' : ""}><td>${REV_DOMS[x.d]}</td><td>${x.ac}/${x.n}</td><td>${revPct(x.r)}</td><td>${x.p == null ? "—" : x.up != null ? `${revPct(x.p)} ${x.up >= 0 ? `<span class="up">↑</span>` : `<span class="down">↓</span>`}` : revPct(x.p)}</td></tr>`).join("")}</tbody></table>` : ""}
    ${growText ? `<div class="revsec"><h3>📈 伸びた分野</h3><p class="small">${growText}</p></div>` : ""}
    <div class="revsec"><h3>🧭 間違えた理由</h3>${z.whys.length
      ? `<div class="whyrows">${z.whys.slice(0, full ? 6 : 3).map(([r, n]) => `<div class="whyrow"><span class="wyl">${WHY[r]}</span><span class="wyb"><span style="width:${(100 * n / maxW).toFixed(0)}%"></span></span><span class="small nw">${n} 問</span></div>`).join("")}</div>`
      : `<p class="small muted">${c.n - c.ac ? "WA のあとに「知らない単語」などの理由を選ぶと,ここで数えます." : "WA はありませんでした!"}</p>`}</div>
    <div class="revsec"><h3>🗓️ 来週のおすすめ</h3><p class="small">目標:<b>AC ${reviewGoal(z)} 問</b>${z.contests ? ` · 先週の本番 ${z.contests} 回` : " · 本番にも1回挑戦してみましょう"}</p>
      <div class="revrecs">${reviewRecs(z).map(r => `<button class="revrec" data-rv="${r.k}"><span class="rve" aria-hidden="true">${r.e}</span><span><b>${esc(r.t)}</b><span class="small muted">${esc(r.s)}</span></span></button>`).join("")}</div></div>
  </div>`;
}
function reviewGo(k) {
  S.prefs.revOpen = weekKey(); save();
  const [a, b] = k.split(":");
  if (a === "why") startWhy(b, "review");
  else if (a === "thm") startTheorem(b, "review");
  else if (a === "auto") startSolve(b, null, null, "", "review");
  else if (a === "due") startDrill("due", "all", "review");
  else startMenu("review");
}
function bindReview(root) { root.querySelectorAll("[data-rv]").forEach(b => b.onclick = () => { const el = b.closest(".gnfx"); if (el) el.remove(); reviewGo(b.dataset.rv); }); }
// 先週に解答があるか
const reviewReady = () => { const pw = prevWeek(weekKey()); return S.att.some(x => weekKey(x[1]) === pw); };
// 週の最初に開いたとき1回だけ
function reviewFx() {
  const wk = weekKey();
  if (S.prefs.revSeen === wk || !reviewReady() || document.querySelector(".gnfx") || contestRunning()) return;
  S.prefs.revSeen = wk; save();
  const z = reviewData();
  const el = document.createElement("div");
  el.className = "gnfx revfx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "1週間のふりかえり");
  el.innerHTML = `<div class="gnbox revbox"><p class="gnhead">WEEKLY REVIEW</p><b class="gntitle">先週のふりかえり</b><p class="small muted">${weekRange(z.wk)}</p>
    ${reviewCardHTML(z, false)}
    <div class="row"><button class="btn ghost" id="rv-more">くわしく見る</button><button class="btn" id="rv-close">閉じる</button></div></div>`;
  document.body.append(el);
  const close = () => { el.remove(); S.prefs.revOpen = wk; save(); render(); };
  el.querySelector("#rv-close").onclick = close;
  el.querySelector("#rv-more").onclick = () => { el.remove(); go("review"); };
  bindReview(el);
}
// ホームの「やること」(ふりかえりをまだ見ていない週)
function reviewHomeHTML() {
  if (S.prefs.revOpen === weekKey() || !reviewReady()) return "";
  const z = reviewData();
  return `<button class="okhome todo revhome" data-go="review"><span class="okic" aria-hidden="true">📊</span><div class="okt"><b>先週のふりかえり:AC ${z.cur.ac} 問</b><span class="small muted">伸びた分野・間違えた理由・来週のおすすめ</span></div><span class="btn sm">見る</span></button>`;
}
function renderReview() {
  const wk = weekKey(), lim = prevWeek(wk);
  if (!revView || revView > lim) revView = lim;
  S.prefs.revOpen = wk; save();
  const z = reviewData(revView);
  const older = S.att.some(x => weekKey(x[1]) < revView);
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">${weekRange(revView)}${revView === lim ? "(先週)" : ""}</div><b class="dtitle">📊 1週間のふりかえり</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <div class="row revnav"><button class="btn ghost sm" id="rv-prev"${older ? "" : " disabled"}>← 前の週</button><button class="btn ghost sm" id="rv-next"${revView < lim ? "" : " disabled"}>次の週 →</button></div>
    ${z.cur.n ? reviewCardHTML(z, true) : `<p class="small muted">この週は解いた問題がありません.</p>`}
    <p class="small muted">毎週,最初に開いたときに先週のふりかえりを出します.今週の分は来週の月曜から見られます.</p>`;
  $("#rv-prev").onclick = () => { revView = prevWeek(revView); renderReview(); toTop(); };
  $("#rv-next").onclick = () => { revView = nextWeek(revView); renderReview(); toTop(); };
  bindReview($("#main"));
}
