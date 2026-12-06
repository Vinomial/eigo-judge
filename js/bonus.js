"use strict";
/* 英語ジャッジ:ログインスタンプ・今日のボーナス(コインのもらい方)・週替わりの限定品・本日限定セール・おみくじ
 * ログインスタンプ:1日1回押せる(S.stamps { 日付: 時刻 }.同期する).カード1枚は7個で,押すたびにコイン(STAMP_COIN).
 *   カードを満タンにするたびに,スタンプカードだけの限定品(品物の reward = 何枚目か)が届く(記録から数えるので保存しない).
 * 週替わりの限定品(品物の weekly):週(月曜〜日曜)ごとに,日付から決まる3つだけが並ぶ.全員同じ.
 * 本日限定セール:日付から決まる1品が 30% 引き.引いた分は S.uses に "disc:品物:引いた枚数" で残す(コインの計算に使う).
 * おみくじ:1日1回 OMIKUJI_PRICE 枚.S.uses に "omikuji:日付" で残し,結果は引いた時刻から決まる.大吉・中吉はコインが戻る.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 日付から決まる選び方(全員同じになるように) ---------------- */
// 「種・id」から決まる値の小さい順に n 個(rendezvous hashing.品物を足しても選ばれ方が大きく変わらない)
function pickBy(seed, list, n) {
  return list.map(x => [seeded(seed + ":" + x.id)(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(v => v[1]);
}
// 週の始まり(月曜日)の日付
function weekStart(t = Date.now()) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const weekKey = (t = Date.now()) => dateKey(weekStart(t).getTime());
const weekLeft = (t = shopNow()) => 7 - ((new Date(t).getDay() + 6) % 7); // 今日を含めて残り何日

/* ---------------- ログインスタンプ ---------------- */
const STAMP_CARD = 7;
const STAMP_COIN = [5, 5, 10, 5, 5, 10, 30]; // カードの1〜7個目でもらえるコイン
const stampDays = () => Object.keys(S.stamps || {}).sort();
const stampCards = () => Math.floor(stampDays().length / STAMP_CARD);
const stampedToday = () => !!(S.stamps || {})[dateKey(Date.now())];
const stampCoins = () => stampDays().reduce((a, _, i) => a + STAMP_COIN[i % STAMP_CARD], 0);
// スタンプカードのごほうび(reward = 何枚目で届くか)
const rewardItems = () => [...ITEM_BY.values()].filter(x => x.reward).sort((a, b) => a.reward - b.reward);
function pressStamp(quiet = false) {
  if (stampedToday()) return "";
  const n = stampDays().length, pos = n % STAMP_CARD;
  S.stamps = Object.assign({}, S.stamps, { [dateKey(Date.now())]: Date.now() }); save();
  skillTick("stamp");
  const full = pos === STAMP_CARD - 1, card = Math.floor((n + 1) / STAMP_CARD);
  const rw = full ? rewardItems().find(x => x.reward === card) : null;
  const msg = `<b>スタンプ ${pos + 1} 個目!コイン +${STAMP_COIN[pos]}</b>${full ? `<br><span class="small">カード ${card} 枚目が満タンになりました${rw ? `.限定品「${esc(rw.name)}」が届きました!` : "."}</span>` : ""}`;
  if (quiet) return msg;
  toast(msg); checkBadges(); render(); return msg;
}
function stampCardHTML() {
  const n = stampDays().length, today = stampedToday();
  // 今日押して満タンになったカードは,その日は満タンのまま見せる
  const filled = today && n > 0 && n % STAMP_CARD === 0 ? STAMP_CARD : n % STAMP_CARD;
  const card = Math.floor((n - (filled === STAMP_CARD ? 1 : 0)) / STAMP_CARD) + 1;
  const rw = rewardItems().find(x => x.reward === card);
  const mark = petOn() ? petSVG(currentPet(), { stage: 1, mood: "happy" }) : "🌸";
  const cells = Array.from({ length: STAMP_CARD }, (_, i) => `<span class="scell${i < filled ? " on" : ""}${i === STAMP_CARD - 1 ? " last" : ""}">${i < filled ? `<span class="smark">${mark}</span>` : i === STAMP_CARD - 1 && rw ? "🎁" : `+${STAMP_COIN[i]}`}</span>`).join("");
  return `<div class="stampcard">
    <div class="schead"><b>ログインスタンプ</b><span class="small muted">カード ${card} 枚目 · 7個で${rw ? `<b class="limit">限定品「${esc(rw.name)}」</b>` : "コイン30枚"}</span></div>
    <div class="scells">${cells}</div>
    ${today ? `<p class="small muted" style="margin:6px 0 0">今日のスタンプは押しました.また明日!</p>` : `<button class="btn stampbtn" id="stamp-go">スタンプを押す(コイン +${STAMP_COIN[n % STAMP_CARD]})</button>`}
  </div>`;
}

/* ---------------- カムバックボーナス ----------------
 * COMEBACK_GAP 日以上あいて戻ってきた日に,ガチャチケット COMEBACK_T 枚(1日1回.S.uses に "comeback:日付").
 * 「あいた」は,学習(att)とログインスタンプのどちらもない日.今日より前の日だけで決める(今日解いても変わらない).
 * アプリを開いたとき「おかえり」の知らせを出し(comebackFx),ホームの「まとめて受け取る」にも入る. */
const COMEBACK_GAP = 3, COMEBACK_T = 2;
function comebackOk(t = Date.now()) {
  const k = dateKey(t);
  if (Object.values(S.uses || {}).includes("comeback:" + k)) return false;
  let last = "";
  for (const [, at] of S.att) { const d = dateKey(at); if (d < k && d > last) last = d; }
  for (const d of Object.keys(S.stamps || {})) if (d < k && d > last) last = d;
  if (!last) return false;
  return (new Date(k + "T12:00:00") - new Date(last + "T12:00:00")) / DAY > COMEBACK_GAP;
}
const comebackTickets = () => Object.values(S.uses || {}).filter(v => String(v).startsWith("comeback:")).length * COMEBACK_T;
function claimComeback(quiet = false) {
  if (!comebackOk()) return "";
  S.uses = Object.assign({}, S.uses, { [Date.now()]: "comeback:" + dateKey(Date.now()) }); save();
  const msg = `<b>おかえりなさい!</b> カムバックボーナスでガチャチケットを ${COMEBACK_T} 枚もらいました.`;
  if (!quiet) { toast(msg); checkBadges(); render(); }
  return msg;
}
// アプリを開いたときの「おかえり」(受け取るボタンつき)
function comebackFx() {
  if (!comebackOk() || document.querySelector(".gnfx")) return;
  const el = document.createElement("div");
  el.className = "gnfx cbfx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "おかえりなさい");
  el.innerHTML = `<div class="gnbox"><div class="gnrays" aria-hidden="true"></div><p class="gnhead">WELCOME BACK</p><b class="gntitle">おかえりなさい!</b>
    <div class="gnbig">${petSVG(petOn() ? currentPet() : "pet:cat", { stage: petOn() ? petStage() : 1, mood: "happy", wear: petOn() ? currentWear() : {} })}</div>
    <p class="small">${petOn() ? `${esc(petName())}が待っていました.` : ""}また1問から始めましょう.カムバックボーナスで<b>ガチャチケット ${COMEBACK_T} 枚</b>!</p>
    <div class="row"><button class="btn" id="cb-get">受け取る</button></div></div>`;
  document.body.append(el);
  el.querySelector("#cb-get").onclick = () => { el.remove(); claimComeback(); };
}

/* ---------------- コインのもらい方(theme.js の coinParts から使う) ---------------- */
const STREAK_BONUS = [[3, 10], [7, 20], [14, 30], [30, 50], [60, 80], [100, 100], [200, 150], [365, 300]];
const WEEK_GOALS = [[50, 15], [100, 15]]; // 1週間の AC 数と,もらえるコイン(100問なら合わせて30枚)
// 初めて AC した問題の数(新しい問題を AC するたびに +1)
function firstACs() { const s = new Set(); for (const [id, , ok] of S.att) if (ok) s.add(id); return s.size; }
// 週ごとの AC 数
function weekACs() { const m = {}; for (const [, t, ok] of S.att) if (ok) { const k = weekKey(t); m[k] = (m[k] || 0) + 1; } return m; }
function weekGoalCoins() { let n = 0, c = 0; for (const v of Object.values(weekACs())) for (const [g, b] of WEEK_GOALS) if (v >= g) { n++; c += b; } return { n, c }; }
function streakBonus(max = streaks().max) { const got = STREAK_BONUS.filter(([d]) => max >= d); return { n: got.length, c: got.reduce((a, [, b]) => a + b, 0) }; }

/* ---------------- 今日のボーナス(ホーム) ---------------- */
function bonusHTML() {
  const sk = streaks(), k = dateKey(Date.now());
  const todayFirst = (() => { const before = new Set(), today = new Set(); for (const [id, t, ok] of S.att) if (ok) (dateKey(t) < k ? before : today).add(id); return [...today].filter(id => !before.has(id)).length; })();
  const wk = weekACs()[weekKey()] || 0, next = STREAK_BONUS.find(([d]) => sk.max < d);
  const row = (done, text, coin) => `<li class="${done ? "done" : ""}"><span class="bmark">${done ? "✓" : ""}</span><span>${text}</span><b>${coin}</b></li>`;
  const om = omikujiToday();
  const goals = [!!(S.daily || {})[k], sk.today >= GOAL, todayFirst > 0, wk >= 50, wk >= 100, !!om];
  // 今日のボーナスは折りたたむ(ホームが長くならないように).まだ達成していないものがあれば数を出す
  return `<details class="bonus"${S.prefs.bonusOpen ? " open" : ""}><summary><span class="bh">🎁 今日のボーナス</span><span class="bcount">${goals.filter(Boolean).length}/${goals.length} 達成</span></summary>
    <ul class="blist">
      ${row(!!(S.daily || {})[k], "今日の問題を解き終える", "+5")}
      ${row(sk.today >= GOAL, `1日 ${GOAL} 問解く(今日 ${Math.min(sk.today, GOAL)}/${GOAL})`, "+10")}
      ${row(todayFirst > 0, `新しい問題を初めて AC(今日 ${todayFirst} 問)`, "+1ずつ")}
      ${row(wk >= 50, `今週 50 問 AC(${Math.min(wk, 50)}/50)`, "+15")}
      ${row(wk >= 100, `今週 100 問 AC(${Math.min(wk, 100)}/100)`, "+15")}
      ${(() => { const ep = evPointsNow(), ns = EV_STEPS.find(s => s.coin && s.p > ep); return ns ? row(false, `${eventOf().name}で ${ns.p} pt(今 ${ep} pt)`, `+${ns.coin}`) : ""; })()}
      ${next ? row(false, `${next[0]} 日連続(あと ${next[0] - sk.cur > 0 ? next[0] - sk.cur : next[0]} 日)`, `+${next[1]}`) : ""}
      ${row(!!om, om ? `おみくじ:<b>${om.f.name}</b>` : "おみくじを引く(1日1回)", om ? (om.f.back ? `+${om.f.back}` : "") : `<button class="linkbtn small" data-go="shop" data-stab="omikuji">引く</button>`)}
    </ul>
    <p class="small muted">AC(問題ごとに1日1回)+1,本番 +10,実績 +20 もあります.<button class="linkbtn small" data-go="shop">コインの使い道 →</button></p>
  </details>`;
}
function bindBonus() {
  const b = $("#stamp-go"); if (b) b.onclick = () => pressStamp();
  const om = $("#omikuji-home"); if (om) om.onclick = drawOmikuji;
  const d = document.querySelector("details.bonus"); // 開いたかどうかを覚えておく(端末ごと)
  if (d) d.ontoggle = () => { if (!!S.prefs.bonusOpen !== d.open) { S.prefs.bonusOpen = d.open; save(); } };
}

/* ---------------- 週替わりの限定品・本日限定セール ---------------- */
const weeklyItems = (t = shopNow()) => pickBy("weekly:" + weekKey(t), [...ITEM_BY.values()].filter(x => x.weekly), 3);
const inWeekly = (x, t = shopNow()) => weeklyItems(t).includes(x);
const SALE_OFF = 0.3;
function saleItem(t = shopNow()) {
  const cand = [...ITEM_BY.values()].filter(x => x.price > 0 && !x.lux && !x.reward && !x.need && !CONSUMABLE.has(kindOf(x.id)) && (!x.season || inSeason(x.season, t)) && (!x.weekly || inWeekly(x, t)));
  return pickBy("sale:" + dateKey(t), cand, 1)[0];
}
// 今の値段(本日限定セールなら 30% 引き.5枚単位)
function priceNow(x) { const s = saleItem(); return s && s.id === x.id ? Math.max(5, Math.round(x.price * (1 - SALE_OFF) / 5) * 5) : x.price; }
// 限定品の枠のボタン.おやつは使い切り(あげる),ほかは買う
function limitedAction(x, kind, own, price, have) {
  const coin = `${COIN_SVG}${price !== x.price ? `<s>${x.price}</s> ` : ""}${price}`;
  if (kind === "treat") return petOn() ? `<button class="btn sm" data-feed="${x.id}" ${have < price ? "disabled" : ""}>${coin} あげる</button>` : `<button class="btn ghost sm" data-go="shop" data-stab="pet">先に相棒を迎える</button>`;
  if (own) return `<span class="tag on">購入済み</span>`;
  return `<button class="btn sm" data-buy="${x.id}" ${have < price ? "disabled" : ""}>${coin}</button>`;
}
function limitedHTML() {
  const s = saleItem(), w = weeklyItems(), have = Math.max(0, coins());
  const card = (x, label, price) => {
    const kind = kindOf(x.id), own = ownsItem(x.id);
    return `<div class="lim"><span class="ltag">${label}</span>${previewHTML(kind, x)}<b>${esc(x.name)}</b><span class="small muted">${SHOP_TABS[kind]}</span>
      ${limitedAction(x, kind, own, price, have)}</div>`;
  };
  return `<section class="limited"><h2><span class="nw">限定品</span> <span class="small muted">今週はあと ${weekLeft()} 日</span> <button class="linkbtn small" data-golim="1">期間限定をすべて見る →</button></h2>
    <div class="lims">${s ? card(s, "本日限定 30%OFF", priceNow(s)) : ""}${w.map(x => card(x, "今週だけ", priceNow(x))).join("")}</div></section>`;
}

/* ---------------- おみくじ(1日1回.結果は英語のことわざつき) ---------------- */
const OMIKUJI_PRICE = 10;
const FORTUNES = [
  { name: "大吉", p: 0.1, back: 30, say: "最高の1日!難しい問題にも挑戦してみよう." },
  { name: "中吉", p: 0.2, back: 10, say: "いい流れ.今日は復習が実を結ぶ日." },
  { name: "小吉", p: 0.25, back: 0, say: "小さな積み重ねが力になる日." },
  { name: "吉", p: 0.3, back: 0, say: "いつもどおりが一番.1問ずつ進もう." },
  { name: "末吉", p: 0.15, back: 0, say: "あとから運が向いてくる.続けることが大事." }
];
const PROVERBS = [
  ["Practice makes perfect.", "練習が完璧をつくる(習うより慣れろ)."],
  ["The early bird catches the worm.", "早起きの鳥は虫を捕まえる(早起きは三文の徳)."],
  ["Rome wasn't built in a day.", "ローマは1日にして成らず."],
  ["Slow and steady wins the race.", "ゆっくり着実に進む者が勝つ(急がば回れ)."],
  ["Where there's a will, there's a way.", "意志あるところに道は開ける."],
  ["Knowledge is power.", "知識は力なり."],
  ["Every cloud has a silver lining.", "どんな雲にも銀の裏地がある(悪いことにもよい面がある)."],
  ["Actions speak louder than words.", "行動は言葉より雄弁だ."],
  ["Better late than never.", "遅くてもしないよりはまし."],
  ["Little by little, one travels far.", "少しずつでも遠くまで行ける(塵も積もれば山となる)."],
  ["No pain, no gain.", "苦労なくして得るものなし."],
  ["Time is money.", "時は金なり."],
  ["Two heads are better than one.", "2人の頭は1人よりよい(三人寄れば文殊の知恵)."],
  ["Strike while the iron is hot.", "鉄は熱いうちに打て."],
  ["Don't put off until tomorrow what you can do today.", "今日できることを明日に延ばすな."],
  ["A journey of a thousand miles begins with a single step.", "千里の道も一歩から."],
  ["Seeing is believing.", "百聞は一見にしかず."],
  ["Learn from your mistakes.", "失敗から学べ(失敗は成功のもと)."],
  ["Fortune favors the bold.", "幸運は勇敢な者に味方する."],
  ["Honesty is the best policy.", "正直は最善の策."],
  ["It's never too late to learn.", "学ぶのに遅すぎることはない."],
  ["The pen is mightier than the sword.", "ペンは剣よりも強し."],
  ["All roads lead to Rome.", "すべての道はローマに通ず."],
  ["Easy come, easy go.", "得やすいものは失いやすい(悪銭身につかず)."],
  ["When in Rome, do as the Romans do.", "ローマではローマ人のするようにせよ(郷に入っては郷に従え)."],
  ["The best things in life are free.", "人生で最高のものはただだ."],
  ["Every expert was once a beginner.", "どんな達人も,かつては初心者だった."],
  ["Success is the sum of small efforts.", "成功は小さな努力の積み重ねだ."],
  ["You reap what you sow.", "まいた種は自分で刈り取る(自業自得)."],
  ["Hope for the best, prepare for the worst.", "最善を望み,最悪に備えよ."]
];
const omikujiDraws = () => Object.entries(S.uses || {}).filter(([, v]) => String(v).startsWith("omikuji:")).map(([t]) => +t).sort((a, b) => a - b);
function omikujiResult(t) {
  const r = seeded("omikuji:" + t), x = r();
  let acc = 0, f = FORTUNES[FORTUNES.length - 1];
  for (const c of FORTUNES) { acc += c.p; if (x < acc) { f = c; break; } }
  const pv = PROVERBS[Math.floor(r() * PROVERBS.length)];
  return { t, f, en: pv[0], ja: pv[1], no: 1 + Math.floor(r() * 100) }; // no:みくじ棒の番号(演出だけに使う)
}
function omikujiToday() { const k = dateKey(Date.now()), t = omikujiDraws().find(t => dateKey(t) === k); return t ? omikujiResult(t) : null; }
// 大吉・中吉で戻ってくるコイン(coinParts で数える)
function omikujiBack() { const rs = omikujiDraws().map(omikujiResult).filter(r => r.f.back); return { n: rs.length, c: rs.reduce((a, r) => a + r.f.back, 0) }; }
function drawOmikuji() {
  if (omikujiToday()) return;
  if (coins() < OMIKUJI_PRICE) { toast(`コインが ${OMIKUJI_PRICE - Math.max(0, coins())} 枚足りません.`); return; }
  const t = Date.now();
  S.uses = Object.assign({}, S.uses, { [t]: "omikuji:" + dateKey(t) }); save();
  skillTick("omikuji");
  render();
  omikujiFx(omikujiResult(t)); // 結果は保存してから演出する(途中で閉じても失われない)
}
/* おみくじの演出:みくじ箱を振る → 棒が出る(番号)→ おみくじの紙が開いて結果.押すと飛ばせる.動きを減らす設定ではすぐ結果 */
let ofxTimers = [];
function closeOmikujiFx() { ofxTimers.forEach(clearTimeout); ofxTimers = []; const el = document.getElementById("ofx"); if (el) el.remove(); }
const OFX_CLS = { 大吉: "o-dai", 中吉: "o-chu", 小吉: "o-sho", 吉: "o-kichi", 末吉: "o-sue" };
function omikujiFx(r) {
  closeOmikujiFx();
  const el = document.createElement("div");
  el.id = "ofx"; el.className = `ofx ${OFX_CLS[r.f.name] || ""}`; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "おみくじの結果");
  el.innerHTML = `<div class="ostage" id="ostage">
      <div class="ostick" id="ostick"><span>第${r.no}番</span></div>
      <svg class="obox" id="obox" viewBox="0 0 80 110" aria-hidden="true"><path d="M14 22L40 8L66 22V96L40 108L14 96Z" fill="#C8102E" stroke="#8E0B21" stroke-width="2"/><path d="M40 8V108" stroke="#8E0B21" stroke-width="1.5" opacity=".5"/><rect x="26" y="40" width="28" height="44" rx="3" fill="#FFF7E6"/><text x="40" y="56" font-size="11" text-anchor="middle" fill="#8E0B21" font-weight="700">御</text><text x="40" y="69" font-size="11" text-anchor="middle" fill="#8E0B21" font-weight="700">神</text><text x="40" y="82" font-size="11" text-anchor="middle" fill="#8E0B21" font-weight="700">籤</text></svg>
    </div>
    <div class="oslip" id="oslip" hidden>
      <span class="ono small">第${r.no}番</span>
      <b class="okind">${r.f.name}</b>
      <p class="osay">${esc(r.f.say)}</p>
      <p class="oen en">${esc(r.en)}</p><p class="oja small">${esc(r.ja)}</p>
      ${r.f.back ? `<p class="oback">${COIN_SVG}コイン +${r.f.back}</p>` : ""}
    </div>
    <p class="gskip small" id="oskip">押すと飛ばせます</p>
    <button class="btn" id="ofx-ok" hidden>OK</button>`;
  document.body.append(el);
  let shown = false;
  const reveal = () => {
    if (shown) return; shown = true;
    ofxTimers.forEach(clearTimeout); ofxTimers = [];
    el.querySelector("#ostage").hidden = true; el.querySelector("#oskip").hidden = true;
    el.querySelector("#oslip").hidden = false; el.querySelector("#ofx-ok").hidden = false;
    if (r.f.name === "大吉") playFx("fx:goldshower"); else if (r.f.name === "中吉") playFx("fx:stars");
  };
  el.querySelector("#ofx-ok").onclick = e => { e.stopPropagation(); closeOmikujiFx(); };
  el.onclick = () => reveal();
  if (reduceMotion()) { reveal(); return; }
  el.querySelector("#obox").classList.add("shake");
  ofxTimers.push(setTimeout(() => el.querySelector("#ostick").classList.add("out"), 1100));
  ofxTimers.push(setTimeout(reveal, 2000));
}
// ホームのおみくじ.今日まだ引いていなければ上の方に「引く」を出し(その場で引ける),引いたあとは結果とことわざを小さく出す
function omikujiHomeHTML(top) {
  const r = omikujiToday();
  if (top) {
    if (r) return "";
    const have = Math.max(0, coins()), ok = have >= OMIKUJI_PRICE;
    return `<div class="okhome todo"><span class="okic" aria-hidden="true">🎋</span><div class="okt"><b>今日のおみくじ</b><span class="small muted">まだ引いていません.大吉ならコイン +30,中吉なら +10</span></div>
      <button class="btn sm" id="omikuji-home" ${ok ? "" : "disabled"}>${COIN_SVG}${OMIKUJI_PRICE} で引く</button>${ok ? "" : `<span class="small muted okneed">コインが ${OMIKUJI_PRICE - have} 枚足りません</span>`}</div>`;
  }
  if (!r) return "";
  return `<button class="okhome done" data-go="shop" data-stab="omikuji"><span class="okic" aria-hidden="true">🎋</span><div class="okt"><b>今日のおみくじ:<span class="okname">${r.f.name}</span>${r.f.back ? ` <span class="small">コイン +${r.f.back}</span>` : ""}</b><span class="small en">${esc(r.en)}</span><span class="small muted">${esc(r.ja)}</span></div></button>`;
}
function omikujiHTML() {
  const r = omikujiToday(), have = Math.max(0, coins());
  return `<div class="omikuji">${r
    ? `<div class="okres"><div class="okf">${r.f.name}</div><p>${esc(r.f.say)}${r.f.back ? `<b>コイン +${r.f.back}</b>` : ""}</p><p class="en"><b>${esc(r.en)}</b></p><p class="small muted">${esc(r.ja)}</p></div><p class="small muted">また明日引けます.</p>`
    : `<p>1日1回,${OMIKUJI_PRICE} コインで引けます.大吉ならコイン +30,中吉なら +10.英語のことわざが1つ付きます.</p><button class="btn" id="omikuji-go" ${have < OMIKUJI_PRICE ? "disabled" : ""}>${COIN_SVG}${OMIKUJI_PRICE} で引く</button>`}
    <p class="small muted">これまでに ${omikujiDraws().length} 回引きました.</p></div>`;
}
