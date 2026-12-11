"use strict";
/* 英語ジャッジ:ブックマークとメモ・問題の報告・長文の辞書(単語を押すと意味を出す)
 *   ブックマークとメモ:S.marks { 問題 id: { on: 1 | 0, memo, t } }(同期する.外したものも t を残して他の端末に伝える).
 *     解説の下の帯(markBarHTML)から付け外しし,解き直しの画面(drill)の「ブックマーク」から続けて解ける.
 *   報告:解説の下の「報告」から,理由とひとことを Firestore の reports に送る(ログインしている人だけ.作者が管理画面で見る).
 *   辞書:長文の本文の単語(単語データにある語)を押すと,下に意味を出す(wordPopup).
 *     練習で解答中に「単語を調べる」を入れると,その長文は全問 WA として記録する(js/solve.js).判定後はいつでも調べられる.
 * 画面のどこに出ても動くように,クリックは document でまとめて受ける.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- ブックマークとメモ ---------------- */
const MEMO_MAX = 300;
const markOf = id => { const m = (S.marks || {})[id]; return m && (m.on || m.memo) ? m : null; };
const marked = id => !!(markOf(id) && markOf(id).on);
function setMark(id, patch) {
  const old = (S.marks || {})[id] || { on: 0, memo: "" };
  const m = Object.assign({}, old, patch, { t: Math.max(Date.now(), (old.t || 0) + 1) });
  m.on = m.on ? 1 : 0; m.memo = String(m.memo || "").slice(0, MEMO_MAX);
  S.marks = Object.assign({}, S.marks, { [id]: m });
  save();
}
// 問題 id から,練習で開く単位(長文は1題)
function unitOfId(id) {
  if (typeof ROOTQ_BY !== "undefined" && ROOTQ_BY.has(id)) return { dom: "root", id };
  if (typeof USAGE_BY !== "undefined" && USAGE_BY.has(id)) return { dom: "usage", id };
  if (id.startsWith("sp_") && WORD_BY.has(id.slice(3))) return { dom: "spell", id: id.slice(3) };
  if (id.startsWith("od_") && WORD_BY.has(id.slice(3))) return { dom: "order", id: id.slice(3) };
  if (id.startsWith("ls_") && WORD_BY.has(id.slice(3))) return { dom: "listen", id: id.slice(3) };
  const x = Q_BY.get(id); if (!x) return null;
  return x.dom === "reading" ? { dom: "reading", id: Q_PASSAGE.get(id).id } : { dom: x.dom, id };
}
function markLabel(id) {
  const u = unitOfId(id); if (!u) return esc(id);
  if (u.dom === "word") return `<span class="en">${esc(WORD_BY.get(id).w)}</span>`;
  if (u.dom === "spell") return `つづり:<span class="en">${esc(WORD_BY.get(u.id).w)}</span>`;
  if (u.dom === "listen") return `聞き取り:<span class="en">${esc(WORD_BY.get(u.id).w)}</span>`;
  if (u.dom === "order") return `並べかえ:<span class="en">${esc(WORD_BY.get(u.id).ex)}</span>`;
  if (u.dom === "grammar") return `<span class="en">${esc(GRAM_BY.get(id).q.replace("____", "＿＿"))}</span>`;
  if (u.dom === "reading") { const p = PASS_BY.get(u.id); return `<span class="en">${esc(p.title)}</span> の (${p.qs.findIndex(q => q.id === id) + 1})`; }
  if (u.dom === "root") { const q = ROOTQ_BY.get(id); return `${q.label} <span class="en">${esc(q.key)}</span>`; }
  return esc(USAGE_BY.get(id).w || id);
}
const DOM_NAME = { word: "単語", grammar: "文法", reading: "長文", spell: "つづり", root: "語根", usage: "語法", order: "並べかえ", listen: "聞き取り" };
// 解説の下の帯:ブックマーク・メモ・報告.メモがあれば下に出す
function markBarHTML(id) {
  const m = markOf(id), on = marked(id), sent = reportedIds().includes(id);
  return `<div class="markbar" data-mid="${esc(id)}">
    <div class="mbtns"><button class="mbtn${on ? " on" : ""}" data-mark="${esc(id)}" aria-pressed="${on}">${on ? "★ ブックマーク中" : "☆ ブックマーク"}</button>
    <button class="mbtn" data-memo="${esc(id)}">📝 ${m && m.memo ? "メモを直す" : "メモ"}</button>
    <button class="mbtn rep" data-report="${esc(id)}">${sent ? "⚑ 報告済み" : "⚑ 報告"}</button></div>
    ${m && m.memo ? `<p class="memo">📝 ${esc(m.memo)}</p>` : ""}</div>`;
}
// 問題の上の小さな ☆(解く前・本番の途中・自動で次へ進んだあとでも押せる).label があれば文字も付ける
const qMarkHTML = (id, label) => { const on = marked(id); return `<button class="qmark${on ? " on" : ""}${label ? " lab" : ""}" data-mark="${esc(id)}" aria-pressed="${on}" aria-label="${on ? "ブックマークを外す" : "ブックマークする(自信がないときに)"}" title="自信がないときはブックマーク"><span class="qs">${on ? "★" : "☆"}</span>${label ? `<span class="ql">${label}</span>` : ""}</button>`; };
function refreshBar(id) {
  document.querySelectorAll(`.markbar[data-mid="${CSS.escape(id)}"]`).forEach(el => { el.outerHTML = markBarHTML(id); });
  document.querySelectorAll(`.qmark[data-mark="${CSS.escape(id)}"]`).forEach(el => { el.outerHTML = qMarkHTML(id, el.querySelector(".ql") ? el.querySelector(".ql").textContent : ""); });
}
function editMemo(id) {
  const bar = document.querySelector(`.markbar[data-mid="${CSS.escape(id)}"]`); if (!bar) return;
  const m = markOf(id);
  bar.innerHTML = `<label class="small muted" for="memo-in">メモ(${MEMO_MAX}字まで.自分だけが見られます)</label>
    <textarea id="memo-in" class="memoin" maxlength="${MEMO_MAX}" rows="3" placeholder="覚え方,間違えた理由など">${esc(m ? m.memo : "")}</textarea>
    <div class="row"><button class="btn sm" id="memo-save">保存</button><button class="btn ghost sm" id="memo-cancel">やめる</button>${m && m.memo ? `<button class="btn ghost sm" id="memo-del">消す</button>` : ""}</div>`;
  const inp = bar.querySelector("#memo-in"); inp.focus();
  bar.querySelector("#memo-save").onclick = () => { setMark(id, { memo: inp.value.trim() }); refreshBar(id); toast(inp.value.trim() ? "メモを保存しました." : "メモを消しました."); };
  bar.querySelector("#memo-cancel").onclick = () => refreshBar(id);
  const del = bar.querySelector("#memo-del"); if (del) del.onclick = () => { setMark(id, { memo: "" }); refreshBar(id); toast("メモを消しました."); };
}
// ブックマークかメモのある問題(新しい順)
const markedIds = () => Object.entries(S.marks || {}).filter(([id, m]) => m && (m.on || m.memo) && unitOfId(id)).sort((a, b) => b[1].t - a[1].t).map(([id]) => id);
/* ---------------- 今回の問題(練習で続けて解いている間に解いた問題.あとから ☆ を付けられる) ---------------- */
function sessPopHTML() {
  const h = (pState && pState.sess.hist) || [], seen = new Set(), rows = [];
  for (let i = h.length - 1; i >= 0; i--) { const x = h[i]; if (seen.has(x.id) || !unitOfId(x.id)) continue; seen.add(x.id); rows.push(x); }
  return `<div class="sesspop" id="sesspop" role="dialog" aria-label="今回の問題"><div class="spbox"><div class="sphead"><b>今回の問題(${rows.length})</b><button class="btn ghost sm" id="sp-close">閉じる</button></div>
    <p class="small muted">なんとなく合っていた問題に ☆ を付けると,あとでブックマークの画面からまとめて解き直せます.</p>
    <div class="mklist">${rows.map(x => `<div class="mkrow"><div class="mkl"><span class="small muted">${DOM_NAME[unitOfId(x.id).dom]} · <span class="verdict ${x.ok ? "ac" : "wa"} xs">${x.ok ? "AC" : "WA"}</span></span><span class="mkq">${markLabel(x.id)}</span></div><div class="mkbtns">${qMarkHTML(x.id)}</div></div>`).join("")}</div></div></div>`;
}
function openSessPop() { closeSessPop(); stopAuto(); document.body.insertAdjacentHTML("beforeend", sessPopHTML()); }
function closeSessPop() { const el = document.getElementById("sesspop"); if (el) el.remove(); }
function refreshSessPop() { if (document.getElementById("sesspop")) { const sc = document.querySelector("#sesspop .spbox").scrollTop; openSessPop(); document.querySelector("#sesspop .spbox").scrollTop = sc; } }
// ブックマークの画面の「最近解いた問題」(att の新しい順.同じ問題は1回)
function recentIds(n = 30) {
  const seen = new Set(), out = [];
  for (let i = S.att.length - 1; i >= 0 && out.length < n; i--) { const [id, , ok] = S.att[i]; if (seen.has(id) || !unitOfId(id)) continue; seen.add(id); out.push({ id, ok }); }
  return out;
}
function recentHTML() {
  const rs = recentIds();
  if (!rs.length) return "";
  return `<details class="rsec recentmk"${S.prefs.mkRecent ? " open" : ""}><summary><b>最近解いた問題(${rs.length})</b> <span class="small muted">なんとなく合っていた問題に,あとから ☆ を付けられます</span></summary>
    <div class="mklist">${rs.map(x => `<div class="rcrow"><div class="mkl"><span class="small muted">${DOM_NAME[unitOfId(x.id).dom]} · <span class="verdict ${x.ok ? "ac" : "wa"} xs">${x.ok ? "AC" : "WA"}</span></span><span class="mkq">${markLabel(x.id)}</span></div><div class="mkbtns">${qMarkHTML(x.id)}</div></div>`).join("")}</div></details>`;
}

