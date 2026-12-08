"use strict";
/* 英語ジャッジ:プレゼントボックス(画面 gifts)・受け取りの演出(rewardFx)・ホームの右端のアイコン列(railHTML)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * コインとチケットは記録から数えるので,もらった時点でもう持っている(coinParts・ticketParts).
 * プレゼントボックスは「前に受け取ったときから増えた分」を,もらい方ごと(ミッション・パス・ボス・図鑑など)に並べて見せる.
 *   前に受け取ったときの数は S.prefs.giftBase { c: { もらい方: コイン }, t: { もらい方: チケット } }(端末ごと.初めて開いた端末は今の数から始める).
 *   毎日の AC などの細かい分(GIFT_SKIP)は並べない.
 * 押して受け取るもの(ログインスタンプ・イベントのログインボーナス・カムバックボーナス.claimables)も同じ箱から受け取る.
 * 「まとめて受け取る」で両方を受け取り,rewardFx で合計を見せる.ホームの「まとめて受け取る」も同じ処理(claimAll). */

const GIFT_SKIP = new Set(["AC(問題ごとに1日1回)", "新しい問題を初めて AC", "ガチャのダブり"]);
const GIFT_ICON = [[/ミッション/, "🎯"], [/パス/, "🎟️"], [/ボス/, "⚔️"], [/図鑑/, "📚"], [/イベント|フェス/, "🎉"], [/実績/, "🏅"], [/スタンプ/, "💮"], [/本番/, "🏆"], [/今日の問題/, "📅"], [/なかよし/, "💗"], [/特技/, "🐾"], [/おみくじ/, "⛩️"], [/連続/, "🔥"], [/週の目標|日 .* 問以上/, "🎯"], [/はじめて/, "🔰"], [/カムバック/, "👋"]];
const giftIcon = name => (GIFT_ICON.find(([re]) => re.test(name)) || [0, "🎁"])[1];
const giftLabel = name => name.replace(/[(（][^)）]*[)）]/g, "");
function giftNow() {
  const c = {}, t = {};
  coinParts().forEach(x => { if (!GIFT_SKIP.has(x.name)) c[x.name] = partCoins(x); });
  ticketParts().forEach(x => { t[x.name] = x.n; });
  return { c, t };
}
function giftBase() {
  if (!S.prefs.giftBase || !S.prefs.giftBase.c) { S.prefs.giftBase = giftNow(); save(); }
  return S.prefs.giftBase;
}
// 届いたごほうび(前に受け取ったときより増えた分.減ったもの(削除など)は数えない)
function giftList() {
  const now = giftNow(), base = giftBase(), out = [];
  for (const k of new Set([...Object.keys(now.c), ...Object.keys(now.t)])) {
    const dc = (now.c[k] || 0) - (base.c[k] || 0), dt = (now.t[k] || 0) - (base.t[k] || 0);
    if (dc > 0 || dt > 0) out.push({ name: giftLabel(k), e: giftIcon(k), c: Math.max(0, dc), t: Math.max(0, dt) });
  }
  return out;
}
const giftCount = () => giftList().length + claimables().length;
// 受け取る:押して受け取るもの → 届いたごほうびをまとめて.合計を演出で見せる
function giftReceive() {
  const msgs = [pressStamp(true), claimEvLogin(true), claimComeback(true)].filter(Boolean);
  checkBadges(); // 受け取りで解除された実績・ミッションの分も,この回に入れる
  const list = giftList();
  if (!msgs.length && !list.length) { toast("今は受け取れるごほうびはありません."); return; }
  S.prefs.giftBase = giftNow(); save();
  const c = list.reduce((a, x) => a + x.c, 0), t = list.reduce((a, x) => a + x.t, 0);
  rewardFx({ title: "受け取りました!", coins: c, tickets: t, lines: [...(list.length ? [] : msgs.map(m => String(m).replace(/<[^>]+>/g, ""))), ...list.map(x => `${x.e} ${x.name}${x.c ? ` +${x.c} コイン` : ""}${x.t ? ` +${x.t} チケット` : ""}`)] });
  render();
}

/* ---------------- 受け取りの演出 ----------------
 * 画面いっぱいに光と箱を出し,コインとチケットの数を数え上げる.押すと閉じる(早く押すと数え上げを飛ばす).動きを減らす設定では動かさない. */
