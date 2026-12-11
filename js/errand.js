"use strict";
/* 英語ジャッジ:相棒のおつかい と 過去の自分と対戦(あそぶの「今日のごほうび」)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * おつかい:行き先(ERRAND_DEST.近く・となり町・遠く)を選んで出すと,時間がたつと帰ってくる(長いほどごほうびが多い).1日 ERRAND_DAY 回まで,出すのは1つずつ.
 *   S.uses に "errand:go:行き先"(出した時刻が鍵).受け取ると "errand:back:出した時刻".ごほうびは出した時刻と行き先から決まる(errandReward).
 *   前の版の "errand:go"(AC 10 問で帰る)は,1時間で帰る・前と同じごほうびとして読む.
 *   コインは coinParts の「相棒のおつかい」,チケットは ticketParts.受け取ったものだけ数える.帰ってきたら,まとめて受け取る(claimables)にも入る.
 * 過去の自分:先週の同じ曜日の自分(ゴースト)と今日の AC 数を比べる.今の時刻までの数と,その日1日の数を出す.
 *   今日の AC が先週の同じ曜日の1日分を超え,GHOST_MIN 問以上なら勝ち.勝った日ごとにコイン GHOST_COIN(coinParts の「過去の自分に勝った日」).
 *   GHOST_EPOCH より前の日は数えない(始めたときにコインが急に増えないように).どれも記録から数えるので保存しない. */
