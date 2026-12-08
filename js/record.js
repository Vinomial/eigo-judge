"use strict";
/* 英語ジャッジ:記録(レートの推移・日ごとの記録・草・難易度の推定)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 記録 ----------------
 * 項目が多いので,上のタブで分ける(成績・学習・実績・分析・データ).選んだタブは recTab. */
let chartKey = "all", recTab = "score";
const REC_TABS = { score: "成績", study: "学習", badge: "実績", est: "分析", data: "データ" };
// 本番の履歴:1回を1行のカードに(表は幅が足りず読みにくいため)
function contestListHTML(H) {
  if (!S.contests.length) return `<p class="muted small">まだありません.まずは1回本番に挑戦して,今の位置を測りましょう.</p>`;
  return `<div class="clist">${S.contests.slice().reverse().slice(0, 30).map(c => {
    const k = c.kind || "all", e = H[k] && H[k].find(x => x.t === c.t), ok = c.items.filter(x => x.ok).length;
    return `<div class="crow"><div class="cl1"><span class="kindtag">${CONTESTS[k].name}</span><span class="small muted">${new Date(c.t).toLocaleDateString("ja-JP")}</span></div>
      <div class="cl2"><span><b>${ok}</b><span class="small muted">/${c.items.length} 問</span></span><span class="small muted">パフォーマンス</span>${rateSpan(c.perf[k])}
      <span class="crate"><span class="small muted">レート</span> ${e ? rateSpan(e.rating) : ""} ${e && e.prev != null ? signed(e.rating - e.prev) : ""}</span></div>
      <div class="cl3"><button class="linkbtn small" data-pastc="${c.t}">問題と解説を見る →</button></div></div>`;
  }).join("")}</div>`;
}
// 実績:分類ごとに,進み具合(今の数 / 目標)と解除した日を出す
function badgesHTML() {
  const c = badgeCtx(), got = b => !!S.badges[b.id] || b.ok(c);
  const total = BADGES.filter(got).length, pct = Math.round(100 * total / BADGES.length);
  const fmt = v => (typeof v === "number" && v >= 10000 ? Math.round(v / 1000) + "k" : v);
  return `<section class="rsec bsum"><div class="bsum-n"><b>${total}</b><span>/ ${BADGES.length}</span></div><div class="bsum-r"><div class="small muted">解除した実績(1つにつきコイン ${COIN.badge} 枚)</div><div class="pbar"><span style="width:${pct}%"></span></div></div></section>
    ${BADGE_CATS.map(cat => {
      const bs = BADGES.filter(b => b.cat === cat), done = bs.filter(got).length;
      return `<section class="rsec"><h2>${cat} <span class="small muted">${done}/${bs.length}</span></h2><div class="badges">${bs.map(b => {
        const g = got(b), [x, goal] = b.p(c), r = Math.max(0, Math.min(1, x / goal));
        const when = S.badges[b.id] ? fmtDate(S.badges[b.id]) + " 解除" : "解除";
        return `<div class="badge${g ? " got" : ""}"><b>${g ? "✓ " : ""}${esc(b.name)}</b><span>${esc(b.desc)}</span>
          ${g ? `<span class="bwhen">${when}</span>` : goal > 1 ? `<span class="bprog"><span class="pbar"><span style="width:${(100 * r).toFixed(0)}%"></span></span><span class="bnum">${fmt(Math.min(x, goal))}/${fmt(goal)}</span></span>` : `<span class="bwhen muted">未解除</span>`}</div>`;
      }).join("")}</div></section>`;
    }).join("")}`;
}
function renderRecord() {
  const m = $("#main"), sk = streaks();
  const H = {}; Object.keys(SERIES).forEach(k => H[k] = rateHistory(k));
  const scores = (S.scores || []).slice().sort((a, b) => b.t - a.t);
  // その時の推定は,実際の点数で合わせ直す前の値(モデルがどれだけずれていたか)
  const scoreRows = scores.map(x => { const e = toeicAt(x.t + DAY, false); return `<tr><td>${new Date(x.t).toLocaleDateString("ja-JP")}</td><td><b>${x.score}</b>${x.l != null ? `<span class="small muted"> L ${x.l} · R ${x.r}</span>` : ""}</td><td>${e ? e.score : "-"}</td><td>${e ? signed(x.score - e.score) : ""}</td><td><button class="btn ghost sm danger" data-sdel="${x.t}">削除</button></td></tr>`; }).join("");
  // 苦手な定理:解いた回数が3回以上で,正答率の低い順
  const weak = weakTheorems(5);
  const weakHTML = weak.length ? `<div class="weak">${weak.map(x => `<div class="wrow"><span class="wn">${esc(THM[x.k].name)}</span><span class="small muted">正答率 ${Math.round(100 * x.rate)}%(${x.n}回)</span><button class="btn ghost sm" data-go="thm" data-thm="${x.k}">練習</button></div>`).join("")}</div>`
    : `<p class="muted small">文法を解いていくと,正答率の低い定理がここに出ます(3回以上解いた定理が対象).</p>`;
  const secId = (id, title, body, note) => sec(title, body, note).replace('<section class="rsec">', `<section class="rsec" id="${id}">`);
  const sec = (title, body, note) => `<section class="rsec"><h2>${title}</h2>${note ? `<p class="small muted rnote">${note}</p>` : ""}${body}</section>`;
  const tabs = `<div class="seg rtabs" role="tablist" aria-label="記録の種類">${Object.entries(REC_TABS).map(([k, v]) => `<button role="tab" data-rtab="${k}" aria-pressed="${recTab === k}" aria-selected="${recTab === k}">${v}</button>`).join("")}</div>`;
  let body = "";
  if (recTab === "score") body = `
    ${heroHTML()}
    ${toeicHTML()}
    <div class="ratings">${ratingCells()}</div>
    ${sec("レートの推移", `<div class="seg sm" role="group" aria-label="系列">${Object.keys(SERIES).map(k => `<button data-k="${k}" aria-pressed="${chartKey === k}">${SERIES[k]}</button>`).join("")}</div><div class="chart" id="chart"></div>`)}
    ${sec("本番の履歴", contestListHTML(H), S.contests.length > 30 ? "新しい30回を表示しています." : "")}
    ${sec("目標の点数", `<div class="row sform"><input type="number" id="goal-v" class="search" min="10" max="990" step="5" value="${toeicGoal()}" inputmode="numeric" aria-label="目標の点数"><button class="btn ghost" id="goal-set">変更する</button></div>`)}
    ${sec("実際の TOEIC の点数", `<div class="row sform"><input type="number" id="sc-l" class="search" min="5" max="495" step="5" placeholder="リスニング" inputmode="numeric" aria-label="リスニングの点数"><input type="number" id="sc-r" class="search" min="5" max="495" step="5" placeholder="リーディング" inputmode="numeric" aria-label="リーディングの点数"></div>
      <div class="row sform"><input type="number" id="sc-score" class="search" min="10" max="990" step="5" placeholder="合計だけでも可" inputmode="numeric" aria-label="合計の点数"><input type="date" id="sc-date" class="search" value="${dateKey(Date.now())}" aria-label="受けた日"><button class="btn" id="sc-add">記録する</button></div>
      ${scoreRows ? `<div class="tscroll"><table><thead><tr><th>日付</th><th>実際</th><th>その時の推定</th><th>差</th><th></th></tr></thead><tbody>${scoreRows}</tbody></table></div>` : ""}`, "公式問題集や本番の点数を入れると,その日の実力と比べて推定 TOEIC スコアを合わせ直します(新しい記録ほど重く).リスニングとリーディングを分けて入れると,リーディングで合わせ,リスニングはあなたの L と R の差を使うので,より正確になります.「その時の推定」は合わせ直す前の値です.")}
    ${S.legacy ? `<p class="small muted">旧方式(Elo)の本番 ${S.legacy.history.length} 回分の記録は,レート計算方式の変更により新しいレートには含めていません.</p>` : ""}`;
  else if (recTab === "study") body = `
    <div class="streak"><div><b>${sk.cur}</b><span>日連続</span></div><div><b>${sk.max}</b><span>最長連続</span></div><div><b>${sk.total}</b><span>学習日数</span></div></div>
    ${sec("1週間のふりかえり", `<button class="btn grow" data-go="review">📊 ふりかえりを見る</button>`, "週ごとの AC 数・伸びた分野・間違えた理由と,来週のおすすめ.")}
    ${sec("草", `<div class="seg sm" role="group" aria-label="数える対象">${[["ac", "AC した数"], ["all", "解いた数"]].map(([k, v]) => `<button data-hm="${k}" aria-pressed="${hmKey === k}">${v}</button>`).join("")}</div>${heatmapHTML()}`)}
    ${sec("精進グラフ", climbHTML(), "初めて AC した問題を,難易度の色ごとに積み上げます(AtCoder Problems の Climbing).レートは本番でしか動きませんが,練習の積み上げはここで見えます.")}
    ${sec("日ごとの記録", `${dailyControlsHTML()}<div class="chart" id="daily"></div><p class="small muted" id="daily-sum"></p>`)}
    ${sec("進捗(今 AC の問題)", progressHTML())}
    ${sec("苦手な定理", weakHTML)}`;
  else if (recTab === "badge") body = stickerBookHTML() + badgesHTML();
  else if (recTab === "est") body = sec("弱点の地図", `<button class="btn grow" data-go="weakmap">弱点の地図を開く</button>`, "文法の定理ごと・単語の品詞と難易度ごと・長文の種類ごとの正答率を,色の濃さで一覧にします.苦手なところをそのまま解けます.") + sec("定理の木", `<button class="btn grow" data-go="thmtree">🌳 定理の木を開く</button>`, "文法の定理を前提のつながりで段に並べます.苦手な定理の根本(苦手な前提)と,次に固める定理が分かります.") + secId("rt", "解く速さ", rtHTML(), "練習で解いた時間から,即答できたか・考えたか・時間がかかったかを分けます(直近30日.長文は1題の時間を設問の数で割った値).時間がかかった AC は,まだ身についていない問題です.") + sec("難易度の推定", estHTML()) + sec("難易度の変化の履歴", dlogHTML());
  else body = `
    ${sec("端末間の同期", `<div id="sync-box">${syncHTML()}</div>`)}
    ${sec("データの引き継ぎ", `<div class="row"><button class="btn ghost" id="exp-btn">書き出す</button><label class="btn ghost" for="imp-file">読み込む</label><input type="file" id="imp-file" accept="application/json,.json" hidden></div>`, "進捗はこの端末のブラウザに保存されます.ログインしない場合は,書き出したファイルを別の端末で読み込むと,その端末の記録と合わせられます.")}
    ${sec("データの削除", `<div class="dels">${Object.entries(DELETE).map(([k, d]) => `<div class="del"><div><b>${d.name}</b><span class="small muted">${d.desc}</span></div><button class="btn ghost sm danger" data-del="${k}">削除</button></div>`).join("")}</div>`, "消したデータは元に戻せません.念のため,先に「書き出す」でバックアップを取っておくと安心です.")}`;
  m.innerHTML = tabs + body;
  m.querySelectorAll("[data-rtab]").forEach(b => b.onclick = () => { recTab = b.dataset.rtab; renderRecord(); toTop(); });
  const rs = $("#rt-slow"); if (rs) rs.onclick = () => startSlow("record");
  m.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { chartKey = b.dataset.k; renderRecord(); });
  const on = (sel, f) => { const el = $(sel); if (el) el.onclick = f; };
  on("#exp-btn", exportData);
  m.querySelectorAll("[data-del]").forEach(b => b.onclick = () => deleteData(b.dataset.del));
  m.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => { hmKey = b.dataset.hm; renderRecord(); });
  m.querySelectorAll("[data-dly]").forEach(b => b.onclick = () => {
    const [k, v] = b.dataset.dly.split(":"); DAILY[k] = k === "span" ? +v : v;
    b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    drawDaily($("#daily"));
  });
  m.querySelectorAll(".hm i[data-day]").forEach(c => c.onclick = () => { const el = $("#hm-info"); if (el) el.textContent = c.getAttribute("aria-label"); });
  const est = $("#est-toggle");
  const sh = $("#share-toggle");
  if (sh) sh.onchange = () => { S.prefs.share = sh.checked; save(); if (window.Sync) Sync.stats(true); toast(sh.checked ? "最初の解答をみんなの推定に使ってもらいます." : "最初の解答を送るのをやめ,送った分も消しました."); };
  if (est) est.onchange = () => { S.prefs.estD = est.checked; save(); applyEstD(); renderRecord(); toast(est.checked ? "推定した難易度を使います." : "元の難易度に戻しました."); };
  const more = $("#dlog-more"); if (more) more.onclick = () => { dlogN += 100; renderRecord(); };
  m.querySelectorAll("[data-estq]").forEach(b => b.onclick = () => { const x = Q_BY.get(b.dataset.estq); startSolve(x.dom, x.dom === "reading" ? Q_PASSAGE.get(x.q.id).id : x.q.id, null, "", "record"); });
  on("#sc-add", () => {
    const r5 = id => { const x = $(id).value; return x === "" ? null : Math.round(+x / 5) * 5; };
    const l = r5("#sc-l"), r = r5("#sc-r"), d = $("#sc-date").value, both = l != null && r != null;
    const v = both ? l + r : r5("#sc-score");
    if ((l != null || r != null) && !both) { toast("リスニングとリーディングは両方入れてください(合計だけでも記録できます)."); return; }
    if (both && !(l >= 5 && l <= 495 && r >= 5 && r <= 495)) { toast("リスニング・リーディングは 5〜495 で入れてください."); return; }
    if (!(v >= 10 && v <= 990) || !d) { toast("点数(10〜990)と日付を入れてください."); return; }
    S.scores = (S.scores || []).concat(Object.assign({ t: new Date(d + "T12:00:00").getTime(), score: v }, both ? { l, r } : {})); save(); renderRecord();
    toast(`${v} 点${both ? `(L ${l} · R ${r})` : ""}を記録しました.`);
  });
  m.querySelectorAll("[data-sdel]").forEach(b => b.onclick = () => {
    if (!confirm("この点数の記録を削除しますか?")) return;
    S.scores = S.scores.filter(x => String(x.t) !== b.dataset.sdel);
    S.del = Object.assign({}, S.del, { scores: [...((S.del && S.del.scores) || []), +b.dataset.sdel] }); // 他の端末から復活させない
    save(); renderRecord();
  });
  const imp = $("#imp-file"); if (imp) imp.onchange = e => { const f = e.target.files[0]; if (f) importData(f); };
  on("#goal-set", () => {
    const v = Math.round(+$("#goal-v").value / 5) * 5;
    if (!(v >= 10 && v <= 990)) { toast("10〜990 の点数を入れてください."); return; }
    S.goal = { v, t: Date.now() }; save(); renderRecord(); toast(`目標を ${v} 点にしました.`);
  });
  bindSync();
  bindGo();
  const box = $("#chart");
  if (box) { box.dataset.w = box.clientWidth; drawChart(box, chartKey); if (chartRO) chartRO.observe(box); }
  const dbox = $("#daily");
  if (dbox) { dbox.dataset.w = dbox.clientWidth; drawDaily(dbox); if (chartRO) chartRO.observe(dbox); }
  if ($("#climb")) bindClimb(m); // 精進グラフ(js/climb.js)
}
/* 日ごとの記録:日ごとの解いた数・AC 数・新しく AC した数(初めて正解できた問題の数)を棒で並べる.分野で絞れる */
const DAILY = { span: 30, dom: "all", metric: "n" };
const DAILY_M = { n: "解いた数", ac: "AC 数", first: "新しく AC" };
function dailyControlsHTML() {
  const seg = (k, opts, label) => `<div class="seg sm" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button data-dly="${k}:${v}" aria-pressed="${String(DAILY[k]) === String(v)}">${t}</button>`).join("")}</div>`;
  return `<div class="dctl">
    ${seg("metric", Object.entries(DAILY_M), "数える対象")}
    ${seg("dom", [["all", "すべて"], ...Object.entries(DOMAINS)], "分野")}
    ${seg("span", [[14, "2週"], [30, "30日"], [90, "90日"]], "期間")}
  </div>`;
}
function dailyData() {
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const keys = [];
  for (let i = DAILY.span - 1; i >= 0; i--) keys.push(dateKey(today.getTime() - i * DAY));
  const idx = new Map(keys.map((k, i) => [k, i])), v = keys.map(() => 0), firstAC = new Set();
  for (const [id, t, ok] of S.att) {
    const x = Q_BY.get(id); if (!x) continue;
    const first = ok && !firstAC.has(id); // 初めて AC した解答か(分野で絞る前に,全体の順で判定する)
    if (ok) firstAC.add(id);
    if (DAILY.dom !== "all" && x.dom !== DAILY.dom) continue;
    const i = idx.get(dateKey(t)); if (i == null) continue;
    if (DAILY.metric === "n" || (DAILY.metric === "ac" && ok) || (DAILY.metric === "first" && first)) v[i]++;
  }
  // 「すべて」の解いた数・AC 数は,解答の履歴がない古い記録も含む日ごとの数(days / dayAc)が大きければそちらを使う
  if (DAILY.dom === "all" && DAILY.metric !== "first") {
    const src = DAILY.metric === "n" ? S.days : S.dayAc;
    keys.forEach((k, i) => { v[i] = Math.max(v[i], src[k] || 0); });
  }
  return keys.map((k, i) => ({ k, t: new Date(k + "T12:00:00").getTime(), v: v[i] }));
}
function drawDaily(box) {
  if (!box) return;
  const data = dailyData(), NS = "http://www.w3.org/2000/svg";
  const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; };
  box.innerHTML = "";
  const W = Math.max(280, box.clientWidth), H = 190, M = { l: 30, r: 4, t: 12, b: 22 };
  const max = Math.max(0, ...data.map(d => d.v));
  const top = [5, 10, 20, 30, 50, 100, 150, 200, 300, 500, 1000].find(x => x >= max) || Math.ceil(max / 500) * 500;
  const step = (W - M.l - M.r) / data.length, bw = Math.max(2, step - 2); // 棒どうしに 2px のすき間
  const y = v => M.t + (1 - v / top) * (H - M.t - M.b), base = y(0);
  const label = `${DAILY_M[DAILY.metric]}(${DAILY.dom === "all" ? "すべて" : DOMAINS[DAILY.dom]})`;
  const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: "0", "aria-label": `日ごとの${label}.直近${DAILY.span}日` }, box);
  [0, top / 2, top].forEach(v => {
    el("line", { x1: M.l, x2: W - M.r, y1: y(v), y2: y(v), stroke: "var(--line)", "stroke-width": 1 }, svg);
    el("text", { x: M.l - 6, y: y(v) + 4, "text-anchor": "end", class: "ax" }, svg).textContent = v;
  });
  // 日付の目盛り:今日から数えて一定の間隔で
  const every = DAILY.span <= 14 ? 2 : DAILY.span <= 30 ? 7 : 14;
  data.forEach((d, i) => {
    if ((data.length - 1 - i) % every) return;
    el("text", { x: M.l + step * i + step / 2, y: H - 6, "text-anchor": i === data.length - 1 ? "end" : "middle", class: "ax" }, svg).textContent = fmtDate(d.t);
  });
  // 棒:上だけ角を丸め(4px),下は基準線にそろえる
  const bars = data.map((d, i) => {
    if (!d.v) return null;
    const x0 = M.l + step * i + (step - bw) / 2, y0 = y(d.v), h = base - y0, r = Math.min(4, bw / 2, h);
    return el("path", { d: `M${x0},${base}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${base}Z`, fill: "var(--accent)", "fill-opacity": i === data.length - 1 ? 1 : 0.85 }, svg);
  });
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; box.append(tip);
  let cur = -1;
  const show = i => {
    cur = i; const d = data[i];
    bars.forEach((b, j) => b && b.setAttribute("fill-opacity", j === i ? 1 : 0.55));
    tip.replaceChildren();
    const v = document.createElement("div"); v.className = "tv"; v.textContent = d.v;
    const s1 = document.createElement("div"); s1.className = "small muted"; s1.textContent = `${fmtDate(d.t)}(${"日月火水木金土"[new Date(d.t).getDay()]}) · ${label}`;
    tip.append(v, s1); tip.hidden = false;
    const cx = M.l + step * i + step / 2, tw = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(cx - tw / 2, 0), W - tw) + "px";
    tip.style.top = Math.max(0, y(d.v) - tip.offsetHeight - 10) + "px";
  };
  const hide = () => { cur = -1; bars.forEach((b, j) => b && b.setAttribute("fill-opacity", j === data.length - 1 ? 1 : 0.85)); tip.hidden = true; };
  // 棒が細くても押しやすいよう,列の幅全体で反応させる
  const pick = ev => { const r = svg.getBoundingClientRect(); return Math.min(data.length - 1, Math.max(0, Math.floor((ev.clientX - r.left - M.l) / step))); };
  svg.addEventListener("pointermove", ev => show(pick(ev)));
  svg.addEventListener("pointerdown", ev => show(pick(ev)));
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("focus", () => show(data.length - 1));
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", ev => {
    if (ev.key === "ArrowLeft" && cur > 0) { show(cur - 1); ev.preventDefault(); }
    if (ev.key === "ArrowRight" && cur < data.length - 1) { show(cur + 1); ev.preventDefault(); }
  });
  // 数字でも読めるように(グラフを見なくても分かる要約)
  const sum = data.reduce((a, d) => a + d.v, 0), active = data.filter(d => d.v).length, best = data.reduce((a, d) => (d.v > a.v ? d : a), data[0]);
  const unit = DAILY.metric === "first" && DAILY.dom === "word" ? "語" : "問";
  $("#daily-sum").textContent = sum
    ? `直近${DAILY.span}日:合計 ${sum} ${unit} · 学習した日 ${active} 日 · 1日平均 ${(sum / DAILY.span).toFixed(1)} ${unit} · 最多 ${best.v} ${unit}(${fmtDate(best.t)}).${DAILY.metric === "first" ? "「新しく AC」は,その日に初めて正解できた問題の数です." : ""}`
    : `直近${DAILY.span}日の記録はまだありません.`;
}

/* 草:日ごとの AC 数(または解いた数)を色の濃さで並べる.列が週,行が曜日(日〜土).直近26週 */
let hmKey = "ac";
const HM_WEEKS = 26, HM_LV = [1, 5, 10, 20]; // 色の段階の境目(AtCoder Problems の草に近い区切り)
function heatmapHTML() {
  const src = hmKey === "ac" ? S.dayAc : S.days;
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const start = new Date(today.getTime() - ((HM_WEEKS - 1) * 7 + today.getDay()) * DAY);
  const cells = [], months = [];
  let total = 0, active = 0, best = 0;
  for (let w = 0; w < HM_WEEKS; w++) {
    for (let d = 0; d < 7; d++) {
      const t = start.getTime() + (w * 7 + d) * DAY, k = dateKey(t), n = src[k] || 0;
      if (t > today.getTime()) { cells.push(`<i class="out"></i>`); continue; }
      total += n; if (n) active++; best = Math.max(best, n);
      const lv = HM_LV.filter(x => n >= x).length;
      const label = `${fmtDate(t)}(${"日月火水木金土"[d]}):${hmKey === "ac" ? "AC" : "解いた数"} ${n}${hmKey === "ac" ? "" : ` · AC ${S.dayAc[k] || 0}`}`;
      const dl = (S.daily || {})[k] ? " dly" : ""; // 今日の問題を解き終えた日には印を付ける
      cells.push(`<i class="l${lv}${dl}" data-day="${k}" aria-label="${label}${dl ? " · 今日の問題 済み" : ""}" title="${label}${dl ? " · 今日の問題 済み" : ""}"></i>`);
      if (d === 0 && new Date(t).getDate() <= 7) months.push(`<span style="grid-column:${w + 1}">${new Date(t).getMonth() + 1}月</span>`);
    }
  }
  return `<div class="hmwrap"><div class="hmm" style="grid-template-columns:repeat(${HM_WEEKS},1fr)">${months.join("")}</div>
    <div class="hm" style="grid-template-columns:repeat(${HM_WEEKS},1fr)">${cells.join("")}</div>
    <div class="hmleg"><span class="small muted" id="hm-info">マスを押すと,その日の数が出ます.</span><span class="small muted"><i class="l0 dly"></i> 今日の問題 · 少 <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> 多</span></div></div>
    <p class="small muted">直近${HM_WEEKS}週で ${total} ${hmKey === "ac" ? "AC" : "問"} · ${active} 日 · 1日の最高 ${best}.${hmKey === "ac" ? "色の濃さは 1 / 5 / 10 / 20 問以上." : ""}</p>`;
}
/* 難易度の変化の履歴(新しい順.日ごとにまとめる).押すとその問題を解ける */
let dlogN = 60;
function dlogHTML() {
  const rows = dlogRead().slice().reverse();
  if (!rows.length) return `<p class="small muted">まだありません.推定した難易度を使っているとき,解いた問題の難易度が動くとここに残ります(この端末だけの記録です).</p>`;
  const name = id => { const x = Q_BY.get(id); if (!x) return id; const { dom, q } = x; return dom === "word" ? `<span class="en">${esc(q.w)}</span>` : dom === "grammar" ? `G${id.slice(1)} ${esc(THM[q.t].name)}` : `${id.toUpperCase()}`; };
  const why = { ac: ["AC", "up"], wa: ["WA", "down"], est: ["推定", "muted"] };
  const shown = rows.slice(0, dlogN), byDay = new Map();
  shown.forEach(r => { const k = dateKey(r[1]); (byDay.get(k) || byDay.set(k, []).get(k)).push(r); });
  const own = rows.filter(r => r[4] === "ac" || r[4] === "wa"), down = own.filter(r => r[3] < r[2]).length;
  return `<p class="small muted">自分の解答で動いた問題と,${DLOG_MIN} 以上動いた問題を残しています(この端末だけの記録).自分の解答で動いたのは ${own.length} 回(下がった ${down} · 上がった ${own.length - down}).</p>
    ${[...byDay].map(([k, rs]) => `<h3 class="esth">${fmtDate(rs[0][1])}</h3><div class="dlog">${rs.map(r => r[4] === "bulk"
      ? `<div class="dlrow muted small">ほかの ${r[2]} 問の難易度が少しずつ動きました</div>`
      : `<button class="dlrow" data-estq="${r[0]}"><span class="dln">${name(r[0])}</span><span class="dlv"><span class="rate" style="${rc(r[2])}">${r[2]}</span> → <b class="rate" style="${rc(r[3])}">${r[3]}</b> <span class="${r[3] < r[2] ? "up" : "down"}">${r[3] < r[2] ? "↓" : "↑"}${Math.abs(r[3] - r[2])}</span></span><span class="small ${why[r[4]][1]}">${why[r[4]][0]}</span></button>`).join("")}</div>`).join("")}
    ${rows.length > dlogN ? `<button class="btn ghost sm" id="dlog-more">もっと見る(残り ${rows.length - dlogN} 件)</button>` : ""}`;
}
function estHTML() {
  const E = estimateD(), rows = [];
  for (const dom of Object.keys(DOMAINS)) {
    const x = E.dom[dom];
    const cnt = `自分の最初の解答 ${x.n} 件${x.pool ? ` · みんなの解答 ${x.pool} 件` : ""}`;
    if (!x.ok) { rows.push(`<p class="small muted">${DOMAINS[dom]}:${cnt}(合わせて ${MIN_ATT} 件たまると推定します).</p>`); continue; }
    if (!x.bands.length) { rows.push(`<h3 class="esth">${DOMAINS[dom]} <span class="small muted">${cnt}</span></h3><p class="small muted">みんなの解答から推定しています(色帯ごとの比較は,自分の最初の解答が ${MIN_ATT} 件たまると出ます).</p>`); continue; }
    rows.push(`<h3 class="esth">${DOMAINS[dom]} <span class="small muted">${cnt}</span></h3>
      <div style="overflow-x:auto"><table class="estt"><thead><tr><th>色帯</th><th>問題</th><th>予想の正答率</th><th>実際</th><th></th></tr></thead><tbody>${x.bands.map(b => {
        const diff = b.act - b.exp, note = b.n < 10 ? `<span class="muted">少ない</span>` : diff <= -0.15 ? `<span class="down">見積もりより難しい</span>` : diff >= 0.15 ? `<span class="up">見積もりより易しい</span>` : "おおむね妥当";
        return `<tr><td><span class="dot" style="--rc:var(${b.t.color})"></span>${b.t.name}</td><td>${b.n}</td><td>${Math.round(100 * b.exp)}%</td><td>${Math.round(100 * b.act)}%</td><td class="small">${note}</td></tr>`;
      }).join("")}</tbody></table></div>`);
  }
  const G = E.dom.grammar.ok ? E.dom.grammar.groups.filter(g => Math.abs(g.shift) >= 50).sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift)).slice(0, 8) : [];
  const thmList = G.length ? `<h3 class="esth">見積もりがずれている定理</h3><div class="weak">${G.map(g => `<div class="wrow"><span class="wn">${esc(THM[g.k].name)}</span><span class="small ${g.shift > 0 ? "down" : "up"}">${g.shift > 0 ? "+" : ""}${g.shift}(${g.shift > 0 ? "難しい" : "易しい"})</span><button class="btn ghost sm" data-go="thm" data-thm="${g.k}">練習</button></div>`).join("")}</div>` : "";
  const big = [...E.items].filter(([, e]) => E.dom[e.dom].ok && Math.abs(e.est - e.d0) >= 100).sort((a, b) => Math.abs(b[1].est - b[1].d0) - Math.abs(a[1].est - a[1].d0)).slice(0, 15);
  const name = id => { const { dom, q } = Q_BY.get(id); return dom === "word" ? `<span class="en">${esc(q.w)}</span>` : dom === "grammar" ? `G${id.slice(1)} ${esc(THM[q.t].name)}` : `${id.toUpperCase().replace("Q", " 問")}`; };
  const list = big.length ? `<h3 class="esth">見積もりと大きく違う問題</h3><div class="estlist">${big.map(([id, e]) => `<button class="chip" data-estq="${id}"><span class="dot" style="${rc(e.est)}"></span><span class="cl">${name(id)}</span><span class="cd">${e.d0} → <b>${e.est}</b> ${e.n > 1 ? `${e.n}件` : e.ok ? "AC" : "WA"}</span></button>`).join("")}</div>` : "";
  const share = window.Sync && Sync.state().user ? `<label class="estsw"><input type="checkbox" id="share-toggle" ${S.prefs.share !== false ? "checked" : ""}> 自分の最初の解答をみんなの推定に使ってもらう <span class="small muted">(名前やメールアドレスは送りません.送るのは問題ごとの最初の正誤と,そのときの実力の推定値だけです)</span></label>` : `<p class="small muted">ログインすると,ログインしている人どうしで最初の解答を持ち寄り,人数が増えるほど細かく正確に難易度を推定します(名前やメールアドレスは送りません).</p>`;
  return `<p class="small muted">各問題の最初の解答と,その時点の実力から,問題の難易度を推定し直します(AtCoder Problems の difficulty と同じ考え方).自分の分に,ログインしている人たちの分(${E.users} 人)を足して推定します.人数が少ないうちは,1問ごとの推定は元の値から少ししか動きません.</p>
    ${rows.join("")}${thmList}${list}
    <label class="estsw"><input type="checkbox" id="est-toggle" ${useEstD() ? "checked" : ""}> 推定した難易度を使う <span class="small muted">(問題一覧の色・おまかせ・本番の出題とパフォーマンスに反映.いつでも戻せます.設定していなければ,みんなの解答が2人分以上集まったときに自動で使います)</span></label>
    ${share}`;
}
/* レートの推移グラフ(1系列.背景は色の帯,点はその時点の色) */
function drawChart(box, key) {
  const h = rateHistory(key);
  box.innerHTML = "";
  if (!h.length) { box.innerHTML = `<p class="muted small">本番を1回解くと,ここに日付ごとのレートが表示されます.</p>`; return; }
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; };
  const W = Math.max(280, box.clientWidth), H = 240, M = { l: 40, r: 14, t: 10, b: 26 };
  const top = Math.max(key === "all" ? Math.ceil((toeicGoalRate() + 100) / 400) * 400 : 800, Math.ceil((Math.max(...h.map(x => x.rating)) + 100) / 400) * 400);
  let t0 = h[0].t, t1 = h[h.length - 1].t;
  if (t1 - t0 < DAY) { t0 -= DAY / 2; t1 += DAY / 2; }
  const x = t => M.l + (t - t0) / (t1 - t0) * (W - M.l - M.r);
  const y = r => M.t + (1 - r / top) * (H - M.t - M.b);
  const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: "0",
    "aria-label": `${SERIES[key]}レートの推移.最新 ${h[h.length - 1].rating}.表は本番の履歴を参照` }, box);
  TIERS.forEach((t, i) => {
    const hi = Math.min(TIERS[i + 1] ? TIERS[i + 1].min : top, top);
    if (t.min >= top) return;
    el("rect", { x: M.l, y: y(hi), width: W - M.l - M.r, height: y(t.min) - y(hi), fill: `var(${t.color})`, "fill-opacity": 0.12 }, svg);
  });
  for (let r = 0; r <= top; r += 400) {
    el("line", { x1: M.l, x2: W - M.r, y1: y(r), y2: y(r), stroke: "var(--line)", "stroke-width": 1 }, svg);
    el("text", { x: M.l - 6, y: y(r) + 4, "text-anchor": "end", class: "ax" }, svg).textContent = r;
  }
  if (key === "all") { // 目標の点数に当たる実力(js/toeic.js.レートは補正のぶん低く出るので,回数を重ねるとこの線に近づく)
    const gr = toeicGoalRate();
    el("line", { x1: M.l, x2: W - M.r, y1: y(gr), y2: y(gr), stroke: "var(--r-green)", "stroke-width": 1.5, "stroke-dasharray": "5 4" }, svg);
    el("text", { x: W - M.r - 4, y: y(gr) - 5, "text-anchor": "end", class: "ax" }, svg).textContent = `TOEIC ${toeicGoal()} の目安`;
  }
  const nt = Math.min(4, h.length);
  for (let i = 0; i < nt; i++) {
    const t = nt === 1 ? h[0].t : t0 + (t1 - t0) * i / (nt - 1);
    el("text", { x: x(t), y: H - 6, "text-anchor": i === 0 && nt > 1 ? "start" : i === nt - 1 && nt > 1 ? "end" : "middle", class: "ax" }, svg).textContent = fmtDate(t);
  }
  el("path", { d: h.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.rating).toFixed(1)}`).join(""), fill: "none", stroke: "var(--ink)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-opacity": 0.75 }, svg);
  const cross = el("line", { y1: M.t, y2: H - M.b, stroke: "var(--muted)", "stroke-width": 1, visibility: "hidden" }, svg);
  const dots = h.map(p => el("circle", { cx: x(p.t), cy: y(p.rating), r: 4.5, fill: `var(${tierOf(p.rating).color})`, stroke: "var(--surface)", "stroke-width": 2 }, svg));
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; box.append(tip);
  let cur = -1;
  const show = i => {
    cur = i; const p = h[i], px = x(p.t);
    cross.setAttribute("x1", px); cross.setAttribute("x2", px); cross.setAttribute("visibility", "visible");
    dots.forEach((d, j) => d.setAttribute("r", j === i ? 6 : 4.5));
    tip.replaceChildren();
    const v = document.createElement("div"); v.className = "tv"; v.textContent = p.rating;
    const s1 = document.createElement("div"); s1.className = "small muted"; s1.textContent = `${new Date(p.t).toLocaleDateString("ja-JP")} · ${SERIES[key]}`;
    const s2 = document.createElement("div"); s2.className = "small"; s2.textContent = `パフォーマンス ${p.perf}` + (p.prev != null ? ` · ${p.rating - p.prev >= 0 ? "+" : ""}${p.rating - p.prev}` : "");
    tip.append(v, s1, s2); tip.hidden = false;
    const tw = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(px - tw / 2, 0), W - tw) + "px";
    tip.style.top = Math.max(0, y(p.rating) - tip.offsetHeight - 12) + "px";
  };
  const hide = () => { cur = -1; cross.setAttribute("visibility", "hidden"); dots.forEach(d => d.setAttribute("r", 4.5)); tip.hidden = true; };
  const nearest = ev => {
    const r = svg.getBoundingClientRect(), mx = ev.clientX - r.left;
    let best = 0; h.forEach((p, i) => { if (Math.abs(x(p.t) - mx) < Math.abs(x(h[best].t) - mx)) best = i; });
    return best;
  };
  svg.addEventListener("pointermove", ev => show(nearest(ev)));
  svg.addEventListener("pointerdown", ev => show(nearest(ev)));
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("focus", () => show(h.length - 1));
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", ev => {
    if (ev.key === "ArrowLeft" && cur > 0) { show(cur - 1); ev.preventDefault(); }
    if (ev.key === "ArrowRight" && cur < h.length - 1) { show(cur + 1); ev.preventDefault(); }
  });
}
// 幅が変わったら描き直す(端末の回転など)
const chartRO = typeof ResizeObserver === "function" ? new ResizeObserver(entries => {
  for (const e of entries) {
    const w = Math.round(e.contentRect.width);
    if (e.target.isConnected && w && w !== +e.target.dataset.w) { e.target.dataset.w = w; e.target.id === "daily" ? drawDaily(e.target) : e.target.id === "climb" ? drawClimb(e.target) : drawChart(e.target, chartKey); }
  }
}) : null;

