"use strict";
/* 英語ジャッジ:画面の切り替えとヘッダー
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 画面の切り替え ---------------- */
let view = "home", pState = null, cState = null, timerId = null, pendingNav = null;
const LIST = Object.assign({ dom: "word", filter: "all", group: "d" }, S.prefs.list || {});
let contestKind = "all";
// 「やる」ボタンの行き先(ミッション・通常ミッションなどの data-act).k は "spell" "auto:word" "drill:wa" "rand:800" や,
// 画面とその中の場所 "modes:#md-speed" "play:.stampcard"(画面へ移って jumpTo)
function runAct(k, from = view) {
  const i = k.indexOf(":"), a = i < 0 ? k : k.slice(0, i), b = i < 0 ? "" : k.slice(i + 1);
  if (a === "menu") startMenu(from);
  else if (a === "daily") startDaily(from);
  else if (a === "auto") startSolve(b, null, null, "", from);
  else if (a === "drill") { if (DRILLS[b].q("all").length) startDrill(b, "all", from); else { toast(DRILLS[b].empty); go("drill"); jumpTo("#dr-" + b); } } // 当てはまる問題がなければ解き直しの画面へ
  else if (a === "spell") startSpell(from);
  else if (a === "order") startOrder(from);
  else if (a === "listen") startListen(from);
  else if (a === "root") startRoots("all", from);
  else if (a === "usage") startUsage("all", from);
  else if (a === "rand") startRandom("all", +b, 3200, "notac", from, `難易度 ${b} 以上`);
  else if (a === "thm") { const t = thmToFinish(); if (t) startTheorem(t, from); else go("defs"); }
  else if (a === "slow") startSlow(from); // 時間がかかった AC(js/record.js)
  else if (a === "care") { closetTab = "care"; go("closet"); }
  else { go(a); if (b) jumpTo(b); }
}
// 全問 AC に一番近い定理(まだ AC でない問題が少ない順)
function thmToFinish() {
  let best = null, left = Infinity;
  for (const k of Object.keys(THM)) { const n = GRAM.filter(q => q.t === k && statusOf(q.id) !== "AC").length; if (n > 0 && n < left) { left = n; best = k; } }
  return best;
}
// 画面の中の場所へ飛び,少しの間光らせる(お知らせ・すべての機能から).sel は CSS のセレクター
function jumpTo(sel) {
  const el = sel && document.querySelector(sel);
  if (!el) return false;
  for (let d = el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) d.open = true; // たたんだ中なら開く
  if (getComputedStyle(el).scrollMarginTop === "0px") el.style.scrollMarginTop = "64px"; // 少し手前(見出しが見える位置)で止める
  el.scrollIntoView({ block: "start" });
  el.classList.remove("jumpflash"); void el.offsetWidth; el.classList.add("jumpflash");
  setTimeout(() => el.classList.remove("jumpflash"), 1800);
  return true;
}
function contestRunning() { return cState && !cState.done; }

