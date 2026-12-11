"use strict";
/* 英語ジャッジ:週間コンテストとランキング(画面 rank)
 *   週間コンテスト:週(月曜〜日曜)ごとに全員が同じ問題(単語4・文法4・長文1題,12分)を解く.1週に1回だけ.
 *     問題は週の日付から決まる(rendezvous hashing.今日の問題と同じ選び方.難易度は作った人の見積もり d0 で選ぶ).
 *     本番の記録 S.contests に kind "weekly" で残す(wk = 週,sec = かかった秒).レートは動かさない(perf.weekly だけ.
 *     同じ問題を練習ですでに解いた人もいて,出来がレートに合わないため).順位は AC 数の多い順,同じなら速い順.
 *   ランキング:ニックネーム(S.profile { nick, on, t }.同期する)を付けて「出す」にした人だけが載る.ログインしている人だけが見られる.
 *     週間コンテストの結果は Firestore の weekly/{週}/e/{uid},レートは ranks/{uid}.送るのは同期のあと(App.social).
 *     送った内容はこの端末の localStorage(SOCIAL_KEY)に覚え,変わったときだけ送る.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

CONTESTS.weekly = { name: "週間コンテスト", word: 4, grammar: 4, reading: 1, sec: 720, desc: "毎週,全員が同じ問題.単語4問・文法4問・長文1題.12分.1週に1回", weekly: true };
const NICK_MAX = 12;
const SOCIAL_KEY = "eigo-judge-social";

/* ---------------- 週間コンテストの問題 ---------------- */
function weeklySet(wk = weekKey()) {
  let slot = 0;
  const one = (list, used) => { const tag = `eigo-judge:weekly:${wk}:${slot++}:`; let best = null, bv = 2; for (const q of list) { if (used.has(q.id)) continue; const v = seeded(tag + q.id)(); if (v < bv) { bv = v; best = q; } } used.add(best.id); return best; };
  const band = (list, lo, hi) => { const b = list.filter(q => q.d0 >= lo && q.d0 < hi); return b.length ? b : list; };
  const BANDS = [[400, 800], [800, 1100], [1100, 1500], [1500, 2200]];
  const used = new Set();
  const words = BANDS.map(([lo, hi]) => one(band(WORDS.filter(toeicOK), lo, hi), used));
  const grams = BANDS.map(([lo, hi]) => one(band(GRAM, lo, hi), used));
  const pass = READING.filter(p => toeicOK(p) && !p.part6 && p.qs.length === 3 && avg(p.qs.map(q => q.d0)) >= 900 && avg(p.qs.map(q => q.d0)) < 1500);
  const p = one(pass.length ? pass : READING, used);
  return [...words.map(q => ({ dom: "word", q })), ...grams.map(q => ({ dom: "grammar", q })), ...p.qs.map(q => ({ dom: "reading", q, p }))];
}
const weeklyRec = (wk = weekKey()) => S.contests.find(c => c.kind === "weekly" && c.wk === wk) || null;
const weekRange = wk => { const a = new Date(wk + "T12:00:00"); return `${a.getMonth() + 1}/${a.getDate()}〜${fmtDate(a.getTime() + 6 * DAY)}`; };
const prevWeek = wk => weekKey(new Date(wk + "T12:00:00").getTime() - 7 * DAY);
function startWeekly() {
  const wk = weekKey();
  if (weeklyRec(wk)) { toast("今週の週間コンテストは参加済みです.順位表を見てみましょう."); go("rank"); return; }
  const items = weeklySet(wk);
  cState = { kind: "weekly", wk, items, sts: items.map(it => newSt(it, true)), i: 0, end: Date.now() + CONTESTS.weekly.sec * 1000, done: false, confirming: false };
  stopTimer(); timerId = setInterval(contestTick, 1000);
  persistContest();
  renderContest();
}
// 本番の結果に付け足す(js/contest.js の finishContest から呼ぶ)
function weeklyFinish(c) {
  c.wk = cState.wk || weekKey(c.t);
  c.sec = Math.max(0, Math.min(CONTESTS.weekly.sec, Math.round((c.t - (cState.end - CONTESTS.weekly.sec * 1000)) / 1000)));
  setTimeout(() => socialPush(), 0);
  setTimeout(() => toast(`🎲 すごろくのサイコロ +${SG_WEEK}`), 600);
}
function weeklyResultHTML(c) {
  const ac = c.items.filter(x => x.ok).length;
  return `<div class="wkres"><div class="lab">週間コンテスト(${weekRange(c.wk)})</div>
    <div class="wkscore"><b>${ac}</b><span class="small muted">/ ${c.items.length} 問</span><span class="small">${fmtSec(c.sec)}</span><span class="small">パフォーマンス ${rateSpan(c.perf.weekly)}</span></div>
    <p class="small muted">週間コンテストではレートは動きません.順位は AC 数の多い順,同じなら速い順です.${profileOn() && !(window.Sync && Sync.state().user) ? "ログインすると順位表に載ります." : ""}</p>
    <button class="btn" data-go="rank">順位表を見る →</button></div>`;
}

