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
  const f = wordForecast();
  return `<button class="plancard${p.pace === "late" ? " late" : ""}" data-go="record" data-rtab="score" data-jump="goal">
    <span class="small muted plwf">単語:今 定着 ${f.cur} 語 → 試験日には約 ${f.exam ? f.exam.mastered : f.cur} 語の見込み</span>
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

/* ---------------- 覚えた単語の見通し ----------------
 * 単語の間隔反復(S.srs)の段 box が WF_BOX 以上(次の復習まで16日以上あく)を「定着」とする.
 * H 日後に定着している見込み(wfMastered):1語ずつ,H 日のうちに来る復習を全部 AC したとして定着へ届くなら,(正答率 p)^(復習の回数) を足す.
 *   p は直近30日の単語の正答率(少なければ WF_P0).もう定着していて H 日のうちに復習が来ない語は 1.
 * 試験日:H を試験日までの日数にし,さらに今のペース(直近14日に初めて AC した単語の数 ÷ 14)で新しく覚える語のうち,
 *   定着まで間に合う(WF_DAYS 日より前に覚えた)分に p^5 を掛けて足す.どれも記録から計算するので保存しない(記録の「学習」と試験日の帯). */
const WF_BOX = 5, WF_DAYS = 15, WF_P0 = 0.8;
function wfAcc(now = Date.now()) {
  let n = 0, a = 0;
  for (const [id, t, ok] of S.att) if (t >= now - 30 * DAY && WORD_BY.has(id)) { n++; if (ok) a++; }
  return n >= 20 ? a / n : WF_P0;
}
function wfRate(now = Date.now()) {
  const first = new Map();
  for (const [id, t, ok] of S.att) if (ok && WORD_BY.has(id) && (!first.has(id) || t < first.get(id))) first.set(id, t);
  let n = 0; first.forEach(t => { if (t >= now - 14 * DAY) n++; });
  return n / 14;
}
function wfMastered(H, p, now = Date.now()) {
  const end = now + H * DAY;
  let sum = 0;
  for (const w of WORDS) {
    const s = S.srs[w.id]; if (!s) continue;
    let box = s.box || 0, due = s.due || 0, k = 0;
    if (box >= WF_BOX && due > end) { sum += 1; continue; }
    while (due <= end && k < 12) { k++; box = Math.min(box + 1, INTERVAL.length - 1); due = Math.max(due, now) + INTERVAL[box] * DAY; }
    if (box >= WF_BOX) sum += Math.pow(p, k);
  }
  return sum;
}
function wordForecast(now = Date.now()) {
  const p = wfAcc(now), r = wfRate(now), pl = planInfo(now);
  const cur = WORDS.filter(w => S.srs[w.id] && (S.srs[w.id].box || 0) >= WF_BOX).length;
  const learning = WORDS.filter(w => S.srs[w.id] && (S.srs[w.id].box || 0) < WF_BOX).length;
  const ac = WORDS.filter(w => statusOf(w.id) === "AC").length;
  const at = H => Math.round(wfMastered(H, p, now) + r * Math.max(0, H - WF_DAYS) * Math.pow(p, WF_BOX));
  const rows = [["今", cur], ["1週間後", at(7)], ["1か月後", at(30)]];
  const exam = pl && !pl.past && pl.days > 0 ? { days: pl.days, mastered: at(pl.days), ac: Math.round(ac + r * pl.days) } : null;
  if (exam) rows.push([`試験日(${pl.days} 日後)`, exam.mastered]);
  return { p, r, cur, learning, ac, rows, exam };
}
function forecastHTML() {
  const f = wordForecast(), max = Math.max(1, ...f.rows.map(x => x[1]));
  return `<div class="wfc" id="wfc"><div class="wfnow small"><span>定着 <b>${f.cur}</b> 語</span><span>覚えかけ <b>${f.learning}</b> 語</span><span>AC 済み <b>${f.ac}</b> / ${WORDS.length} 語</span></div>
    <ul class="wfrows">${f.rows.map(([k, v]) => `<li><span class="small">${k}</span><span class="pbar"><span style="width:${(100 * v / max).toFixed(0)}%"></span></span><b>${v}</b></li>`).join("")}</ul>
    <p class="small muted">「定着」は次の復習まで16日以上あく単語です.見込みは,今の単語の正答率 ${Math.round(100 * f.p)}% で復習を続け,今のペース(1日 新しく約 ${f.r.toFixed(1)} 語)で覚えていったときの目安です.${f.exam ? `試験日には AC 済みの単語が約 ${f.exam.ac} 語になる見込みです.` : "試験日を入れると,試験日までの見込みも出します."}</p>
    ${f.exam ? "" : `<button class="btn ghost sm" data-go="record" data-rtab="score" data-jump="goal">📅 試験日を入れる</button>`}</div>`;
}
