"use strict";
/* 英語ジャッジ:今月のすごろく(画面 sugoroku.あそぶのランチャーから)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * その月の AC(問題ごとに1日1回.月のパスの EXP と同じ数え方の AC の部分)SG_PER 回ごとにサイコロが1つ増える.
 * 「振る」と S.uses に "dice:月:回"(何回目か).出た目は「月:回」から決まる(sgRoll.記録だけで同じ結果になる).
 * マス SG_BOARD(SG_LEN マスで1周.1周するごとにチケット1枚):コイン・チケット・もう1回(サイコロ +1)・2マス進む・空き.
 *   すすむのマスで止まった先の効果は使わない(続けて進み続けないように).
 * コインは coinParts の「すごろく」,チケットは ticketParts の「すごろく」(sgTotals.全部の月の分).どれも記録から数えるので保存しない. */
const SG_PER = 5, SG_LEN = 24;
// マス(0 はスタート).c:コイン t:チケット again:もう1回 fwd:進む
const SG_BOARD = ["start", "c5", "c10", "fwd", "c5", "again", "c20", "c5", "t", "c10", "fwd", "c5", "c30", "again", "c10", "c5", "fwd", "t", "c10", "c5", "again", "c20", "c5", "c50"];
const SG_ICON = { start: "🏁", c5: "🪙", c10: "🪙", c20: "💰", c30: "💰", c50: "💎", t: "🎫", again: "🎲", fwd: "⏩" };
const SG_TEXT = { start: "スタート", c5: "5", c10: "10", c20: "20", c30: "30", c50: "50", t: "1枚", again: "もう1回", fwd: "2マス" };
const sgRoll = (ym, n) => 1 + Math.floor(seeded(`dice:${ym}:${n}`)() * 6);
const sgUsed = ym => Object.values(S.uses || {}).filter(v => String(v).startsWith(`dice:${ym}:`)).map(v => +String(v).split(":")[2]).sort((a, b) => a - b);
// その月の AC(問題ごとに1日1回)
function sgAcMonth(ym) {
  const seen = new Set();
  for (const [id, t, ok] of S.att) if (ok && ymOf(t) === ym) seen.add(id + "|" + dateKey(t));
  return seen.size;
}
// 月の状態:振った目を順にたどる
function sgState(ym = ymOf(Date.now())) {
  const used = sgUsed(ym), ac = sgAcMonth(ym);
  let pos = 0, lap = 0, c = 0, t = 0, free = 0;
  const log = used.map(n => {
    const v = sgRoll(ym, n); let to = pos + v, fwd = false;
    const wrap = () => { if (to >= SG_LEN) { lap++; t++; to -= SG_LEN; } }; // 1周するとチケット
    wrap();
    if (SG_BOARD[to] === "fwd") { fwd = true; to += 2; wrap(); } // 進んだ先の「進む」は使わない
    const land = SG_BOARD[to];
    if (land[0] === "c") c += +land.slice(1);
    if (land === "t") t++;
    if (land === "again") free++;
    pos = to;
    return { n, v, to, land, fwd };
  });
  const dice = Math.floor(ac / SG_PER) + free - used.length;
  return { ym, pos, lap, c, t, dice: Math.max(0, dice), next: SG_PER - (ac % SG_PER), log, ac };
}
function sgTotals() {
  const months = new Set(Object.values(S.uses || {}).filter(v => String(v).startsWith("dice:")).map(v => String(v).split(":")[1]));
  let c = 0, t = 0;
  months.forEach(ym => { const s = sgState(ym); c += s.c; t += s.t; });
  return { n: months.size, c, t };
}
const SG_LAND = { c: x => `コイン ${x.slice(1)} 枚`, t: () => "ガチャチケット 1 枚", again: () => "サイコロがもう1つ!", start: () => "スタートにぴったり" };
function sgLandText(land) { return (SG_LAND[land[0] === "c" ? "c" : land] || (() => "なにもなし"))(land); }
let sgBusy = false;
function sgRollNow() {
  const s = sgState(); if (!s.dice || sgBusy) return;
  const k = (s.log.length ? s.log[s.log.length - 1].n : 0) + 1;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: `dice:${s.ym}:${k}` }); save(); // 結果は演出の前に保存する
  const after = sgState(), last = after.log[after.log.length - 1];
  const done = () => {
    sgBusy = false; renderSugoroku();
    toast(`🎲 ${last.v} が出ました!${last.fwd ? "⏩ 2マス進んで," : ""}${sgLandText(last.land)}${after.lap > s.lap ? " · 1周してチケット +1" : ""}`);
    checkBadges();
  };
  const die = $("#sg-die");
  if (!die || matchMedia("(prefers-reduced-motion: reduce)").matches) { done(); return; }
  sgBusy = true; die.classList.add("rolling");
  let i = 0; const face = setInterval(() => { die.textContent = "⚀⚁⚂⚃⚄⚅"[i++ % 6]; }, 70);
  setTimeout(() => { clearInterval(face); die.classList.remove("rolling"); die.textContent = "⚀⚁⚂⚃⚄⚅"[last.v - 1]; setTimeout(done, 350); }, 700);
}
function renderSugoroku() {
  const s = sgState(), [y, m] = s.ym.split("-").map(Number);
  // 6列のへび形(行ごとに向きが変わる)
  const rows = [];
  for (let r = 0; r < SG_LEN / 6; r++) { const idx = Array.from({ length: 6 }, (_, j) => r * 6 + j); rows.push(r % 2 ? idx.reverse() : idx); }
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">あそぶ</div><b class="dtitle">🎲 ${y}年${m}月のすごろく</b></div><button class="btn ghost sm" data-go="play">← あそぶ</button></div>
    <p class="small muted">今月 AC ${SG_PER} 問ごとにサイコロが1つ増えます(問題ごとに1日1回).止まったマスのごほうびがもらえ,1周するとガチャチケット.毎月スタートに戻ります.</p>
    <div class="sgboard" role="img" aria-label="すごろくの盤.今 ${s.pos} マス目">${rows.map(r => r.map(i => `<span class="sgc${i === s.pos ? " here" : ""} sg-${SG_BOARD[i]}"><i aria-hidden="true">${SG_ICON[SG_BOARD[i]]}</i><small>${SG_TEXT[SG_BOARD[i]]}</small>${i === s.pos ? `<b class="sgme" aria-hidden="true">${petOn() ? petSVG(currentPet(), { stage: 1, mood: "happy" }) : "📍"}</b>` : ""}</span>`).join("")).join("")}</div>
    <div class="sgctl"><span class="sgdie" id="sg-die" aria-hidden="true">🎲</span>
      <div class="sgnum"><b>サイコロ ${s.dice} 個</b><span class="small muted">${s.dice ? "押して振りましょう" : `あと ${s.next} 問 AC で1つ増えます`}</span></div>
      ${s.dice ? `<button class="btn" id="sg-roll">振る</button>` : `<button class="btn ghost" data-go="menu">解く</button>`}</div>
    <p class="small">今月:${s.lap} 周 · コイン ${s.c} 枚 · チケット ${s.t} 枚 · 振った回数 ${s.log.length}</p>`;
  const b = $("#sg-roll"); if (b) b.onclick = sgRollNow;
  bindGo();
}
