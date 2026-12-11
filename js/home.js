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
  if (r == null) return `<button class="hero0" data-go="contest"><b>総合レートはまだありません</b><span class="small muted">本番を1回解くと,レートがつきます →</span></button>`;
  const t = tierOf(r), next = TIERS.find(x => x.min > r);
  const pct = next ? Math.round(100 * (r - t.min) / (next.min - t.min)) : 100;
  return `<div class="hero" style="${rc(r)}">
    <div class="lab">総合レート · <b style="color:var(--rc)">${t.name}色 ${t.title}</b></div>
    <div class="big">${r}</div>
    ${next ? `<div class="nextbar"><span style="width:${pct}%"></span></div><div class="small muted">${next.name}色まであと ${next.min - r}</div>` : ""}
  </div>`;
}
// 推定 TOEIC スコア(js/toeic.js のモデル).分野ごとの実力 → Part 5 / Part 6・7 の予想正答率 → リーディング + リスニング
const TQ_NAME = { word: "単語", grammar: "文法", reading: "長文" };
function toeicHTML() {
  const e = toeicEst(), goal = toeicGoal(), goalPos = (100 * goal / 990).toFixed(1);
  if (!e) return `<div class="toeic"><div class="lab">推定 TOEIC スコア</div><div class="tv muted">-</div><div class="small muted">本番を1回解くか,練習で同じ分野を ${TQ_MIN} 問以上解くと表示されます.</div></div>`;
  const r = ratingOf("all"), n = S.contests.filter(c => c.perf && c.perf.all != null).length, corr = n ? Math.round(Rating.correction(n)) : 0;
  const pct = v => Math.round(v * 100) + "%";
  const srcText = k => { const s = e.src[k]; if (e.ab[k] == null) return `${TQ_NAME[k]} -`; return `${TQ_NAME[k]} <b>${Math.round(e.ab[k])}</b><span class="muted">(${[s.contest ? `本番 ${s.contest} 回` : "", s.practice >= TQ_MIN ? `練習 ${s.practice} 問` : ""].filter(Boolean).join("・")})</span>`; };
  return `<div class="toeic">
    <div class="lab">推定 TOEIC スコア(目安)</div>
    <div class="tv">約 <b>${e.score}</b> 点 <span class="small muted">${e.lo}〜${e.hi} 点の範囲</span></div>
    <div class="tbar" role="img" aria-label="推定 ${e.score} 点.目標 ${goal} 点"><span class="range" style="left:${(100 * e.lo / 990).toFixed(1)}%;width:${(100 * (e.hi - e.lo) / 990).toFixed(1)}%"></span><span class="now" style="left:${(100 * e.score / 990).toFixed(1)}%"></span><span class="goal" style="left:${goalPos}%"></span></div>
    <div class="tscale"><span>10</span><span style="left:${goalPos}%">目標 ${goal}</span><span>990</span></div>
    <div class="tlr"><span>リーディング <b>約 ${e.R}</b><span class="small muted">(Part 5 の予想正答率 ${pct(e.a5)} · Part 6・7 ${pct(e.a67)})</span></span><span>リスニング <b>約 ${e.L}</b><span class="small muted">(${e.cal.lr ? `あなたの L と R の差 ${e.cal.gap >= 0 ? "+" : ""}${e.cal.gap} 点から` : "測っていないので,リーディング + " + Rating.LR_GAP + " 点の目安"})</span></span></div>
    <div class="small muted">${e.score >= goal ? `目標の ${goal} 点に届く実力です.` : `目標の ${goal} 点まで,あと約 ${goal - e.score} 点.`}${e.cal.n ? `実際の点数 ${e.cal.n} 件に合わせて直しています(直す前 ${e.raw} 点).` : "実際の点数(できれば L と R)を「記録」画面に入れると,それに合わせて直します."}</div>
    <details class="tqhow small"><summary>どうやって出しているか</summary>
      <p>分野ごとの実力:${TQ_DOMS.map(srcText).join(" · ")}${e.cal.shift ? ` · 実際の点数による補正 ${e.cal.shift > 0 ? "+" : ""}${e.cal.shift}` : ""}</p>
      <p>TOEIC のリーディングの問題の難しさを,このアプリの難易度で平均 820・ばらつき 550 と置き,実力から Part 5(単語と文法)と Part 6・7(長文)の予想正答率を出して,リーディングの点数に換算しています.リスニングは測っていません.</p>
      ${r != null && corr > 50 ? `<p><b>レートとの違い</b>:表示のレート(${r})は,本番の回数が少ないうちは低めに出ます(今は ${n} 回で −${corr} の補正).推定 TOEIC スコアは補正のない実力から出すので,レートの色より高く見えることがあります.</p>` : ""}
    </details>
  </div>`;
}
// ホームは勉強だけ:目的ごとの区切り(HOME_SECS:学ぶ・苦手をなくす・力を試す・成績)を上から順に並べる.
// ゲームの部分(相棒・ガチャ・イベント・ミッションなど)は下のタブ「あそぶ」(view play.playHTML)にまとめる(ホームがごちゃごちゃして,何があるか分かりにくかったため)
const HOME_SECS = [["hs-learn", "学ぶ"], ["hs-weak", "苦手をなくす"], ["hs-test", "力を試す"], ["hs-score", "成績"]];
const homeSec = (id, icon, title, note, body) => `<section class="hsec" id="${id}"><div class="hsh"><h2><span aria-hidden="true">${icon}</span>${title}</h2>${note ? `<span class="small muted">${note}</span>` : ""}</div>${body}</section>`;
// ページの中の目次(押すとその区切りへ).「すべての機能」へも
const jumpHTML = (secs, all) => `<div class="jump" role="navigation" aria-label="目次">${secs.map(([id, t]) => `<button class="jchip" data-to="${id}">${t}</button>`).join("")}${all ? `<button class="jchip all" data-go="features">☰ すべての機能</button>` : ""}</div>`;
// 「あそぶ」の上:ソシャゲのように,相棒のステージ・アイコンの並び(ランチャー)・横に送るバナーから,よく使う画面へすぐ行けるようにする
function launcherHTML() {
  const d = dailyState(), bs = bossState(), ev = typeof evLoginToday === "function" && !evLoginToday() && evLoginWeek().length < loginOf().length;
  const I = {
    missions: ["🎯", "ミッション", d.some(x => !x.done) ? `${d.filter(x => x.done).length}/${d.length}` : ""],
    event: [eventOf().e, "イベント", ev ? "!" : ""],
    pass: ["🎟️", "パス", `${passTier()}`],
    boss: ["⚔️", "ボス", bs.win ? "" : "!"],
    zukan: ["📚", "図鑑", ""],
    gacha: ["🎰", "ガチャ", tickets() > 0 || !dailyHalfUsed() ? "!" : ""],
    shop: ["🪙", "ショップ", ""],
    closet: ["👕", "相棒の部屋", ""],
    rank: ["👑", "ランキング", ""],
    sugoroku: ["🎲", "すごろく", typeof sgState === "function" && sgState().dice ? `${sgState().dice}` : ""],
    garden: ["🌱", "家庭菜園", typeof gdReadyN === "function" && gdReadyN() ? `${gdReadyN()}` : ""],
    bingo: ["🅱️", "ビンゴ", ""]
  };
  const btn = v => {
    const [e, name, badge] = I[v];
    // まだ解放していない機能は鍵の印(押すとあとどれだけで解放かを知らせる.js/unlock.js)
    return lockOf(v) ? `<button class="lbtn locked" data-go="${v}" aria-label="${name}(まだ解放されていません)"><span class="lic" aria-hidden="true">${e}</span><span class="llock" aria-hidden="true">🔒</span><span class="lname">${name}</span></button>`
      : `<button class="lbtn" data-go="${v}"><span class="lic" aria-hidden="true">${e}</span>${badge ? `<span class="lbadge${badge === "!" ? " dot" : ""}">${badge === "!" ? "" : badge}</span>` : ""}<span class="lname">${name}</span></button>`;
  };
  // いつ区切りの遊びかでまとめる(LAUNCH_GROUPS)
  return `<div class="launch" role="navigation" aria-label="あそぶの画面">${LAUNCH_GROUPS.map(([lab, sub, vs]) => `<div class="lgrp"><div class="lglab"><b>${lab}</b><span>${sub}</span></div><div class="lgrid">${vs.map(btn).join("")}</div></div>`).join("")}</div>`;
}
const LAUNCH_GROUPS = [
  ["毎日", "今日の分", ["missions", "sugoroku", "garden"]],
  ["今週", "月〜日", ["event", "boss", "rank"]],
  ["今月", "月末まで", ["pass", "bingo"]],
  ["いつでも", "集める", ["gacha", "shop", "closet", "zukan"]]
];
// 横に送るバナー(新しいガチャ・イベント・ボス・パス・図鑑)
function bannersHTML() {
  const n = gachaNews(), bs = bossState(), pm = passMonthInfo();
  const k = bannerKey(), gb = k === "std" ? null : BANNERS[k];
  const gacha = n && S.prefs.gnVisit !== n.key ? gachaNewsHomeHTML()
    : `<button class="hbn hb-gacha" data-go="gacha"><span class="hbpv">${gb ? petSVG(bannerPick(k).id, { stage: 2, mood: "happy" }) : `<span class="hbe">🎰</span>`}</span><span class="hbt"><b>${esc(gb ? gb.name : "恒常ガチャ")} 開催中</b><span class="small">${gb ? `目玉「${esc(bannerPick(k).name)}」 · ステップアップは5段目で SSR 確定` : "いつでも引けるガチャ"}</span></span></button>`;
  const bs2 = [lockOf("gacha") ? "" : gacha, lockOf("event") ? "" : eventHomeHTML(),
    lockOf("boss") ? "" : `<button class="hbn hb-boss" data-go="boss"><span class="hbpv">${bossSVG(bs)}</span><span class="hbt"><b>⚔️ ボス戦:${esc(bossName(bs))}</b>${bossBarHTML(bs)}<span class="small">${bs.win ? "今週のボスを倒しました!" : `あと約 ${bossLeftN(bs)} 回の AC で勝てる`}</span></span></button>`,
    lockOf("pass") ? "" : `<button class="hbn hb-pass" data-go="pass"><span class="hbpv">${petSVG(passPetId(pm.m), { stage: 2, mood: "happy" })}</span><span class="hbt"><b>🎟️ ${pm.m}月のパス</b><span class="pbar"><span style="width:${(100 * passTier() / PASS_TIERS).toFixed(0)}%"></span></span><span class="small">${esc(passLineText())}</span></span></button>`,
    lockOf("zukan") ? "" : `<button class="hbn hb-zukan" data-go="zukan"><span class="hbpv"><span class="hbe">🃏</span></span><span class="hbt"><b>📚 単語カード図鑑</b><span class="small">${esc(zukanLineText())}</span></span></button>`].filter(Boolean);
  // 1枚ずつ見せて,自動で次へ送る(bindBanners).下の点で今の位置が分かり,押すとその1枚へ
  return bs2.length ? `<div class="hbwrap"><div class="hbview"><div class="hbanners" id="hbanners" role="region" aria-label="お知らせのバナー">${bs2.join("")}</div></div>
    ${bs2.length > 1 ? `<div class="hbdots" role="tablist" aria-label="バナーの切り替え">${bs2.map((_, i) => `<button class="hbdot" data-hb="${i}" aria-label="${i + 1}枚目" aria-selected="${i === 0}"></button>`).join("")}</div>` : ""}</div>` : "";
}
// バナーを HB_SEC 秒ごとに自動で送る.最後の次は最初へ,最初の前は最後へ(輪になる).指で横に送ったり点を押したりすると,しばらく止める.ホームを離れたら止まる
// 横スクロールで位置を読む作りは iPhone で自動送りが止まることがあったので,今の位置 hbPos を持って transform でずらす
const HB_SEC = 4.5, HB_HOLD = 8000;
let hbTimer = null, hbPos = 0;
function bindBanners() {
  clearInterval(hbTimer);
  const box = document.getElementById("hbanners"); if (!box) return;
  const view = box.parentNode, n = box.children.length, dots = [...document.querySelectorAll(".hbdot")];
  hbPos = Math.min(hbPos, n - 1);
  let hold = 0;
  const show = (i, anim = true) => {
    hbPos = ((i % n) + n) % n;
    box.style.transition = anim && !reduceMotion() ? "" : "none";
    box.style.transform = `translateX(${-100 * hbPos}%)`;
    dots.forEach((d, k) => d.setAttribute("aria-selected", String(k === hbPos)));
    [...box.children].forEach((c, k) => { c.inert = k !== hbPos; }); // 見えていない1枚は押せない・読み上げない
  };
  show(hbPos, false);
  dots.forEach(d => d.onclick = () => { hold = Date.now(); show(+d.dataset.hb); });
  if (n < 2) return;
  hbTimer = setInterval(() => {
    if (!document.body.contains(box)) { clearInterval(hbTimer); return; }
    if (Date.now() - hold < HB_HOLD || document.hidden) return;
    show(hbPos + 1);
  }, HB_SEC * 1000);
  if (view.dataset.hbBound) return; // 同じバナーに2回つないでも,指の処理は1回分だけ
  view.dataset.hbBound = "1";
  // 指で横に送る(縦のスクロールはそのまま).少しでも横に動かしたら,そのあとの「押す」は取り消す
  let x0 = null, y0 = 0, dx = 0, drag = false;
  view.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; hold = Date.now(); }, { passive: true });
  view.addEventListener("pointermove", e => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    if (!drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) drag = true;
    if (drag) { box.style.transition = "none"; box.style.transform = `translateX(calc(${-100 * hbPos}% + ${dx}px))`; }
  }, { passive: true });
  const end = () => {
    if (x0 == null) return;
    x0 = null; hold = Date.now();
    if (drag) show(dx < -40 ? hbPos + 1 : dx > 40 ? hbPos - 1 : hbPos);
  };
  view.addEventListener("pointerup", end); view.addEventListener("pointercancel", end); view.addEventListener("pointerleave", end);
  view.addEventListener("click", e => { if (drag) { e.preventDefault(); e.stopPropagation(); drag = false; } }, true);
}
// ホームの上の帯:連続日数・今日の数・総合レート・学習した日
function statusHTML() {
  const sk = streaks(), r = ratingOf("all"), pct = Math.min(100, 100 * sk.today / GOAL);
  return `<div class="hstat">
    <span class="hsi"><span aria-hidden="true">🔥</span><b>${sk.cur}</b><span class="small muted">日連続</span></span>
    <span class="hsi today"><span class="ring" style="--p:${pct.toFixed(0)}"><b>${sk.today}</b></span><span class="small muted">/ ${GOAL} 問</span></span>
    <button class="hsi" data-go="${r == null ? "contest" : "record"}">${r == null ? `<span class="small muted">総合レート</span><b class="muted">-</b>` : `<span class="small muted">総合</span><b class="rate" style="${rc(r)}">${r}</b>`}</button>
    <span class="hsi"><span aria-hidden="true">📅</span><b>${sk.total}</b><span class="small muted">日学習</span></span>
  </div>`;
}
// 「あそぶ」の上の帯:コイン・ガチャチケット・月のパス・イベントのポイント
function playStatHTML() {
  const ev = !lockOf("event") && typeof eventOf === "function" ? eventOf() : null;
  return `<div class="hstat">
    <button class="hsi hscoin" data-go="shop">${COIN_SVG}<b>${Math.max(0, coins())}</b></button>
    <button class="hsi" data-go="gacha"><span aria-hidden="true">🎫</span><b>${tickets()}</b><span class="small muted">枚</span></button>
    ${lockOf("pass") ? `<span class="hsi"><span aria-hidden="true">🔥</span><b>${streaks().cur}</b><span class="small muted">日連続</span></span>` : `<button class="hsi" data-go="pass"><span aria-hidden="true">🎟️</span><b>${passTier()}</b><span class="small muted">段</span></button>`}
    ${ev ? `<button class="hsi" data-go="event"><span aria-hidden="true">${ev.e}</span><b>${evPointsNow()}</b><span class="small muted">pt</span></button>` : `<span class="hsi"><span aria-hidden="true">🏅</span><b>${Object.keys(S.badges || {}).length}</b></span>`}
  </div>`;
}
function homeHTML() {
  const due = dueWords().length, wa = waQueue().length, gdue = dueQueue("grammar").length;
  const unseen = WORDS.filter(w => !S.srs[w.id]).length;
  const gLeft = GRAM.filter(q => statusOf(q.id) !== "AC").length, rLeft = READING.filter(p => passageStatus(p) !== "AC").length;
  const tile = (attrs, title, sub, cls = "", icon = "") => `<button class="tile ${cls}" ${attrs}><b>${icon ? `<span class="ticon" aria-hidden="true">${icon}</span>` : ""}${title}</b><span>${sub}</span></button>`;
  const rated = ratingOf("all") != null || Object.keys(DOMAINS).some(k => ratingOf(k) != null);
  const weakCells = wmWeakest(2), weakW = weakWords().length;
  // 細かい入口は小さいリンクの行にまとめる(タイルを並べすぎて,何があるか分かりにくかったため)
  const links = xs => `<div class="hlinks">${xs.map(([a, t]) => `<button class="hlink" ${a}>${t}</button>`).join("")}</div>`;
  return `
  <div class="htodo">${reviewHomeHTML()}${dailyHomeHTML()}</div>
  <section class="hstage hstudy">
    ${statusHTML()}
    ${planHomeHTML()}
    <div class="hcta"><button class="btn hgo" data-go="menu"><span>▶ 今日のおすすめ</span><span class="small">${esc(menuTileText())}</span></button><button class="btn ghost hgo2" data-go="contest">🏆 本番</button></div>
  </section>
  <div class="hgrid">
  ${homeSec("hs-learn", "📚", "学ぶ", "練習モード · レートは動きません", `<div class="tiles compact t3">
    ${tile('data-go="auto" data-dom="word"', "単語", due ? `復習 ${due} 語` : unseen ? `残り ${unseen} 語` : "おまかせで復習", "", "🔤")}
    ${tile('data-go="auto" data-dom="grammar"', "文法", gLeft ? `未 AC ${gLeft} 問` : "全問 AC", "", "📐")}
    ${tile('data-go="auto" data-dom="reading"', "長文", rLeft ? `未 AC ${rLeft} 題` : "全題 AC", "", "📰")}
  </div>
  ${links([['data-go="list"', "問題一覧"], ['data-go="defs"', "定義集"], ['data-go="modes"', "いろいろな練習"]])}`)}
  ${homeSec("hs-weak", "🎯", "苦手をなくす", "", `
    <button class="weakgo${wa ? " warn" : ""}" data-go="drill"><span class="wgn">${[wa ? `<span><b>${wa}</b> 間違い</span>` : "", gdue + due ? `<span><b>${gdue + due}</b> 復習</span>` : "", weakCells.length ? `<span><b>${weakCells.length}</b> 苦手なマス</span>` : ""].filter(Boolean).join("") || `<span class="muted">今やることはありません</span>`}</span><span class="small muted">${weakCells.length ? `苦手:${weakCells.map(k => esc(wmName(k))).join(" · ")}` : "解き直し・弱点の地図・間違いの傾向"} →</span></button>
  ${links([['data-go="weakmap"', "弱点の地図"], ['data-go="trend"', "間違いの傾向"], ...(weakW ? [['data-go="weak"', `苦手な単語 ${weakW}`]] : []), ['data-go="marks"', "ブックマーク"]])}`)}
  ${homeSec("hs-test", "🏆", "力を試す", "本番モード · レートが動きます", `
    <div class="tiles t1">${weeklyTileHTML()}</div>
  ${links([['data-go="contest"', "本番"], ['data-go="mock"', "ミニ模試"], ['data-go="rank"', "ランキング"]])}`)}
  ${homeSec("hs-score", "📈", "成績", "", `
  ${heroHTML()}
  ${rated ? toeicHTML() + `<div class="ratings">${ratingCells()}</div>` : ""}
  ${links([['data-go="record" data-rtab="score"', "記録"], ['data-go="record" data-rtab="study"', "草"], ['data-go="review"', "ふりかえり"], ['data-go="record" data-rtab="study" data-jump="climb"', "精進グラフ"]])}`)}
  </div>
  ${playLinkHTML()}
  ${newsHTML()}
  <button class="allfeat" data-go="features"><b>☰ すべての機能</b><span class="small muted">どこに何があるかを一覧で見る・探す</span></button>`;
}
// ホームの下の「あそぶ」への入口(受け取れるものがあれば数を出す)
function playLinkHTML() {
  const n = playTodo();
  return `<button class="playlink" data-go="play"><span class="ple" aria-hidden="true">🎮</span><span><b>あそぶ${n ? ` <span class="lbadge">${n}</span>` : ""}</b><span class="small muted">相棒・ガチャ・イベント・ミッション.勉強するとコインやチケットがたまります</span></span></button>`;
}
// 「あそぶ」でやること(受け取れるもの・おみくじ・ガチャのチケット)の数
function playTodo() {
  return claimables().length + (omikujiToday() ? 0 : 1) + (typeof gachaNews === "function" && gachaNews() && S.prefs.gnVisit !== gachaNews().key ? 1 : 0);
}
/* ---------------- あそぶ(下のタブ.ゲームの部分をまとめる) ---------------- */
function playHTML() {
  return `
  <div class="playhead"><b class="dtitle">🎮 あそぶ</b><span class="small muted">勉強の合間に.AC するとコインやチケットがたまります</span></div>
  ${titleChipHTML()}
  ${unlockGuideHTML()}
  <div class="htodo">${omikujiHomeHTML(true)}${claimAllHTML()}${lockOf("event") ? "" : evLoginHomeHTML()}</div>
  <section class="hstage pstage">
    ${playStatHTML()}
    <div class="hsrow">${petCardHTML()}</div>
  </section>
  ${launcherHTML()}
  ${bannersHTML()}
  <div class="hgrid">
  ${homeSec("hs-today", "☀️", "今日のごほうび", "", `
  ${stampCardHTML()}
  ${omikujiHomeHTML(false)}
  ${missionHomeHTML()}
  ${errandHTML()}
  ${ghostHTML()}
  ${charmBarHTML()}
  ${bonusHTML()}
  ${evAnnounceHTML()}`)}
  </div>`;
}
const tile0 = (attrs, title, sub, icon) => `<button class="tile" ${attrs}><b><span class="ticon" aria-hidden="true">${icon}</span>${title}</b><span>${sub}</span></button>`;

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
const claimables = () => [!stampedToday() ? "ログインスタンプ" : "", evLoginToday() || evLoginWeek().length >= loginOf().length ? "" : "イベントのログインボーナス", comebackOk() ? "カムバックボーナス" : "", errandState().state === "back" ? "相棒のおつかい" : ""].filter(Boolean);
function claimAllHTML() {
  const c = claimables();
  return c.length >= 2 ? `<div class="claimall"><span>🎁 受け取れるものが <b>${c.length}</b> つ <span class="small muted">${c.join("・")}</span></span><button class="btn sm" id="claim-all">まとめて受け取る</button></div>` : "";
}
// まとめて受け取る:プレゼントボックスと同じ処理と演出(js/gift.js)
function claimAll() { giftReceive(); }
// やることがあるときの赤い点(下のタブの「ホーム」=今日の問題,「あそぶ」=受け取れるもの・おみくじ)
function renderDots() {
  const home = document.querySelector('#nav [data-v="home"]'), play = document.querySelector('#nav [data-v="play"]');
  if (home) home.classList.toggle("hasdot", !(S.daily || {})[dateKey(Date.now())]);
  if (play) play.classList.toggle("hasdot", playTodo() > 0);
}
// ホームの右下の「すぐ解く」ボタン(今日のおすすめ)
function fabHTML() { return `<button class="fab" id="fab-go" aria-label="今日のおすすめを解く"><span aria-hidden="true">▶</span> 解く</button>`; }