/* ---------------- 間違えた理由(WA のあとに一押しで残す) ----------------
 * S.why { 問題 id: { r, t } }(同期する.最後に選んだもの.もう一度押すと取り消し r: "").
 * 弱点の地図(js/weakmap.js)の「間違えた理由」で数え,理由ごとに解き直せる. */
const WHY = { vocab: "知らない単語", conf: "似た語と混同", gram: "文法の誤解", read: "読み違い", time: "時間がない", slip: "うっかり" };
const WHY_BY_DOM = { word: ["vocab", "conf", "slip"], listen: ["vocab", "conf", "slip"], spell: ["vocab", "conf", "slip"], order: ["vocab", "gram", "read", "slip"], root: ["vocab", "conf", "slip"], grammar: ["vocab", "gram", "read", "slip"], usage: ["vocab", "gram", "read", "slip"], reading: ["vocab", "gram", "read", "time", "slip"] };
const whyOf = id => { const w = (S.why || {})[id]; return w && WHY[w.r] ? w.r : ""; };
function setWhy(id, r) {
  const old = (S.why || {})[id];
  S.why = Object.assign({}, S.why, { [id]: { r, t: Math.max(Date.now(), ((old && old.t) || 0) + 1) } });
  save();
}
// 判定の下の帯(WA のときだけ出す)
function whyBarHTML(id, dom) {
  const cur = whyOf(id), ks = WHY_BY_DOM[dom] || WHY_BY_DOM.grammar;
  return `<div class="whybar" data-wid="${esc(id)}"><span class="small muted">間違えた理由は?(弱点の地図で集計します)</span>
    <div class="whybtns">${ks.map(k => `<button class="wbtn" data-why="${esc(id)}|${k}" aria-pressed="${cur === k}">${WHY[k]}</button>`).join("")}</div></div>`;
}
const refreshWhy = id => document.querySelectorAll(`.whybar[data-wid="${CSS.escape(id)}"]`).forEach(el => { const u = unitOfId(id); el.outerHTML = whyBarHTML(id, u ? u.dom : "grammar"); });
// 理由ごとの問題 id(新しい順)
const whyIds = r => Object.entries(S.why || {}).filter(([id, w]) => w && w.r === r && unitOfId(id)).sort((a, b) => b[1].t - a[1].t).map(([id]) => id);

