"use strict";
/* 英語ジャッジ:お知らせ(ヘッダーのベル)・毎日のリマインダー(カレンダーに登録)・アプリのアイコンの数字
 *   アプリを閉じているときに届くプッシュ通知は使わない(Service Worker を使わない方針で,Spark プランでは決まった時刻に送るサーバーも動かせないため).
 *   お知らせ:今の記録から「やること」を毎回作る(notices.保存しない).ベルを開くと,その日は見たことにする(S.prefs.ntSeen { id: 日付 }.端末ごと).
 *   リマインダー:毎日決まった時刻の予定(.ics)を書き出し,スマホのカレンダーに登録してもらう(カレンダーのアプリが時刻に知らせる).
 *   アイコンの数字:ホーム画面に追加したアプリで,対応している端末だけ(navigator.setAppBadge).S.prefs.appBadge.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const BELL_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>`;
// 今の「やること」の一覧.urgent は今日のうちにやらないと失うもの.jump は移ったあとに飛ぶ場所(CSS のセレクター.jumpTo)
function notices(now = Date.now()) {
  const out = [], sk = streaks(), k = dateKey(now), hour = new Date(now).getHours();
  const add = (id, e, text, go, urgent, jump) => out.push({ id, e, text, go, urgent: !!urgent, jump: jump || "" });
  if (sk.today === 0 && sk.cur >= 2 && hour >= 18) add("streak", "🔥", `今日まだ1問も解いていません.解かないと ${sk.cur} 日連続が途切れます`, "menu", true);
  if (!(S.daily || {})[k]) add("daily", "📅", "今日の問題がまだです(5題)", "daily");
  const due = dueQueue("all").length;
  if (due >= 5) add("due", "🔁", `復習の時期が来た問題が ${due} 問あります`, "drill", false, "#dr-due");
  if (typeof weeklyRec === "function" && !weeklyRec()) { const left = weekLeft(now); add("weekly", "🏁", `今週の週間コンテストにまだ参加していません(あと ${left} 日)`, "rank", left <= 1, ".wkhero"); }
  if (typeof eventOf === "function") {
    const ev = eventOf(), p = evPointsNow(), next = EV_STEPS.find(s => s.p > p), left = weekLeft(now);
    if (next) add("event", ev.e, `${ev.name}:あと ${next.p - p} pt で次のごほうび(残り ${left} 日)`, "event", left <= 1 && next.p - p <= 30, ".evstep:not(.got)");
  }
  if (typeof gachaNews === "function") { const n = gachaNews(); if (n && S.prefs.gnVisit !== n.key) add("gacha", "🎉", `新しいガチャ:${gachaNewsText(n)}`, "gacha"); }
  if (typeof petOn === "function" && petOn() && petBelly().now < BELLY_HUNGRY) add("hungry", "🍽️", `${petName()}がおなかをすかせています`, "care");
  if (typeof dailyState === "function") { const left = dailyState(k).filter(x => !x.done).length; if (left) add("mission", "🎯", `デイリーミッションが残り ${left} つ(全部でコイン +${MS_ALL_D})`, "missions", false, ".msrow:not(.done)"); }
  if (typeof evAnnounces === "function") evAnnounces(now).forEach(a => add(a.id, a.e, a.text, "evcal", false));
  if (typeof evLoginToday === "function" && !evLoginToday() && evLoginWeek().length < EV_LOGIN.length) add("evlogin", "🎁", `${eventOf().name}のログインボーナスを受け取れます`, "home", false, ".evlhome");
  if (typeof stampedToday === "function" && !stampedToday()) add("stamp", "💮", "ログインスタンプをまだ押していません", "home", false, ".stampcard");
  if (typeof reviewReady === "function" && S.prefs.revOpen !== weekKey(now) && reviewReady()) add("review", "📊", "先週のふりかえり:伸びた分野・間違えた理由・来週のおすすめ", "review");
  if (typeof unreadLog === "function" && unreadLog()) add("log", "📰", `新しいお知らせ:${LOG[0].title}`, "log");
  return out;
}
const ntSeen = () => S.prefs.ntSeen || {};
const unseenNotices = (list = notices()) => list.filter(n => ntSeen()[n.id] !== dateKey(Date.now()));
function renderBell() {
  const b = $("#hdr-bell"); if (!b) return;
  const list = notices(), n = unseenNotices(list).length;
  b.innerHTML = BELL_SVG + (n ? `<span class="nbadge${list.some(x => x.urgent) ? " urgent" : ""}">${n}</span>` : "");
  b.setAttribute("aria-label", n ? `お知らせ ${n} 件` : "お知らせ");
  appBadge(list.length);
}
// ホーム画面に追加したアプリのアイコンに数字を出す(対応している端末だけ.失敗しても何もしない)
function appBadge(n) {
  if (!("setAppBadge" in navigator)) return;
  try { if (S.prefs.appBadge && n) navigator.setAppBadge(n).catch(() => {}); else navigator.clearAppBadge().catch(() => {}); } catch (e) { /* noop */ }
}
function openNotices() {
  closeNotices();
  const list = notices(), today = dateKey(Date.now());
  const el = document.createElement("div");
  el.id = "ntp"; el.className = "ntp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "お知らせ");
  const rm = S.prefs.remind || { time: "20:00", weekend: true };
  el.innerHTML = `<div class="ntbox"><div class="nthead"><b>お知らせ</b><button class="wpx" id="nt-x" aria-label="閉じる">×</button></div>
    ${list.length ? `<div class="ntlist">${list.map(n => `<button class="ntrow${n.urgent ? " urgent" : ""}${ntSeen()[n.id] === today ? "" : " new"}" data-nt="${n.go}" data-ntj="${esc(n.jump)}"><span class="nte" aria-hidden="true">${n.e}</span><span>${esc(n.text)}</span></button>`).join("")}</div>` : `<p class="small muted">今やることはありません.おつかれさまでした!</p>`}
    <details class="ntset"><summary>毎日のリマインダー・アイコンの数字</summary>
      <p class="small muted">アプリを閉じているときに届く通知はありません.代わりに,毎日決まった時刻の予定をスマホのカレンダーに登録すると,カレンダーのアプリが知らせてくれます.</p>
      <div class="row"><label class="small" for="rm-time">時刻</label><input type="time" id="rm-time" value="${esc(rm.time)}"><label class="small"><input type="checkbox" id="rm-we"${rm.weekend ? " checked" : ""}> 土日も</label></div>
      <div class="row"><button class="btn sm" id="rm-ics">カレンダーに登録する(.ics)</button></div>
      ${"setAppBadge" in navigator ? `<label class="small"><input type="checkbox" id="nt-badge"${S.prefs.appBadge ? " checked" : ""}> ホーム画面のアイコンに,やることの数を出す</label>` : `<p class="small muted">この端末では,アイコンに数字を出せません.</p>`}
    </details></div>`;
  document.body.append(el);
  // 開いたら,今のお知らせは今日は見たことにする
  S.prefs.ntSeen = Object.fromEntries(list.map(n => [n.id, today])); save();
  renderBell();
  el.onclick = e => { if (e.target === el) closeNotices(); };
  el.querySelector("#nt-x").onclick = closeNotices;
  el.querySelectorAll("[data-nt]").forEach(b => b.onclick = () => { closeNotices(); noticeGo(b.dataset.nt, b.dataset.ntj); });
  el.querySelector("#rm-ics").onclick = () => {
    const time = el.querySelector("#rm-time").value || "20:00", weekend = el.querySelector("#rm-we").checked;
    S.prefs.remind = { time, weekend }; save();
    downloadIcs(time, weekend);
  };
  const bd = el.querySelector("#nt-badge");
  if (bd) bd.onchange = () => { S.prefs.appBadge = bd.checked; save(); renderBell(); };
}
function closeNotices() { const el = document.getElementById("ntp"); if (el) el.remove(); }
function noticeGo(to, jump) {
  const from = view === "list" ? "list" : view;
  if (contestRunning()) { pendingNav = to; view = "contest"; render(); return; }
  if (to === "menu") startMenu(from);
  else if (to === "daily") startDaily(from);
  else if (to === "care") { pState = null; closetTab = "care"; go("closet"); } // 相棒の部屋の「お世話」(おやつ)
  else { pState = null; go(to); if (jump) jumpTo(jump); } // 対象の場所へ(次のごほうび・まだのミッションなど)
}
// 毎日のリマインダー(.ics).時刻はその端末の時刻(タイムゾーンを書かない「浮動の時刻」)で,毎日くり返す
function icsText(time = "20:00", weekend = true, now = Date.now()) {
  const [h, m] = time.split(":").map(Number), d = new Date(now + DAY);
  const p2 = x => String(x).padStart(2, "0");
  const start = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(h)}${p2(m)}00`;
  const stamp = new Date(now).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const url = location.href.split(/[?#]/)[0];
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//eigo-judge//reminder//JA", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:eigo-judge-reminder-${p2(h)}${p2(m)}${weekend ? "" : "-weekday"}@eigo-judge`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, "DURATION:PT15M",
    weekend ? "RRULE:FREQ=DAILY" : "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
    "SUMMARY:英語ジャッジ(15分)", `DESCRIPTION:今日のおすすめを解こう ${url}`, `URL:${url}`,
    "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:英語ジャッジの時間です", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
}
function downloadIcs(time, weekend) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([icsText(time, weekend)], { type: "text/calendar" }));
  a.download = "eigo-judge-reminder.ics";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`<b>リマインダーを書き出しました</b><br><span class="small">開いてカレンダーに追加すると,毎日 ${esc(time)} に知らせます.</span>`);
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#hdr-bell")) openNotices(); });