const HOUR = 3600000, ERRAND_DAY = 3;
// h:かかる時間 c:コインの幅 t:チケットの出る割合
const ERRAND_DEST = {
  near: { name: "近くの公園", e: "🌳", h: 1, c: [10, 20], t: 0 },
  town: { name: "となり町の市場", e: "🏘️", h: 3, c: [25, 45], t: 0.25 },
  far: { name: "遠くの港町", e: "⛵", h: 8, c: [50, 90], t: 0.7 }
};
const usesKey = () => { let t = Date.now(); while ((S.uses || {})[t]) t++; return t; };
// 出した記録 [{ t0, k }](k は行き先.前の版は "old")
const errandGoes = () => Object.entries(S.uses || {}).filter(([, v]) => v === "errand:go" || String(v).startsWith("errand:go:")).map(([t, v]) => ({ t0: +t, k: v === "errand:go" ? "old" : String(v).slice(10) })).filter(x => x.k === "old" || ERRAND_DEST[x.k]).sort((a, b) => a.t0 - b.t0);
const errandBacks = () => new Set(Object.values(S.uses || {}).filter(v => String(v).startsWith("errand:back:")).map(v => +String(v).slice(12)));
const errandDur = k => (k === "old" ? 1 : ERRAND_DEST[k].h) * HOUR;
function errandReward(t0, k = "old") {
  const r = seeded("errand:" + t0)(), gift = ERRAND_GIFTS[Math.floor(r * 97) % ERRAND_GIFTS.length];
  if (k === "old") return { c: 15 + 5 * Math.floor(r * 6), t: r > 0.75 ? 1 : 0, gift };
  const d = ERRAND_DEST[k];
  return { c: d.c[0] + 5 * Math.floor(r * ((d.c[1] - d.c[0]) / 5 + 1)), t: r >= 1 - d.t ? 1 : 0, gift };
}
const ERRAND_GIFTS = ["四つ葉のクローバー", "きれいな石", "どんぐり", "古い英語の辞書", "絵はがき", "小さな地図", "鳥の羽", "ガラス玉", "外国のコイン", "貝がら", "英語の新聞", "押し花のしおり"];
// 今のおつかい:{ state: "idle" | "out" | "back", t0, k, left(残りのミリ秒), p(進み 0〜1) },今日出した回数 today
function errandState(now = Date.now()) {
  const goes = errandGoes(), backs = errandBacks(), cur = goes.filter(x => !backs.has(x.t0)).pop();
  const today = goes.filter(x => dateKey(x.t0) === dateKey(now)).length;
  if (!cur) return { state: "idle", today };
  const dur = errandDur(cur.k), left = Math.max(0, cur.t0 + dur - now);
  return { state: left ? "out" : "back", t0: cur.t0, k: cur.k, left, p: Math.min(1, (now - cur.t0) / dur), today };
}
function errandTotals() {
  const backs = errandBacks(); let c = 0, t = 0, n = 0;
  errandGoes().forEach(x => { if (!backs.has(x.t0)) return; const r = errandReward(x.t0, x.k); c += r.c; t += r.t; n++; });
  return { n, c, t };
}
function sendErrand(k) {
  const e = errandState(); if (e.state !== "idle" || e.today >= ERRAND_DAY || !ERRAND_DEST[k]) return;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: "errand:go:" + k }); save();
  const d = ERRAND_DEST[k];
  toast(`${esc((petOn() && petName()) || "相棒")}が${d.name}へおつかいに出かけました.${d.h} 時間で帰ってきます.`);
  render();
}
// quiet:まとめて受け取るときは知らせの文だけ返す
function claimErrand(quiet = false) {
  const e = errandState(); if (e.state !== "back") return "";
  S.uses = Object.assign({}, S.uses, { [usesKey()]: "errand:back:" + e.t0 }); save();
  const r = errandReward(e.t0, e.k), where = e.k === "old" ? "" : ERRAND_DEST[e.k].name + "から";
  const msg = `${esc((petOn() && petName()) || "相棒")}が${where}帰ってきました:${r.gift}とコイン ${r.c} 枚${r.t ? "・ガチャチケット 1 枚" : ""}`;
  if (!quiet) { rewardFx({ title: "おつかいから帰ってきました!", coins: r.c, tickets: r.t, lines: [`${where}${r.gift}を拾ってきました`] }); checkBadges(); render(); }
  return msg;
}
const fmtLeft = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} 時間 ${m % 60} 分` : `${m} 分`; };
const hhmm = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
function errandHTML() {
  const e = errandState(), nm = esc((petOn() && petName()) || "相棒");
  if (e.state === "idle") {
    if (e.today >= ERRAND_DAY) return `<div class="errand"><span class="ere" aria-hidden="true">😴</span><div class="ert"><b>おつかい</b><span class="small muted">今日は ${ERRAND_DAY} 回行きました.${nm}は休んでいます.また明日.</span></div></div>`;
    return `<div class="errand pick"><div class="ert"><b>🧺 おつかい</b><span class="small muted">行き先を選ぶと,時間がたつと${nm}がおみやげとコインを持って帰ってきます(遠いほど多い.今日あと ${ERRAND_DAY - e.today} 回)</span></div>
      <div class="erdest">${Object.entries(ERRAND_DEST).map(([k, d]) => `<button class="erbtn" data-errand="${k}"><i aria-hidden="true">${d.e}</i><b>${d.name}</b><span class="small muted">${d.h} 時間 · コイン ${d.c[0]}〜${d.c[1]}${d.t ? " · 🎫" : ""}</span></button>`).join("")}</div></div>`;
  }
  const d = e.k === "old" ? { name: "おつかい", e: "🚶" } : ERRAND_DEST[e.k];
  if (e.state === "out") return `<div class="errand"><span class="ere walk" aria-hidden="true">${d.e}</span><div class="ert"><b>${nm}は${d.name}へおつかい中</b><span class="small">あと <b>${fmtLeft(e.left)}</b>(${hhmm(e.t0 + errandDur(e.k))} ごろ帰ってきます)</span><span class="pbar"><span style="width:${(100 * e.p).toFixed(0)}%"></span></span></div></div>`;
  return `<div class="errand back"><span class="ere" aria-hidden="true">🎁</span><div class="ert"><b>${nm}が帰ってきました!</b><span class="small muted">おみやげを受け取りましょう</span></div><button class="btn sm" id="errand-claim">受け取る</button></div>`;
}
function bindErrand() {
  $$("[data-errand]").forEach(b => b.onclick = () => sendErrand(b.dataset.errand));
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