/* ---------------- ニックネームと送る中身 ---------------- */
const profileOn = () => !!(S.profile && S.profile.on && S.profile.nick);
const cleanNick = s => String(s || "").replace(/[\u0000-\u001F\u007F<>]/g, "").trim().slice(0, NICK_MAX);
function setProfile(nick, on) {
  S.profile = { nick: cleanNick(nick), on: on ? 1 : 0, t: Date.now() };
  save();
  if (!on && window.Sync && Sync.state().user) {
    Sync.rankDelete().catch(() => {});
    Sync.weeklyDelete(weekKey()).catch(() => {});
    memoSocial({ rank: null, wk: {} });
  }
  socialPush();
}
const memo = () => { try { return JSON.parse(localStorage.getItem(SOCIAL_KEY) || "{}"); } catch (e) { return {}; } };
const memoSocial = o => { try { localStorage.setItem(SOCIAL_KEY, JSON.stringify(Object.assign(memo(), o))); } catch (e) { /* noop */ } };
const rankDoc = () => ({ nick: S.profile.nick, all: ratingOf("all"), word: ratingOf("word"), grammar: ratingOf("grammar"), reading: ratingOf("reading"), n: S.contests.filter(c => c.kind !== "weekly").length });
// 同期のあと(と,週間コンテストを終えたとき)に呼ぶ.ランキングに出す設定の人だけ,変わった分を送る
let socialBusy = false;
async function socialPush() {
  if (socialBusy || !profileOn() || !window.Sync || !Sync.state().user) return;
  socialBusy = true;
  try {
    const m = memo(), uid = Sync.uid(), sentWk = (m.wk && m.uid === uid) ? m.wk : {};
    const wk = weekKey(), c = weeklyRec(wk);
    if (c && !sentWk[wk]) {
      // r:問題ごとの正誤("1" が AC.問題の並びは weeklySet と同じ).問題ごとの正答率に使う
      const e = { nick: S.profile.nick, ac: c.items.filter(x => x.ok).length, n: c.items.length, sec: c.sec | 0, perf: c.perf.weekly | 0, t: c.t, r: c.items.map(x => (x.ok ? 1 : 0)).join("") };
      await Sync.weeklySubmit(wk, e).catch(err => { if (!/permission/i.test(String(err && (err.code || err.message)))) throw err; }); // 送り済み(直せない)なら送らない
      memoSocial({ uid, wk: { [wk]: 1 } });
    }
    const d = rankDoc(), key = JSON.stringify(d);
    if ((m.uid !== uid || m.rank !== key) && (d.all != null || d.word != null || d.grammar != null || d.reading != null)) {
      await Sync.rankSubmit(Object.assign({}, d, { updatedAt: Date.now() }));
      memoSocial({ uid, rank: key });
    }
  } catch (e) { /* 規則がまだ公開されていないときなど.順位表に載らないだけ */ }
  socialBusy = false;
}
window.App.social = () => socialPush();

