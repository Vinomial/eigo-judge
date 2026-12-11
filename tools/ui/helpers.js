// 画面のテストで共通に使うもの.ブラウザは tools/test-ui.js が起動して setCtx で渡す
"use strict";
const assert = require("assert");

let ctx = null;
const setCtx = c => { ctx = c; };

// 新しい端末(保存データなし)で開く.ページのエラーと Firebase への通信を集める
async function open(opt = {}) {
  // ブラウザが複数あれば順に使う(1つのブラウザを全部のテストで分け合うと,そこで詰まって速くならないため)
  const br = ctx.browsers ? ctx.browsers[(ctx.turn = (ctx.turn || 0) + 1) % ctx.browsers.length] : ctx.browser;
  const c = await br.newContext({ viewport: { width: opt.width || 390, height: 844 }, colorScheme: opt.dark ? "dark" : "light" });
  // テストでは Google Fonts(文字の形)をインターネットに取りに行かない(毎回の待ち時間になって遅いため.見た目の確かめには関係ない)
  await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await c.newPage();
  p.errs = []; p.fb = [];
  p.on("pageerror", e => p.errs.push(e.message));
  p.on("dialog", d => d.accept());
  p.on("request", r => { if (/gstatic\.com\/firebasejs|firestore\.googleapis|identitytoolkit/.test(r.url())) p.fb.push(r.url()); });
  // ゲームの機能は最初は鍵がかかる(js/unlock.js).ほかのテストのために,新しい端末では全部を出しておく(鍵のテストは opt.locked)
  // ごほうびはプレゼントボックスで受け取るまで持っている数に入らない(js/gift.js).ほかのテストのために,もらった時点で持っていることにする(プレゼントのテストは opt.gifts)
  if (!opt.gifts) await c.addInitScript(() => { window.GIFT_AUTO = true; });
  if (!opt.locked) await c.addInitScript(() => { const k = "eigo-judge-v1"; if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ ver: 2, att: [], prefs: { unlockAll: 1 } })); });
  // 通知(toast)が画面の上に出ている間にボタンを押すと,通知が押されてテストがたまに落ちた.テストでは通知を押せないようにする(見た目と文はそのまま調べられる)
  await c.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "#toasts, #toasts * { pointer-events: none !important; }"; document.head.append(s); }); });
  await p.goto(ctx.url + "index.html");
  // 開き直したときの「新しいガチャ」の知らせ(画面いっぱい)は閉じる(ボタンを押せなくなるため.知らせのテストは p.keepNews = true)
  const reload = p.reload.bind(p);
  p.reload = async (...a) => { const r = await reload(...a); if (!p.keepNews) await p.evaluate(() => document.querySelectorAll(".gnfx").forEach(e => e.remove())); return r; };
  p.done = async () => { assert.deepStrictEqual(p.errs, [], "ページでエラーが起きた"); await c.close(); };
  return p;
}
const visibleChips = p => p.evaluate(() => [...document.querySelectorAll(".chip")].filter(c => c.offsetParent).length);
// 画面の中身が横にはみ出していないか(本文の枠の中身の幅が枠の幅を超えないか)
const overflowX = p => p.evaluate(() => { const sc = document.getElementById("scroller"); return sc.scrollWidth > sc.clientWidth; });

// 文字どうしが重なっていないか.本文の枠(#scroller)をスクロールしながら,見えている文字の位置を比べて重なった組を返す.
// 画面に貼り付いた部分(ヘッダー・上のタブ)の下を文字が通るのは正常なので,同じ貼り付きの中どうしだけを比べる.
// 実際にその場所に両方が描かれているか(elementsFromPoint)も確かめる(閉じた details や見えない部分を数えない)
const textOverlaps = p => p.evaluate(() => {
  const res = [], sc = document.getElementById("scroller"), app = document.querySelector(".app") || document.body;
  const vis = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true });
  const stick = e => { for (; e && e !== app; e = e.parentElement) { const ps = getComputedStyle(e).position; if (ps === "sticky" || ps === "fixed") return e; } return null; };
  const clipOK = (el, b) => { for (let e = el; e && e !== app; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.overflowX !== "visible" || cs.overflowY !== "visible") { const r = e.getBoundingClientRect(); if (b.top < r.top - 1 || b.bottom > r.bottom + 1 || b.left < r.left - 1 || b.right > r.right + 1) return false; } } return true; };
  const name = e => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "");
  const scan = () => {
    const vr = sc.getBoundingClientRect(), items = [], tw = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (!el || !vis(el) || el.closest("[hidden],svg,.motion,[aria-hidden=true]")) continue;
      const inSc = sc.contains(el), r = document.createRange(); r.selectNodeContents(n);
      let st;
      for (const b of r.getClientRects()) if (b.width > 2 && b.height > 2 && (!inSc || (b.top >= vr.top && b.bottom <= vr.bottom)) && clipOK(el, b)) items.push({ n, el, b, st: st === undefined ? (st = stick(el)) : st });
    }
    items.sort((a, b) => a.b.top - b.b.top); // 上から順に並べ,下にある文字に来たら打ち切る
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], c = items[j];
      if (c.b.top >= a.b.bottom - 3) break;
      if (a.n === c.n || a.st !== c.st) continue;
      const x = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), y = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top);
      if (x <= 2 || y <= 3) continue;
      const at = document.elementsFromPoint(Math.max(a.b.left, c.b.left) + x / 2, Math.max(a.b.top, c.b.top) + y / 2), hit = e => at.some(h => h === e || e.contains(h));
      if (hit(a.el) && hit(c.el)) res.push(`${name(a.el)}「${a.n.textContent.trim().slice(0, 16)}」と ${name(c.el)}「${c.n.textContent.trim().slice(0, 16)}」`);
    }
  };
  for (let y = 0; y < Math.min(sc.scrollHeight, 40000); y += sc.clientHeight * 0.6) { sc.scrollTop = y; scan(); }
  sc.scrollTop = 0;
  return [...new Set(res)].slice(0, 8);
});

module.exports = { open, visibleChips, overflowX, textOverlaps, setCtx };
