"use strict";
/* 英語ジャッジ:テーマとショップ
 * テーマは色の組(CSS 変数)を切り替える.「自動」は端末のライト/ダークに合わせ(style.css の既定),それ以外は <html> に直接設定する.
 * コインは保存せず,記録から毎回数える(端末間で食い違わないように).保存するのは買ったテーマ S.owned { id: 買った時刻 } だけ.
 * 使っているテーマは S.prefs.theme(端末ごと).フォント・アイコン・演出と,ショップの画面は js/shop.js.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- テーマ ----------------
 * c: 色.bg 背景,surface カード,sunk くぼみ,ink 文字,muted 薄い文字,line 線,accent 強調,on 強調の上の文字,
 *    ac / wa 正解・不正解,acBg / waBg その背景,hl 根拠の文の色.deco は背景の模様(グラデーション.省略可).
 * tone: light / dark(レートの色やフォームの色をそれに合わせる). */
const THEMES = [
  { id: "auto", name: "自動", desc: "端末の設定に合わせてライトとダークを切り替える", price: 0 },
  { id: "light", name: "ライト", desc: "いつもの明るい画面", price: 0, tone: "light",
    c: { bg: "#F3F4EF", surface: "#FFFFFF", sunk: "#E9EBE4", ink: "#1B2330", muted: "#5D6776", line: "#D6D9D0", accent: "#2C4895", on: "#FFFFFF", ac: "#23804F", wa: "#B86B0A", acBg: "#DCEFE2", waBg: "#F6E6CF", hl: "#FFF1B8" } },
  { id: "dark", name: "ダーク", desc: "暗い場所で目にやさしい", price: 0, tone: "dark",
    c: { bg: "#13171D", surface: "#1B2028", sunk: "#232A34", ink: "#E6E9ED", muted: "#9AA3AF", line: "#2E3641", accent: "#8EA6EE", on: "#10131A", ac: "#5AC489", wa: "#E6A24B", acBg: "#1E3A2A", waBg: "#40301A", hl: "#4A4220" } },
  { id: "floss", name: "わたあめ", desc: "ピンクと水色のパステル(fairy floss)", price: 120, tone: "light",
    c: { bg: "#FBF3FA", surface: "#FFFFFF", sunk: "#F3E6F4", ink: "#3A2C46", muted: "#7E6E8C", line: "#EBD8EE", accent: "#C2549A", on: "#FFFFFF", ac: "#2E8C78", wa: "#C86A2E", acBg: "#DDF3EE", waBg: "#FBE6DA", hl: "#FFF0C9",
      deco: "linear-gradient(160deg, #FDE7F3 0%, #F3EEFF 45%, #E2F4FF 100%)" } },
  { id: "mint", name: "ミント", desc: "すっきりした薄い緑", price: 80, tone: "light",
    c: { bg: "#EFF7F3", surface: "#FFFFFF", sunk: "#E0EFE8", ink: "#16302A", muted: "#57716A", line: "#CFE3DA", accent: "#14806A", on: "#FFFFFF", ac: "#1E7F4A", wa: "#B5651D", acBg: "#D7F0E1", waBg: "#F6E5D2", hl: "#FFF3B5" } },
  { id: "ocean", name: "海", desc: "青い海と白い砂浜", price: 100, tone: "light",
    c: { bg: "#EEF5FA", surface: "#FFFFFF", sunk: "#DFEBF4", ink: "#12283A", muted: "#56697A", line: "#CBDCE8", accent: "#1567A8", on: "#FFFFFF", ac: "#1D7F5C", wa: "#BE6A12", acBg: "#D8F0E5", waBg: "#F7E6D0", hl: "#FFF2B8",
      deco: "linear-gradient(180deg, #E4F1FB 0%, #F4F8FA 60%, #FAF6EC 100%)" } },
  { id: "strawberry", name: "ストロベリー", desc: "いちごミルクのやさしい桃色", price: 150, tone: "light",
    c: { bg: "#FFF1F3", surface: "#FFFFFF", sunk: "#FCE0E6", ink: "#3A1C24", muted: "#7E5A63", line: "#F5CCD6", accent: "#E0456B", on: "#FFFFFF", ac: "#2E7D52", wa: "#C2581F", acBg: "#DDF1E4", waBg: "#FBE3D4", hl: "#FFF0B3",
      deco: "linear-gradient(180deg, #FFE4EA 0%, #FFF6F7 100%)" } },
  { id: "neon", name: "ネオン", desc: "夜の街に光る看板の色", price: 220, tone: "dark",
    c: { bg: "#0D0B1A", surface: "#17142B", sunk: "#201C3A", ink: "#F1EEFF", muted: "#A9A3CC", line: "#2E2952", accent: "#FF3EA5", on: "#0D0B1A", ac: "#3DF2B0", wa: "#FFB23E", acBg: "#123A31", waBg: "#45321A", hl: "#3A2D66",
      deco: "radial-gradient(90% 60% at 15% 0%, #2A1550 0%, transparent 60%), radial-gradient(90% 60% at 90% 10%, #0E3B4F 0%, #0D0B1A 70%)" } },
  { id: "beach", name: "砂浜", desc: "白い砂と浅い海の色", price: 180, tone: "light",
    c: { bg: "#FBF6EC", surface: "#FFFFFF", sunk: "#F1E8D6", ink: "#20343A", muted: "#62767A", line: "#E6DAC2", accent: "#1C9AA8", on: "#FFFFFF", ac: "#2E7D52", wa: "#C26A21", acBg: "#DBF0E4", waBg: "#F8E4D0", hl: "#FFF0B0",
      deco: "linear-gradient(180deg, #D9F2F4 0%, #FBF6EC 45%, #F6EAD3 100%)" } },
  { id: "rokusho", name: "緑青", desc: "青緑にさびた銅と,砂岩の色", price: 200, tone: "light",
    c: { bg: "#EEF4F1", surface: "#FFFFFF", sunk: "#DCE9E4", ink: "#16302C", muted: "#56706A", line: "#C5DBD4", accent: "#2A8578", on: "#FFFFFF", ac: "#2E7D52", wa: "#B0622A", acBg: "#D8EFE3", waBg: "#F5E2D1", hl: "#F2E4B6",
      deco: "linear-gradient(180deg, #DDEFEA 0%, #F1F6F3 55%, #F6EEE4 100%)" } },
  { id: "rokushoport", name: "緑青の港", desc: "深い水の色に,青緑の鉄骨と銅の光", price: 250, tone: "dark",
    c: { bg: "#0E2426", surface: "#15333A", sunk: "#1C3F45", ink: "#E4F1EE", muted: "#94B3AD", line: "#285158", accent: "#5CC2B1", on: "#0E2426", ac: "#6FD3A0", wa: "#E09A5A", acBg: "#1C3B32", waBg: "#45301E", hl: "#2E5A55",
      deco: "radial-gradient(120% 70% at 50% 0%, #1D4A4F 0%, #0E2426 70%)" } },
  { id: "forest", name: "森", desc: "落ち着いた深い緑", price: 100, tone: "light",
    c: { bg: "#F1F3EA", surface: "#FBFCF7", sunk: "#E3E8D7", ink: "#1E2A1C", muted: "#5E6B57", line: "#D2D9C3", accent: "#3E6B2E", on: "#FFFFFF", ac: "#2D7A3A", wa: "#A8621A", acBg: "#DCEBD4", waBg: "#F2E3CC", hl: "#F6EDB0" } },
  { id: "coffee", name: "珈琲", desc: "カフェのような茶色", price: 120, tone: "light",
    c: { bg: "#F5EFE6", surface: "#FFFBF5", sunk: "#EADFCF", ink: "#2E2118", muted: "#76665A", line: "#DFD1BE", accent: "#7A4A2A", on: "#FFFFFF", ac: "#3C7A43", wa: "#B5561E", acBg: "#DFEBD8", waBg: "#F5DFCF", hl: "#F9EAB4" } },
  { id: "washi", name: "和紙", desc: "生成りの紙に藍と朱", price: 150, tone: "light",
    c: { bg: "#F4EFE3", surface: "#FBF8F0", sunk: "#E9E2D2", ink: "#22252E", muted: "#6B6A66", line: "#DCD3C0", accent: "#28407A", on: "#FFFFFF", ac: "#3B7A57", wa: "#C2412D", acBg: "#DDEBDF", waBg: "#F6DCD5", hl: "#F7E9A8" } },
  { id: "sunset", name: "夕焼け", desc: "オレンジから紫へのグラデーション", price: 150, tone: "light",
    c: { bg: "#FFF3EA", surface: "#FFFFFF", sunk: "#FBE4D4", ink: "#3A2318", muted: "#86685A", line: "#F2D5C2", accent: "#D1572B", on: "#FFFFFF", ac: "#2F8559", wa: "#B9451E", acBg: "#DDF0E3", waBg: "#FADBD0", hl: "#FFEFB0",
      deco: "linear-gradient(170deg, #FFE3CC 0%, #FFF3EA 45%, #F5E6F4 100%)" } },
  { id: "sakura", name: "夜桜", desc: "夜空に浮かぶ桜色", price: 180, tone: "dark",
    c: { bg: "#1D1621", surface: "#271E2C", sunk: "#32283A", ink: "#F3E8EF", muted: "#B6A4B5", line: "#3E3346", accent: "#F29CC2", on: "#2A1424", ac: "#6CCB97", wa: "#F0A55A", acBg: "#203B2D", waBg: "#45301E", hl: "#4D3A24",
      deco: "radial-gradient(120% 60% at 80% 0%, #3A2440 0%, #1D1621 60%)" } },
  { id: "midnight", name: "深夜", desc: "濃い紺に金色", price: 200, tone: "dark",
    c: { bg: "#0E1424", surface: "#161E33", sunk: "#1D2740", ink: "#E8ECF6", muted: "#97A2BD", line: "#28334F", accent: "#E5C068", on: "#1B1608", ac: "#5CC68F", wa: "#F09A4A", acBg: "#183428", waBg: "#3E2B17", hl: "#463A17" } },
  { id: "terminal", name: "ターミナル", desc: "黒い画面に緑の文字", price: 250, tone: "dark",
    c: { bg: "#0B0F0B", surface: "#111811", sunk: "#172117", ink: "#C8F7C5", muted: "#7FAE7B", line: "#22331F", accent: "#39D353", on: "#04140A", ac: "#39D353", wa: "#F0B429", acBg: "#123018", waBg: "#33280C", hl: "#2E3A12" } },
  { id: "lemon", name: "レモン", desc: "明るい黄色で元気に", price: 90, tone: "light",
    c: { bg: "#FFFBE8", surface: "#FFFFFF", sunk: "#FBF2C8", ink: "#2F2A12", muted: "#7A7253", line: "#EFE3AE", accent: "#B08400", on: "#FFFFFF", ac: "#2E8045", wa: "#C2591A", acBg: "#DDF1DD", waBg: "#FBE2D0", hl: "#FFE9A0" } },
  { id: "lavender", name: "ラベンダー", desc: "やさしい薄紫", price: 110, tone: "light",
    c: { bg: "#F5F2FB", surface: "#FFFFFF", sunk: "#EAE4F6", ink: "#2C2540", muted: "#6E6787", line: "#DCD4EE", accent: "#6B4FBB", on: "#FFFFFF", ac: "#2D8268", wa: "#BF6420", acBg: "#DBF0E9", waBg: "#F8E4D3", hl: "#FFF0BF",
      deco: "linear-gradient(170deg, #EFE8FB 0%, #F8F5FD 60%, #FDF4F8 100%)" } },
  { id: "snow", name: "雪", desc: "白と氷の青", price: 120, tone: "light",
    c: { bg: "#F4F8FB", surface: "#FFFFFF", sunk: "#E6EEF4", ink: "#1C2A36", muted: "#62717E", line: "#D5E1EA", accent: "#3B7DB5", on: "#FFFFFF", ac: "#26805D", wa: "#B8641C", acBg: "#DAF0E6", waBg: "#F5E5D3", hl: "#FFF3C2",
      deco: "radial-gradient(140% 70% at 50% 0%, #E3F0FA 0%, #F4F8FB 70%)" } },
  { id: "chocomint", name: "チョコミント", desc: "チョコ色にミントの差し色", price: 160, tone: "dark",
    c: { bg: "#2A1D17", surface: "#352620", sunk: "#41302A", ink: "#F3EAE4", muted: "#BFA99E", line: "#4D3A31", accent: "#7EE0C3", on: "#10261F", ac: "#7EE0C3", wa: "#F2A65A", acBg: "#1F3B33", waBg: "#4A3220", hl: "#4D4024" } },
  { id: "space", name: "宇宙", desc: "星の見える紫の夜空", price: 220, tone: "dark",
    c: { bg: "#0F0B1E", surface: "#181330", sunk: "#211A3D", ink: "#ECE8FA", muted: "#A39CC4", line: "#2D2552", accent: "#A98BFF", on: "#160F2E", ac: "#5ED6A0", wa: "#FFAA5C", acBg: "#173A30", waBg: "#45301E", hl: "#3E3420",
      deco: "radial-gradient(1px 1px at 20% 30%, #fff8 50%, transparent 51%), radial-gradient(1px 1px at 70% 15%, #fff6 50%, transparent 51%), radial-gradient(1.5px 1.5px at 85% 60%, #fff7 50%, transparent 51%), radial-gradient(1px 1px at 40% 80%, #fff5 50%, transparent 51%), radial-gradient(120% 80% at 70% 0%, #2B1E55 0%, #0F0B1E 65%)" } },
  { id: "highcontrast", name: "くっきり", desc: "白黒をはっきりさせた見やすい画面", price: 50, tone: "light",
    c: { bg: "#FFFFFF", surface: "#FFFFFF", sunk: "#EDEDED", ink: "#000000", muted: "#3A3A3A", line: "#8A8A8A", accent: "#0033CC", on: "#FFFFFF", ac: "#006B2E", wa: "#A34400", acBg: "#D4F5DF", waBg: "#FFE1CC", hl: "#FFEB70" } },
  // ゴージャス(lux.圧倒的に高い)
  { id: "royal", name: "ロイヤル", desc: "深い紫に金.王宮のような画面", price: 3000, tone: "dark", lux: true,
    c: { bg: "#1B1030", surface: "#251742", sunk: "#2F1E52", ink: "#F6EEDC", muted: "#C2B2D6", line: "#3E2A66", accent: "#E5C068", on: "#241500", ac: "#7FD4A0", wa: "#F2A65A", acBg: "#1E3A2E", waBg: "#47301A", hl: "#4D3D1A",
      deco: "radial-gradient(120% 60% at 50% 0%, #3A2366 0%, #1B1030 60%), linear-gradient(90deg, #1B1030, #24143F)" } },
  { id: "golden", name: "ゴールド", desc: "画面じゅうが金色に輝く最高級テーマ", price: 10000, tone: "light", lux: true,
    c: { bg: "#FFF7E0", surface: "#FFFDF6", sunk: "#F6E9C2", ink: "#3A2A05", muted: "#7D6A3A", line: "#EBD89C", accent: "#B8860B", on: "#FFFFFF", ac: "#2E7D32", wa: "#C0561E", acBg: "#E3F2DD", waBg: "#FBE2CF", hl: "#FFE48A",
      deco: "linear-gradient(135deg, #FFF3C4 0%, #FFFAEB 30%, #F7E2A0 55%, #FFF8E1 75%, #F2D27A 100%)" } },
  // 季節の限定品(season.その季節だけ買える.買ったものはいつでも使える)
  { id: "halloween", name: "ハロウィン", desc: "かぼちゃ色と夜の紫", price: 200, tone: "dark", season: "halloween",
    c: { bg: "#1A1222", surface: "#241A2E", sunk: "#2E2239", ink: "#F4ECDF", muted: "#B9A9C2", line: "#3B2D48", accent: "#FF8A2A", on: "#1A0F05", ac: "#7BD88F", wa: "#FFB347", acBg: "#1F3A28", waBg: "#47301A", hl: "#4A3A1C",
      deco: "radial-gradient(90% 50% at 85% 0%, #3D2350 0%, #1A1222 65%)" } },
  { id: "xmas", name: "クリスマス", desc: "白い雪に赤と緑", price: 200, tone: "light", season: "winter",
    c: { bg: "#FBF7F2", surface: "#FFFFFF", sunk: "#F1E9E0", ink: "#2A2220", muted: "#75685F", line: "#E6DACD", accent: "#B8262F", on: "#FFFFFF", ac: "#1F7A45", wa: "#B8561A", acBg: "#DAEFE0", waBg: "#F7E2D3", hl: "#FFF0B8",
      deco: "linear-gradient(180deg, #F7EDE6 0%, #FBF7F2 50%, #EEF5EE 100%)" } },
  { id: "hatsuhi", name: "初日の出", desc: "新年の朝焼けと金色", price: 200, tone: "light", season: "newyear",
    c: { bg: "#FFF8EE", surface: "#FFFFFF", sunk: "#F8EBD8", ink: "#2B1D14", muted: "#7D6A5A", line: "#EEDCC4", accent: "#C0392B", on: "#FFFFFF", ac: "#2C7A4B", wa: "#B5561E", acBg: "#DCEFE2", waBg: "#F8DFCF", hl: "#FFE7A0",
      deco: "linear-gradient(180deg, #FFE1C2 0%, #FFF4E4 40%, #FFF8EE 100%)" } }
];
/* 季節の限定品:その期間だけショップに並び,買える(MM-DD.年をまたいでもよい).買ったものはいつでも使える */
const SEASONS = {
  newyear: { name: "お正月", from: "12-26", to: "01-15" },
  spring: { name: "春", from: "03-01", to: "04-30" },
  summer: { name: "夏", from: "07-01", to: "08-31" },
  halloween: { name: "ハロウィン", from: "10-01", to: "10-31" },
  winter: { name: "冬", from: "11-15", to: "12-25" }
};
let SHOP_NOW = 0; // テスト用に日付を固定する(0 なら今)
const shopNow = () => SHOP_NOW || Date.now();
const mmdd = t => { const d = new Date(t); return String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
function inSeason(key, t = shopNow()) {
  const s = SEASONS[key]; if (!s) return false;
  const md = mmdd(t);
  return s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to;
}
const seasonLabel = key => { const s = SEASONS[key], [m, d] = s.to.split("-").map(Number); return `${s.name}の限定品 · ${m}/${d} まで`; };
const THEME_BY = new Map(THEMES.map(t => [t.id, t]));
const VARS = { bg: "--bg", surface: "--surface", sunk: "--sunk", ink: "--ink", muted: "--muted", line: "--line", accent: "--accent", on: "--on-accent", ac: "--ac", wa: "--wa", acBg: "--ac-bg", waBg: "--wa-bg", hl: "--hl", deco: "--bg-deco" };
let previewTheme = null; // ショップで「試す」中のテーマ(画面を離れると元に戻す)

const ownsTheme = id => { const t = THEME_BY.get(id); if (t && t.gacha) return typeof ownsGacha === "function" && ownsGacha(id); return !!t && (t.price === 0 || !!(S.owned && S.owned[id])); }; // ガチャ限定のテーマはガチャで出たときだけ
const currentTheme = () => (ownsTheme(S.prefs.theme) ? S.prefs.theme : "auto");
// テーマを画面に当てる(保存はしない)
function applyTheme(id) {
  const t = THEME_BY.get(id) || THEME_BY.get("auto"), root = document.documentElement;
  Object.values(VARS).forEach(v => root.style.removeProperty(v));
  if (t.c) {
    Object.entries(VARS).forEach(([k, v]) => { if (t.c[k]) root.style.setProperty(v, t.c[k]); });
    root.dataset.tone = t.tone;
  } else delete root.dataset.tone;
  root.dataset.theme = t.id;
  // ブラウザの上の帯の色も合わせる(自動のときは index.html の既定に戻す)
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    if (t.c) { m.dataset.def = m.dataset.def || m.content; m.content = t.c.bg; } else if (m.dataset.def) m.content = m.dataset.def;
  });
}
function setTheme(id) { if (!ownsTheme(id)) return false; S.prefs.theme = id; previewTheme = null; save(); applyTheme(id); return true; }

