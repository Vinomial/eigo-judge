"use strict";
/* 英語ジャッジ:週替わりのイベント(画面 event)
 *   週(月曜〜日曜)ごとに1つのイベントが開かれる.EV_V2 の週より前は最初の5つ(EV_EPOCH の週から順に),
 *     EV_V2 の週からは EV_ORDER2 の9つを順にくり返す(イベントを足すときは,過去の週のイベントが変わらないよう,切り替えの週を新しく作る).
 *   ログインボーナス(EV_LOGIN):イベントの週に1日1回受け取れる(S.uses に "evlogin:日付").7回目まで,コインとガチャチケット.
 *   カレンダー(画面 evcal):これからのイベント・季節のガチャ・季節の限定品を月の表と週の一覧で見せる.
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
  { id: "all", name: "総力戦ウィーク", e: "⚔️", how: "すべての分野の AC", match: id => !!idDom(id) },
  // 2026-12-07 の週から(EV_ORDER2)
  { id: "spell", name: "つづりウィーク", e: "✍️", how: "つづり入力の AC(1語 2pt)", match: id => idDom(id) === "spell", w: 2 },
  { id: "usage", name: "語法ウィーク", e: "🔗", how: "語法と文法の AC", match: id => ["usage", "grammar"].includes(idDom(id)) },
  { id: "review", name: "復習ウィーク", e: "🔁", how: "前に間違えた問題の AC(1問 2pt)", match: (id, z) => !!idDom(id) && z.wasWA, w: 2 },
  { id: "challenge", name: "難問チャレンジ", e: "⛰️", how: "難易度 1200 以上の問題の AC(1問 2pt)", match: id => { const x = Q_BY.get(id); return !!x && (x.q.d0 || x.q.d) >= 1200; }, w: 2 }
];
// 行事のフェス:その日(md)を含む週は,ふつうのイベントの代わりに開く(EV_V2 より後の週だけ).
// すべての分野の AC でポイント(総力戦と同じ)で,ごほうびが豪華(EV_STEPS_SP・EV_LOGIN_SP)
const EV_SPECIAL = [
  { id: "newyear", md: "01-01", name: "お正月フェス", e: "🎍" },
  { id: "valentine", md: "02-14", name: "バレンタインフェス", e: "💝" },
  { id: "hanami", md: "04-01", name: "さくらフェス", e: "🌸" },
  { id: "tanabata", md: "07-07", name: "七夕フェス", e: "🎋" },
  { id: "halloween", md: "10-31", name: "ハロウィンフェス", e: "🎃" },
  { id: "christmas", md: "12-25", name: "クリスマスフェス", e: "🎄" }
];
EV_SPECIAL.forEach(s => EVENTS.push({ id: s.id, name: s.name, e: s.e, sp: true, how: "すべての分野の AC(ごほうびが豪華なフェス)", match: id => !!idDom(id) }));
const EV_V2 = "2026-12-07"; // この週から EV_ORDER2 で回す
const EV_ORDER2 = ["grammar", "challenge", "reading", "spell", "root", "review", "usage", "all", "word"];
const EV_BY = new Map(EVENTS.map(e => [e.id, e]));
const EV_EPOCH_T = new Date(EV_EPOCH + "T00:00:00").getTime();
const weeksBetween = (a, b) => Math.round((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / (7 * DAY));
function eventOf(wk = weekKey()) {
  const mod = (i, n) => ((i % n) + n) % n;
  if (wk < EV_V2) return EVENTS[mod(weeksBetween(EV_EPOCH, wk), 5)]; // 最初の5つ(過去の週は変えない)
  const sp = specialOf(wk); if (sp) return sp;
  return EV_BY.get(EV_ORDER2[mod(weeksBetween(EV_V2, wk), EV_ORDER2.length)]);
}
// その週に行事があればフェス
const specialOf = wk => { const md = new Set(weekDays(wk).map(d => d.slice(5))); const s = EV_SPECIAL.find(x => md.has(x.md)); return s ? EV_BY.get(s.id) : null; };
const nextWeek = wk => weekKey(new Date(wk + "T12:00:00").getTime() + 7 * DAY);
// ポイントの節目.k は品物の種類(そのイベントの品),coin はコイン
const EV_STEPS = [
  { p: 20, coin: 30 }, { p: 50, k: "sticker" }, { p: 90, coin: 50 }, { p: 140, k: "title" },
  { p: 200, k: "stamp" }, { p: 280, coin: 100 }, { p: 360, k: "pet" }
];
const EV_PT = k => EV_STEPS.find(s => s.k === k).p;
// フェスの節目(品物の pt はふつうのイベントと同じ.コインが多く,ガチャチケットの節目がある)
const EV_STEPS_SP = [
  { p: 20, coin: 50 }, { p: 50, k: "sticker" }, { p: 90, coin: 80 }, { p: 140, k: "title" }, { p: 200, k: "stamp" },
  { p: 280, coin: 150 }, { p: 360, k: "pet" }, { p: 450, ticket: 3 }, { p: 550, coin: 200 }
];
const stepsOf = ev => (ev.sp ? EV_STEPS_SP : EV_STEPS);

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
    { name: "決戦", desc: "黒と深い赤の戦いの色", tone: "dark", c: { bg: "#1A1012", surface: "#2A1A1D", sunk: "#352225", ink: "#F6E9E6", muted: "#BFA4A0", line: "#4A2F31", accent: "#E24C3B", on: "#FFFFFF", ac: "#7FD49A", wa: "#F1A35C", acBg: "#22402E", waBg: "#4D3020", hl: "#5A2E2A", deco: "radial-gradient(120% 70% at 50% 0%, #3A1A1C 0%, #1A1012 70%)" } }],
  ["spell", ["🖋️", "ペン"], ["tsuf", "つづりの職人"], "Spelled!", ["えんぴつぎつね", "えんぴつのような黄色いきつね", "fox", { "#F08A3C": "#F2C230", "#5A3420": "#3A3A3A", "#6B3A1E": "#C98F00" }],
    { name: "原稿用紙", desc: "生成りの紙と赤います目", tone: "light", c: { bg: "#FBF7EE", surface: "#FFFDF8", sunk: "#F1E9D6", ink: "#2B2420", muted: "#6E6359", line: "#E8C9C0", accent: "#C2412D", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E1D6", hl: "#FFF1B8", deco: "linear-gradient(180deg, #F8EFE0 0%, #FDFAF3 100%)" } }],
  ["usage", ["🔗", "くさり"], ["tpre", "前置詞に強い"], "Good usage!", ["ふじハムスター", "藤の花の色をしたハムスター", "hamster", { "#E9B97A": "#B39DDB" }],
    { name: "藤", desc: "やわらかな藤色", tone: "light", c: { bg: "#F5F1FA", surface: "#FFFFFF", sunk: "#E9E1F3", ink: "#2A2238", muted: "#6B6080", line: "#D9CDEA", accent: "#7B57B8", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E1D6", hl: "#F3E8FF", deco: "linear-gradient(180deg, #EEE6F8 0%, #FAF7FD 100%)" } }],
  ["review", ["🪃", "ブーメラン"], ["tsuf", "復習の達人"], "Fixed!", ["そらいぬ", "夕方の空のような青灰色のいぬ", "dog", { "#E3B07A": "#9FB7C9", "#A86B3C": "#5E7A90", "#C8894F": "#7F99AD" }],
    { name: "夕暮れ", desc: "茜色から藍色へのグラデーション", tone: "light", c: { bg: "#FBF1EA", surface: "#FFFFFF", sunk: "#F3E1D6", ink: "#2C2230", muted: "#76606A", line: "#EBCFC2", accent: "#C8553D", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E1D6", hl: "#FFE6CC", deco: "linear-gradient(180deg, #F7D9C4 0%, #EDE3F2 100%)" } }],
  ["newyear", ["⛩️", "じんじゃ"], ["tpre", "初夢を見た"], "Happy New Year!", ["ししまいいぬ", "獅子舞のような赤と緑のいぬ", "dog", { "#E3B07A": "#D84343", "#A86B3C": "#2E7D32", "#C8894F": "#B71C1C" }],
    { name: "初日の出", desc: "夜明けの金色と紅白", tone: "light", c: { bg: "#FFF7EC", surface: "#FFFFFF", sunk: "#FCE9D2", ink: "#2B1F1A", muted: "#7A6356", line: "#F2D7BE", accent: "#C8102E", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E1D6", hl: "#FFE9A8", deco: "linear-gradient(180deg, #FFE3B8 0%, #FFF7EC 60%)" } }],
  ["valentine", ["💌", "ラブレター"], ["tsuf", "チョコの使者"], "With love!", ["チョコくま", "チョコレート色のくま", "bear", { "#A8744F": "#5D3A24", "#D9A77E": "#E8A0B4", "#E3C3A0": "#C98B5E" }],
    { name: "チョコレート", desc: "ミルクチョコといちごの色", tone: "light", c: { bg: "#FAF1EC", surface: "#FFFFFF", sunk: "#F1E1D8", ink: "#3A2219", muted: "#7E6257", line: "#EBD2C6", accent: "#8B4A2B", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E1D6", hl: "#FFD9E4", deco: "linear-gradient(180deg, #F6E0D6 0%, #FDF6F2 100%)" } }],
  ["hanami", ["🎴", "はなふだ"], ["tpre", "花より単語の"], "Bloom!", ["はなみハムスター", "桜もちのような桃色のハムスター", "hamster", { "#E9B97A": "#F4B6C8" }],
    { name: "花霞", desc: "うすい桃色にかすむ春の空", tone: "light", c: { bg: "#FDF3F6", surface: "#FFFFFF", sunk: "#F8E2EA", ink: "#3A2430", muted: "#7E6472", line: "#F1D3DE", accent: "#D45D8A", on: "#FFFFFF", ac: "#2E7D52", wa: "#B5552B", acBg: "#DDEFE2", waBg: "#F6E1D6", hl: "#FFE3EC", deco: "linear-gradient(180deg, #FBE3EC 0%, #FDF7F9 100%)" } }],
  ["tanabata", ["🌠", "ながれる星"], ["tsuf", "願いをかなえる人"], "Wish!", ["ほしペンギン", "夜空の色に星のくちばしのペンギン", "penguin", { "#33415A": "#1E2A5A", "#3B4A66": "#2B3A7A", "#F5A623": "#F2D45C" }],
    { name: "天の川", desc: "紺の夜空にかかる星の川", tone: "dark", c: { bg: "#0E1430", surface: "#18204A", sunk: "#202A5C", ink: "#EEF0FF", muted: "#A9B0D9", line: "#2E3870", accent: "#F2D45C", on: "#0E1430", ac: "#6FD3A0", wa: "#F2A65E", acBg: "#1E3B33", waBg: "#45301A", hl: "#2C3570", deco: "linear-gradient(180deg, #0B1028 0%, #1B2556 100%)" } }],
  ["halloween", ["🍭", "キャンディ"], ["tpre", "かぼちゃ頭の"], "Spooky!", ["まじょねこ", "魔女の帽子が似合う紫のねこ", "cat", { "#F4B860": "#6A4C93", "#E39B3F": "#4B2E6F", "#FCE6C4": "#C9B6E4", "#B9844A": "#FF8A2A" }],
    { name: "かぼちゃランタン", desc: "だいだい色の明かりと夜の紫", tone: "dark", c: { bg: "#1F1426", surface: "#2B1C35", sunk: "#362442", ink: "#FBEFE2", muted: "#C2A9C8", line: "#46305A", accent: "#FF8A2A", on: "#1F1426", ac: "#7BD08F", wa: "#F2B05E", acBg: "#1F3A2A", waBg: "#45301A", hl: "#4E3460", deco: "linear-gradient(180deg, #2A1735 0%, #1F1426 100%)" } }],
  ["christmas", ["🔔", "ベル"], ["tsuf", "サンタの弟子"], "Merry!", ["サンタくま", "赤と白のサンタのようなくま", "bear", { "#A8744F": "#D62C2C", "#D9A77E": "#FFFFFF", "#E3C3A0": "#FFFFFF" }],
    { name: "聖夜", desc: "深い緑と赤,金の飾り", tone: "dark", c: { bg: "#10231A", surface: "#183226", sunk: "#1F3D2F", ink: "#F3EEE2", muted: "#B4C2B6", line: "#2B4A3B", accent: "#E0B84A", on: "#10231A", ac: "#8FE3A8", wa: "#F2A07B", acBg: "#2C5A44", waBg: "#5A3A2C", hl: "#3A2A1A", deco: "linear-gradient(180deg, #0D1F16 0%, #1B3527 100%)" } }],
  ["challenge", ["⛰️", "やま"], ["tpre", "難問に挑む"], "Challenge!", ["いなずまひよこ", "いなずまのように光るひよこ", "chick", { "#F7C948": "#FFD400", "#FFD95A": "#FFF176", "#F2B705": "#FF9800" }],
    { name: "頂", desc: "紺の夜空と金の稜線", tone: "dark", c: { bg: "#111827", surface: "#1B2436", sunk: "#232E44", ink: "#EEF1F7", muted: "#A3ADBF", line: "#2F3B55", accent: "#E8B84A", on: "#111827", ac: "#6FD3A0", wa: "#F2A65E", acBg: "#1E3B33", waBg: "#45301A", hl: "#3A3420", deco: "linear-gradient(180deg, #0F1626 0%, #1B2436 100%)" } }]
];
// ガチャ:そのイベントの週だけ出る品(SR のステッカー・N の上の句)
const EV_GACHA = [
  ["word", ["🗂️", "たんごカード"], "単語帳を抱えた"], ["grammar", ["📏", "じょうぎ"], "時制にうるさい"], ["reading", ["🔖", "しおり"], "行間を読む"],
  ["root", ["🌰", "どんぐり"], "語源好きの"], ["all", ["🛡️", "たて"], "全分野の"],
  ["newyear", ["🗻", "ふじさん"], "福を呼ぶ"], ["valentine", ["🍫", "チョコ"], "甘い言葉の"], ["hanami", ["🍵", "おちゃ"], "花咲く"],
  ["tanabata", ["🎐", "ささかざり"], "星に願う"], ["halloween", ["🕸️", "くものす"], "いたずら好きの"], ["christmas", ["🧦", "くつした"], "雪降る夜の"],
  ["spell", ["🔠", "おおもじ"], "一字一句の"], ["usage", ["🧷", "あんぜんピン"], "語法を極めた"], ["review", ["🔍", "むしめがね"], "見直し上手の"], ["challenge", ["🧗", "クライマー"], "限界を超える"]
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
  const first = new Set(), seen = new Set(), pts = new Map(), wa = new Set();
  for (const [id, t, ok] of S.att) {
    if (!ok) { wa.add(id); continue; }
    const isFirst = !first.has(id), wasWA = wa.has(id); first.add(id); wa.delete(id);
    if (t < EV_EPOCH_T) continue;
    const wk = weekKey(t), ev = eventOf(wk);
    if (!ev.match(id, { wasWA })) continue;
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
  for (const [wk, p] of evPoints()) stepsOf(eventOf(wk)).forEach(s => { if (s.coin && p >= s.p) { n++; c += s.coin; } });
  return { n, c };
}
// フェスの節目でもらったガチャチケット(ticketParts から)
const evTickets = () => [...evPoints()].reduce((a, [wk, p]) => a + stepsOf(eventOf(wk)).filter(s => s.ticket && p >= s.p).reduce((b, s) => b + s.ticket, 0), 0);
const evItem = (ev, k) => EV_ALL.find(x => x.ev === ev && (k === "title" ? /^t(pre|suf):/.test(x.id) : kindOf(x.id) === k));

/* ---------------- 画面 ---------------- */
function stepHTML(ev, s, p) {
  const got = p >= s.p, x = s.k ? evItem(ev.id, s.k) : null;
  const pv = x ? (s.k === "title" ? `<span class="sw titlesw"><span class="titlechip">${esc(x.name)}</span></span>` : previewHTML(kindOf(x.id), x)) : s.ticket ? `<span class="sw stksw evcoin">🎫<b>×${s.ticket}</b></span>` : `<span class="sw stksw evcoin">${COIN_SVG}<b>${s.coin}</b></span>`;
  return `<div class="evstep${got ? " got" : ""}"><div class="evpv">${pv}</div><div><b>${s.p} pt</b><span class="small">${x ? esc(x.name) : s.ticket ? `ガチャチケット ${s.ticket} 枚` : `コイン ${s.coin} 枚`}</span>${got ? `<span class="small up">もらった</span>` : `<span class="small muted">あと ${s.p - p} pt</span>`}</div></div>`;
}
function evBarHTML(p, steps = EV_STEPS) {
  const max = steps[steps.length - 1].p;
  return `<div class="evbar" role="img" aria-label="${p} pt"><span style="width:${Math.min(100, 100 * p / max).toFixed(1)}%"></span>${steps.map(s => `<i style="left:${(100 * s.p / max).toFixed(1)}%" class="${p >= s.p ? "on" : ""}"></i>`).join("")}</div>`;
}
// ホームのイベントの帯
function eventHomeHTML() {
  const wk = weekKey(), ev = eventOf(wk), p = evPointsNow(wk), steps = stepsOf(ev), next = steps.find(s => s.p > p);
  return `<button class="evcard ev-${ev.id}${ev.sp ? " sp" : ""}" data-go="event"><span class="eve" aria-hidden="true">${ev.e}</span><span class="evt"><b>${ev.name} 開催中</b><span class="small">あと ${weekLeft(Date.now())} 日 · <b>${p} pt</b>${next ? ` · 次のごほうびまで ${next.p - p} pt` : " · ごほうびをすべてもらいました"}</span>${evBarHTML(p, steps)}</span></button>`;
}
function renderEvent() {
  const wk = weekKey(), ev = eventOf(wk), p = evPointsNow(wk), have = Math.max(0, coins());
  const shop = EV_ALL.filter(x => x.evshop === ev.id);
  const gacha = GACHA_POOL.filter(x => x.evg === ev.id);
  const sched = [1, 2, 3, 4].map(i => { let w = wk; for (let j = 0; j < i; j++) w = nextWeek(w); return `<li>${weekRange(w)}:${eventOf(w).e} ${eventOf(w).name}</li>`; }).join("");
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">イベント · ${weekRange(wk)}(あと ${weekLeft(Date.now())} 日)</div><b class="dtitle">${ev.e} ${ev.name}</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    ${evAnnounceHTML()}<div class="evhero ev-${ev.id}${ev.sp ? " sp" : ""}"><p><b>${esc(ev.how)}</b>でイベントポイントがたまります.問題ごとに1日1回まで,初めての AC は +1 pt.</p>
      <div class="evpt"><b>${p}</b> pt</div>${evBarHTML(p, stepsOf(ev))}
      <div class="row"><button class="btn" id="ev-go">${EV_GO[ev.id] ? EV_GO[ev.id][0] : "おまかせで解く"}</button><button class="btn ghost" data-go="modes">いろいろな練習</button></div></div>
    ${evLoginHTML()}
    <h2>ごほうび${ev.sp ? ` <span class="small up">フェスは豪華!</span>` : ""}</h2><div class="evsteps">${stepsOf(ev).map(s => stepHTML(ev, s, p)).join("")}</div>
    <p class="small muted">ごほうびの品はこのイベントだけのものです.次に同じイベントが来たときも,まだの品をもらえます.</p>
    <h2>イベントの間だけ</h2>
    <div class="items">${(() => { const keep = shopTab; shopTab = "theme"; const h = shop.map(x => itemCardHTML(x, have)).join(""); shopTab = keep; return h; })()}</div>
    ${gacha.length ? `<p class="small">ガチャに${gacha.map(x => `「${esc(x.name)}」${gachaOwned().has(x.id) ? `<b class="gown">(✓ 持っている)</b>` : "(まだ持っていない)"}`).join("")}が入っています. <button class="linkbtn small" data-go="gacha">ガチャを引く →</button></p>` : ""}
    <h2>今月のイベント</h2><ul class="small evsched">${monthEvents().map(x => `<li${x.ev.sp ? ' class="sp"' : ""}>${weekRange(x.wk)}:${x.ev.e} ${esc(x.ev.name)}${x.ev.sp ? " 🎉" : ""}</li>`).join("")}</ul>
    <h2>これからのイベント</h2><ul class="small evsched">${sched}</ul>
    <div class="row"><button class="btn ghost" data-go="evcal">📆 イベントカレンダーを見る</button></div>`;
  $("#ev-go").onclick = () => (EV_GO[ev.id] ? EV_GO[ev.id][1]() : startSolve("word", null, null, ev.name, "event"));
  const lb = $("#evl-go"); if (lb) lb.onclick = () => claimEvLogin();
  $$("[data-buy]").forEach(b => b.onclick = () => buyItem(b.dataset.buy));
  $$("[data-use]").forEach(b => b.onclick = () => { useItem("theme", b.dataset.use); render(); });
  $$("[data-try]").forEach(b => b.onclick = () => { previewTheme = b.dataset.try; applyTheme(previewTheme); });
}

// 「解く」ボタン:[文字, 始める処理]
const EV_GO = {
  word: ["単語を解く", () => startSolve("word", null, null, "単語ウィーク", "event")],
  grammar: ["文法を解く", () => startSolve("grammar", null, null, "文法ウィーク", "event")],
  reading: ["長文を解く", () => startSolve("reading", null, null, "長文ウィーク", "event")],
  root: ["語根の問題を解く", () => startRoots("all", "event")],
  all: ["おまかせで解く", () => startMenu("event")],
  spell: ["つづり入力を解く", () => startSpell("event")],
  usage: ["語法の問題を解く", () => startUsage("all", "event")],
  review: ["間違えた問題を解く", () => startDrill("wa", "all", "event")],
  challenge: ["難問を解く", () => startRandom("all", 1200, 3200, "notac", "event", "難問チャレンジ")]
};
EV_SPECIAL.forEach(s => { EV_GO[s.id] = ["おすすめを解く", () => startMenu("event")]; });

/* ---------------- イベントのログインボーナス ----------------
 * イベントの週に1日1回受け取れる.その週の何回目かで中身が決まる(7回目まで).記録は S.uses { 時刻: "evlogin:日付" }. */
const EV_LOGIN = [{ c: 20 }, { c: 20 }, { t: 1 }, { c: 30 }, { c: 30 }, { c: 40 }, { t: 2 }];
const EV_LOGIN_SP = [{ c: 30 }, { t: 1 }, { c: 40 }, { t: 1 }, { c: 50 }, { c: 60 }, { t: 3 }]; // フェスの週
const loginOf = (wk = weekKey()) => (eventOf(wk).sp ? EV_LOGIN_SP : EV_LOGIN);
const evLoginDays = () => Object.values(S.uses || {}).map(String).filter(v => v.startsWith("evlogin:")).map(v => v.slice(8)).sort();
const evLoginWeek = (wk = weekKey()) => { const ds = new Set(weekDays(wk)); return [...new Set(evLoginDays())].filter(d => ds.has(d)); };
const evLoginToday = () => evLoginDays().includes(dateKey(Date.now()));
// もらった分の合計(週ごとに,受け取った回数のぶん)
function evLoginTotals() {
  const byWk = {}; [...new Set(evLoginDays())].forEach(d => { const wk = weekKey(new Date(d + "T12:00:00").getTime()); byWk[wk] = (byWk[wk] || 0) + 1; });
  let n = 0, c = 0, t = 0;
  Object.entries(byWk).forEach(([wk, k]) => loginOf(wk).slice(0, k).forEach(r => { n++; c += r.c || 0; t += r.t || 0; }));
  return { n, c, t };
}
const evLoginText = r => (r.t ? `ガチャチケット ${r.t} 枚` : `コイン ${r.c} 枚`);
function claimEvLogin(quiet = false) {
  if (evLoginToday()) return "";
  const L = loginOf(), k = evLoginWeek().length, r = L[Math.min(k, L.length - 1)];
  if (k >= L.length) return "";
  S.uses = Object.assign({}, S.uses, { [Date.now()]: "evlogin:" + dateKey(Date.now()) }); save();
  const msg = `<b>${esc(eventOf().name)}のログインボーナス(${k + 1} 日目)</b><br><span class="small">${evLoginText(r)}を受け取りました</span>`;
  if (quiet) return msg;
  toast(msg); checkBadges(); render(); return msg;
}
function evLoginHTML() {
  const got = evLoginWeek().length, today = evLoginToday(), L = loginOf();
  return `<section class="rsec evlogin"><h2>ログインボーナス <span class="small muted">${got}/${L.length}</span>${eventOf().sp ? ` <span class="small up">フェスの特別版</span>` : ""}</h2>
    <p class="small muted rnote">イベントの週に1日1回受け取れます.毎週月曜日に最初から.</p>
    <div class="evlgrid">${L.map((r, i) => `<div class="evld${i < got ? " got" : ""}${i === got && !today ? " now" : ""}"><span class="small">${i + 1} 日目</span><b>${r.t ? `🎫×${r.t}` : `${COIN_SVG}${r.c}`}</b></div>`).join("")}</div>
    ${!today && got < L.length ? `<button class="btn grow" id="evl-go">今日のログインボーナスを受け取る</button>` : `<p class="small up">${today ? "今日の分は受け取りました." : "今週の分はすべて受け取りました."}</p>`}</section>`;
}
// ホームの上に出す(まだ受け取っていない日だけ)
function evLoginHomeHTML() {
  if (evLoginToday() || evLoginWeek().length >= EV_LOGIN.length) return "";
  const k = evLoginWeek().length, ev = eventOf();
  return `<div class="okhome todo evlhome"><span class="okic" aria-hidden="true">${ev.e}</span><div class="okt"><b>${esc(ev.name)}のログインボーナス</b><span class="small muted">${k + 1} 日目:${evLoginText(loginOf()[k])}</span></div><button class="btn sm" id="evl-home">受け取る</button></div>`;
}

/* ---------------- イベントカレンダー(画面 evcal) ---------------- */
// その日の季節(季節のガチャ・限定品)
const seasonOn = t => Object.keys(SEASONS).find(k => inSeason(k, t)) || null;
function calMonthHTML(y, m) {
  const first = new Date(y, m, 1, 12), days = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, today = dateKey(Date.now());
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span class="cd empty"></span>`);
  for (let d = 1; d <= days; d++) {
    const t = new Date(y, m, d, 12).getTime(), k = dateKey(t), ev = eventOf(weekKey(t)), se = seasonOn(t);
    cells.push(`<span class="cd ev-${ev.id}${k === today ? " today" : ""}" title="${esc(ev.name)}${se ? ` · ${esc(SEASONS[se].name)}` : ""}"><b>${d}</b><i aria-hidden="true">${ev.e}</i>${se ? `<s class="cse" aria-hidden="true"></s>` : ""}</span>`);
  }
  return `<div class="calm"><h3>${y}年${m + 1}月</h3><div class="calg"><span class="cw">月</span><span class="cw">火</span><span class="cw">水</span><span class="cw">木</span><span class="cw">金</span><span class="cw sat">土</span><span class="cw sun">日</span>${cells.join("")}</div></div>`;
}
function renderEvCal() {
  const now = new Date(), wk = weekKey();
  let w = wk; const weeks = [];
  for (let i = 0; i < 10; i++) { weeks.push(w); w = nextWeek(w); }
  const rows = weeks.map(x => {
    const ev = eventOf(x), mid = new Date(x + "T12:00:00").getTime() + 3 * DAY, se = seasonOn(mid);
    return `<li class="calw ev-${ev.id}${x === wk ? " cur" : ""}"><span class="calwe" aria-hidden="true">${ev.e}</span><span class="calwb"><b>${esc(ev.name)}</b><span class="small">${weekRange(x)}${x === wk ? " · 開催中" : ""}</span><span class="small muted">${esc(ev.how)}</span>${se ? `<span class="small">🎰 ${esc(BANNERS[se].name)} · 季節の限定品</span>` : ""}</span></li>`;
  }).join("");
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">イベント</div><b class="dtitle">📆 イベントカレンダー</b></div><button class="btn ghost sm" data-go="event">← イベント</button></div>
    <p class="small muted">イベントは毎週月曜日に替わります.どの週も,ログインボーナス・週間コンテスト・ウィークリーミッションがあります.季節の間は季節のガチャと限定品(右下の印)が出ます.</p>
    <div class="calms">${calMonthHTML(now.getFullYear(), now.getMonth())}${calMonthHTML(now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear(), (now.getMonth() + 1) % 12)}</div>
    <h2>これからの10週</h2><ul class="calweeks">${rows}</ul>
    <h2>季節のガチャ・限定品の期間</h2><ul class="small">${Object.entries(SEASONS).map(([k, s]) => `<li>${esc(s.name)}:${s.from.replace("-", "/")}〜${s.to.replace("-", "/")}(${esc(BANNERS[k].name)})</li>`).join("")}</ul>`;
  bindGo();
}

/* ---------------- イベントの告知 ----------------
 * 1週間前:来週がフェスなら予告(ホーム・イベントの画面・お知らせ).ふつうのイベントも,週末(金〜日)には来週のイベントを予告する.
 * 1か月まとめて:月の初めの7日間は「今月のイベント」をまとめて出す(イベントの画面にはいつも出す). */
function monthEvents(t = Date.now()) {
  const d = new Date(t), y = d.getFullYear(), m = d.getMonth(), out = [];
  let wk = weekKey(new Date(y, m, 1, 12).getTime());
  while (true) {
    const days = weekDays(wk);
    if (days[0] > dateKey(new Date(y, m + 1, 0, 12).getTime())) break;
    out.push({ wk, ev: eventOf(wk) });
    wk = nextWeek(wk);
  }
  return out;
}
function evAnnounces(now = Date.now()) {
  const nw = nextWeek(weekKey(now)), nev = eventOf(nw), dow = (new Date(now).getDay() + 6) % 7, out = [];
  if (nev.sp) out.push({ id: "evsoon", e: "📣", text: `予告:来週(${weekRange(nw)})は ${nev.name}!ごほうびが豪華です`, urgent: false });
  else if (dow >= 4) out.push({ id: "evnext", e: "📣", text: `来週(${weekRange(nw)})は ${nev.name}`, urgent: false });
  if (new Date(now).getDate() <= 7) {
    const sps = monthEvents(now).filter(x => x.ev.sp);
    out.push({ id: "evmonth", e: "📅", text: `今月のイベント:${monthEvents(now).map(x => x.ev.name).join(" → ")}${sps.length ? `(${sps.map(x => x.ev.name).join("・")}あり)` : ""}` });
  }
  return out;
}
function evAnnounceHTML() {
  const a = evAnnounces();
  return a.length ? `<div class="evann">${a.map(x => `<button class="evannrow${x.id === "evsoon" ? " sp" : ""}" data-go="evcal"><span aria-hidden="true">${x.e}</span><span>${esc(x.text)}</span><span class="small">カレンダー →</span></button>`).join("")}</div>` : "";
}