/* ---------------- 問題ごとの正答率(参加者の結果の r から) ---------------- */
function weeklyRates(list) {
  const out = [];
  (list || []).forEach(e => { if (typeof e.r !== "string") return; [...e.r].forEach((v, i) => { const o = out[i] || (out[i] = { ac: 0, n: 0 }); o.n++; if (v === "1") o.ac++; }); });
  return out;
}
const rateText = o => (o && o.n ? `参加者の ${Math.round(100 * o.ac / o.n)}% が AC(${o.ac}/${o.n} 人)` : "");
function weeklyProblemsHTML(wk, list) {
  const rates = weeklyRates(list), set = weeklySet(wk), mine = weeklyRec(wk);
  if (!rates.length) return "";
  return `<h3>問題ごとの正答率</h3><div class="wkprob">${set.map((it, i) => {
    const o = rates[i], pct = o && o.n ? Math.round(100 * o.ac / o.n) : 0, my = mine && mine.items[i];
    const label = it.dom === "word" ? `<span class="en">${esc(it.q.w)}</span>` : it.dom === "grammar" ? `文法 ${i - 3}` : `長文 (${it.p.qs.indexOf(it.q) + 1})`;
    return `<div class="wkp"><span class="wkn">${i + 1}</span><span class="wkl">${DOMAINS[it.dom]} · ${label}</span>${my ? `<span class="verdict ${my.ok ? "ac" : "wa"} xs">${my.ok ? "AC" : "WA"}</span>` : ""}<span class="wkbar"><span style="width:${pct}%"></span></span><span class="small">${o && o.n ? `${pct}%` : "-"}</span></div>`;
  }).join("")}</div><p class="small muted">${mine ? "自分の解説は「問題と解説を見る」から読めます." : "参加すると,問題と解説を見られます."}正答率は,問題ごとの結果を送った人の分だけで数えます.</p>`;
}
// 過去の本番(週間コンテスト)の解説に,参加者の正答率を書き足す(js/contest.js の renderPastContest から呼ぶ)
async function weeklyPastRates(c) {
  if (c.kind !== "weekly" || !window.Sync || !Sync.state().user) return;
  try {
    const rates = weeklyRates(await Sync.weeklyList(c.wk));
    if (view !== "pastc") return;
    document.querySelectorAll(".pastq > summary").forEach((s, i) => { const t = rateText(rates[i]); if (t && !s.querySelector(".wkrate")) s.insertAdjacentHTML("beforeend", ` <span class="small muted wkrate">${t}</span>`); });
  } catch (e) { /* 読めなくても解説は見られる */ }
}