/* ---------------- コイン ----------------
 * 記録から数える:問題ごとにその日初めての AC で1枚,本番1回で10枚,1日に GOAL 問以上解いた日に10枚,実績1つで20枚,今日の問題を解き終えた日に5枚.
 * 使ったコイン = 買ったテーマの値段の合計.残りが負になったら(記録を消したときなど)0 と表示し,買えない. */
const COIN = { ac: 1, contest: 10, goalDay: 10, badge: 20, daily: 5 };
// 1回の画面の描画の中で何度も呼ばれる(ヘッダー・ホーム・お知らせ)ので,同じ処理の中で記録が変わっていなければ使い回す.
// 処理が終われば(次のタスク)必ず数え直す
let coinMemo = null;
const coinSig = () => [S.att.length, S.att.length ? S.att[S.att.length - 1][1] : 0, ...["uses", "owned", "stamps", "badges", "earn", "daily", "days"].map(k => Object.keys(S[k] || {}).length), S.contests.length, S.prefs.pet, SHOP_NOW].join("|");
function coinParts() {
  const sig = coinSig();
  if (coinMemo && coinMemo.sig === sig && coinMemo.s === S) return coinMemo.v;
  const v = coinPartsNow();
  coinMemo = { sig, s: S, v };
  queueMicrotask(() => { coinMemo = null; });
  return v;
}
function coinPartsNow() {
  const seen = new Set();
  for (const [id, t, ok] of S.att) if (ok) seen.add(id + "|" + dateKey(t));
  const goalDays = Object.values(S.days).filter(n => n >= GOAL).length;
  return [
    { name: "AC(問題ごとに1日1回)", n: seen.size, each: COIN.ac },
    { name: "本番", n: S.contests.length, each: COIN.contest },
    { name: `1日 ${GOAL} 問以上解いた日`, n: goalDays, each: COIN.goalDay },
    { name: "実績", n: Object.keys(S.badges).length, each: COIN.badge },
    { name: "今日の問題を解き終えた日", n: Object.keys(S.daily || {}).length, each: COIN.daily },
    { name: "ログインスタンプ(1個 5〜30)", n: stampDays().length, sum: stampCoins() },
    { name: "新しい問題を初めて AC", n: firstACs(), each: 1 },
    { name: "連続日数の節目(3・7・14・30・60・100・200・365日)", ...streakBonus() },
    { name: "週の目標(AC 50問で15,100問でさらに15)", ...weekGoalCoins() },
    { name: "おみくじの大吉・中吉", ...omikujiBack() },
    { name: "相棒の特技", ...(typeof skillTotal === "function" ? skillTotal() : { n: 0, c: 0 }) },
    { name: "イベントのごほうび", ...(typeof evCoins === "function" ? evCoins() : { n: 0, c: 0 }) },
    { name: "デイリーミッション(全部達成でおまけ)", ...(typeof missionCoins === "function" ? missionCoins("daily") : { n: 0, c: 0 }) },
    { name: "ウィークリーミッション(全部達成でおまけ)", ...(typeof missionCoins === "function" ? missionCoins("weekly") : { n: 0, c: 0 }) },
    { name: "イベントのログインボーナス", ...(typeof evLoginTotals === "function" ? evLoginTotals() : { n: 0, c: 0 }) },
    { name: "通常ミッション", ...(typeof normalRewards === "function" ? normalRewards() : { n: 0, c: 0 }) },
    { name: "なかよしのごほうび", ...(typeof loveCoins === "function" ? loveCoins() : { n: 0, c: 0 }) },
    { name: "ガチャのダブり", ...(typeof gachaBack === "function" ? gachaBack() : { n: 0, c: 0 }) },
    { name: "月のパス", ...(typeof passTotals === "function" ? passTotals() : { n: 0, c: 0 }) },
    { name: "相棒のおつかい", ...(typeof errandTotals === "function" ? errandTotals() : { n: 0, c: 0 }) },
    { name: "過去の自分に勝った日", n: typeof ghostWins === "function" ? ghostWins().length : 0, each: typeof GHOST_COIN === "number" ? GHOST_COIN : 0 },
    { name: "すごろく", ...(typeof sgTotals === "function" ? sgTotals() : { n: 0, c: 0 }) },
    { name: "月のビンゴ", ...(typeof bgTotals === "function" ? bgTotals() : { n: 0, c: 0 }) }
  ].map(x => (x.c != null ? { name: x.name, n: x.n, sum: x.c } : x));
}
const partCoins = x => (x.sum != null ? x.sum : x.n * x.each);
const coinsEarned = () => coinParts().reduce((a, x) => a + partCoins(x), 0);
const CHARM_PRICE = 300, CHARM_PRICE0 = 50; // 連続日数のお守り(1日分.PRICE_V2 より前は CHARM_PRICE0)
/* 値段の見直し(2026-12-12):1日にもらえるコインが 300〜400 枚ほどに増えたので,ショップの品(ゴージャス・ガチャの品を除く)を PRICE_K.item 倍,
 * おやつを PRICE_K.treat 倍にした.買った品の値段は記録していないので,PRICE_V2 より前に買った品・使った品は前の値段(price0)で数える
 * (今の値段で数えると,残りのコインが急に減るため).repriceItems は全部の品がそろってから main.js で1回だけ呼ぶ. */
