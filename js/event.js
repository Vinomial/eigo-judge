"use strict";
/* 英語ジャッジ:週替わりのイベント(画面 event)
 *   週(月曜〜日曜)ごとに1つのイベントが開かれる(単語ウィーク → 文法ウィーク → 長文ウィーク → 語根フェス → 総力戦ウィーク の順にくり返す.EV_EPOCH の週が最初).
 *   イベントの分野の問題を AC するとイベントポイント(問題ごとに1日1回.長文の設問は2pt,初めての AC はさらに +1pt).
 *   ポイントは解答の履歴(att)から数えるので保存しない(早解きは att に入れないので数えない).
 *   ポイントの節目(EV_STEPS)でコインと,そのイベントだけの品(ステッカー・称号の句・スタンプ・相棒)がもらえる.
 *     品物は ev(イベント)と ept(必要なポイント)を持ち,そのイベントの週のどれかで ept に届いていれば持っている(ownsItem).
 *   イベントの週だけ:ショップにそのイベントのテーマが並び(品物の evshop),ガチャにそのイベントの品が入る(品物の evg).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言(と,先に読み込んだファイルの値を使う初期化)だけにし,起動の処理は main.js に置く. */

const EV_EPOCH = "2026-11-30"; // 最初のイベント(単語ウィーク)の週の月曜日
// 問題 id の分野(語根・語法・つづりは id の形で分かる)
function idDom(id) {
  if (id.startsWith("sp_")) return "spell";
  if (id.startsWith("root_") || id.startsWith("affix_")) return "root";
  if (id.startsWith("us_")) return "usage";
  const x = Q_BY.get(id); return x ? x.dom : null;
}
const EVENTS = [
  { id: "word", name: "単語ウィーク", e: "🔤", how: "単語とつづり入力の AC", match: id => ["word", "spell"].includes(idDom(id)) },
  { id: "grammar", name: "文法ウィーク", e: "📐", how: "文法と語法(自動詞と他動詞など)の AC", match: id => ["grammar", "usage"].includes(idDom(id)) },
  { id: "reading", name: "長文ウィーク", e: "📰", how: "長文の設問の AC(1問 2pt)", match: id => idDom(id) === "reading", w: 2 },
  { id: "root", name: "語根フェス", e: "🌱", how: "語根の問題と,語根から導ける単語の AC", match: id => idDom(id) === "root" || (idDom(id) === "word" && !!rootOf(WORD_BY.get(id))) || (idDom(id) === "spell" && !!rootOf(WORD_BY.get(id.slice(3)))) },
  { id: "all", name: "総力戦ウィーク", e: "⚔️", how: "すべての分野の AC", match: id => !!idDom(id) }
];
const EV_BY = new Map(EVENTS.map(e => [e.id, e]));
const EV_EPOCH_T = new Date(EV_EPOCH + "T00:00:00").getTime();
function eventOf(wk = weekKey()) {
  const i = Math.round((new Date(wk + "T12:00:00").getTime() - new Date(EV_EPOCH + "T12:00:00").getTime()) / (7 * DAY));
  return EVENTS[((i % EVENTS.length) + EVENTS.length) % EVENTS.length];
}
const nextWeek = wk => weekKey(new Date(wk + "T12:00:00").getTime() + 7 * DAY);
// ポイントの節目.k は品物の種類(そのイベントの品),coin はコイン
const EV_STEPS = [
  { p: 20, coin: 30 }, { p: 50, k: "sticker" }, { p: 90, coin: 50 }, { p: 140, k: "title" },
  { p: 200, k: "stamp" }, { p: 280, coin: 100 }, { p: 360, k: "pet" }
];
const EV_PT = k => EV_STEPS.find(s => s.k === k).p;

