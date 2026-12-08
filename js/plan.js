"use strict";
/* 英語ジャッジ:試験日から逆算した計画
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 試験日は S.goal の d("YYYY-MM-DD".目標の点数 v と一緒に同期する.記録の「成績」の「目標の点数」で入れる).
 * 今日のノルマ:目標までの点数 × PLAN_K ÷ 残りの日数(AC の数.GOAL より少なくはしない,PLAN_MAX まで).点数1点に要る AC の数 PLAN_K は目安.
 * 予定どおりか:計画を立てた日(goal.t)の推定 TOEIC スコアから試験日の目標までを直線で結び,今の推定と比べる(PLAN_SLACK 点まで下なら予定どおり).
 * どれも記録から計算するので保存しない.ホームの上の帯の下に出す(planHomeHTML). */
const PLAN_K = 10, PLAN_MAX = 60, PLAN_SLACK = 15;
const examDate = () => (S.goal && S.goal.d) || "";
function planInfo(now = Date.now()) {
  const d = examDate(); if (!d) return null;
  const exam = new Date(d + "T12:00:00").getTime(), today = new Date(dateKey(now) + "T12:00:00").getTime();
  const days = Math.round((exam - today) / DAY);
  if (days < 0) return { past: true, d, days };
  const goal = toeicGoal(), e = toeicEst(), cur = e ? e.score : null;
  const need = cur == null ? null : Math.max(0, goal - cur);
  const quota = need == null ? GOAL : Math.min(PLAN_MAX, Math.max(GOAL, Math.ceil(need * PLAN_K / Math.max(1, days))));
  // 予定:計画を立てた時点の推定から試験日の目標まで直線
  const t0 = Math.min((S.goal && S.goal.t) || now, now), e0 = toeicAt(t0), s0 = e0 ? e0.score : cur;
  const span = exam - t0, done = Math.min(1, Math.max(0, (now - t0) / Math.max(DAY, span)));
  const expect = s0 == null ? null : Math.round(s0 + (goal - s0) * done);
  const pace = cur == null || expect == null ? null : (now - t0 < 7 * DAY ? "new" : cur >= expect - PLAN_SLACK ? "ok" : "late");
  return { d, days, goal, cur, need, quota, expect, pace, today: S.dayAc[dateKey(now)] || 0 };
}
const PACE_TEXT = { new: "始めたばかり", ok: "予定どおり", late: "遅れ気味" };
function planHomeHTML() {
  const p = planInfo();
  if (!p) return `<button class="plancard none" data-go="record" data-rtab="score" data-jump="goal"><span class="small">📅 TOEIC を受ける日を入れると,毎日のノルマと予定どおりかを出します →</span></button>`;
  if (p.past) return `<button class="plancard none" data-go="record" data-rtab="score" data-jump="goal"><span class="small">📅 試験日(${p.d})が過ぎました.実際の点数と次の試験日を入れましょう →</span></button>`;
  const pct = Math.min(100, 100 * p.today / p.quota);
  return `<button class="plancard${p.pace === "late" ? " late" : ""}" data-go="record" data-rtab="score" data-jump="goal">
    <span class="plh"><b>TOEIC まで あと ${p.days} 日</b>${p.pace ? `<span class="pace ${p.pace}">${PACE_TEXT[p.pace]}</span>` : ""}</span>
    <span class="plq"><span class="small">今日のノルマ AC <b>${p.today}</b> / ${p.quota}</span><span class="pbar"><span style="width:${pct.toFixed(0)}%"></span></span></span>
    <span class="small muted">${p.cur == null ? `目標 ${p.goal} 点.解くと今の推定と比べます` : p.need ? `目標 ${p.goal} 点まで あと ${p.need} 点${p.expect != null && p.pace !== "new" ? `(予定では今 ${p.expect} 点 · 今の推定 ${p.cur} 点)` : ""}` : `目標の ${p.goal} 点に届く実力です.このまま続けましょう`}</span>
  </button>`;
}
// 記録の「目標の点数」の中の試験日の欄
function planFormHTML() {
  return `<div class="row sform"><label class="small muted" for="goal-d">試験日</label><input type="date" id="goal-d" class="search" value="${examDate()}" min="${dateKey(Date.now())}" aria-label="TOEIC を受ける日"><button class="btn ghost" id="goal-dset">決める</button>${examDate() ? `<button class="btn ghost sm" id="goal-dclr">消す</button>` : ""}</div>
    <p class="small muted">試験日を入れると,ホームに「今日のノルマ」(目標までに要る1日の AC の数の目安)と,予定どおりかを出します.</p>`;
}
function bindPlanForm(after) {
  const setD = d => { S.goal = Object.assign({ v: toeicGoal() }, S.goal, { d, t: Date.now() }); save(); after(); };
  const b = $("#goal-dset"); if (b) b.onclick = () => { const d = $("#goal-d").value; if (!d || d < dateKey(Date.now())) { toast("今日より後の日付を入れてください."); return; } setD(d); toast(`試験日を ${d} にしました.`); };
  const c = $("#goal-dclr"); if (c) c.onclick = () => { setD(""); toast("試験日を消しました."); };
}
