"use strict";
/* 英語ジャッジ:相棒のおつかい と 過去の自分と対戦(あそぶの「今日のごほうび」)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * おつかい:「おつかいに出す」と S.uses に "errand:go"(出した時刻が鍵).そのあと AC を ERRAND_N 問(問題ごとに1回)すると帰ってくる.
 *   受け取ると "errand:back:出した時刻".ごほうびは出した時刻から決まる(errandReward.コインと,ときどきガチャチケット).
 *   コインは coinParts の「相棒のおつかい」,チケットは ticketParts.受け取ったものだけ数える.帰ってきたら,まとめて受け取る(claimables)にも入る.
 * 過去の自分:先週の同じ曜日の自分(ゴースト)と今日の AC 数を比べる.今の時刻までの数と,その日1日の数を出す.
 *   今日の AC が先週の同じ曜日の1日分を超え,GHOST_MIN 問以上なら勝ち.勝った日ごとにコイン GHOST_COIN(coinParts の「過去の自分に勝った日」).
 *   GHOST_EPOCH より前の日は数えない(始めたときにコインが急に増えないように).どれも記録から数えるので保存しない. */
const ERRAND_N = 10;
const usesKey = () => { let t = Date.now(); while ((S.uses || {})[t]) t++; return t; };
const errandGoes = () => Object.entries(S.uses || {}).filter(([, v]) => v === "errand:go").map(([k]) => +k).sort((a, b) => a - b);
const errandBacks = () => new Set(Object.values(S.uses || {}).filter(v => String(v).startsWith("errand:back:")).map(v => +String(v).slice(12)));
function errandReward(t0) {
  const r = seeded("errand:" + t0)();
  return { c: 15 + 5 * Math.floor(r * 6), t: r > 0.75 ? 1 : 0, gift: ERRAND_GIFTS[Math.floor(r * 97) % ERRAND_GIFTS.length] };
}
const ERRAND_GIFTS = ["四つ葉のクローバー", "きれいな石", "どんぐり", "古い英語の辞書", "絵はがき", "小さな地図", "鳥の羽", "ガラス玉"];
// 今のおつかい:{ state: "idle" | "out" | "back", t0, n }
function errandState() {
  const goes = errandGoes(), backs = errandBacks(), t0 = goes.filter(t => !backs.has(t)).pop();
  if (t0 == null) return { state: "idle" };
  const seen = new Set();
  for (const [id, t, ok] of S.att) if (ok && t > t0) seen.add(id);
  return { state: seen.size >= ERRAND_N ? "back" : "out", t0, n: Math.min(ERRAND_N, seen.size) };
}
function errandTotals() {
  const backs = errandBacks(); let c = 0, t = 0;
  backs.forEach(t0 => { const r = errandReward(t0); c += r.c; t += r.t; });
  return { n: backs.size, c, t };
}
function sendErrand() {
  if (errandState().state !== "idle") return;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: "errand:go" }); save();
  toast(`${esc(petName() || "相棒")}がおつかいに出かけました.AC ${ERRAND_N} 問で帰ってきます.`);
  render();
}
// quiet:まとめて受け取るときは知らせの文だけ返す
function claimErrand(quiet = false) {
  const e = errandState(); if (e.state !== "back") return "";
  S.uses = Object.assign({}, S.uses, { [usesKey()]: "errand:back:" + e.t0 }); save();
  const r = errandReward(e.t0), msg = `${esc(petName() || "相棒")}がおつかいから帰ってきました:${r.gift}とコイン ${r.c} 枚${r.t ? "・ガチャチケット 1 枚" : ""}`;
  if (!quiet) { rewardFx({ title: "おつかいから帰ってきました!", coins: r.c, tickets: r.t, lines: [`${r.gift}を拾ってきました`] }); checkBadges(); render(); }
  return msg;
}
function errandHTML() {
  const e = errandState(), nm = esc(petName() || "相棒");
  if (e.state === "idle") return `<div class="errand"><span class="ere" aria-hidden="true">🧺</span><div class="ert"><b>おつかい</b><span class="small muted">出すと,AC ${ERRAND_N} 問のあいだに${nm}がおみやげとコインを探してきます</span></div><button class="btn sm" id="errand-go">出す</button></div>`;
  if (e.state === "out") return `<div class="errand"><span class="ere" aria-hidden="true">🚶</span><div class="ert"><b>${nm}はおつかい中</b><span class="small">あと <b>${ERRAND_N - e.n}</b> 問 AC で帰ってきます</span><span class="pbar"><span style="width:${(100 * e.n / ERRAND_N).toFixed(0)}%"></span></span></div><button class="btn ghost sm" data-go="menu">解く</button></div>`;
  return `<div class="errand back"><span class="ere" aria-hidden="true">🎁</span><div class="ert"><b>${nm}が帰ってきました!</b><span class="small muted">おみやげを受け取りましょう</span></div><button class="btn sm" id="errand-claim">受け取る</button></div>`;
}
function bindErrand() {
  const g = $("#errand-go"); if (g) g.onclick = sendErrand;
  const c = $("#errand-claim"); if (c) c.onclick = () => claimErrand();
}