/* ---------------- 解く速さ(att の4つ目.js/core.js の rtClass) ---------------- */
const RT_DOMS = { word: "単語", grammar: "文法", reading: "長文", spell: "つづり" };
const RT_DAYS = 30;
const median = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
// 分野ごとの数(期間 [from, to)).c は AC の即答・考えた・時間がかかった,wa は WA,med は AC の時間の中央値
function rtStats(from, to) {
  const out = {};
  for (const [id, t, ok, ms] of S.att) {
    if (ms == null || t < from || t >= to) continue;
    const d = idDom(id); if (!RT_DOMS[d]) continue;
    const o = out[d] || (out[d] = { c: [0, 0, 0], wa: 0, ms: [] });
    if (!ok) { o.wa++; continue; }
    const c = rtClass(id, ms); if (c == null) continue;
    o.c[c]++; o.ms.push(ms);
  }
  Object.values(out).forEach(o => { o.med = median(o.ms); o.n = o.c[0] + o.c[1] + o.c[2] + o.wa; });
  return out;
}
// 最後の解答が「時間がかかった AC」の問題(古い順)
function slowIds() {
  const last = new Map();
  for (const x of S.att) last.set(x[0], x);
  return [...last.values()].filter(([id, , ok, ms]) => ok && ms != null && rtClass(id, ms) === 2).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
function startSlow(from = "record") {
  const seen = new Set(), us = [];
  for (const id of slowIds()) { const u = unitOfId(id); if (!u) continue; const k = u.dom + ":" + u.id; if (!seen.has(k) && us.length < DRILL_N) { seen.add(k); us.push(u); } }
  if (!us.length) { toast("時間がかかった問題はありません."); return; }
  startQueue(us, us[0].dom, us[0].id, `時間がかかった問題(${us.length})`, from);
}
function rtHTML() {
  const now = Date.now(), cur = rtStats(now - RT_DAYS * DAY, now + DAY), prev = rtStats(now - 2 * RT_DAYS * DAY, now - RT_DAYS * DAY);
  const doms = Object.keys(RT_DOMS).filter(d => cur[d]);
  if (!doms.length) return `<p class="small muted">まだありません.練習で解くと,1問ごとにかかった時間を記録します(判定の横に「3.2秒 · 即答」と出ます).</p>`;
  const pct = (n, all) => (100 * n / all).toFixed(1);
  const slow = slowIds().length;
  return `<div class="rtleg small"><span><i class="r0"></i>即答</span><span><i class="r1"></i>考えた</span><span><i class="r2"></i>時間がかかった</span><span><i class="rw"></i>WA</span></div>
    <div class="rtbars">${doms.map(d => {
      const o = cur[d], p = prev[d], all = o.n;
      const trend = p && p.med != null && o.med != null ? (o.med < p.med * 0.95 ? ` <span class="up">前の30日より速い(${fmtMs(p.med)})</span>` : o.med > p.med * 1.05 ? ` <span class="down">前の30日より遅い(${fmtMs(p.med)})</span>` : "") : "";
      return `<div class="rtrow"><b>${RT_DOMS[d]}</b><div><div class="rtbar" role="img" aria-label="即答 ${o.c[0]}・考えた ${o.c[1]}・時間がかかった ${o.c[2]}・WA ${o.wa}">${o.c.map((n, i) => n ? `<span class="r${i}" style="width:${pct(n, all)}%"></span>` : "").join("")}${o.wa ? `<span class="rw" style="width:${pct(o.wa, all)}%"></span>` : ""}</div>
        <span class="small muted">即答 ${o.c[0]} · 考えた ${o.c[1]} · 時間がかかった ${o.c[2]} · WA ${o.wa}${o.med != null ? ` · AC の中央値 ${fmtMs(o.med)}` : ""}</span>${trend ? `<span class="small">${trend}</span>` : ""}</div></div>`;
    }).join("")}</div>
    <p class="small muted">目安:単語は ${RT_FAST.word / 1000} 秒以内が即答・${RT_SLOW.word / 1000} 秒より長いと時間がかかった,文法は ${RT_FAST.grammar / 1000} 秒・${RT_SLOW.grammar / 1000} 秒,長文は目標時間の0.8倍以内・1.25倍より長い.</p>
    <div class="row"><button class="btn grow" id="rt-slow"${slow ? "" : " disabled"}>⏱ 時間がかかった AC を解き直す(${slow} 問)</button></div>`;
}
