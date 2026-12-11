"use strict";
/* 英語ジャッジ:今月のすごろく(画面 sugoroku.あそぶのランチャーから)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * サイコロは「今日の問題」を解き終えた日ごとに1つ(S.daily の日付),週間コンテストに出た回ごとに SG_WEEK 個(S.contests の kind "weekly").
 *   どちらもその月の分だけ数える(毎月スタートに戻る).ふつうの AC では増えない(1日1つほどにして,振るのを楽しみにするため).
 * 「振る」と S.uses に "dice:月:回"(何回目か).出た目は「月:回」から決まる(sgRoll.記録だけで同じ結果になる).
 * マス SG_BOARD(SG_LEN マスで1周.1周するごとにチケット1枚):コイン・チケット・もう1回(サイコロ +1)・2マス進む.
 *   すすむのマスで止まった先の効果は使わない(続けて進み続けないように).
 * 盤は今いるマスとその先 SG_VIEW マスだけを見せ,振ると相棒が1マスずつ進んで盤が流れる(sgFx).
 * コインは coinParts の「すごろく」,チケットは ticketParts の「すごろく」(sgTotals.全部の月の分).どれも記録から数えるので保存しない. */
const SG_WEEK = 3, SG_LEN = 24, SG_VIEW = 6;
// マス(0 はスタート).c:コイン t:チケット again:もう1回 fwd:進む
const SG_BOARD = ["start", "c10", "c20", "fwd", "c10", "again", "c30", "c10", "t", "c20", "fwd", "c10", "c50", "again", "c20", "c10", "fwd", "t", "c20", "c10", "again", "c30", "c10", "c100"];
const SG_ICON = { start: "🏁", c10: "🪙", c20: "🪙", c30: "💰", c50: "💰", c100: "💎", t: "🎫", again: "🎲", fwd: "⏩" };
const SG_TEXT = { start: "スタート", c10: "10", c20: "20", c30: "30", c50: "50", c100: "100", t: "1枚", again: "もう1回", fwd: "2マス" };
const sgRoll = (ym, n) => 1 + Math.floor(seeded(`dice:${ym}:${n}`)() * 6);
const sgUsed = ym => Object.values(S.uses || {}).filter(v => String(v).startsWith(`dice:${ym}:`)).map(v => +String(v).split(":")[2]).sort((a, b) => a - b);
// その月にもらったサイコロ(今日の問題を解き終えた日 + 週間コンテストに出た回 × SG_WEEK)
function sgEarned(ym) {
  const daily = Object.keys(S.daily || {}).filter(k => k.startsWith(ym)).length;
  const weekly = (S.contests || []).filter(c => c.kind === "weekly" && ymOf(c.t) === ym).length;
  return { daily, weekly, n: daily + weekly * SG_WEEK };
}
// 月の状態:振った目を順にたどる
function sgState(ym = ymOf(Date.now())) {
  const used = sgUsed(ym), e = sgEarned(ym);
  let pos = 0, lap = 0, c = 0, t = 0, free = 0;
  const log = used.map(n => {
    const v = sgRoll(ym, n), from = pos; let to = pos + v, fwd = false, laps = 0;
    const wrap = () => { if (to >= SG_LEN) { lap++; laps++; t++; to -= SG_LEN; } }; // 1周するとチケット
    wrap();
    if (SG_BOARD[to] === "fwd") { fwd = true; to += 2; wrap(); } // 進んだ先の「進む」は使わない
    const land = SG_BOARD[to];
    if (land[0] === "c") c += +land.slice(1);
    if (land === "t") t++;
    if (land === "again") free++;
    pos = to;
    return { n, v, from, to, land, fwd, laps };
  });
  const k = dateKey(Date.now()), wk = weekKey();
  return {
    ym, pos, lap, c, t, log, earned: e,
    dice: Math.max(0, e.n + free - used.length),
    todayDaily: !!(S.daily || {})[k], weekDone: (S.contests || []).some(x => x.kind === "weekly" && x.wk === wk)
  };
}
function sgTotals() {
  const months = new Set(Object.values(S.uses || {}).filter(v => String(v).startsWith("dice:")).map(v => String(v).split(":")[1]));
  let c = 0, t = 0;
  months.forEach(ym => { const s = sgState(ym); c += s.c; t += s.t; });
  return { n: months.size, c, t };
}
const SG_LAND = { c: x => `コイン ${x.slice(1)} 枚`, t: () => "ガチャチケット 1 枚", again: () => "サイコロがもう1つ!", start: () => "スタートにぴったり!" };
function sgLandText(land) { return (SG_LAND[land[0] === "c" ? "c" : land] || (() => "なにもなし"))(land); }
// サイコロの目の点(3×3 のどこに置くか)
const SG_PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const sgFace = v => `<span class="sgf f${v}">${Array.from({ length: 9 }, (_, i) => `<i${SG_PIPS[v].includes(i) ? ' class="on"' : ""}></i>`).join("")}</span>`;
// 立方体のどの面を前に向けるか(面の置き方は css の .sgf.f1〜f6)
const SG_TURN = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const sgCubeHTML = () => `<span class="sgcube" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map(sgFace).join("")}</span>`;
// 盤の帯:from のマスから len マス(輪になる)
function sgCellHTML(i, here) {
  const k = SG_BOARD[i];
  return `<span class="sgc sg-${k}${here ? " here" : ""}${k === "c100" || k === "t" ? " rich" : ""}" data-i="${i}"><i aria-hidden="true">${SG_ICON[k]}</i><small>${SG_TEXT[k]}</small>${i === 0 ? "" : `<em>${i}</em>`}</span>`;
}
const sgTrackHTML = (from, len, here) => Array.from({ length: len }, (_, j) => sgCellHTML((from + j) % SG_LEN, j === 0 && here)).join("");
const sgToken = () => `<b class="sgme" aria-hidden="true">${petOn() ? petSVG(currentPet(), { stage: 1, mood: "happy" }) : "📍"}</b>`;
let sgBusy = false;
function sgRollNow() {
  const s = sgState(); if (!s.dice || sgBusy) return;
  const k = (s.log.length ? s.log[s.log.length - 1].n : 0) + 1;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: `dice:${s.ym}:${k}` }); save(); // 結果は演出の前に保存する
  const after = sgState(), last = after.log[after.log.length - 1];
  sgFx(last, () => {
    sgBusy = false; renderSugoroku();
    const coin = last.land[0] === "c" ? +last.land.slice(1) : 0, tk = (last.land === "t" ? 1 : 0) + last.laps;
    const lines = [`🎲 ${last.v} が出ました${last.fwd ? "!⏩ さらに2マス進んで" : ""}`, sgLandText(last.land)];
    if (last.laps) lines.push("🏁 1周してガチャチケット +1");
    if (coin || tk) rewardFx({ title: last.laps ? "1周おめでとう!" : "すごろく", coins: coin, tickets: tk, lines });
    else toast(lines.join(" · "));
    checkBadges();
  });
}
// 演出:画面いっぱいにサイコロが転がり → 目が光る → 相棒が1マスずつ進んで盤が流れる → 止まったマスがはじける.押すと飛ばせる
function sgFx(last, done) {
  const view = $("#sg-view");
  if (!view || matchMedia("(prefers-reduced-motion: reduce)").matches) { done(); return; }
  sgBusy = true;
  const fx = document.createElement("div");
  fx.className = "sgfx"; fx.setAttribute("role", "dialog"); fx.setAttribute("aria-label", "サイコロ");
  fx.innerHTML = `<div class="sgfx-glow"></div><div class="sgfx-die"><div class="sgfx-bounce">${sgCubeHTML()}</div></div><b class="sgfx-num" hidden>${last.v}</b><p class="sgfx-msg small">タップで飛ばす</p>`;
  document.body.appendChild(fx);
  const timers = [], at = (ms, f) => timers.push(setTimeout(f, ms));
  let over = false;
  const finish = () => { if (over) return; over = true; timers.forEach(clearTimeout); fx.remove(); done(); };
  fx.onclick = finish;
  const cube = fx.querySelector(".sgcube"), [rx, ry] = SG_TURN[last.v];
  requestAnimationFrame(() => requestAnimationFrame(() => { cube.style.transform = `rotateX(${rx + 1080}deg) rotateY(${ry + 720}deg)`; }));
  at(1500, () => { fx.classList.add("hit"); const n = fx.querySelector(".sgfx-num"); n.hidden = false; });
  at(2300, () => {
    fx.classList.add("out");
    // 盤を進める:出発のマスから,止まるマス + SG_VIEW マスまでを並べ,1マスずつずらす
    const steps = last.v + (last.fwd ? 2 : 0), track = view.querySelector(".sgtrack");
    track.innerHTML = sgTrackHTML(last.from, steps + SG_VIEW + 1, false);
    const cells = track.querySelectorAll(".sgc"), step = cells.length > 1 ? cells[1].offsetLeft - cells[0].offsetLeft : 0;
    const me = view.querySelector(".sgme");
    let i = 0;
    const hop = () => {
      i++;
      track.style.transform = `translateX(${-i * step}px)`;
      me.classList.remove("hop"); void me.offsetWidth; me.classList.add("hop");
      cells[i].classList.add("pass");
      if (last.fwd && i === last.v) { cells[i].classList.add("boost"); view.classList.add("boost"); }
      if (i < steps) at(i === last.v && last.fwd ? 700 : 330, hop);
      else at(350, () => { cells[i].classList.add("land"); view.classList.add("landed"); sgBurst(view); at(1100, finish); });
    };
    at(380, () => { fx.style.display = "none"; hop(); });
  });
}
// 止まったマスから紙ふぶき
function sgBurst(view) {
  const box = document.createElement("div"); box.className = "sgburst"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20}deg;--d:${50 + (i % 3) * 18}px;--c:${["#f5b301", "#ff6b9a", "#4cc3ff", "#7ad66b"][i % 4]}"></i>`).join("");
  view.appendChild(box);
}
function renderSugoroku() {
  const s = sgState(), [y, m] = s.ym.split("-").map(Number), toLap = SG_LEN - s.pos;
  const src = (on, name, add, go) => `<div class="sgsrc${on ? " on" : ""}"><span aria-hidden="true">${on ? "✅" : "🎲"}</span><span class="ert"><b>${name}</b><span class="small muted">${add}</span></span>${on ? `<span class="small muted">済み</span>` : `<button class="btn ghost sm" data-go="${go}">解く</button>`}</div>`;
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">あそぶ</div><b class="dtitle">🎲 ${y}年${m}月のすごろく</b></div><button class="btn ghost sm" data-go="play">← あそぶ</button></div>
    <div class="sgview" id="sg-view" role="img" aria-label="すごろくの盤.今 ${s.pos} マス目.この先 ${SG_VIEW} マス">
      <div class="sgtrack">${sgTrackHTML(s.pos, SG_VIEW + 1, true)}</div>${sgToken()}</div>
    <div class="sglap"><span class="small muted">1周まで あと ${toLap} マス</span><span class="pbar"><span style="width:${(100 * s.pos / SG_LEN).toFixed(0)}%"></span></span><span class="small">${s.lap} 周</span></div>
    <div class="sgctl"><span class="sgmini" aria-hidden="true">${sgFace(Math.max(1, Math.min(6, s.dice || 1)))}</span>
      <div class="sgnum"><b>サイコロ ${s.dice} 個</b><span class="small muted">${s.dice ? "押して振りましょう" : "今日の問題・週間コンテストでもらえます"}</span></div>
      ${s.dice ? `<button class="btn" id="sg-roll">振る</button>` : ""}</div>
    <h3 class="small" style="margin:14px 0 6px">サイコロのもらい方</h3>
    ${src(s.todayDaily, "今日の問題を解き終える", "1日1回 · サイコロ 1 個", "daily")}
    ${src(s.weekDone, "週間コンテストに出る", `週に1回 · サイコロ ${SG_WEEK} 個`, "rank")}
    <p class="small">今月:${s.lap} 周 · コイン ${s.c} 枚 · チケット ${s.t} 枚 · 振った回数 ${s.log.length}</p>
    <p class="small muted">止まったマスのごほうびがもらえ,1周するとガチャチケット.⏩ は2マス進み,🎲 はもう1回振れます.毎月スタートに戻ります(残ったサイコロも月が変わると消えます).</p>`;
  const b = $("#sg-roll"); if (b) b.onclick = sgRollNow;
  bindGo();
}