/* ---------------- 過去の自分と対戦 ---------------- */
const GHOST_MIN = 5, GHOST_COIN = 10, GHOST_EPOCH = "2026-12-09";
const lastWeekKey = k => dateKey(new Date(k + "T12:00:00").getTime() - 7 * DAY);
const ghostWin = k => k >= GHOST_EPOCH && (S.dayAc[k] || 0) >= GHOST_MIN && (S.dayAc[k] || 0) > (S.dayAc[lastWeekKey(k)] || 0);
const ghostWins = () => Object.keys(S.dayAc || {}).filter(ghostWin);
function ghostState(now = Date.now()) {
  const k = dateKey(now), lk = lastWeekKey(k), mid = new Date(k + "T00:00:00").getTime() - 7 * DAY, until = mid + (now - new Date(k + "T00:00:00").getTime());
  let soFar = 0;
  for (const [, t, ok] of S.att) if (ok && t >= mid && t <= until) soFar++;
  const me = S.dayAc[k] || 0, full = S.dayAc[lk] || 0;
  return { me, soFar: Math.min(soFar, full), full, win: ghostWin(k), need: Math.max(GHOST_MIN, full + 1) - me };
}
function ghostHTML() {
  const g = ghostState(), max = Math.max(g.me, g.full, GHOST_MIN, 1), days = Array.from({ length: 7 }, (_, i) => dateKey(Date.now() - (6 - i) * DAY));
  return `<div class="ghost${g.win ? " win" : ""}"><div class="gh"><b>👻 先週の自分と対戦</b><span class="small muted">${g.win ? `勝ち!コイン +${GHOST_COIN}` : `あと ${g.need} 問 AC で勝ち`}</span></div>
    <div class="ghrow"><span class="small">今日の自分</span><span class="pbar me"><span style="width:${(100 * g.me / max).toFixed(0)}%"></span></span><b>${g.me}</b></div>
    <div class="ghrow"><span class="small">先週の自分</span><span class="pbar gs"><span style="width:${(100 * g.full / max).toFixed(0)}%"></span><i style="left:${(100 * g.soFar / max).toFixed(0)}%" title="今の時刻までの数"></i></span><b>${g.full}</b></div>
    <p class="small muted">先週の同じ曜日の AC 数です(線はこの時刻までの数 ${g.soFar} 問).${GHOST_MIN} 問以上で先週を超えると勝ち.</p>
    <div class="ghstamps" aria-label="直近7日の勝ち">${days.map(d => `<span class="${ghostWin(d) ? "on" : ""}" title="${d}">${ghostWin(d) ? "🏆" : +d.slice(8)}</span>`).join("")}</div></div>`;
}
