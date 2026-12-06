"use strict";
/* 英語ジャッジ:ホームと更新履歴
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- ホーム ---------------- */
function ratingCells() {
  return Object.keys(DOMAINS).map(k => {
    const r = ratingOf(k);
    return `<div class="rt" style="${rc(r || 0)}"><div class="lab">${DOMAINS[k]}</div><div class="val">${r == null ? "-" : r}</div>
      <div class="sub">${r == null ? "本番未参加" : `${tierOf(r).name}色 · ${tierOf(r).title}`}</div></div>`;
  }).join("");
}
function heroHTML() {
  const r = ratingOf("all");
  if (r == null) return `<button class="hero0" data-go="contest"><b>総合レートはまだありません</b><span class="small muted">本番を1回解くと,レートと推定 TOEIC スコアがつきます →</span></button>`;
  const t = tierOf(r), next = TIERS.find(x => x.min > r);
  const pct = next ? Math.round(100 * (r - t.min) / (next.min - t.min)) : 100;
  return `<div class="hero" style="${rc(r)}">
    <div class="lab">総合レート · <b style="color:var(--rc)">${t.name}色 ${t.title}</b></div>
    <div class="big">${r}</div>
    ${next ? `<div class="nextbar"><span style="width:${pct}%"></span></div><div class="small muted">${next.name}色まであと ${next.min - r}</div>` : ""}
  </div>`;
}
// 推定 TOEIC スコア(総合のパフォーマンスから.参加回数が少ないうちは幅が広い)
// 実際の TOEIC の点数(S.scores)が記録されていれば,その時点の推定との差の平均で補正する(新しいものほど重く)
const allPerfs = until => S.contests.filter(c => c.perf.all != null && (until == null || c.t <= until)).map(c => c.perf.all);
function toeicOffset() {
  let num = 0, den = 0;
  (S.scores || []).slice().sort((a, b) => a.t - b.t).reverse().forEach((x, i) => {
    const e = Rating.toeicEstimate(allPerfs(x.t + DAY));
    if (!e) return;
    const w = Math.pow(0.7, i);
    num += (x.score - e.score) * w; den += w;
  });
  return den ? Math.max(-250, Math.min(250, Math.round(num / den / 5) * 5)) : 0;
}
function toeicEst() {
  const e = Rating.toeicEstimate(allPerfs());
  if (!e) return null;
  const off = toeicOffset(), cl = v => Math.max(10, Math.min(990, v + off));
  return { score: cl(e.score), lo: cl(e.lo), hi: cl(e.hi), off, raw: e.score };
}
function toeicHTML() {
  const e = toeicEst(), goalPos = (100 * toeicGoal() / 990).toFixed(1);
  if (!e) return `<div class="toeic"><div class="lab">推定 TOEIC スコア</div><div class="tv muted">-</div><div class="small muted">本番を1回解くと表示されます.</div></div>`;
  return `<div class="toeic">
    <div class="lab">推定 TOEIC スコア(目安)</div>
    <div class="tv">約 <b>${e.score}</b> 点 <span class="small muted">${e.lo}〜${e.hi} 点の範囲</span></div>
    <div class="tbar" role="img" aria-label="推定 ${e.score} 点.目標 ${toeicGoal()} 点"><span class="range" style="left:${(100 * e.lo / 990).toFixed(1)}%;width:${(100 * (e.hi - e.lo) / 990).toFixed(1)}%"></span><span class="now" style="left:${(100 * e.score / 990).toFixed(1)}%"></span><span class="goal" style="left:${goalPos}%"></span></div>
    <div class="tscale"><span>10</span><span style="left:${goalPos}%">目標 ${toeicGoal()}</span><span>990</span></div>
    <div class="small muted">${e.score >= toeicGoal() ? `目標の ${toeicGoal()} 点に届く出来です.` : `目標の ${toeicGoal()} 点まで,あと約 ${toeicGoal() - e.score} 点.`}総合の本番 ${allPerfs().length} 回の出来からの換算です.${e.off ? `実際の点数の記録で ${e.off > 0 ? "+" : ""}${e.off} 点補正しています(補正前 ${e.raw} 点).` : "リスニングは測っていないので,「記録」画面で実際の点数を入れると補正されます."}</div>
  </div>`;
}
// ホームは目的ごとの区切り(HOME_SECS)に分け,上の目次から飛べるようにする.どこに何があるかは「すべての機能」(js/features.js)
const HOME_SECS = [["hs-today", "今日"], ["hs-learn", "学ぶ"], ["hs-weak", "苦手をなくす"], ["hs-test", "力を試す"], ["hs-score", "成績"], ["hs-fun", "楽しむ"]];
const homeSec = (id, icon, title, note, body) => `<section class="hsec" id="${id}"><div class="hsh"><h2><span aria-hidden="true">${icon}</span>${title}</h2>${note ? `<span class="small muted">${note}</span>` : ""}</div>${body}</section>`;
// ページの中の目次(押すとその区切りへ).「すべての機能」へも
const jumpHTML = (secs, all) => `<div class="jump" role="navigation" aria-label="目次">${secs.map(([id, t]) => `<button class="jchip" data-to="${id}">${t}</button>`).join("")}${all ? `<button class="jchip all" data-go="features">☰ すべての機能</button>` : ""}</div>`;
function homeHTML() {
  const due = dueWords().length, sk = streaks(), wa = waQueue().length, gdue = dueQueue("grammar").length;
  const unseen = WORDS.filter(w => !S.srs[w.id]).length;
  const gLeft = GRAM.filter(q => statusOf(q.id) !== "AC").length, rLeft = READING.filter(p => passageStatus(p) !== "AC").length;
  const tile = (attrs, title, sub, cls = "", icon = "") => `<button class="tile ${cls}" ${attrs}><b>${icon ? `<span class="ticon" aria-hidden="true">${icon}</span>` : ""}${title}</b><span>${sub}</span></button>`;
  const rated = ratingOf("all") != null || Object.keys(DOMAINS).some(k => ratingOf(k) != null);
  const weakCells = wmWeakest(2), weakW = weakWords().length;
  return `
  ${titleChipHTML()}
  ${gachaNewsHomeHTML()}
  ${dailyHomeHTML()}
  ${omikujiHomeHTML(true)}
  ${claimAllHTML()}
  ${evLoginHomeHTML()}
  ${heroHTML()}
  ${jumpHTML(HOME_SECS, true)}
  <div class="hgrid">
  ${homeSec("hs-today", "☀️", "今日", `${sk.cur} 日連続 · 学習 ${sk.total} 日`, `
  <div class="today">
    <div class="trow"><span><b>今日 ${sk.today}</b> / ${GOAL} 問</span><span class="small muted">${sk.today >= GOAL ? "今日の目標を達成!" : `あと ${GOAL - sk.today} 問で今日の目標`}</span></div>
    <div class="pbar"><span style="width:${Math.min(100, 100 * sk.today / GOAL).toFixed(0)}%"></span></div>
  </div>
  ${charmBarHTML()}
  ${missionHomeHTML()}
  ${stampCardHTML()}
  ${omikujiHomeHTML(false)}
  ${bonusHTML()}`)}
  ${homeSec("hs-learn", "📚", "学ぶ", "練習モード · レートは動きません", `<div class="tiles">
    ${tile('data-go="menu"', "今日のおすすめ(15分)", menuTileText(), "main", "⏳")}
    ${dailyCardHTML()}
    ${tile('data-go="auto" data-dom="word"', "単語", due ? `復習 ${due} 語がたまっています` : unseen ? `新しい単語(残り ${unseen} 語)` : "おまかせで復習", "", "🔤")}
    ${tile('data-go="auto" data-dom="grammar"', "文法", gLeft ? `おまかせ(未 AC ${gLeft} 問)` : "全問 AC.おまかせで復習", "", "📐")}
    ${tile('data-go="auto" data-dom="reading"', "長文", rLeft ? `おまかせ(未 AC ${rLeft} 題)` : "全題 AC.おまかせで復習", "", "📰")}
    ${tile('data-go="list"', "問題一覧から選ぶ", "色帯・定理別・種類別・検索", "", "📋")}
    ${tile('data-go="defs"', "定義集", "語根・接辞と文法の定理.定理ごとに練習", "", "📖")}
    ${tile('data-go="modes"', "いろいろな練習", "早解き・語根・つづり・自動詞と他動詞など", "", "⚡")}
  </div>`)}
  ${homeSec("hs-weak", "🎯", "苦手をなくす", "間違えた所を集中して", `<div class="tiles">
    ${tile('data-go="weakmap"', "弱点の地図・特訓", weakCells.length ? `苦手:${weakCells.map(k => esc(wmName(k))).join(" · ")}` : "正答率を色で見て,マスを選んで特訓", "wide", "🎯")}
    ${tile('data-go="drill"', "解き直し・未挑戦", [wa ? `間違えた問題 ${wa}` : "", gdue ? `文法の復習 ${gdue}` : "", `未挑戦 ${unseenCount("all")}`].filter(Boolean).join(" · "), wa ? "warn" : "", "🔁")}
    ${weakW ? tile('data-go="weak"', "苦手な単語", `${weakW} 語を取り違えやすい語と`, "", "🧩") : ""}
    ${marksTileHTML()}
  </div>`)}
  ${homeSec("hs-test", "🏆", "力を試す", "本番モード · レートが動きます", `<div class="tiles">
    ${tile('data-go="contest"', "本番に挑戦する", "総合または分野別.レートが動く", "main", "🏆")}
    ${weeklyTileHTML()}
    ${tile('data-go="mock"', "ミニ模試", "TOEIC と同じ配分で50問・38分", "", "📝")}
    ${tile('data-go="rank"', "ランキング", "週間コンテストの順位とレート", "", "👑")}
  </div>`)}
  ${homeSec("hs-score", "📈", "成績", "", `
  ${rated ? toeicHTML() + `<div class="ratings">${ratingCells()}</div>` : `<p class="small muted">本番を1回解くと,レートと推定 TOEIC スコアがここに出ます.</p>`}
  <h3 class="hsub">進捗(今 AC の問題)</h3>
  ${progressHTML()}
  <div class="tiles" style="margin-top:10px">
    ${tile('data-go="record" data-rtab="score"', "記録を見る", "レートの推移・本番の履歴", "", "📊")}
    ${tile('data-go="record" data-rtab="study"', "草・日ごとの記録", "毎日の解いた数", "", "🌱")}
  </div>`)}
  ${homeSec("hs-fun", "🎪", "楽しむ", "コインで集める", `
  ${eventHomeHTML()}
  ${evAnnounceHTML()}
  ${petCardHTML()}
  <div class="tiles">
    ${tile('data-go="shop"', "ショップ", `コイン ${coins()} 枚`, "", "🪙")}
    ${tile('data-go="gacha"', "ガチャ", `限定・恒常 · チケット ${tickets()} 枚`, "", "🎰")}
    ${tile('data-go="evcal"', "イベントカレンダー", "これからのイベントと季節のガチャ", "", "📆")}
    ${tile('data-go="closet"', "相棒の部屋", "着せ替え・部屋・称号", "", "🐱")}
    ${tile('data-go="record" data-rtab="badge"', "実績・ステッカー", `${Object.keys(S.badges || {}).length} 個解除`, "", "🏅")}
  </div>`)}
  </div>
  ${newsHTML()}
  <button class="allfeat" data-go="features"><b>☰ すべての機能</b><span class="small muted">どこに何があるかを一覧で見る・探す</span></button>`;
}