/* ---------------- イベントの品 ---------------- */
// [イベント, ステッカー(絵文字・名前), 称号の句(種類・名前), スタンプ, 相棒(名前・種・色の置きかえ), テーマ]
const EV_ITEMS = [
  ["word", ["🔤", "エービーシー"], ["tsuf", "語彙の鬼"], "Vocab!", ["じしょねこ", "辞書の表紙の色をしたねこ", "cat", { "#F4B860": "#3F51B5", "#E39B3F": "#303F9F", "#FCE6C4": "#E8EAF6", "#B9844A": "#1A237E" }, "#FFFFFF"],
    { name: "辞書の紙", desc: "うすいクリーム色の紙と藍色の文字", tone: "light", c: { bg: "#F7F3E8", surface: "#FFFDF7", sunk: "#EDE6D3", ink: "#1E2342", muted: "#5F6278", line: "#DCD3BC", accent: "#2E3F9E", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E0D2", hl: "#FFF0A8", deco: "linear-gradient(180deg, #F2ECDC 0%, #F9F6EE 100%)" } }],
  ["grammar", ["🧩", "パズル"], ["tpre", "文法に厳しい"], "Grammar!", ["ルールペンギン", "ノートの罫線のような青緑のペンギン", "penguin", { "#33415A": "#1F6E6A", "#3B4A66": "#2A8580", "#F5A623": "#F7D046" }],
    { name: "黒板", desc: "深い緑の黒板とチョークの文字", tone: "dark", c: { bg: "#1D3A2F", surface: "#244638", sunk: "#2B5242", ink: "#EEF3EA", muted: "#A9BFB2", line: "#3A6352", accent: "#F4E07A", on: "#1D3A2F", ac: "#8FE3A8", wa: "#F2A07B", acBg: "#2C5A44", waBg: "#5A3A2C", hl: "#3E6A55", deco: "radial-gradient(120% 80% at 50% 0%, #2A5040 0%, #1D3A2F 70%)" } }],
  ["reading", ["📰", "しんぶん"], ["tsuf", "速読家"], "Read!", ["しおりふくろう", "本のしおりのような緑のふくろう", "owl", { "#9C6B4E": "#4F8A5B", "#85593F": "#3B6E46", "#EBD7BA": "#E3F1DC", "#B48A66": "#77A97F" }],
    { name: "新聞", desc: "灰色の紙面と黒いインク", tone: "light", c: { bg: "#EFEFEC", surface: "#FAFAF7", sunk: "#E2E2DD", ink: "#1C1C1C", muted: "#5E5E5A", line: "#CFCFC8", accent: "#2B2B2B", on: "#FFFFFF", ac: "#2F7A4B", wa: "#B04A2C", acBg: "#DCEDE1", waBg: "#F2DDD5", hl: "#F4E9A8", deco: "repeating-linear-gradient(180deg, #EFEFEC 0 22px, #E9E9E5 22px 23px)" } }],
  ["root", ["🪴", "はちうえ"], ["tpre", "語根を掘る"], "Root!", ["わかばうさぎ", "若葉の色をしたうさぎ", "rabbit", { "#D9D0C7": "#A9D99B", "#F4EFEA": "#E6F6DE" }],
    { name: "若葉", desc: "芽吹いたばかりの明るい緑", tone: "light", c: { bg: "#F1F8EC", surface: "#FFFFFF", sunk: "#E1F0D7", ink: "#1D3320", muted: "#5B7360", line: "#CCE3C0", accent: "#4C9A3E", on: "#FFFFFF", ac: "#2E7D52", wa: "#B8652A", acBg: "#DAF0DF", waBg: "#F6E3D0", hl: "#F7F0B0", deco: "linear-gradient(180deg, #E5F4DA 0%, #F6FBF1 100%)" } }],
  ["all", ["⚔️", "けん"], ["tsuf", "総力戦の勇者"], "All Clear!", ["あかぐま", "燃えるような赤いくま", "bear", { "#A8744F": "#C2362F", "#D9A77E": "#E36B5E", "#E3C3A0": "#F6C9B8" }],
    { name: "決戦", desc: "黒と深い赤の戦いの色", tone: "dark", c: { bg: "#1A1012", surface: "#2A1A1D", sunk: "#352225", ink: "#F6E9E6", muted: "#BFA4A0", line: "#4A2F31", accent: "#E24C3B", on: "#FFFFFF", ac: "#7FD49A", wa: "#F1A35C", acBg: "#22402E", waBg: "#4D3020", hl: "#5A2E2A", deco: "radial-gradient(120% 70% at 50% 0%, #3A1A1C 0%, #1A1012 70%)" } }]
];
// ガチャ:そのイベントの週だけ出る品(SR のステッカー・N の上の句)
const EV_GACHA = [
  ["word", ["🗂️", "たんごカード"], "単語帳を抱えた"], ["grammar", ["📏", "じょうぎ"], "時制にうるさい"], ["reading", ["🔖", "しおり"], "行間を読む"],
  ["root", ["🌰", "どんぐり"], "語源好きの"], ["all", ["🛡️", "たて"], "全分野の"]
];
const EV_ALL = [];
EV_ITEMS.forEach(([ev, [se, sn], [tk, tn], stxt, [pn, pd, base, map, ink], th]) => {
  const E = EV_BY.get(ev), from = `${E.name}のごほうび`;
  const pet = { id: `pet:ev${ev}`, name: pn, desc: pd, price: 0, ev, ept: EV_PT("pet"), art: Object.assign({ base, map }, ink ? { ink } : {}) };
  const items = [
    ["sticker", { id: `stk:ev${ev}`, e: se, name: sn, desc: from, price: 0, ev, ept: EV_PT("sticker") }],
    [tk, { id: `${tk}:ev${ev}`, name: tn, desc: `称号の${tk === "tpre" ? "上" : "下"}の句(${from})`, price: 0, ev, ept: EV_PT("title") }],
    ["stamp", { id: `stamp:ev${ev}`, name: stxt, desc: `正解スタンプ(${from})`, price: 0, ev, ept: EV_PT("stamp"), txt: stxt }],
    ["pet", pet],
    ["theme", Object.assign({ id: `ev${ev}`, price: 250, evshop: ev }, th)]
  ];
  items.forEach(([k, x]) => { ITEMS[k].push(x); ITEM_BY.set(x.id, x); EV_ALL.push(x); });
  THEME_BY.set(`ev${ev}`, items[4][1]);
  PET_ART[`ev${ev}`] = pet.art; PET_VOICE[`ev${ev}`] = PET_VOICE[base] || ""; PET_POWER[pet.id] = 2;
});
EV_GACHA.forEach(([ev, [se, sn], pre]) => {
  const name = EV_BY.get(ev).name;
  [{ k: "sticker", x: { id: `stk:gev${ev}`, e: se, name: sn, desc: `${name}のガチャで出るステッカー`, price: 0, gacha: "SR", evg: ev } },
   { k: "tpre", x: { id: `tpre:gev${ev}`, name: pre, desc: `称号の上の句(${name}のガチャ)`, price: 0, gacha: "N", evg: ev } }]
    .forEach(({ k, x }) => { ITEMS[k].push(x); ITEM_BY.set(x.id, x); GACHA_POOL.push(x); });
});

/* ---------------- ポイント ---------------- */
let EV_CACHE = { k: "", pts: new Map() };
// 週ごとのイベントポイント(Map 週 → pt).解答の履歴から数える
function evPoints() {
  const n = S.att.length, k = n + ":" + (n ? S.att[n - 1][1] : 0);
  if (EV_CACHE.k === k) return EV_CACHE.pts;
  const first = new Set(), seen = new Set(), pts = new Map();
  for (const [id, t, ok] of S.att) {
    if (!ok) continue;
    const isFirst = !first.has(id); first.add(id);
    if (t < EV_EPOCH_T) continue;
    const wk = weekKey(t), ev = eventOf(wk);
    if (!ev.match(id)) continue;
    const key = id + "|" + dateKey(t);
    if (seen.has(key)) continue;
    seen.add(key);
    pts.set(wk, (pts.get(wk) || 0) + (ev.w || 1) + (isFirst ? 1 : 0));
  }
  EV_CACHE = { k, pts };
  return pts;
}
const evPointsNow = (wk = weekKey()) => evPoints().get(wk) || 0;
const ownsEv = x => [...evPoints()].some(([wk, p]) => p >= x.ept && eventOf(wk).id === x.ev);
// イベントのコイン(節目ごと).coinParts に足す
function evCoins() {
  let n = 0, c = 0;
  for (const [, p] of evPoints()) EV_STEPS.forEach(s => { if (s.coin && p >= s.p) { n++; c += s.coin; } });
  return { n, c };
}
const evItem = (ev, k) => EV_ALL.find(x => x.ev === ev && (k === "title" ? /^t(pre|suf):/.test(x.id) : kindOf(x.id) === k));

/* ---------------- 画面 ---------------- */
function stepHTML(ev, s, p) {
  const got = p >= s.p, x = s.k ? evItem(ev.id, s.k) : null;
  const pv = x ? (s.k === "title" ? `<span class="sw titlesw"><span class="titlechip">${esc(x.name)}</span></span>` : previewHTML(kindOf(x.id), x)) : `<span class="sw stksw evcoin">${COIN_SVG}<b>${s.coin}</b></span>`;
  return `<div class="evstep${got ? " got" : ""}"><div class="evpv">${pv}</div><div><b>${s.p} pt</b><span class="small">${x ? esc(x.name) : `コイン ${s.coin} 枚`}</span>${got ? `<span class="small up">もらった</span>` : `<span class="small muted">あと ${s.p - p} pt</span>`}</div></div>`;
}
function evBarHTML(p) {
  const max = EV_STEPS[EV_STEPS.length - 1].p;
  return `<div class="evbar" role="img" aria-label="${p} pt"><span style="width:${Math.min(100, 100 * p / max).toFixed(1)}%"></span>${EV_STEPS.map(s => `<i style="left:${(100 * s.p / max).toFixed(1)}%" class="${p >= s.p ? "on" : ""}"></i>`).join("")}</div>`;
}
// ホームのイベントの帯
function eventHomeHTML() {
  const wk = weekKey(), ev = eventOf(wk), p = evPointsNow(wk), next = EV_STEPS.find(s => s.p > p);
  return `<button class="evcard ev-${ev.id}" data-go="event"><span class="eve" aria-hidden="true">${ev.e}</span><span class="evt"><b>${ev.name} 開催中</b><span class="small">あと ${weekLeft(Date.now())} 日 · <b>${p} pt</b>${next ? ` · 次のごほうびまで ${next.p - p} pt` : " · ごほうびをすべてもらいました"}</span>${evBarHTML(p)}</span></button>`;
}
function renderEvent() {
  const wk = weekKey(), ev = eventOf(wk), p = evPointsNow(wk), have = Math.max(0, coins());
  const shop = EV_ALL.filter(x => x.evshop === ev.id);
  const gacha = GACHA_POOL.filter(x => x.evg === ev.id);
  const sched = [1, 2, 3, 4].map(i => { let w = wk; for (let j = 0; j < i; j++) w = nextWeek(w); return `<li>${weekRange(w)}:${eventOf(w).e} ${eventOf(w).name}</li>`; }).join("");
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">イベント · ${weekRange(wk)}(あと ${weekLeft(Date.now())} 日)</div><b class="dtitle">${ev.e} ${ev.name}</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <div class="evhero ev-${ev.id}"><p><b>${esc(ev.how)}</b>でイベントポイントがたまります.問題ごとに1日1回まで,初めての AC は +1 pt.</p>
      <div class="evpt"><b>${p}</b> pt</div>${evBarHTML(p)}
      <div class="row"><button class="btn" id="ev-go">${ev.id === "reading" ? "長文を解く" : ev.id === "root" ? "語根の問題を解く" : ev.id === "grammar" ? "文法を解く" : ev.id === "word" ? "単語を解く" : "おまかせで解く"}</button><button class="btn ghost" data-go="modes">いろいろな練習</button></div></div>
    <h2>ごほうび</h2><div class="evsteps">${EV_STEPS.map(s => stepHTML(ev, s, p)).join("")}</div>
    <p class="small muted">ごほうびの品はこのイベントだけのものです.次に同じイベントが来たときも,まだの品をもらえます.</p>
    <h2>イベントの間だけ</h2>
    <div class="items">${(() => { const keep = shopTab; shopTab = "theme"; const h = shop.map(x => itemCardHTML(x, have)).join(""); shopTab = keep; return h; })()}</div>
    ${gacha.length ? `<p class="small">ガチャに「${gacha.map(x => esc(x.name)).join("」「")}」が入っています. <button class="linkbtn small" data-go="shop" data-stab="gacha">ガチャを引く →</button></p>` : ""}
    <h2>これからのイベント</h2><ul class="small evsched">${sched}</ul>`;
  $("#ev-go").onclick = () => {
    if (ev.id === "root") startRoots("all", "event"); else startSolve(ev.id === "all" ? "word" : ev.id, null, null, ev.name, "event");
  };
  $$("[data-buy]").forEach(b => b.onclick = () => buyItem(b.dataset.buy));
  $$("[data-use]").forEach(b => b.onclick = () => { useItem("theme", b.dataset.use); render(); });
  $$("[data-try]").forEach(b => b.onclick = () => { previewTheme = b.dataset.try; applyTheme(previewTheme); });
}