$("#nav").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const to = b.dataset.v;
  if (contestRunning() && to !== "contest") { pendingNav = to; view = "contest"; render(); return; }
  if (to === "list" && view === "list" && pState) { stopTimer(); pState = null; } // 一覧タブをもう一度押すと一覧に戻る
  go(to);
});
function renderHeader() {
  const r = ratingOf("all");
  $("#hdr-rate").innerHTML = r == null ? "" : `<span class="pill" style="${rc(r)}">総合 ${r}</span>`;
}
function go(to) {
  const lk = lockOf(to); // まだ解放していないゲームの機能(js/unlock.js)
  if (lk) { lockToast(lk); return; }
  view = to; pendingNav = null; render(); toTop();
}
// 下のタブにない画面は,入口のタブを光らせる(今どこにいるかが分かるように)
const PARENT_TAB = { drill: "home", modes: "home", speed: "home", marks: "home", event: "play", shop: "play", defs: "list", log: "home", features: "home", missions: "play", gacha: "play", evcal: "play", weakmap: "home", trend: "home", sugoroku: "play", garden: "play", bingo: "play", train: "home", gifts: "play", thmtree: "list", boss: "play", pass: "play", zukan: "play", closet: "play", rank: "contest", pastc: "record", review: "home" };
let lastView = null; // 画面を移ったときだけ,本文を短く下からふわっと出す(.vin)
function render() {
  const tab = PARENT_TAB[view] || view;
  if (lastView !== view) { const mm = $("#main"); mm.classList.remove("vin"); void mm.offsetWidth; mm.classList.add("vin"); lastView = view; }
  $$("#nav button").forEach(b => { b.setAttribute("aria-current", b.dataset.v === view ? "page" : "false"); b.classList.toggle("parent", b.dataset.v === tab && tab !== view); });
  endPreview();
  if (view !== "speed") stopSpeed(); // 早解きの途中で画面を移ったら止める(記録しない)
  refreshEst();
  renderHeader();
  renderCoin();
  renderBell(); // お知らせの数(js/notify.js)
  renderHdrPlay(); // ヘッダーのミッションとプレゼントの数(js/gift.js)
  renderDots(); // 赤い点(js/home.js)
  if (view === "home") {
    $("#main").innerHTML = homeHTML() + fabHTML();
    $("#fab-go").onclick = () => startMenu("home");
    // 右下の「解く」は,上の大きな「今日のおすすめ」が見えている間は隠す
    const st = $(".hstage"), fab = $("#fab-go");
    if (st && fab && window.IntersectionObserver) new IntersectionObserver(es => fab.classList.toggle("away", es[es.length - 1].isIntersecting), { root: $("#scroller") }) // 同時に届いたときは一番新しい状態を使う.observe(st);
  }
  else if (view === "play") { // あそぶ(ゲームの部分.js/home.js の playHTML)
    $("#main").innerHTML = playHTML(); bindPet(); bindUnlock(); bindBanners(); bindErrand();
    const el = $("#evl-home"); if (el) el.onclick = () => claimEvLogin();
    const ca = $("#claim-all"); if (ca) ca.onclick = claimAll;
  }
  else if (view === "list") renderList();
  else if (view === "contest") renderContest();
  else if (view === "record") renderRecord();
  else if (view === "log") renderLog();
  else if (view === "shop") renderShop();
  else if (view === "drill") { $("#main").innerHTML = drillHTML(); bindDrill(); }
  else if (view === "modes") { $("#main").innerHTML = modesHTML(); bindModes(); }
  else if (view === "speed") renderSpeed();
  else if (view === "pastc") renderPastContest();
  else if (view === "closet") renderCloset();
  else if (view === "rank") renderRank();
  else if (view === "event") renderEvent();
  else if (view === "marks") renderMarks();
  else if (view === "review") renderReview(); // 1週間のふりかえり(js/review.js)
  else if (view === "weakmap") renderWeakMap(); // 弱点の地図(js/weakmap.js)
  else if (view === "trend") renderTrend(); // 間違いの傾向(js/weakmap.js)
  else if (view === "sugoroku") renderSugoroku(); // 今月のすごろく(js/sugoroku.js)
  else if (view === "garden") renderGarden(); // 相棒の家庭菜園(js/garden.js)
  else if (view === "bingo") renderBingo(); // 月のビンゴ(js/bingo.js)
  else if (view === "train") renderTrain(); // 特訓の結果(js/weakmap.js)
  else if (view === "thmtree") renderThmTree(); // 定理の木(js/thmtree.js)
  else if (view === "gifts") renderGifts(); // プレゼントボックス(js/gift.js)
  else if (view === "features") renderFeatures();
  else if (view === "missions") renderMissions(); // ミッション(js/mission.js)
  else if (view === "gacha") renderGachaPage(); // ガチャ(js/gacha.js)
  else if (view === "boss") renderBoss(); // ボス戦(js/boss.js)
  else if (view === "pass") renderPass(); // 月のパス(js/pass.js)
  else if (view === "zukan") renderZukan(); // 図鑑(js/zukan.js)
  else if (view === "evcal") renderEvCal(); // イベントカレンダー(js/event.js) // すべての機能(js/features.js)
  else $("#main").innerHTML = defsHTML();
  bindGo();
}
// data-go: 画面の移動."auto" はおまかせ,"wa" は WA の解き直し,"thm" は定理の練習
function bindGo() {
  const from = view === "list" ? "list" : view;
  $$("[data-go]").forEach(b => b.onclick = () => {
    const to = b.dataset.go;
    if (b.dataset.stab) shopTab = b.dataset.stab; // ショップの開くタブ
    if (b.dataset.ctab) closetTab = b.dataset.ctab; // 相棒の部屋の開くタブ(着せ替え・部屋・称号など)
    if (b.dataset.rtab) recTab = b.dataset.rtab; // 記録の開くタブ
    if (b.dataset.ldom) { LIST.dom = b.dataset.ldom; pState = null; } // 問題一覧の分野
    if (to === "bell") { openNotices(); return; }
    if (to === "auto") startSolve(b.dataset.dom || LIST.dom, null, null, "", from);
    else if (to === "wa") go("drill");
    else if (to === "mock") go("contest"); // 種類の選択から(ミニ模試は目立つ位置に出る)
    else if (to === "weak") startWeakWords();
    else if (to === "daily") startDaily(from);
    else if (to === "menu") startMenu(from); // 今日のおすすめ(js/drill.js)
    else if (to === "thm") startTheorem(b.dataset.thm, from);
    else go(to);
    if (b.dataset.jump) jumpTo("#" + b.dataset.jump); // 画面の中の場所へ
  });
  $$("[data-act]").forEach(b => b.onclick = () => runAct(b.dataset.act, from)); // ミッションの「やる」など
  // 過去の本番を開く(記録)・過去の今日の問題を解き直す(いろいろな練習)
  $$("[data-pastc]").forEach(b => b.onclick = () => openPastContest(+b.dataset.pastc));
  $$("[data-dailyrev]").forEach(b => b.onclick = () => reviewDaily(b.dataset.dailyrev));
}
// ページの中の目次:上に貼り付いている間だけ背景を付ける(ふだんは透明)
$("#scroller").addEventListener("scroll", () => {
  const j = document.querySelector(".jump"); if (!j) return;
  j.classList.toggle("stuck", j.getBoundingClientRect().top <= $("#scroller").getBoundingClientRect().top + 1 && $("#scroller").scrollTop > 0);
}, { passive: true });
// ページの中の目次:押すとその区切りへ
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-to]");
  if (!b) return;
  const el = document.getElementById(b.dataset.to);
  if (el) el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
});
// 発音を聞く(端末の読み上げ機能)
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-say]");
  if (!b || !SPEAK) return;
  e.preventDefault();
  say(b.dataset.say);
});