/* ---------------- 更新履歴(data/changelog.js) ---------------- */
const LOG = window.CHANGELOG || [];
const unreadLog = () => LOG.length && (S.prefs.seenLog || 0) < LOG[0].id;
function fmtYmd(s) { const [y, m, d] = s.split("-").map(Number); return `${y}/${m}/${d}`; }
function newsHTML() {
  if (!LOG.length) return "";
  const e = LOG[0];
  return `<h2>お知らせ</h2>
  <button class="news" data-go="log">
    <span class="small muted">${fmtYmd(e.date)}${unreadLog() ? ` <span class="newbadge">NEW</span>` : ""}</span>
    <b>${esc(e.title)}</b>
    <span class="small" style="color:var(--accent)">更新履歴を見る →</span>
  </button>`;
}
// 更新履歴:日付ごとにまとめ,1件ずつカードにする.項目が多いものは最初の2つだけ見せて残りは折りたたむ
function renderLog() {
  const seen = S.prefs.seenLog || 0, byDate = new Map();
  LOG.forEach(e => (byDate.get(e.date) || byDate.set(e.date, []).get(e.date)).push(e));
  const entry = e => {
    const head = e.items.slice(0, 2), rest = e.items.slice(2);
    return `<article class="logent${seen < e.id ? " unread" : ""}">
      <h3>${seen < e.id ? `<span class="newbadge">NEW</span>` : ""}${esc(e.title)}</h3>
      <ul>${head.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      ${rest.length ? `<details><summary>続きを見る(あと ${rest.length} 件)</summary><ul>${rest.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
    </article>`;
  };
  $("#main").innerHTML = `
    <div class="loghead"><button class="btn ghost sm" data-go="home">← ホーム</button><h2>更新履歴</h2><span class="small muted">${LOG.length} 件</span></div>
    <div class="logline">${[...byDate].map(([d, es]) => `<section class="logday"><div class="logdate"><span>${fmtYmd(d)}</span></div>${es.map(entry).join("")}</section>`).join("")}</div>`;
  // 開いた時点で既読にする(NEW は次に開いたときに消える)
  if (unreadLog()) { S.prefs.seenLog = LOG[0].id; save(); }
}
function progressHTML() {
  const rq = READING.flatMap(p => p.qs);
  const rows = [
    ["単語", WORDS.filter(q => statusOf(q.id) === "AC").length, WORDS.length, `習得 ${WORDS.filter(isLearned).length}語`],
    ["文法", GRAM.filter(q => statusOf(q.id) === "AC").length, GRAM.length, ""],
    ["長文", rq.filter(q => statusOf(q.id) === "AC").length, rq.length, "設問"]
  ];
  return `<div class="prog">${rows.map(([lab, n, all, note]) => `
    <div class="prow"><span>${lab}</span><span class="pbar"><span style="width:${all ? (100 * n / all).toFixed(1) : 0}%"></span></span><span class="small muted">${n}/${all}${note ? ` · ${note}` : ""}</span></div>`).join("")}</div>`;
}

/* ---------------- まとめて受け取る・赤い点・すぐ解くボタン(ソシャゲのように1回で済むように) ---------------- */
// 今受け取れるもの(無料で受け取るものだけ.おみくじはコインを使うので入れない)
const claimables = () => [!stampedToday() ? "ログインスタンプ" : "", evLoginToday() || evLoginWeek().length >= loginOf().length ? "" : "イベントのログインボーナス"].filter(Boolean);
function claimAllHTML() {
  const c = claimables();
  return c.length >= 2 ? `<div class="claimall"><span>🎁 受け取れるものが <b>${c.length}</b> つ <span class="small muted">${c.join("・")}</span></span><button class="btn sm" id="claim-all">まとめて受け取る</button></div>` : "";
}
function claimAll() {
  const msgs = [pressStamp(true), claimEvLogin(true)].filter(Boolean);
  if (!msgs.length) return;
  checkBadges(msgs.join("<br>")); render(); // 実績やミッションの達成も同じ1枚の通知にまとめる
}
// やることがあるときの赤い点(下のタブの「ホーム」とヘッダーのガチャ)
function renderDots() {
  const home = document.querySelector('#nav [data-v="home"]'), g = $("#hdr-gacha");
  const homeOn = claimables().length > 0 || !(S.daily || {})[dateKey(Date.now())];
  const gachaOn = typeof tickets === "function" && (tickets() > 0 || !dailyHalfUsed());
  if (home) home.classList.toggle("hasdot", homeOn);
  if (g) g.classList.toggle("hasdot", gachaOn);
}
// ホームの右下の「すぐ解く」ボタン(今日のおすすめ)
function fabHTML() { return `<button class="fab" id="fab-go" aria-label="今日のおすすめを解く"><span aria-hidden="true">▶</span> 解く</button>`; }
