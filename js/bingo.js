"use strict";
/* 英語ジャッジ:月のビンゴ(画面 bingo.あそぶのランチャーから)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 毎月,課題の候補 BG_POOL から24個を選び(pickBy.月から決まるので全員同じ),5×5 に並べる(まん中はフリー).
 * 課題の進み具合はその月の記録から数える(bgCounts.att・今日の問題・本番・早解き).どの課題からやるかは自分で選ぶ(押すと「やる」).
 * 縦・横・斜めの列(12本)がそろうごとにコイン BG_LINE,BG_TICKET_AT 本でチケット,全部うめるとおまけ BG_FULL.
 * コインは coinParts の「月のビンゴ」,チケットは ticketParts(プレゼントボックスで受け取る).BG_EPOCH の月から数える.どれも記録から計算するので保存しない.
 * 課題を足すときは BG_POOL の最後に足す(id は選び方に使うので変えない).go は runAct の鍵(js/nav.js). */
const BG_EPOCH = "2026-12", BG_LINE = 50, BG_TICKET_AT = [3, 6], BG_FULL = { c: 300, t: 2 };
const BG_POOL = [
  { id: "w100", e: "🔤", name: "単語を100問 AC", k: "word", n: 100, go: "auto:word" },
  { id: "w300", e: "🔤", name: "単語を300問 AC", k: "word", n: 300, go: "auto:word" },
  { id: "g50", e: "📐", name: "文法を50問 AC", k: "grammar", n: 50, go: "auto:grammar" },
  { id: "g150", e: "📐", name: "文法を150問 AC", k: "grammar", n: 150, go: "auto:grammar" },
  { id: "r30", e: "📰", name: "長文の設問を30問 AC", k: "reading", n: 30, go: "auto:reading" },
  { id: "r90", e: "📰", name: "長文の設問を90問 AC", k: "reading", n: 90, go: "auto:reading" },
  { id: "sp30", e: "⌨️", name: "つづりを30語 AC", k: "spell", n: 30, go: "spell" },
  { id: "od20", e: "🧩", name: "並べかえを20問 AC", k: "order", n: 20, go: "order" },
  { id: "ls30", e: "🔊", name: "聞き取りを30語 AC", k: "listen", n: 30, go: "listen" },
  { id: "us30", e: "🔗", name: "語法を30問 AC", k: "usage", n: 30, go: "modes:#md-usage" },
  { id: "rt20", e: "🌳", name: "語根の問題を20問 AC", k: "root", n: 20, go: "modes:#md-root" },
  { id: "new100", e: "✨", name: "新しい問題を100問 AC", k: "fresh", n: 100, go: "drill:new" },
  { id: "fix30", e: "🔁", name: "前に間違えた問題を30問 AC", k: "fix", n: 30, go: "drill:wa" },
  { id: "days10", e: "📅", name: "10日学習する", k: "days", n: 10, go: "menu" },
  { id: "days20", e: "📅", name: "20日学習する", k: "days", n: 20, go: "menu" },
  { id: "daily7", e: "🗓️", name: "今日の問題を7日解き終える", k: "daily", n: 7, go: "daily" },
  { id: "daily15", e: "🗓️", name: "今日の問題を15日解き終える", k: "daily", n: 15, go: "daily" },
  { id: "ct3", e: "🏆", name: "本番に3回挑戦", k: "contest", n: 3, go: "contest" },
  { id: "wk2", e: "👑", name: "週間コンテストに2回出る", k: "weekly", n: 2, go: "rank:.wkhero" },
  { id: "spd3", e: "⚡", name: "早解きに3回挑戦", k: "speed", n: 3, go: "modes:#md-speed" },
  { id: "ac500", e: "✅", name: "500問 AC", k: "ac", n: 500, go: "menu" },
  { id: "n800", e: "✏️", name: "800問解く", k: "n", n: 800, go: "menu" },
  { id: "goal5", e: "🎯", name: `1日の目標(${GOAL} 問)を5日達成`, k: "goal", n: 5, go: "menu" },
  { id: "rq10d", e: "📰", name: "長文を解いた日を10日", k: "rdays", n: 10, go: "auto:reading" },
  { id: "w50d", e: "🔤", name: "単語を20問 AC した日を5日", k: "w20days", n: 5, go: "auto:word" }
];
const bgDomOf = id => (id.startsWith("sp_") ? "spell" : id.startsWith("od_") ? "order" : id.startsWith("ls_") ? "listen" : id.startsWith("us_") ? "usage" : /^(root|affix)_/.test(id) ? "root" : (Q_BY.get(id) || {}).dom || "other");
// その月の数(att を時刻順に1回たどる.初めての AC・前に WA だった AC は,その月より前の記録も見る)
let BG_CACHE = { k: "", v: null };
function bgCounts(ym) {
  const key = `${ym}:${S.att.length}:${S.att.length ? S.att[S.att.length - 1][1] : 0}:${Object.keys(S.daily || {}).length}:${S.contests.length}:${(S.speed || []).length}:${Object.keys(S.uses || {}).length}`;
  if (BG_CACHE.k === key) return BG_CACHE.v;
  const c = { n: 0, ac: 0, word: 0, grammar: 0, reading: 0, spell: 0, order: 0, listen: 0, usage: 0, root: 0, fresh: 0, fix: 0 };
  const acEver = new Set(), waEver = new Set(), days = new Set(), rdays = new Set(), perDay = {};
  for (const [id, t, ok] of S.att.slice().sort((a, b) => a[1] - b[1])) {
    const m = ymOf(t), dom = bgDomOf(id);
    if (m === ym) {
      const d = dateKey(t); c.n++; days.add(d);
      if (dom === "reading") rdays.add(d);
      if (ok) {
        c.ac++; if (c[dom] != null) c[dom]++;
        if (!acEver.has(id)) c.fresh++;
        if (waEver.has(id)) c.fix++;
        if (dom === "word") perDay[d] = (perDay[d] || 0) + 1;
      }
    }
    if (ok) { acEver.add(id); waEver.delete(id); } else waEver.add(id);
  }
  c.days = days.size; c.rdays = rdays.size;
  c.w20days = Object.values(perDay).filter(n => n >= 20).length;
  c.daily = Object.keys(S.daily || {}).filter(k => k.startsWith(ym)).length;
  c.contest = S.contests.filter(x => ymOf(x.t) === ym && x.kind !== "weekly").length;
  c.weekly = S.contests.filter(x => ymOf(x.t) === ym && x.kind === "weekly").length;
  c.speed = (S.speed || []).filter(x => ymOf(x.t) === ym).length;
  c.goal = Object.entries(S.days || {}).filter(([k, n]) => k.startsWith(ym) && n >= GOAL).length;
  BG_CACHE = { k: key, v: c };
  return c;
}
// その月のカード:24個の課題(まん中の 12 番はフリー)
function bgCard(ym) {
  const picks = pickBy("bingo:" + ym, BG_POOL, 24);
  const cells = picks.slice(0, 12).concat([null], picks.slice(12));
  const c = bgCounts(ym);
  return cells.map(x => (x ? { ...x, now: Math.min(x.n, c[x.k] || 0), done: (c[x.k] || 0) >= x.n } : { free: true, done: true }));
}
const BG_LINES = [...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(j => r * 5 + j)), ...[0, 1, 2, 3, 4].map(cl => [0, 1, 2, 3, 4].map(r => r * 5 + cl)), [0, 6, 12, 18, 24], [4, 8, 12, 16, 20]];
function bgState(ym = ymOf(Date.now())) {
  const cells = bgCard(ym), lines = BG_LINES.filter(l => l.every(i => cells[i].done));
  const full = cells.every(x => x.done);
  const c = lines.length * BG_LINE + (full ? BG_FULL.c : 0), t = BG_TICKET_AT.filter(n => lines.length >= n).length + (full ? BG_FULL.t : 0);
  return { ym, cells, lines, full, c, t };
}
// BG_EPOCH から今月まで
function bgMonths() {
  const out = [], now = ymOf(Date.now());
  let [y, m] = BG_EPOCH.split("-").map(Number);
  for (let k = 0; k < 120; k++) { const ym = `${y}-${String(m).padStart(2, "0")}`; if (ym > now) break; out.push(ym); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
function bgTotals() {
  let c = 0, t = 0, n = 0;
  bgMonths().forEach(ym => { const s = bgState(ym); c += s.c; t += s.t; n += s.lines.length; });
  return { n, c, t };
}
let bgSel = null;
function renderBingo() {
  const s = bgState(), [y, m] = s.ym.split("-").map(Number), inLine = new Set(s.lines.flat());
  const sel = bgSel != null && s.cells[bgSel] && !s.cells[bgSel].free ? s.cells[bgSel] : null;
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">あそぶ</div><b class="dtitle">🅱️ ${y}年${m}月のビンゴ</b></div><button class="btn ghost sm" data-go="play">← あそぶ</button></div>
    <p class="small muted">好きな課題から進めて,縦・横・斜めの列をそろえましょう.1列ごとにコイン ${BG_LINE} 枚,${BG_TICKET_AT.join("・")} 列でガチャチケット,全部うめるとコイン ${BG_FULL.c} 枚とチケット ${BG_FULL.t} 枚(プレゼントボックスに届きます).毎月カードが変わります.</p>
    <div class="bgcard" role="grid" aria-label="ビンゴカード">${s.cells.map((x, i) => x.free ? `<span class="bgc free done${inLine.has(i) ? " line" : ""}" role="gridcell"><i aria-hidden="true">🌟</i><small>FREE</small></span>`
      : `<button class="bgc${x.done ? " done" : ""}${inLine.has(i) ? " line" : ""}${bgSel === i ? " sel" : ""}" role="gridcell" data-bgc="${i}" aria-label="${esc(x.name)}(${x.now}/${x.n})"><i aria-hidden="true">${x.done ? "✅" : x.e}</i><small>${esc(x.name)}</small><span class="bgp">${x.done ? "達成" : `${x.now}/${x.n}`}</span></button>`).join("")}</div>
    ${sel ? `<div class="bgsel"><span aria-hidden="true">${sel.e}</span><div class="ert"><b>${esc(sel.name)}</b><span class="small">${sel.done ? "達成しました" : `今月 ${sel.now} / ${sel.n}`}</span><span class="pbar"><span style="width:${(100 * sel.now / sel.n).toFixed(0)}%"></span></span></div>${sel.done ? "" : `<button class="btn sm" data-act="${sel.go}">やる</button>`}</div>` : `<p class="small muted">マスを押すと,その課題をすぐ始められます.</p>`}
    <div class="bgsum"><span><b>${s.lines.length}</b> 列そろった</span><span>${COIN_SVG}${s.c}</span><span>🎫 ${s.t}</span>${s.full ? `<span class="bgfull">全部うめた!</span>` : ""}</div>`;
  $$("[data-bgc]").forEach(b => b.onclick = () => { bgSel = +b.dataset.bgc; renderBingo(); }); // data-bg は <html> の背景の柄に使っているので重ねない
  bindGo();
}