const PRICE_V2 = 1797004000000, PRICE_K = { item: 2, treat: 1.5 };
function repriceItems() {
  ITEM_BY.forEach(x => {
    if (x.price0 != null || !(x.price > 0) || x.lux || x.id === "charm") return;
    x.price0 = x.price;
    x.price = Math.round(x.price * (String(x.id).startsWith("treat:") ? PRICE_K.treat : PRICE_K.item) / 5) * 5;
  });
}
const priceAt = (x, t) => ((x.price0 != null && t < PRICE_V2 ? x.price0 : x.price) || 0);
// 使い切る品(S.uses の値):おやつは品物の値段,お守りは CHARM_PRICE
// disc:品物:枚数 は本日限定セールで引いた分(使った分から引く).omikuji:日付 はおみくじ
// t は使った時刻(S.uses の鍵).プレゼントボックスで受け取った記録 gift: は 0
const usePrice = (v, t = Date.now()) => { v = String(v); if (v.startsWith("gacha2:")) return +v.split(":")[2] || 0; if (v.startsWith("gacha:")) return +v.slice(v.lastIndexOf(":") + 1) || 0; if (v.startsWith("gachax:") || v.startsWith("gachad:") || v.startsWith("gift:")) return 0; if (v.startsWith("charm:")) return t < PRICE_V2 ? CHARM_PRICE0 : CHARM_PRICE; if (v.startsWith("disc:")) return -(+v.split(":").pop() || 0); if (v.startsWith("omikuji:")) return OMIKUJI_PRICE; if (v.startsWith("plot:") || v.startsWith("seed:")) return gdPrice(v); if (v.startsWith("harvest:") || v.includes("#g@")) return 0; const x = ITEM_BY.get(v.split("@")[0]); return x ? priceAt(x, t) : 0; }; // おやつは "treat:cookie@pet:cat"
const coinsSpent = () => Object.entries(S.owned || {}).reduce((a, [id, t]) => { const x = ITEM_BY.get(id); return a + (x ? priceAt(x, +t || 0) : 0); }, 0) // ITEM_BY は js/shop.js
  + Object.entries(S.uses || {}).reduce((a, [t, v]) => a + usePrice(v, +t), 0);
