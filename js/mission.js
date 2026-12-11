"use strict";
/* 英語ジャッジ:デイリーミッションとウィークリーミッション(画面 missions.ホームの「今日」とお知らせから)
 *   デイリー:日付から決まる3つ(やさしい・ふつう・むずかしい から1つずつ.pickBy なので全員同じ).ウィークリー:週(月曜〜日曜)ごとに4つ.
 *   進み具合は記録(att・days・daily・contests・speed・stamps・uses)から毎回数えるので保存しない.
 *   達成するとコイン(coinParts の「デイリーミッション」「ウィークリーミッション」).全部そろえるとおまけ(MS_ALL_D・MS_ALL_W).
 *   数えるのは MS_EPOCH の日(週)から(それより前の記録でコインが急に増えないように).
 *   ミッションを足すときは MS_DAILY / MS_WEEKLY に1行足す(id は選び方に使うので変えない).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const MS_EPOCH = "2026-12-03";
const MS_ALL_D = 20, MS_ALL_W = 80; // 全部そろえたときのおまけ
const msDom = id => (id.startsWith("sp_") ? "spell" : (Q_BY.get(id) || {}).dom || "other");
// 日ごとの数(att を時刻順に1回たどる).n 解いた数,ac,w / g / r 分野ごとの AC,rq 解いた長文の設問,sp つづりの AC,fresh 初めての AC,fix 前に WA だった問題の AC
let MS_CACHE = { k: "", v: null };
function msDays() {
  const k = `${S.att.length}:${S.att.length ? S.att[S.att.length - 1][1] : 0}`;
  if (MS_CACHE.k === k) return MS_CACHE.v;
  const days = {}, acEver = new Set(), waEver = new Set();
  const att = S.att.slice().sort((a, b) => a[1] - b[1]);
  for (const [id, t, ok] of att) {
    const d = dateKey(t);
    if (d < MS_EPOCH) { if (ok) acEver.add(id); else waEver.add(id); continue; }
    const s = days[d] || (days[d] = { n: 0, ac: 0, word: 0, grammar: 0, reading: 0, rq: 0, spell: 0, fresh: 0, fix: 0 });
    const dom = msDom(id);
    s.n++;
    if (dom === "reading") s.rq++;
    if (ok) {
      s.ac++;
      if (["word", "grammar", "reading", "spell"].includes(dom)) s[dom]++;
      if (!acEver.has(id)) s.fresh++;
      if (waEver.has(id)) s.fix++;
      acEver.add(id); waEver.delete(id);
    } else waEver.add(id);
  }
  MS_CACHE = { k, v: days };
  return days;
}
const msDay = k => msDays()[k] || { n: 0, ac: 0, word: 0, grammar: 0, reading: 0, rq: 0, spell: 0, fresh: 0, fix: 0 };
const dayOfT = (list, k) => list.filter(x => dateKey(x.t) === k).length;
// 週の日付(月曜から7日)
const weekDays = wk => { const d = new Date(wk + "T12:00:00"); return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return dateKey(x.getTime()); }); };
function msWeek(wk) {
  const ds = weekDays(wk).filter(k => k >= MS_EPOCH), sum = { n: 0, ac: 0, word: 0, grammar: 0, reading: 0, rq: 0, spell: 0, fresh: 0, fix: 0 };
  ds.forEach(k => { const s = msDay(k); Object.keys(sum).forEach(x => { sum[x] += s[x]; }); });
  sum.days = ds.filter(k => (S.days[k] || 0) > 0).length;
  sum.daily = ds.filter(k => (S.daily || {})[k]).length;
  sum.contests = ds.reduce((a, k) => a + dayOfT(S.contests.filter(c => c.kind !== "weekly"), k), 0);
  sum.weekly = S.contests.some(c => c.kind === "weekly" && c.wk === wk) ? 1 : 0;
  sum.goalDays = ds.filter(k => (S.days[k] || 0) >= GOAL).length;
  return sum;
}

// [id, 難しさ(デイリーのみ), 名前, 進み具合 (s, k) => [今, 目標], コイン].go は「やる」ボタンの行き先(runAct.js/nav.js)
const MS_DAILY = [
  { id: "d_solve10", go: "menu", lv: 0, name: "10問解く", p: (s) => [s.n, 10], c: 10 },
  { id: "d_stamp", go: "play:.stampcard", lv: 0, name: "ログインスタンプを押す", p: (s, k) => [(S.stamps || {})[k] ? 1 : 0, 1], c: 10 },
  { id: "d_daily", go: "daily", lv: 0, name: "今日の問題を解き終える", p: (s, k) => [(S.daily || {})[k] ? 1 : 0, 1], c: 10 },
  { id: "d_word5", go: "auto:word", lv: 0, name: "単語を5問 AC", p: s => [s.word, 5], c: 10 },
  { id: "d_gram5", go: "auto:grammar", lv: 1, name: "文法を5問 AC", p: s => [s.grammar, 5], c: 15 },
  { id: "d_read", go: "auto:reading", lv: 1, name: "長文の設問を3問解く", p: s => [s.rq, 3], c: 15 },
  { id: "d_new5", go: "drill:new", lv: 1, name: "新しい問題を5問 AC", p: s => [s.fresh, 5], c: 15 },
  { id: "d_spell5", go: "spell", lv: 1, name: "つづり入力で5語 AC", p: s => [s.spell, 5], c: 15 },
  { id: "d_fix3", go: "drill:wa", lv: 1, name: "前に間違えた問題を3問 AC", p: s => [s.fix, 3], c: 15 },
  { id: "d_goal", go: "menu", lv: 2, name: `1日の目標(${GOAL} 問)を達成`, p: (s, k) => [Math.min(GOAL, S.days[k] || 0), GOAL], c: 25 },
  { id: "d_ac20", go: "menu", lv: 2, name: "20問 AC", p: s => [s.ac, 20], c: 25 },
  { id: "d_contest", go: "contest", lv: 2, name: "本番に1回挑戦", p: (s, k) => [dayOfT(S.contests, k), 1], c: 25 },
  { id: "d_speed", go: "modes:#md-speed", lv: 2, name: "早解きに1回挑戦", p: (s, k) => [dayOfT(S.speed || [], k), 1], c: 25 },
  { id: "d_fix8", go: "drill:wa", lv: 2, name: "前に間違えた問題を8問 AC", p: s => [s.fix, 8], c: 25 }
];
const MS_WEEKLY = [
  { id: "w_days5", go: "menu", name: "5日学習する", p: w => [w.days, 5], c: 50 },
  { id: "w_ac100", go: "menu", name: "100問 AC", p: w => [w.ac, 100], c: 50 },
  { id: "w_solve150", go: "menu", name: "150問解く", p: w => [w.n, 150], c: 50 },
  { id: "w_read15", go: "auto:reading", name: "長文の設問を15問解く", p: w => [w.rq, 15], c: 50 },
  { id: "w_contest3", go: "contest", name: "本番に3回挑戦", p: w => [w.contests, 3], c: 60 },
  { id: "w_weekly", go: "rank:.wkhero", name: "週間コンテストに参加", p: w => [w.weekly, 1], c: 40 },
  { id: "w_daily5", go: "daily", name: "今日の問題を5日解き終える", p: w => [w.daily, 5], c: 50 },
  { id: "w_new30", go: "drill:new", name: "新しい問題を30問 AC", p: w => [w.fresh, 30], c: 50 },
  { id: "w_fix15", go: "drill:wa", name: "前に間違えた問題を15問 AC", p: w => [w.fix, 15], c: 60 },
  { id: "w_gram30", go: "auto:grammar", name: "文法を30問 AC", p: w => [w.grammar, 30], c: 50 },
  { id: "w_word50", go: "auto:word", name: "単語を50問 AC", p: w => [w.word, 50], c: 50 },
  { id: "w_goal3", go: "menu", name: `1日の目標(${GOAL} 問)を3日達成`, p: w => [w.goalDays, 3], c: 60 }
];
const MS_LV = ["やさしい", "ふつう", "むずかしい"];
// その日・その週のミッション(全員同じ)
const dailyMissions = (k = dateKey(Date.now())) => [0, 1, 2].map(lv => pickBy("msd:" + k, MS_DAILY.filter(m => m.lv === lv), 1)[0]);
const weeklyMissions = (wk = weekKey()) => pickBy("msw:" + wk, MS_WEEKLY, 4);
function msState(m, x, k) { const [a, n] = m.p(x, k); return { m, now: Math.min(a, n), n, done: a >= n }; }
const dailyState = (k = dateKey(Date.now())) => dailyMissions(k).map(m => msState(m, msDay(k), k));
const weeklyState = (wk = weekKey()) => { const w = msWeek(wk); return weeklyMissions(wk).map(m => msState(m, w, wk)); };

// コイン(MS_EPOCH から.coinParts から呼ぶ)
function missionCoins(kind) {
  let n = 0, c = 0;
  if (kind === "daily") {
    Object.keys(msDays()).concat(Object.keys(S.days), Object.keys(S.stamps || {}), Object.keys(S.daily || {})).filter((k, i, a) => k >= MS_EPOCH && a.indexOf(k) === i).forEach(k => {
      const st = dailyState(k), d = st.filter(x => x.done);
      n += d.length; c += d.reduce((a, x) => a + x.m.c, 0);
      if (d.length === st.length) c += MS_ALL_D;
    });
  } else {
    const wks = new Set(Object.keys(S.days).filter(k => k >= MS_EPOCH).map(k => weekKey(new Date(k + "T12:00:00").getTime())));
    S.contests.forEach(x => { if (x.kind === "weekly" && x.wk) wks.add(x.wk); });
    wks.forEach(wk => {
      if (weekDays(wk)[6] < MS_EPOCH) return;
      const st = weeklyState(wk), d = st.filter(x => x.done);
      n += d.length; c += d.reduce((a, x) => a + x.m.c, 0);
      if (d.length === st.length) c += MS_ALL_W;
    });
  }
  return { n, c };
}
// 達成したら知らせる文を返す(1つにつき1回.この端末で見たものは S.prefs.msSeen).checkBadges が実績の通知と1枚にまとめて出す
const missionCheck = () => [dailyWeeklyText(), normalCheckText()].filter(Boolean).join("<br>");
function dailyWeeklyText() {
  const k = dateKey(Date.now()), wk = weekKey(), seen = S.prefs.msSeen || {};
  const fresh = [...dailyState(k).filter(x => x.done).map(x => [`${k}:${x.m.id}`, x.m]), ...weeklyState(wk).filter(x => x.done).map(x => [`${wk}:${x.m.id}`, x.m])].filter(([key]) => !seen[key]);
  if (!fresh.length) return "";
  const keep = Object.fromEntries(Object.entries(seen).filter(([key]) => key >= weekDays(weekKey(Date.now() - 14 * DAY))[0])); // 古い印は捨てる
  fresh.forEach(([key]) => { keep[key] = 1; });
  S.prefs.msSeen = keep; save();
  const allD = dailyState(k).every(x => x.done), allW = weeklyState(wk).every(x => x.done);
  return (`<b>ミッション達成!</b> ${fresh.map(([, m]) => esc(m.name)).join(" · ")}<br><span class="small">コイン +${fresh.reduce((a, [, m]) => a + m.c, 0)}${allD && fresh.some(([key]) => key.startsWith(k)) ? ` · デイリーを全部達成でさらに +${MS_ALL_D}` : ""}${allW && fresh.some(([key]) => key.startsWith(wk + ":")) ? ` · ウィークリーを全部達成でさらに +${MS_ALL_W} とガチャチケット1枚` : ""}</span>`);
}

/* ---------------- 表示 ---------------- */
// まだのミッションには「やる」(押すとそのモードへ.つづり入力のミッションならつづり入力が始まる)
const msGoHTML = (go, done) => (go && !done ? `<button class="btn sm msgo" data-act="${go}">やる</button>` : "");
const msRow = x => `<li class="msrow${x.done ? " done" : ""}"><span class="msck" aria-hidden="true">${x.done ? "✓" : ""}</span><span class="msb"><b>${esc(x.m.name)}</b><span class="pbar"><span style="width:${(100 * x.now / x.n).toFixed(0)}%"></span></span></span><span class="msn small">${x.now}/${x.n}</span><span class="msc small">${COIN_SVG}${x.m.c}</span>${msGoHTML(x.m.go, x.done)}</li>`;
// ホームの「今日」に出すカード
function missionHomeHTML() {
  const d = dailyState(), w = weeklyState(), dn = d.filter(x => x.done).length, wn = w.filter(x => x.done).length;
  return `<div class="mscard"><div class="msh"><b>🎯 デイリーミッション</b><span class="small muted">${dn}/${d.length} 達成${dn === d.length ? ` · おまけ +${MS_ALL_D} 済み` : ` · 全部で +${MS_ALL_D}`}</span></div>
    <ul class="mslist">${d.map(msRow).join("")}</ul>
    <button class="msweek" data-go="missions"><span>📆 ウィークリー <b>${wn}/${w.length}</b> 達成 · あと ${weekLeft(Date.now())} 日</span><span class="small">すべて見る →</span></button></div>`;
}
function renderMissions() {
  const k = dateKey(Date.now()), d = dailyState(k), w = weeklyState(), dn = d.filter(x => x.done).length, wn = w.filter(x => x.done).length, nr = normalRewards();
  const past = Array.from({ length: 7 }, (_, i) => dateKey(Date.now() - (i + 1) * DAY)).filter(x => x >= MS_EPOCH);
  const tomorrow = new Date(); tomorrow.setHours(24, 0, 0, 0);
  const hrs = Math.max(0, Math.ceil((tomorrow - Date.now()) / 3600000));
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">毎日やること</div><b class="dtitle">ミッション</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <section class="rsec"><h2 class="msh2">デイリーミッション <span class="small muted">${dn}/${d.length} · あと約 ${hrs} 時間で入れ替わり</span></h2>
      <p class="small muted rnote">毎日3つ(やさしい・ふつう・むずかしい).全員同じです.全部達成するとおまけでコイン +${MS_ALL_D}.</p>
      <ul class="mslist">${d.map(x => msRow(x).replace("<b>", `<span class="mslv lv${x.m.lv}">${MS_LV[x.m.lv]}</span><b>`)).join("")}</ul></section>
    <section class="rsec"><h2 class="msh2">ウィークリーミッション <span class="small muted">${wn}/${w.length} · あと ${weekLeft(Date.now())} 日</span></h2>
      <p class="small muted rnote">月曜日に入れ替わります.全部達成するとおまけでコイン +${MS_ALL_W} とガチャチケット1枚.</p>
      <ul class="mslist">${w.map(msRow).join("")}</ul></section>
    <section class="rsec"><h2 class="msh2">通常ミッション <span class="small muted">${nr.n} 段階達成 · ガチャチケット <b>${tickets()}</b> 枚</span></h2>
      <p class="small muted rnote">これまでの合計で少しずつ進む目標です(入れ替わりません).段階ごとにコイン,2段ごとにガチャチケットが1枚もらえます.チケットはガチャで1回に1枚使えます.</p>
      ${normalHTML()}<div class="row" style="margin-top:8px"><button class="btn ghost sm" data-go="gacha">🎫 チケットでガチャを引く</button></div></section>
    ${past.length ? `<section class="rsec"><h2>これまでのデイリー</h2><div class="mspast">${past.map(p => { const s = dailyState(p), n = s.filter(x => x.done).length; return `<div class="mspd${n === s.length ? " all" : ""}"><span class="small">${p.slice(5).replace("-", "/")}</span><b>${n}/${s.length}</b></div>`; }).join("")}</div></section>` : ""}
    <p class="small muted">ミッションの進み具合は解いた記録から数えます.コインは達成するとすぐに入ります(受け取る操作はいりません).</p>`;
  bindGo();
}

/* ---------------- 通常ミッション(段階つき.これまでの合計で達成する) ----------------
 *   実績とは別の,名前の付かない地道な目標(「単語を合計100語 AC」など).段階ごとにコイン,偶数段にはガチャチケットも付く.
 *   値は記録から数え,減らない数(一度でも AC した数など)だけを使う(ごほうびのコインが後で減らないように).
 *   badgeCtx は coinsEarned を呼ぶので,ここでは使わない(コインの計算から呼ばれて循環するため). */
const everAC = id => ((S.res[id] || {}).ac || 0) > 0;
let NM_CACHE = { k: "", v: null };
function nmValues() {
  const k = `${S.att.length}:${Object.keys(S.res).length}:${Object.keys(S.uses || {}).length}:${Object.keys(S.days).length}:${S.contests.length}:${Object.keys(S.stamps || {}).length}:${Object.keys(S.daily || {}).length}:${(S.speed || []).length}`;
  if (NM_CACHE.k === k) return NM_CACHE.v;
  const rq = READING.flatMap(p => p.qs);
  let fix = 0; const wa = new Set();
  for (const [id, , ok] of S.att.slice().sort((a, b) => a[1] - b[1])) { if (!ok) wa.add(id); else if (wa.has(id)) { fix++; wa.delete(id); } }
  const v = {
    word: WORDS.filter(w => everAC(w.id)).length,
    gram: GRAM.filter(q => everAC(q.id)).length,
    read: rq.filter(q => everAC(q.id)).length,
    solved: S.att.length,
    days: Object.keys(S.days).filter(d => S.days[d] > 0).length,
    daily: Object.keys(S.daily || {}).length,
    contests: S.contests.length,
    weekly: S.contests.filter(c => c.kind === "weekly").length,
    speed: (S.speed || []).length,
    spell: WORDS.filter(w => everAC("sp_" + w.id)).length,
    root: typeof ROOTQ !== "undefined" ? ROOTQ.filter(x => everAC(x.id)).length : 0,
    usage: typeof USAGE_Q !== "undefined" ? USAGE_Q.filter(x => everAC(x.id)).length : 0,
    thm: Object.keys(THM).filter(t => GRAM.filter(q => q.t === t).every(q => everAC(q.id))).length,
    green: [...WORDS, ...GRAM, ...rq].filter(q => (q.d0 || q.d) >= 800 && everAC(q.id)).length,
    blue: [...WORDS, ...GRAM, ...rq].filter(q => (q.d0 || q.d) >= 1600 && everAC(q.id)).length,
    fix,
    msAll: Object.keys(msDays()).filter(d => dailyState(d).every(x => x.done)).length,
    treats: typeof treatsEaten === "function" ? treatsEaten().length : 0,
    gacha: typeof gachaPulls === "function" ? gachaPulls().length : 0,
    stamps: Object.keys(S.stamps || {}).length
  };
  NM_CACHE = { k, v };
  return v;
}
// [id, 名前(目標の数を入れる), 値, 段階]
// 通常ミッションの「やる」の行き先(runAct)
const NM_GO = { word: "auto:word", gram: "auto:grammar", read: "auto:reading", solved: "menu", days: "menu", daily: "daily", contests: "contest", weekly: "rank:.wkhero", speed: "modes:#md-speed", spell: "spell", root: "root", usage: "usage", thm: "thm", green: "rand:800", blue: "rand:1600", fix: "drill:wa", treats: "care", gacha: "gacha", stamps: "play:.stampcard" };
const NORMAL_MISSIONS = [
  ["word", n => `単語を合計 ${n} 語 AC`, "word", [20, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000]],
  ["gram", n => `文法を合計 ${n} 問 AC`, "gram", [20, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000]],
  ["read", n => `長文の設問を合計 ${n} 問 AC`, "read", [10, 30, 60, 100, 150, 200, 300, 400, 500, 600]],
  ["solved", n => `合計 ${n} 問解く`, "solved", [100, 300, 500, 1000, 2000, 3000, 5000, 7500, 10000]],
  ["days", n => `学習した日が ${n} 日`, "days", [3, 7, 14, 30, 50, 100, 150, 200, 300, 365]],
  ["daily", n => `今日の問題を ${n} 日解き終える`, "daily", [1, 5, 10, 20, 30, 50, 100]],
  ["contests", n => `本番に合計 ${n} 回挑戦`, "contests", [1, 3, 5, 10, 20, 30, 50]],
  ["weekly", n => `週間コンテストに ${n} 回参加`, "weekly", [1, 3, 5, 10, 20]],
  ["speed", n => `早解きに ${n} 回挑戦`, "speed", [1, 5, 10, 25, 50]],
  ["spell", n => `つづり入力で ${n} 語 AC`, "spell", [10, 30, 50, 100, 200, 300]],
  ["root", n => `語根・接辞の問題を ${n} 問 AC`, "root", [10, 30, 60, 100, 200]],
  ["usage", n => `語法の問題を ${n} 問 AC`, "usage", [10, 30, 60, 100, 200]],
  ["thm", n => `定理を ${n} 個,全問 AC にする`, "thm", [1, 3, 5, 10, 20, 30, 50, 78]],
  ["green", n => `緑色(難易度 800)以上の問題を ${n} 問 AC`, "green", [10, 50, 100, 300, 500, 1000, 2000]],
  ["blue", n => `青色(難易度 1600)以上の問題を ${n} 問 AC`, "blue", [5, 20, 50, 100, 300, 500]],
  ["fix", n => `前に間違えた問題を合計 ${n} 回 AC`, "fix", [5, 20, 50, 100, 200, 500, 1000]],
  ["msAll", n => `デイリーミッションを全部達成した日が ${n} 日`, "msAll", [1, 3, 7, 14, 30, 60]],
  ["treats", n => `相棒におやつを ${n} 回あげる`, "treats", [1, 5, 10, 30, 50, 100]],
  ["gacha", n => `ガチャを合計 ${n} 回引く`, "gacha", [1, 10, 30, 50, 100, 200]],
  ["stamps", n => `ログインスタンプを ${n} 個押す`, "stamps", [3, 7, 14, 30, 60, 100, 200]]
];
// 段階 i(0 から)のごほうび:コインは 10, 20, … (100 まで).2段ごとにガチャチケット1枚
const nmReward = i => ({ c: Math.min(100, 10 * (i + 1)), t: i % 2 === 1 ? 1 : 0 });
function normalState() {
  const v = nmValues();
  return NORMAL_MISSIONS.map(([id, name, key, steps]) => {
    const now = v[key], done = steps.filter(n => now >= n).length, next = steps[done];
    return { id, now, done, all: steps.length, next, name: next != null ? name(next) : name(steps[steps.length - 1]), prev: done ? steps[done - 1] : 0, reward: next != null ? nmReward(done) : null };
  });
}
// 通常ミッションのごほうびの合計(coinParts とガチャチケットで使う)
function normalRewards() {
  let n = 0, c = 0, t = 0;
  normalState().forEach(s => { for (let i = 0; i < s.done; i++) { const r = nmReward(i); n++; c += r.c; t += r.t; } });
  return { n, c, t };
}
// 達成した段階のお知らせ(missionCheck から.この端末で見た段階は S.prefs.nmSeen)
function normalCheckText() {
  const seen = S.prefs.nmSeen || {}, got = [];
  let c = 0, t = 0;
  normalState().forEach(s => {
    const was = seen[s.id] || 0;
    if (s.done > was) {
      for (let i = was; i < s.done; i++) { const r = nmReward(i); c += r.c; t += r.t; }
      got.push(s.id);
    }
  });
  if (!got.length) return "";
  S.prefs.nmSeen = Object.fromEntries(normalState().map(s => [s.id, s.done])); save();
  return `<b>通常ミッションを ${got.length === 1 ? "達成" : `${got.length} 件達成`}</b><br><span class="small">コイン +${c}${t ? ` · ガチャチケット +${t}` : ""}</span>`;
}

/* ---------------- ガチャチケット ----------------
 *   もらう:通常ミッション(2段ごと),ウィークリーミッションを全部達成した週,ログインスタンプのカードを1枚うめたとき.
 *   使う:ガチャ1回に1枚(10連は10枚).記録は "gacha2:ガチャの回:T:品物の id"(払った枚数の代わりに T.コインは0枚).
 *   どちらも記録から数えるので保存しない. */
// コインと同じく,同じ処理の中で記録が変わっていなければ使い回す(coinSig は js/theme.js)
let ticketMemo = null;
function ticketParts() {
  const sig = coinSig();
  if (ticketMemo && ticketMemo.sig === sig && ticketMemo.s === S) return ticketMemo.v;
  const v = ticketPartsNow();
  ticketMemo = { sig, s: S, v };
  queueMicrotask(() => { ticketMemo = null; });
  return v;
}
function ticketPartsNow() {
  const wk = new Set(Object.keys(msDays()).map(k => weekKey(new Date(k + "T12:00:00").getTime())));
  const weeks = [...wk].filter(w => weekDays(w)[6] >= MS_EPOCH && weeklyState(w).every(x => x.done)).length;
  return [
    { name: "通常ミッション", n: normalRewards().t },
    { name: "ウィークリーミッションを全部達成した週", n: weeks },
    { name: "ログインスタンプのカードを1枚うめた", n: Math.floor(Object.keys(S.stamps || {}).length / STAMP_CARD) },
    { name: "イベントのログインボーナス", n: typeof evLoginTotals === "function" ? evLoginTotals().t : 0 },
    { name: "フェスのごほうび", n: typeof evTickets === "function" ? evTickets() : 0 },
    { name: "カムバックボーナス", n: comebackTickets() },
    { name: "ボス戦(勝つたびに1枚.Lv.5 からは2枚)", n: typeof bossTickets === "function" ? bossTickets() : 0 },
    { name: "月のパス", n: typeof passTotals === "function" ? passTotals().t : 0 },
    { name: "はじめてガイド", n: typeof tutTickets === "function" ? tutTickets().n : 0 },
    { name: "単語カード図鑑", n: typeof zukanTickets === "function" ? zukanTickets().cards : 0 },
    { name: "アイテム図鑑", n: typeof zukanTickets === "function" ? zukanTickets().items : 0 },
    { name: "相棒のおつかい", n: typeof errandTotals === "function" ? errandTotals().t : 0 },
    { name: "すごろく", n: typeof sgTotals === "function" ? sgTotals().t : 0 },
    { name: "月のビンゴ", n: typeof bgTotals === "function" ? bgTotals().t : 0 }
  ];
}
const ticketsEarned = () => ticketParts().reduce((a, x) => a + x.n, 0);
const ticketsUsed = () => (typeof gachaPulls === "function" ? gachaPulls().filter(p => p.ticket).length : 0);
const tickets = () => Math.max(0, (typeof giftHave === "function" ? giftHave().t : ticketsEarned()) - ticketsUsed());

function normalHTML() {
  const st = normalState().sort((a, b) => (a.next == null) - (b.next == null) || (b.now - b.prev) / ((b.next || 1) - b.prev) - (a.now - a.prev) / ((a.next || 1) - a.prev));
  return `<ul class="mslist nmlist">${st.map(s => {
    const fin = s.next == null, pct = fin ? 100 : Math.max(0, Math.min(100, 100 * (s.now - s.prev) / (s.next - s.prev)));
    return `<li class="msrow${fin ? " done" : ""}"><span class="msck" aria-hidden="true">${fin ? "✓" : ""}</span><span class="msb"><b>${esc(s.name)}</b><span class="pbar"><span style="width:${pct.toFixed(0)}%"></span></span><span class="small muted">段階 ${s.done}/${s.all}</span></span><span class="msn small">${fin ? "完了" : `${s.now}/${s.next}`}</span><span class="msc small">${fin ? "" : `${COIN_SVG}${s.reward.c}${s.reward.t ? " 🎫1" : ""}`}</span>${msGoHTML(NM_GO[s.id], fin)}</li>`;
  }).join("")}</ul>`;
}
