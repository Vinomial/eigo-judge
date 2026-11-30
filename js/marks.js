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
  const x = Q_BY.get(id); if (!x) return null;
  return x.dom === "reading" ? { dom: "reading", id: Q_PASSAGE.get(id).id } : { dom: x.dom, id };
}
function markLabel(id) {
  const u = unitOfId(id); if (!u) return esc(id);
  if (u.dom === "word") return `<span class="en">${esc(WORD_BY.get(id).w)}</span>`;
  if (u.dom === "spell") return `つづり:<span class="en">${esc(WORD_BY.get(u.id).w)}</span>`;
  if (u.dom === "grammar") return `<span class="en">${esc(GRAM_BY.get(id).q.replace("____", "＿＿"))}</span>`;
  if (u.dom === "reading") { const p = PASS_BY.get(u.id); return `<span class="en">${esc(p.title)}</span> の (${p.qs.findIndex(q => q.id === id) + 1})`; }
  if (u.dom === "root") { const q = ROOTQ_BY.get(id); return `${q.label} <span class="en">${esc(q.key)}</span>`; }
  return esc(USAGE_BY.get(id).w || id);
}
const DOM_NAME = { word: "単語", grammar: "文法", reading: "長文", spell: "つづり", root: "語根", usage: "語法" };
// 解説の下の帯:ブックマーク・メモ・報告.メモがあれば下に出す
function markBarHTML(id) {
  const m = markOf(id), on = marked(id), sent = reportedIds().includes(id);
  return `<div class="markbar" data-mid="${esc(id)}">
    <div class="mbtns"><button class="mbtn${on ? " on" : ""}" data-mark="${esc(id)}" aria-pressed="${on}">${on ? "★ ブックマーク中" : "☆ ブックマーク"}</button>
    <button class="mbtn" data-memo="${esc(id)}">📝 ${m && m.memo ? "メモを直す" : "メモ"}</button>
    <button class="mbtn rep" data-report="${esc(id)}">${sent ? "⚑ 報告済み" : "⚑ 報告"}</button></div>
    ${m && m.memo ? `<p class="memo">📝 ${esc(m.memo)}</p>` : ""}</div>`;
}
const refreshBar = id => document.querySelectorAll(`.markbar[data-mid="${CSS.escape(id)}"]`).forEach(el => { el.outerHTML = markBarHTML(id); });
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
function startMarks(from = "drill") {
  const seen = new Set(), q = [];
  markedIds().filter(marked).forEach(id => { const u = unitOfId(id); const k = u.dom + u.id; if (!seen.has(k)) { seen.add(k); q.push(u); } });
  if (!q.length) { toast("ブックマークした問題はありません."); return; }
  startQueue(q.slice(0, DRILL_N), q[0].dom, q[0].id, "ブックマーク", from);
}
// 解き直しの画面の「ブックマークとメモ」
function marksHTML() {
  const ids = markedIds(), nOn = ids.filter(marked).length;
  const rows = ids.slice(0, 60).map(id => {
    const m = markOf(id), u = unitOfId(id), s = statusOf(id);
    return `<div class="mkrow"><div class="mkl"><span class="small muted">${DOM_NAME[u.dom]}${m.on ? " · ★" : ""}${s ? ` · <span class="verdict ${s.toLowerCase()} xs">${s}</span>` : ""}</span><span class="mkq">${markLabel(id)}</span>${m.memo ? `<span class="memo small">📝 ${esc(m.memo)}</span>` : ""}</div>
      <button class="btn ghost sm" data-mkopen="${esc(id)}">解く</button></div>`;
  }).join("");
  return `<section class="rsec drill" id="marks"><h2>ブックマークとメモ</h2>
    <p class="small muted rnote">解説の下の「☆ ブックマーク」「📝 メモ」で付けた問題です.メモは自分だけが見られます(ログインすると端末どうしで共有).</p>
    ${ids.length ? `<div class="row"><button class="btn grow" id="marks-go" ${nOn ? "" : "disabled"}>ブックマークを続けて解く(${nOn} 問)</button></div><div class="mklist">${rows}</div>` : `<p class="small muted">まだありません.問題を解いたあと,解説の下から付けられます.</p>`}</section>`;
}
function bindMarks() {
  const go = $("#marks-go"); if (go) go.onclick = () => startMarks("drill");
  $$("[data-mkopen]").forEach(b => b.onclick = () => { const u = unitOfId(b.dataset.mkopen); startQueue([u], u.dom, u.id, "ブックマーク", "drill"); });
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
  if (mk) { const id = mk.dataset.mark; setMark(id, { on: !marked(id) }); refreshBar(id); toast(marked(id) ? "ブックマークしました.解き直しの画面から続けて解けます." : "ブックマークを外しました."); return; }
  const me = t.closest("[data-memo]");
  if (me) { editMemo(me.dataset.memo); return; }
  const rp = t.closest("[data-report]");
  if (rp) openReport(rp.dataset.report);
});