function rewardFx({ title = "ごほうび", coins: c = 0, tickets: t = 0, lines = [] } = {}) {
  document.querySelectorAll(".rwfx").forEach(e => e.remove());
  const el = document.createElement("div");
  el.className = "rwfx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="rwrays" aria-hidden="true"></div><div class="rwbox"><div class="rwgift" aria-hidden="true">🎁</div><b class="rwtitle">${esc(title)}</b>
    <div class="rwnums">${c ? `<span class="rwn">${COIN_SVG}<b data-to="${c}">0</b></span>` : ""}${t ? `<span class="rwn">🎫<b data-to="${t}">0</b></span>` : ""}</div>
    ${lines.length ? `<ul class="rwlist">${lines.slice(0, 8).map(l => `<li>${esc(l)}</li>`).join("")}${lines.length > 8 ? `<li class="muted">ほか ${lines.length - 8} 件</li>` : ""}</ul>` : ""}
    <button class="btn" id="rw-ok">OK</button></div>`;
  document.body.append(el);
  const nums = [...el.querySelectorAll("[data-to]")], fin = () => nums.forEach(b => { b.textContent = "+" + b.dataset.to; });
  if (reduceMotion()) fin();
  else {
    const t0 = performance.now(), step = now => {
      const k = Math.min(1, (now - t0) / 700);
      nums.forEach(b => { b.textContent = "+" + Math.round(+b.dataset.to * (1 - Math.pow(1 - k, 3))); });
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const close = () => { fin(); el.classList.add("out"); setTimeout(() => el.remove(), reduceMotion() ? 0 : 180); };
  el.querySelector("#rw-ok").onclick = close;
  el.addEventListener("click", e => { if (e.target === el || e.target.classList.contains("rwrays")) close(); });
  el.querySelector("#rw-ok").focus({ preventScroll: true });
}

/* ---------------- 画面:プレゼントボックス(view "gifts") ---------------- */
function renderGifts() {
  const cl = claimables(), list = giftList();
  const c = list.reduce((a, x) => a + x.c, 0), t = list.reduce((a, x) => a + x.t, 0);
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">ミッション・パス・ボス・図鑑などのごほうび</div><b class="dtitle">🎁 プレゼントボックス</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    ${cl.length || list.length ? `<section class="rsec giftsum"><div><b>${cl.length + list.length}</b> 件のごほうび${c ? ` · ${COIN_SVG}<b>${c}</b>` : ""}${t ? ` · 🎫<b>${t}</b>` : ""}</div><button class="btn grow" id="gift-all">まとめて受け取る</button></section>` : `<section class="rsec"><p class="muted">今は届いているごほうびはありません.ミッションを達成したり,パスの段を進めたりすると,ここに届きます.</p></section>`}
    ${cl.length ? `<section class="rsec"><h3>今日受け取れるもの</h3><ul class="giftlist">${cl.map(x => `<li><span class="ge">${giftIcon(x)}</span><span>${esc(x)}</span><span class="small muted">押して受け取る</span></li>`).join("")}</ul></section>` : ""}
    ${list.length ? `<section class="rsec"><h3>届いたごほうび</h3><ul class="giftlist">${list.map(x => `<li><span class="ge">${x.e}</span><span>${esc(x.name)}</span><span class="gv">${x.c ? `${COIN_SVG}+${x.c}` : ""}${x.t ? ` 🎫+${x.t}` : ""}</span></li>`).join("")}</ul>
      <p class="small muted">コインとチケットは達成した時点で数に入っています.ここでは前に受け取ったときから増えた分を,もらい方ごとにまとめて見せます.</p></section>` : ""}`;
  const b = $("#gift-all"); if (b) b.onclick = giftReceive;
  bindGo();
}

/* ---------------- ホームの右端のアイコン列(相棒のステージの中) ----------------
 * ミッション(今日のまだのデイリー)・プレゼント(届いたごほうび)・お知らせ(まだ見ていない数)を赤い数字つきで並べる. */
// ヘッダーのミッション(今日のまだのデイリー)とプレゼント(受け取れる数).数は赤い丸で
const HDR_MS_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>`;
const HDR_GIFT_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13"/><path d="M12 7c-2-4-6-4-6-1.5S10 7 12 7c2 0 6 1 6-1.5S14 3 12 7z"/></svg>`;
function renderHdrPlay() {
  const set = (id, svg, name, n) => {
    const b = $(id); if (!b) return;
    b.innerHTML = svg + (n ? `<span class="nbadge urgent">${n > 99 ? "99+" : n}</span>` : "");
    b.setAttribute("aria-label", n ? `${name} ${n} 件` : name);
  };
  set("#hdr-ms", HDR_MS_SVG, "ミッション", typeof dailyState === "function" ? dailyState().filter(x => !x.done).length : 0);
  set("#hdr-gift", HDR_GIFT_SVG, "プレゼント", giftCount());
}
function railHTML() {
  const ms = typeof dailyState === "function" ? dailyState().filter(x => !x.done).length : 0, g = giftCount(), nt = typeof unseenNotices === "function" ? unseenNotices().length : 0;
  const b = (attrs, e, name, n, id) => `<button class="rbtn" id="${id}" ${attrs} aria-label="${name}${n ? ` ${n} 件` : ""}"><span class="ric" aria-hidden="true">${e}</span><span class="rname">${name}</span>${n ? `<span class="rbadge">${n > 99 ? "99+" : n}</span>` : ""}</button>`;
  return `<div class="hrail">${b('data-go="missions"', "🎯", "ミッション", ms, "rail-ms")}${b('data-go="gifts"', "🎁", "プレゼント", g, "rail-gift")}${b('data-go="bell"', "🔔", "お知らせ", nt, "rail-bell")}</div>`;
}