/* ---------------- ブックマークの画面(view "marks") ----------------
 * ブックマークした問題だけを,数の上限なしで全部続けて解く.分野・対象(ブックマーク / メモのある問題)・順番を選べる(S.prefs.mk.端末ごと). */
const MK_DOMS = { all: "すべて", word: "単語", grammar: "文法", reading: "長文", other: "その他" };
const MK_ORDER = { new: "新しい順", random: "ランダム", notac: "未 AC を先に", old: "古い順" };
const MK_TGT = { on: "ブックマーク", memo: "メモのある問題" };
const mkPref = () => Object.assign({ dom: "all", order: "new", tgt: "on" }, S.prefs.mk || {});
const mkDomOf = u => (["word", "grammar", "reading"].includes(u.dom) ? u.dom : "other");
// 条件に合う問題 id(新しい順)
const mkIds = (p = mkPref()) => markedIds().filter(id => (p.tgt === "memo" ? !!markOf(id).memo : marked(id))).filter(id => p.dom === "all" || mkDomOf(unitOfId(id)) === p.dom);
// 解く単位(長文は1題にまとめる)を,選んだ順番に並べる
function marksUnits(p = mkPref()) {
  const seen = new Set();
  let us = [];
  mkIds(p).forEach(id => { const u = unitOfId(id), k = u.dom + ":" + u.id; if (!seen.has(k)) { seen.add(k); us.push(u); } });
  if (p.order === "old") us.reverse();
  else if (p.order === "random") us = shuffle(us);
  else if (p.order === "notac") us = us.map((u, i) => ({ u, i, ac: unitStatus(u.dom === "spell" ? "word" : u.dom, u.dom === "spell" ? SPELL(u.id) : u.id) === "AC" })).sort((x, y) => x.ac - y.ac || x.i - y.i).map(x => x.u);
  return us;
}
// 分野ごとのブックマークの数と,その分野だけをすぐに解くボタン(ホーム・解き直しの画面・ブックマークの画面)
const mkDomCount = d => mkIds(Object.assign(mkPref(), { tgt: "on", dom: d })).length;
const mkQuickHTML = () => `<div class="mkquick">${["word", "grammar", "reading", "other"].filter(d => mkDomCount(d)).map(d => `<button class="btn ghost sm" data-mkdom="${d}">${MK_DOMS[d]}だけ <span class="small">${mkDomCount(d)}</span></button>`).join("")}</div>`;
function startMarksDom(d, from) { S.prefs.mk = Object.assign(mkPref(), { dom: d, tgt: "on" }); save(); startMarks(from); }
function startMarks(from = "marks") {
  const q = marksUnits();
  if (!q.length) { toast("当てはまるブックマークはありません."); return; }
  startQueue(q, q[0].dom, q[0].id, `ブックマーク(${q.length} 問)`, from);
}
function mkRowHTML(id) {
  const m = markOf(id), u = unitOfId(id), s = statusOf(id);
  return `<div class="mkrow"><div class="mkl"><span class="small muted">${DOM_NAME[u.dom]}${s ? ` · <span class="verdict ${s.toLowerCase()} xs">${s}</span>` : ""}</span><span class="mkq">${markLabel(id)}</span>${m.memo ? `<span class="memo small">📝 ${esc(m.memo)}</span>` : ""}</div>
    <div class="mkbtns"><button class="btn ghost sm" data-mkopen="${esc(id)}">解く</button>${m.on ? `<button class="mkoff" data-mkoff="${esc(id)}" aria-label="ブックマークを外す" title="ブックマークを外す">★</button>` : ""}</div></div>`;
}
// 解き直しの画面の「ブックマークとメモ」(最初の5件だけ.全部はブックマークの画面で)
function marksHTML() {
  const ids = markedIds(), nOn = ids.filter(marked).length;
  return `<section class="rsec drill" id="marks"><h2>ブックマークとメモ</h2>
    <p class="small muted rnote">解説の下の「☆ ブックマーク」「📝 メモ」で付けた問題です.メモは自分だけが見られます(ログインすると端末どうしで共有).</p>
    ${ids.length ? `<div class="row"><button class="btn grow" data-go="marks">ブックマークの画面へ(${nOn} 問)</button></div>${nOn ? mkQuickHTML() : ""}<div class="mklist">${ids.slice(0, 5).map(mkRowHTML).join("")}</div>${ids.length > 5 ? `<p class="small muted">ほか ${ids.length - 5} 件はブックマークの画面で見られます.</p>` : ""}` : `<p class="small muted">まだありません.問題を解いたあと,解説の下から付けられます.</p>`}</section>`;
}
function bindMarks() {
  $$("[data-mkdom]").forEach(b => b.onclick = () => startMarksDom(b.dataset.mkdom, view === "drill" ? "drill" : "marks"));
  $$("[data-mkopen]").forEach(b => b.onclick = () => { const u = unitOfId(b.dataset.mkopen); startQueue([u], u.dom, u.id, "ブックマーク", view === "marks" ? "marks" : "drill"); });
  $$("[data-mkoff]").forEach(b => b.onclick = () => { setMark(b.dataset.mkoff, { on: 0 }); toast("ブックマークを外しました."); render(); });
}
// ブックマークの画面
function renderMarks() {
  const p = mkPref(), all = markedIds(), ids = mkIds(p), units = marksUnits(Object.assign({}, p, { order: "new" }));
  const cnt = d => mkIds(Object.assign({}, p, { dom: d })).length;
  const seg = (k, list, counts) => `<div class="mkline"><span class="mklab">${{ tgt: "対象", dom: "分野", order: "順番" }[k]}</span><div class="seg sm mkseg" role="group" aria-label="${{ tgt: "対象", dom: "分野", order: "順番" }[k]}">${Object.entries(list).map(([v, t]) => `<button data-mk="${k}:${v}" aria-pressed="${p[k] === v}">${t}${counts ? ` <span class="small">${counts(v)}</span>` : ""}</button>`).join("")}</div></div>`;
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">練習モード</div><b class="dtitle">★ ブックマーク</b></div><button class="btn ghost sm" data-go="drill">← 解き直し</button></div>
    ${all.length ? `${seg("tgt", MK_TGT)}${seg("dom", MK_DOMS, cnt)}${seg("order", MK_ORDER)}
    <div class="row mkgo"><button class="btn grow" id="mk-go" ${units.length ? "" : "disabled"}>${units.length ? `${p.dom === "all" ? "" : `${MK_DOMS[p.dom]}の `}${units.length} 問を続けて解く` : "当てはまる問題がありません"}</button></div>
    <p class="small muted">数の上限なく,最後まで続けて解けます(長文は1題で1問).途中でやめても,解いた分は記録されます.</p>
    <div class="mklist">${ids.map(mkRowHTML).join("")}</div>` : `<p class="small muted">まだブックマークがありません.問題の上の ☆ か,解説の下の「☆ ブックマーク」から付けられます.</p>`}
    ${recentHTML()}`;
  $$("[data-mk]").forEach(b => b.onclick = () => { const [k, v] = b.dataset.mk.split(":"); S.prefs.mk = Object.assign(mkPref(), { [k]: v }); save(); renderMarks(); });
  const g = $("#mk-go"); if (g) g.onclick = () => startMarks("marks");
  const rd = $(".recentmk"); if (rd) rd.ontoggle = () => { S.prefs.mkRecent = rd.open; save(); };
  bindMarks(); bindGo();
}

/* ---------------- 問題の報告 ---------------- */
const REPORT_WHY = { answer: "正解が違う・正解が2つある", text: "問題文・選択肢の誤り(誤字など)", expl: "解説・訳の誤り", other: "そのほか" };
const REPORT_KEY = "eigo-judge-reports"; // 送った問題の id(この端末だけ.同期しない)
const reportedIds = () => { try { return JSON.parse(localStorage.getItem(REPORT_KEY) || "[]"); } catch (e) { return []; } };
const appVer = () => { const s = document.querySelector('script[src*="js/core.js?v="]'); return s ? +s.getAttribute("src").split("v=")[1] || 0 : 0; };
function openReport(id) {
  closeReport();
  const z = window.Sync ? Sync.state() : {}, can = !!z.user;
  const el = document.createElement("div");
  el.id = "rpt"; el.className = "rpt"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "問題の報告");
  el.innerHTML = `<div class="rptbox"><h3>この問題を報告する</h3><p class="small muted">${markLabel(id)}<br>id: ${esc(id)}</p>
    <div class="rwhy">${Object.entries(REPORT_WHY).map(([k, v], i) => `<label><input type="radio" name="rwhy" value="${k}"${i ? "" : " checked"}> ${v}</label>`).join("")}</div>
    <textarea id="rpt-text" maxlength="500" rows="4" placeholder="どこがおかしいか(例:B も正解になると思う.理由は …)"></textarea>
    ${can ? `<p class="small muted">送るのは問題の id・理由・書いた文だけです(作者が Firebase の管理画面で読みます).</p>` : `<p class="small down">報告を送るにはログインが必要です(記録の「データ」から).ログインしない場合は「内容をコピー」して作者に知らせてください.</p>`}
    <div class="row"><button class="btn" id="rpt-send" ${can ? "" : "disabled"}>送る</button><button class="btn ghost" id="rpt-copy">内容をコピー</button><button class="btn ghost" id="rpt-close">閉じる</button></div></div>`;
  document.body.append(el);
  const val = () => ({ id, why: (el.querySelector("input[name=rwhy]:checked") || {}).value || "other", text: el.querySelector("#rpt-text").value.trim().slice(0, 500) });
  el.onclick = e => { if (e.target === el) closeReport(); };
  el.querySelector("#rpt-close").onclick = closeReport;
  el.querySelector("#rpt-copy").onclick = () => {
    const r = val(), txt = `【英語ジャッジの問題の報告】${r.id}(${REPORT_WHY[r.why]})${r.text ? "\n" + r.text : ""}`;
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("コピーしました."), () => toast("コピーできませんでした."));
  };
  el.querySelector("#rpt-send").onclick = async () => {
    const r = val(), b = el.querySelector("#rpt-send");
    b.disabled = true; b.textContent = "送っています…";
    try {
      await Sync.report({ id: r.id, why: r.why, text: r.text, ver: appVer() });
      try { localStorage.setItem(REPORT_KEY, JSON.stringify([...new Set([...reportedIds(), id])].slice(-300))); } catch (e) { /* noop */ }
      closeReport(); refreshBar(id);
      toast("<b>報告を送りました</b><br><span class=\"small\">ありがとうございます.直したら更新履歴でお知らせします.</span>");
    } catch (e) { b.disabled = false; b.textContent = "送る"; toast("送れませんでした.通信できる所でもう一度試してください."); }
  };
}
function closeReport() { const el = document.getElementById("rpt"); if (el) el.remove(); }

/* ---------------- 長文の辞書 ---------------- */
// 本文の語から単語データの語を引く(規則変化と IRREG.熟語は引かない)
const lookupWord = t => { t = t.toLowerCase(); const irr = window.IRREG || {}; return FORM.get(t) || FORM.get(irr[t]) || null; };
// 文を,単語データにある語だけ押せるようにして返す(エスケープ済みの HTML)
function dictWrap(s) {
  return String(s).split(/([A-Za-z]+(?:-[A-Za-z]+)*)/).map((part, i) => {
    if (i % 2 === 0) return esc(part);
    const w = lookupWord(part);
    return w ? `<span class="lw" data-lw="${w.id}">${esc(part)}</span>` : esc(part);
  }).join("");
}
function wordPopup(id) {
  const w = WORD_BY.get(id); if (!w) return;
  closeWordPopup();
  // 練習で解答中に調べた語を覚えておく(提出したあとに一覧を出し,復習に回す)
  if (pState && pState.dom === "reading" && !pState.done && pState.dict) (pState.looked = pState.looked || new Set()).add(id);
  // 長文で調べた語として残す(今日のおすすめで,この語が出る別の長文を選ぶ.js/drill.js の lookedPending)
  const lp = pState && pState.dom === "reading" && pState.passage ? pState.passage.id : "";
  S.looked = Object.assign({}, S.looked, { [id]: { t: Math.max(Date.now(), ((S.looked || {})[id] || {}).t + 1 || 0), p: lp } }); save();
  const s = statusOf(id), root = rootOf(w);
  const el = document.createElement("div");
  el.id = "wpop"; el.className = "wpop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "単語の意味");
  el.innerHTML = `<div class="wpbox"><div class="wph"><b class="en">${esc(w.w)}</b>${speakBtn(w.w)}<span class="small muted">${POS[posOf(w)] || ""}</span>${s ? `<span class="verdict ${s.toLowerCase()} xs">${s}</span>` : ""}<button class="wpx" aria-label="閉じる">×</button></div>
    <p class="wpm">${esc(stripM(w.m))}</p>
    ${root ? `<p class="small">${w.p.map(partHTML).join(" + ")}</p>` : w.n ? `<p class="small">${w.n}</p>` : ""}
    <p class="small en muted">${esc(w.ex)}</p><p class="small muted">${w.ja}</p></div>`;
  const nav = document.getElementById("nav"); // 下のタブバーの上に出す
  if (nav) el.style.bottom = nav.getBoundingClientRect().height + "px";
  document.body.append(el);
  el.querySelector(".wpx").onclick = closeWordPopup;
}
function closeWordPopup() { const el = document.getElementById("wpop"); if (el) el.remove(); }

/* ---------------- クリックをまとめて受ける ---------------- */
document.addEventListener("click", e => {
  const t = e.target.closest ? e.target : null; if (!t) return;
  const lw = t.closest("[data-lw]");
  if (lw) { wordPopup(lw.dataset.lw); return; }
  if (!t.closest("#wpop")) closeWordPopup();
  const mk = t.closest("[data-mark]");
  if (mk) { const id = mk.dataset.mark; setMark(id, { on: !marked(id) }); refreshBar(id); refreshSessPop(); stopAuto(); toast(marked(id) ? "ブックマークしました.解き直しの画面から続けて解けます." : "ブックマークを外しました."); return; }
  if (t.closest("[data-sesslist]")) { openSessPop(); return; }
  if (t.closest("#sp-close") || t.id === "sesspop") { closeSessPop(); return; }
  const wy = t.closest("[data-why]");
  if (wy) { const [id, r] = wy.dataset.why.split("|"); setWhy(id, whyOf(id) === r ? "" : r); refreshWhy(id); return; }
  const me = t.closest("[data-memo]");
  if (me) { editMemo(me.dataset.memo); return; }
  const rp = t.closest("[data-report]");
  if (rp) openReport(rp.dataset.report);
});