/* ---------------- 画面:ランキング ---------------- */
let rankTab = "week", rankData = { k: "", list: null, err: "" };
const RANK_TABS = { week: "今週", last: "先週", rate: "レート" };
async function loadRank() {
  const k = rankTab === "rate" ? "rate" : rankTab === "week" ? weekKey() : prevWeek(weekKey());
  rankData = { k, list: null, err: "" };
  try {
    const list = rankTab === "rate" ? await Sync.rankList() : await Sync.weeklyList(k);
    if (rankData.k === k) rankData.list = list || [];
  } catch (e) { if (rankData.k === k) rankData.err = "読み込めませんでした.通信できる所でもう一度開いてください."; }
  if (view === "rank") renderRank();
}
function weeklyTable(list) {
  const rows = list.slice().sort((a, b) => b.ac - a.ac || a.sec - b.sec || a.t - b.t);
  let rank = 0, prev = null;
  return `<table class="rtable rktable"><thead><tr><th>順位</th><th>名前</th><th>AC</th><th>時間</th><th>perf</th></tr></thead><tbody>${rows.map((r, i) => {
    if (!prev || prev.ac !== r.ac || prev.sec !== r.sec) rank = i + 1; prev = r;
    return `<tr${r.me ? ' class="me"' : ""}><td>${rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : rank}</td><td class="rkn">${esc(r.nick)}${r.me ? " <span class=\"small muted\">(自分)</span>" : ""}</td><td><b>${r.ac}</b><span class="small muted">/${r.n}</span></td><td>${fmtSec(r.sec)}</td><td>${rateSpan(r.perf)}</td></tr>`;
  }).join("")}</tbody></table>`;
}
function rateTable(list) {
  const rows = list.filter(r => r.all != null || r.word != null || r.grammar != null || r.reading != null).sort((a, b) => (b.all || 0) - (a.all || 0) || Math.max(b.word || 0, b.grammar || 0, b.reading || 0) - Math.max(a.word || 0, a.grammar || 0, a.reading || 0));
  return `<table class="rtable rktable"><thead><tr><th></th><th>名前</th><th>総合</th><th>単語</th><th>文法</th><th>長文</th></tr></thead><tbody>${rows.map((r, i) => `<tr${r.me ? ' class="me"' : ""}><td>${i + 1}</td><td class="rkn">${esc(r.nick)}</td>${["all", "word", "grammar", "reading"].map(k => `<td>${rateSpan(r[k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
function renderRank() {
  const m = $("#main"), z = window.Sync ? Sync.state() : {}, user = !!z.user, wk = weekKey(), mine = weeklyRec(wk);
  const pf = S.profile || { nick: "", on: 0 };
  const k = rankTab === "rate" ? "rate" : rankTab === "week" ? wk : prevWeek(wk);
  if (user && rankData.k !== k) setTimeout(loadRank, 0);
  const selfRow = () => { const c = weeklyRec(k); return c ? [{ me: true, nick: pf.nick || "自分", ac: c.items.filter(x => x.ok).length, n: c.items.length, sec: c.sec | 0, perf: c.perf.weekly }] : []; };
  let body;
  if (!user) body = `<p class="small muted">順位表を見るにはログインが必要です(記録の「データ」から).ログインしなくても週間コンテストは解けます.</p>${rankTab !== "rate" && selfRow().length ? weeklyTable(selfRow()) : ""}`;
  else if (rankData.err) body = `<p class="small down">${rankData.err}</p>`;
  else if (!rankData.list || rankData.k !== k) body = `<p class="small muted">読み込んでいます…</p>`;
  else if (!rankData.list.length) body = `<p class="small muted">${rankTab === "rate" ? "まだだれも載っていません." : "この週の参加者はまだいません."}</p>`;
  else body = rankTab === "rate" ? rateTable(rankData.list) : weeklyTable(rankData.list) + weeklyProblemsHTML(k, rankData.list);
  m.innerHTML = `<div class="shophead"><div><div class="lab">週間コンテスト · ${weekRange(wk)}</div><b class="dtitle">ランキング</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <div class="wkhero">${mine ? `<p>今週は <b>${mine.items.filter(x => x.ok).length} / ${mine.items.length} 問</b>(${fmtSec(mine.sec)})で参加済みです.来週の月曜に新しい問題が出ます.</p><button class="btn ghost sm" data-pastc="${mine.t}">問題と解説を見る →</button>`
      : `<p>今週の問題はまだ解いていません.全員が同じ問題を12分で解きます(1週に1回).</p><button class="btn grow" id="wk-go">今週の週間コンテストに参加する</button>`}</div>
    <div class="seg rtabs" role="tablist">${Object.entries(RANK_TABS).map(([t, v]) => `<button role="tab" data-rk="${t}" aria-pressed="${rankTab === t}" aria-selected="${rankTab === t}">${v}</button>`).join("")}</div>
    <div class="rkbody">${body}</div>
    <section class="rsec" id="nick"><h2>ランキングに出る名前</h2>
      <p class="small muted">ランキングには,ここで付けたニックネームと成績だけが出ます(メールアドレスや本名は出ません).見られるのはログインしている人だけです.</p>
      <div class="row"><input id="nick-in" class="search" maxlength="${NICK_MAX}" placeholder="ニックネーム(${NICK_MAX}字まで)" value="${esc(pf.nick || "")}" aria-label="ニックネーム"></div>
      <label class="small"><input type="checkbox" id="nick-on"${pf.on ? " checked" : ""}> ランキングに出す</label>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="nick-save">保存</button>${pf.on ? `<span class="small up">ランキングに出しています</span>` : `<span class="small muted">今は出していません</span>`}</div>
      <p class="small muted">「出す」を外すと,サーバーのレートと今週の結果を消します.</p></section>`;
  $$("[data-rk]").forEach(b => b.onclick = () => { rankTab = b.dataset.rk; renderRank(); });
  const g = $("#wk-go"); if (g) g.onclick = () => { go("contest"); startWeekly(); };
  $("#nick-save").onclick = () => {
    const nick = cleanNick($("#nick-in").value), on = $("#nick-on").checked;
    if (on && !nick) { toast("ニックネームを入れてください."); return; }
    setProfile(nick, on); rankData.k = "";
    toast(on ? (user ? "ランキングに出しました." : "保存しました.ログインするとランキングに載ります.") : "ランキングに出さないようにしました.");
    renderRank();
  };
  bindGo();
}
// ホームの「今週の週間コンテスト」
function weeklyTileHTML() {
  const c = weeklyRec();
  return `<button class="tile${c ? "" : " main"}" data-go="rank"><b><span class="ticon" aria-hidden="true">🏁</span>週間コンテスト</b><span>${c ? `今週 ${c.items.filter(x => x.ok).length}/${c.items.length} 問で参加済み · 順位表` : `今週の問題(${weekRange(weekKey())})· 未参加`}</span></button>`;
}