// 持っているコイン = 受け取った分(プレゼントボックスを通るものは受け取ったところまで.js/gift.js の giftHave)− 使った分
const coins = () => (typeof giftHave === "function" ? giftHave().c : coinsEarned()) - coinsSpent();
const COIN_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/></svg>`;
function renderCoin() { const b = $("#hdr-coin"); if (b) b.innerHTML = `${COIN_SVG}<span>${Math.max(0, coins())}</span>`; }

/* ---------------- ショップの画面 ---------------- */
function swatchHTML(t) {
  const c = t.c || THEME_BY.get("light").c, d = THEME_BY.get("dark").c;
  // 自動は左右でライトとダークを見せる
  const half = (c, clip) => `<span class="sw-half" style="background:${c.deco || c.bg};${clip}"><span class="sw-card" style="background:${c.surface};border-color:${c.line}"><i style="background:${c.ink}"></i><i style="background:${c.muted};width:60%"></i><span class="sw-btn" style="background:${c.accent}"></span><span class="sw-dots"><b style="background:${c.ac}"></b><b style="background:${c.wa}"></b></span></span></span>`;
  return `<span class="sw">${t.c ? half(c, "") : half(THEME_BY.get("light").c, "clip-path:inset(0 50% 0 0)") + half(d, "clip-path:inset(0 0 0 50%)")}</span>`;
}
// ほかの画面に移ったら,試していたテーマを元に戻す(nav.js の render から呼ぶ)
// ショップとガチャの画面にいる間だけ試せる(ガチャで出るテーマもガチャの中身から試せる)
function endPreview() {
  if (previewTheme && view !== "shop" && view !== "gacha") { previewTheme = null; applyTheme(currentTheme()); }
  if (typeof appIconShown !== "undefined" && appIconShown && view !== "gacha") applyAppIcon(currentItem("appicon"));
}
