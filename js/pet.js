"use strict";
/* 英語ジャッジ:マスコットとステッカー帳
 * マスコット:ホームにいる小さな相棒.学習した日数(streaks().total)で育ち,今日の解いた数で表情が変わり,練習で AC すると顔を出す.
 *   選んでいる相棒は S.prefs.pet,着ている物は S.prefs.wear { head, neck, face }(どちらも端末ごと).
 *   相棒と着せ替えの品は,ほかの品物と同じく S.owned に入る("pet:rabbit","wear:crown").
 * ステッカー帳:学習の節目でもらえるステッカー(記録から数えるので保存しない)と,ショップで買うステッカー("stk:cake").
 * 絵はすべてこのファイルの SVG(外の画像は使わない).座標は 100×100 で,頭の中心 (50,44)・半径 24,目は (41,44) と (59,44).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 相棒 ---------------- */
const PETS = [
  { id: "pet:none", name: "なし", desc: "マスコットを出さない", price: 0 },
  { id: "pet:cat", name: "ねこ", desc: "気まぐれだけど,毎日来るとよろこぶ", price: 0 },
  { id: "pet:penguin", name: "ペンギン", desc: "まじめにコツコツ", price: 0 },
  { id: "pet:owl", name: "ふくろう", desc: "物知りで夜ふかし", price: 0 },
  { id: "pet:rabbit", name: "うさぎ", desc: "長い耳でよく聞く", price: 150 },
  { id: "pet:hamster", name: "ハムスター", desc: "ほおぶくろに単語をためる", price: 150 },
  { id: "pet:dog", name: "いぬ", desc: "いつでもしっぽをふって待っている", price: 120 },
  { id: "pet:chick", name: "ひよこ", desc: "まだ小さいけれど,毎日すくすく", price: 120 },
  { id: "pet:bear", name: "くま", desc: "のんびり,でもコツコツ", price: 150 },
  { id: "pet:fox", name: "きつね", desc: "かしこくて,ちょっといたずら好き", price: 200 },
  { id: "pet:panda", name: "パンダ", desc: "笹より単語が好き", price: 250 },
  // ゴージャス
  { id: "pet:goldcat", name: "黄金のねこ", desc: "全身が金色に輝く,招き猫のようなねこ", price: 20000, lux: true },
  { id: "pet:golddragon", name: "黄金のドラゴン", desc: "伝説の中の伝説.持っている人はほとんどいない", price: 30000, lux: true },
  // 季節の限定(その季節だけ迎えられる)
  { id: "pet:sakuraneko", name: "さくらねこ", desc: "春だけ会える桜色のねこ", price: 300, season: "spring" },
  { id: "pet:kingyo", name: "きんぎょ", desc: "夏祭りから来た金魚", price: 300, season: "summer" },
  { id: "pet:ghost", name: "おばけ", desc: "ハロウィンの夜にだけ現れる", price: 300, season: "halloween" },
  { id: "pet:snowman", name: "ゆきだるま", desc: "冬だけの,とけない友だち", price: 300, season: "winter" },
  { id: "pet:sheep", name: "ひつじ", desc: "2027年の干支.お正月だけ", price: 300, season: "newyear" },
  // 週替わりの限定(その週に並んだときだけ)
  { id: "pet:kuroneko", name: "くろねこ", desc: "金色の目の黒いねこ", price: 350, weekly: true },
  { id: "pet:shirokuma", name: "しろくま", desc: "北の国から来たしろくま", price: 350, weekly: true },
  // スタンプカードのごほうび(買えない)
  { id: "pet:dragon", name: "ドラゴン", desc: "スタンプカードを3枚ためた人だけの伝説の相棒", price: 0, reward: 3 }
];
// 口ぐせ(話す言葉の終わりにときどき付ける)
const PET_VOICE = { cat: "にゃ", penguin: "ペン", owl: "ホー", rabbit: "ぴょん", hamster: "ハム", dog: "ワン", chick: "ピヨ", bear: "クマ", fox: "コン", panda: "パン", sakuraneko: "にゃ", kingyo: "ぷく", ghost: "ヒュ〜", snowman: "ゆき", sheep: "メェ", kuroneko: "にゃ", shirokuma: "クマ", dragon: "ガオ" };
/* ---------------- 表情(ショップ.自動ならその日の学習で変わる) ---------------- */
const FACES = [
  { id: "face:auto", name: "自動", desc: "その日の学習で変わる(0問は眠い,目標達成でにっこり)", price: 0, mood: "" },
  { id: "face:normal", name: "ふつう", desc: "いつもの顔", price: 0, mood: "normal" },
  { id: "face:happy", name: "にっこり", desc: "いつも笑顔", price: 0, mood: "happy" },
  { id: "face:wink", name: "ウインク", desc: "ぱちっと片目", price: 60, mood: "wink" },
  { id: "face:surprise", name: "びっくり", desc: "目をまんまるに", price: 60, mood: "surprise" },
  { id: "face:cool", name: "キリッ", desc: "本番前の真剣な顔", price: 80, mood: "cool" },
  { id: "face:shy", name: "てれてれ", desc: "ほっぺを赤くして", price: 80, mood: "shy" },
  { id: "face:cry", name: "うるうる", desc: "感動のなみだ", price: 100, mood: "cry" },
  { id: "face:sparkle", name: "キラキラ", desc: "星の入った目", price: 120, mood: "sparkle" },
  { id: "face:heart", name: "ハートの目", desc: "週替わりの限定", price: 150, mood: "heart", weekly: true }
];
const PET_STAGES = [{ min: 0, name: "ちび" }, { min: 7, name: "こども" }, { min: 30, name: "おとな" }, { min: 100, name: "名人" }];
const PET_SCALE = [0.74, 0.85, 0.94, 1];

// 目(ふつう・にっこり・ねむい)
function petEyes(mood, x1 = 41, x2 = 59, y = 44, r = 3.2, ink = "#2B2622") {
  const dot = (x, rr = r) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="${ink}"/><circle cx="${x + rr * 0.3}" cy="${y - rr * 0.38}" r="${rr * 0.32}" fill="#fff"/>`;
  const arc = x => `<path d="M${x - 4} ${y + 1}q4 -5.5 8 0" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
  if (mood === "wink") return arc(x1) + dot(x2);
  if (mood === "surprise") return [x1, x2].map(x => `<circle cx="${x}" cy="${y}" r="${r * 1.5}" fill="#fff" stroke="${ink}" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="${r * 0.75}" fill="${ink}"/>`).join("");
  if (mood === "cool") return [x1, x2].map((x, i) => `<path d="M${x - 5} ${y - 6 + (i ? 2 : 0)}l10 ${i ? -2 : 2}" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>${dot(x, r * 0.9)}`).join("");
  if (mood === "shy") return [x1, x2].map(x => arc(x) + `<path d="M${x - 5} ${y + 8}l2 -2M${x - 1} ${y + 8}l2 -2M${x + 3} ${y + 8}l2 -2" stroke="#E5677F" stroke-width="1.2" stroke-linecap="round"/>`).join("");
  if (mood === "sparkle") return [x1, x2].map(x => `<circle cx="${x}" cy="${y}" r="${r * 1.35}" fill="${ink}"/><path transform="translate(${x + 1} ${y - 1}) scale(.5)" d="M0 -5L1.3 -1.3L5 0L1.3 1.3L0 5L-1.3 1.3L-5 0L-1.3 -1.3Z" fill="#fff"/><circle cx="${x - 1.6}" cy="${y + 1.6}" r=".9" fill="#fff"/>`).join("");
  if (mood === "heart") return [x1, x2].map(x => `<path transform="translate(${x} ${y})" d="M0 3.6L-3.6 0A2 2 0 0 1 0 -2.4A2 2 0 0 1 3.6 0Z" fill="#E5484D"/>`).join("");
  if (mood === "cry") return [x1, x2].map(x => dot(x, r * 1.2) + `<path d="M${x + 2} ${y + 4}q2 4 0 6q-2 -2 0 -6z" fill="#8EC9F0"/>`).join("");
  if (mood === "happy") return [x1, x2].map(x => `<path d="M${x - 4} ${y + 1}q4 -5.5 8 0" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`).join("");
  if (mood === "sleepy") return [x1, x2].map(x => `<path d="M${x - 4} ${y + 1}h8" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`).join("");
  return [x1, x2].map(x => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/><circle cx="${x + 1}" cy="${y - 1.2}" r="${r * 0.32}" fill="#fff"/>`).join("");
}
const petCheeks = (y = 52) => `<ellipse cx="33" cy="${y}" rx="4.5" ry="3" fill="#F28C9B" opacity=".55"/><ellipse cx="67" cy="${y}" rx="4.5" ry="3" fill="#F28C9B" opacity=".55"/>`;
function petMouth(mood, y = 54) {
  if (mood === "surprise") return `<ellipse cx="50" cy="${y + 1}" rx="2.6" ry="3.2" fill="#C8505A"/>`;
  if (mood === "cool") return `<path d="M46 ${y}h8" stroke="#5A3A32" stroke-width="1.6" stroke-linecap="round"/>`;
  if (mood === "cry") return `<path d="M46 ${y + 2}q4 -4 8 0" fill="none" stroke="#5A3A32" stroke-width="1.5" stroke-linecap="round"/>`;
  if (mood === "shy") return `<path d="M46 ${y}q1 1.5 2 0q1 -1.5 2 0q1 1.5 2 0q1 -1.5 2 0" fill="none" stroke="#5A3A32" stroke-width="1.3" stroke-linecap="round"/>`;
  if (["wink", "sparkle", "heart"].includes(mood)) mood = "happy";
  if (mood === "happy") return `<path d="M45 ${y - 1}q5 7 10 0z" fill="#C8505A"/>`;
  if (mood === "sleepy") return `<circle cx="50" cy="${y}" r="1.6" fill="#7A4B4B"/>`;
  return `<path d="M46 ${y}q2 2.2 4 0q2 2.2 4 0" fill="none" stroke="#5A3A32" stroke-width="1.4" stroke-linecap="round"/>`;
}
// 相棒ごとの絵.face(mood) は顔の部品
// 絵の部品.輪郭は半透明の黒(色ちがいでも自然に見えるよう,色を置きかえなくてよい形にする)
const PB_OL = ` stroke="#000" stroke-opacity=".13" stroke-width="1.4" stroke-linejoin="round"`;
const PET_SHADOW = `<ellipse cx="50" cy="96.4" rx="21" ry="2.2" fill="#000" opacity=".08"/>`;
const PET_SHINE = `<path d="M32.5 35q4 -11 15 -13.5" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="3" stroke-linecap="round"/>`;
// 座った胴(洋なし形)・おなか・前足・後ろ足.頭の中心は (50,44)
const pbBody = (fill, ol = PB_OL) => `<path d="M29 73C27 86 37 95.5 50 95.5S73 86 71 73C69 64 61 60 50 60S31 64 29 73Z" fill="${fill}"${ol}/>`;
const pbBelly = fill => `<path d="M39 75C38 84 43 90.5 50 90.5S62 84 61 75C59.5 69.5 55 67 50 67S40.5 69.5 39 75Z" fill="${fill}"/>`;
const pbArms = (fill, ol = PB_OL) => `<path d="M33.5 71c-3.5 5 -3 11 1.5 13.5c3 1.5 5.5 -.5 5.5 -3.5c0 -4 -2.5 -8 -7 -10z" fill="${fill}"${ol}/><path d="M66.5 71c3.5 5 3 11 -1.5 13.5c-3 1.5 -5.5 -.5 -5.5 -3.5c0 -4 2.5 -8 7 -10z" fill="${fill}"${ol}/>`;
const pbFeet = (fill, ol = PB_OL) => `<path d="M36.5 96c0 -4.5 3 -6.5 6.5 -6.5s6.5 2 6.5 6.5z" fill="${fill}"${ol}/><path d="M50.5 96c0 -4.5 3 -6.5 6.5 -6.5s6.5 2 6.5 6.5z" fill="${fill}"${ol}/><path d="M41 96v-2.2M45 96v-2.2M55 96v-2.2M59 96v-2.2" stroke="#000" stroke-opacity=".16" stroke-width="1" stroke-linecap="round"/>`;
const pbHead = (fill, ol = PB_OL, r = 24) => `<circle cx="50" cy="44" r="${r}" fill="${fill}"${ol}/>`;
const pbMuzzle = (fill, y = 53, w = 10) => `<path d="M${50 - w} ${y}c0 -4.5 ${w * 0.45} -7 ${w} -7s${w} 2.5 ${w} 7s-${w * 0.45} 7.5 -${w} 7.5s-${w} -3 -${w} -7.5z" fill="${fill}"/>`;
const pbNose = (fill, y = 50) => `<path d="M46.6 ${y - 1.4}h6.8c0 2.3 -1.6 3.8 -3.4 3.8s-3.4 -1.5 -3.4 -3.8z" fill="${fill}"/><circle cx="48.8" cy="${y - 0.8}" r=".7" fill="#fff" opacity=".6"/>`;
const PET_ART = {
  dog: {
    body: `${PET_SHADOW}<path d="M69 84c9 -2 15 -9 15 -18c0 -3 -3 -4 -4 -1c-1 7 -5 11 -12 13z" fill="#C8894F"${PB_OL}/>
      ${pbBody("#E3B07A")}${pbBelly("#FFF3E0")}${pbArms("#E3B07A")}${pbFeet("#FFF3E0")}
      ${pbHead("#E3B07A")}${PET_SHINE}
      <path d="M30 29c-8 2 -11 12 -9 22c1 5 6 6 8 1c2 -6 3 -14 7 -20c-1 -3 -3 -4 -6 -3z" fill="#A86B3C"${PB_OL}/><path d="M70 29c8 2 11 12 9 22c-1 5 -6 6 -8 1c-2 -6 -3 -14 -7 -20c1 -3 3 -4 6 -3z" fill="#A86B3C"${PB_OL}/>
      ${pbMuzzle("#FFF3E0", 54)}`,
    face: m => `${petEyes(m)}${petCheeks()}${pbNose("#3A2A22", 50)}${petMouth(m, 56)}`
  },
  chick: {
    body: `${PET_SHADOW}<path d="M27 70c-6 2 -9 8 -8 14c5 0 9 -3 11 -8z" fill="#F7C948"${PB_OL}/><path d="M73 70c6 2 9 8 8 14c-5 0 -9 -3 -11 -8z" fill="#F7C948"${PB_OL}/>
      <path d="M26 77C26 89 37 96 50 96S74 89 74 77C74 67 64 61 50 61S26 67 26 77Z" fill="#FFD95A"${PB_OL}/>
      <path d="M41 96l3 -4l3 4M53 96l3 -4l3 4" fill="none" stroke="#F28C28" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${pbHead("#FFD95A", PB_OL, 23)}${PET_SHINE}
      <path d="M46 23q2 -9 5 -1q3 -7 4 1" fill="none" stroke="#F2B705" stroke-width="2.5" stroke-linecap="round"/>`,
    face: m => `${petEyes(m)}${petCheeks()}<path d="M45.5 50h9l-4.5 5.5z" fill="#F28C28" stroke="#C96A10" stroke-width=".6" stroke-linejoin="round"/>`
  },
  bear: {
    body: `${PET_SHADOW}<circle cx="30" cy="25" r="8" fill="#A8744F"${PB_OL}/><circle cx="70" cy="25" r="8" fill="#A8744F"${PB_OL}/><circle cx="30" cy="25" r="4" fill="#D9A77E"/><circle cx="70" cy="25" r="4" fill="#D9A77E"/>
      ${pbBody("#A8744F")}${pbBelly("#E3C3A0")}${pbArms("#A8744F")}${pbFeet("#E3C3A0")}
      ${pbHead("#A8744F")}${PET_SHINE}${pbMuzzle("#E3C3A0", 53)}`,
    face: m => `${petEyes(m)}${petCheeks()}${pbNose("#3A2A22", 50)}${petMouth(m, 55.5)}`
  },
  fox: {
    body: `${PET_SHADOW}<path d="M66 87c16 2 26 -8 24 -24c-1 -7 -6 -9 -8 -4c-1 10 -6 17 -18 19z" fill="#F08A3C"${PB_OL}/><path d="M82 59c2 -2 5 -4 8 -4c1 4 -1 8 -4 9z" fill="#FFF7EE"/>
      ${pbBody("#F08A3C")}${pbBelly("#FFF7EE")}${pbArms("#F08A3C")}${pbFeet("#5A3420")}
      <path d="M27 35c-2 -10 0 -20 3 -26c7 3 13 9 16 15z" fill="#F08A3C"${PB_OL}/><path d="M73 35c2 -10 0 -20 -3 -26c-7 3 -13 9 -16 15z" fill="#F08A3C"${PB_OL}/>
      <path d="M31 28c-.5 -6 .5 -11 1.8 -14c3.5 2 6.5 5 8.2 8z" fill="#6B3A1E"/><path d="M69 28c.5 -6 -.5 -11 -1.8 -14c-3.5 2 -6.5 5 -8.2 8z" fill="#6B3A1E"/>
      ${pbHead("#F08A3C")}${PET_SHINE}<path d="M27 47q8 18 23 18q15 0 23 -18q-10 7 -23 7q-13 0 -23 -7z" fill="#FFF7EE"/>`,
    face: m => `${petEyes(m)}${petCheeks(51)}${pbNose("#2B2622", 52)}${petMouth(m, 57)}`
  },
  panda: {
    body: `${PET_SHADOW}<circle cx="31" cy="24" r="7.5" fill="#2B2B2B"/><circle cx="69" cy="24" r="7.5" fill="#2B2B2B"/>
      ${pbBody("#FAFAF7", ` stroke="#D9D9D2" stroke-width="1.5"`)}${pbArms("#2B2B2B")}${pbFeet("#2B2B2B")}
      ${pbHead("#FAFAF7", ` stroke="#D9D9D2" stroke-width="1.5"`)}${PET_SHINE}
      <path d="M35 43c.5 -5 4.5 -8.5 8.5 -7c3.5 1.5 4 6.5 1 11c-3 4 -7 5.5 -9 3.5c-1.5 -2 -1 -4.5 -.5 -7.5z" fill="#2B2B2B"/><path d="M65 43c-.5 -5 -4.5 -8.5 -8.5 -7c-3.5 1.5 -4 6.5 -1 11c3 4 7 5.5 9 3.5c1.5 -2 1 -4.5 .5 -7.5z" fill="#2B2B2B"/>`,
    face: m => `${petEyes(m, 41, 59, 44, 2.6, "#fff")}${petCheeks(54)}${pbNose("#2B2B2B", 51.5)}${petMouth(m, 56)}`
  },
  kingyo: {
    body: `${PET_SHADOW}<path d="M50 74q-24 6 -22 22q12 -2 22 -12q10 10 22 12q2 -16 -22 -22z" fill="#F7A072"${PB_OL}/><path d="M50 78q-10 6 -14 14M50 78q10 6 14 14" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="1"/>
      <path d="M24 56c-6 -2 -10 -6 -10 -11c5 0 9 2 12 6z" fill="#F7A072"${PB_OL}/><path d="M76 56c6 -2 10 -6 10 -11c-5 0 -9 2 -12 6z" fill="#F7A072"${PB_OL}/>
      <path d="M50 26c15 0 27 11 27 26s-12 26 -27 26s-27 -11 -27 -26s12 -26 27 -26z" fill="#F2542D"${PB_OL}/>${PET_SHINE}
      <path d="M37 62c0 -5 6 -8 13 -8s13 3 13 8s-6 10 -13 10s-13 -5 -13 -10z" fill="#FFD7C2"/>
      <path d="M44 27q6 -6 12 0" fill="none" stroke="#FFB199" stroke-width="2" stroke-linecap="round"/>`,
    face: m => `${petEyes(m, 40, 60, 46, 3.8)}${petCheeks(54)}${m === "happy" ? `<circle cx="50" cy="56" r="3" fill="#C8505A"/>` : `<circle cx="50" cy="56" r="2" fill="none" stroke="#7A2A1E" stroke-width="1.3"/>`}
      <circle cx="80" cy="30" r="3" fill="none" stroke="#9FD3F0" stroke-width="1.2"/><circle cx="86" cy="22" r="2" fill="none" stroke="#9FD3F0" stroke-width="1.2"/>`
  },
  ghost: {
    body: `${PET_SHADOW}<path d="M27 58c-6 1 -9 6 -8 11c4 0 8 -3 10 -7z" fill="#FBFBFF" stroke="#D8D8E8" stroke-width="1.2"/><path d="M73 58c6 1 9 6 8 11c-4 0 -8 -3 -10 -7z" fill="#FBFBFF" stroke="#D8D8E8" stroke-width="1.2"/>
      <path d="M26 44a24 24 0 0 1 48 0v38c0 4 -3 6 -6 3c-2 -2 -4 -2 -6 0c-2 3 -4 3 -6 0c-2 -2 -4 -2 -6 0c-2 3 -4 3 -6 0c-2 -2 -4 -2 -6 0c-3 3 -6 1 -6 -3z" fill="#FBFBFF" stroke="#D8D8E8" stroke-width="1.5" stroke-linejoin="round"/>${PET_SHINE}`,
    face: m => `${petEyes(m)}${petCheeks()}${petMouth(m)}`
  },
  snowman: {
    body: `${PET_SHADOW}<path d="M31 62l-15 -9M70 62l15 -9M20 55l-3 -5M80 55l3 -5" stroke="#8A5A44" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="50" cy="78" r="20" fill="#fff" stroke="#CBD5E1" stroke-width="1.5"/><circle cx="50" cy="72" r="2" fill="#475569"/><circle cx="50" cy="80" r="2" fill="#475569"/><circle cx="50" cy="88" r="2" fill="#475569"/>
      ${pbHead("#fff", ` stroke="#CBD5E1" stroke-width="1.5"`, 23)}<path d="M33 37q5 -10 15 -12" fill="none" stroke="#E2E8F0" stroke-width="3" stroke-linecap="round"/>`,
    face: m => `${petEyes(m)}${petCheeks()}<path d="M50 49l13 3l-13 3z" fill="#F28C28" stroke="#C96A10" stroke-width=".6" stroke-linejoin="round"/>${m === "happy" ? `<path d="M44 57q6 5 12 0" fill="none" stroke="#475569" stroke-width="1.6" stroke-linecap="round"/>` : ""}`
  },
  sheep: {
    body: `${PET_SHADOW}<rect x="39" y="87" width="5" height="9" rx="2" fill="#5A4A42"/><rect x="56" y="87" width="5" height="9" rx="2" fill="#5A4A42"/>
      ${pbBody("#FFFDF7", ` stroke="#E5DFD3" stroke-width="1.5"`)}${[[31, 72], [40, 65], [52, 63], [63, 66], [70, 74], [36, 82], [64, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#FFFDF7" stroke="#E5DFD3" stroke-width="1.2"/>`).join("")}
      ${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<circle cx="${(50 + Math.cos(a) * 21).toFixed(1)}" cy="${(42 + Math.sin(a) * 19).toFixed(1)}" r="8" fill="#FFFDF7" stroke="#E5DFD3" stroke-width="1.2"/>`; }).join("")}
      <path d="M50 30c8 0 14 7 14 16s-6 18 -14 18s-14 -9 -14 -18s6 -16 14 -16z" fill="#F2E3CF"${PB_OL}/>
      <path d="M35 36q-11 0 -9 11q2 6 8 3M65 36q11 0 9 11q-2 6 -8 3" fill="none" stroke="#C9A16B" stroke-width="4" stroke-linecap="round"/>`,
    face: m => `${petEyes(m, 43, 57, 45, 2.8)}${petCheeks(54)}<path d="M48 52h4l-2 2z" fill="#B07A6A"/>${petMouth(m, 57)}`
  },
  dragon: {
    body: `${PET_SHADOW}<path d="M68 86q20 2 23 -14l-5 3l1 -6l-5 3q-4 9 -16 9z" fill="#6CC58A"${PB_OL}/>
      <path d="M30 66q-20 -12 -18 -30q4 4 8 4q-1 5 3 7q2 6 9 9z" fill="#4FA56E"${PB_OL}/><path d="M70 66q20 -12 18 -30q-4 4 -8 4q1 5 -3 7q-2 6 -9 9z" fill="#4FA56E"${PB_OL}/>
      ${pbBody("#6CC58A")}${pbBelly("#F4E7A1")}<path d="M42 75h16M41 81h18M43 87h14" stroke="#E2CF7A" stroke-width="1.2" stroke-linecap="round"/>${pbArms("#6CC58A")}${pbFeet("#4FA56E")}
      <path d="M37 25l-5 -14l11 9zM63 25l5 -14l-11 9z" fill="#F2C94C"${PB_OL}/>
      ${pbHead("#6CC58A")}${PET_SHINE}${pbMuzzle("#8FD6A6", 54, 12)}`,
    face: m => `${petEyes(m)}${petCheeks()}<circle cx="46" cy="53" r="1.3" fill="#2F6B45"/><circle cx="54" cy="53" r="1.3" fill="#2F6B45"/>${petMouth(m, 58)}`
  },
  // 色ちがい(base の絵の色を置きかえる.ink は目の色)
  goldcat: { base: "cat", map: { "#F4B860": "#E8C25A", "#E39B3F": "#C99A1E", "#FCE6C4": "#FFF3C4", "#B9844A": "#A57A10", "#F7A1A8": "#F2B5A0" }, glow: true },
  golddragon: { base: "dragon", map: { "#6CC58A": "#E8C25A", "#4FA56E": "#C99A1E", "#8FD6A6": "#F7E7A1", "#F4E7A1": "#FFF8E1", "#E2CF7A": "#D9B54A", "#2F6B45": "#7A5A0A", "#F2C94C": "#FFFFFF" }, glow: true },
  sakuraneko: { base: "cat", map: { "#F4B860": "#F7C1D4", "#E39B3F": "#EE9DBA", "#FCE6C4": "#FFF0F5", "#B9844A": "#D78AA6" } },
  kuroneko: { base: "cat", map: { "#F4B860": "#3B3B46", "#E39B3F": "#2A2A33", "#FCE6C4": "#5B5B68", "#B9844A": "#9A9AA8" }, ink: "#F2D45C" },
  shirokuma: { base: "bear", map: { "#A8744F": "#F4F1EA", "#D9A77E": "#E8DCCB", "#E3C3A0": "#FFFFFF" } },
  cat: {
    body: `${PET_SHADOW}<path d="M68 88c14 1 20 -8 17 -20c-1 -5 -5 -6 -6 -2c2 8 -1 14 -11 15z" fill="#E39B3F"${PB_OL}/>
      ${pbBody("#F4B860")}${pbBelly("#FCE6C4")}${pbArms("#F4B860")}${pbFeet("#FCE6C4")}
      <path d="M28 36c-2 -9 -1 -17 2 -22c5 2 11 6 15 11z" fill="#F4B860"${PB_OL}/><path d="M72 36c2 -9 1 -17 -2 -22c-5 2 -11 6 -15 11z" fill="#F4B860"${PB_OL}/>
      <path d="M31.5 29c-.5 -5 0 -9 1.5 -11c3 1.5 6 4 8 6.5z" fill="#F7A1A8"/><path d="M68.5 29c.5 -5 0 -9 -1.5 -11c-3 1.5 -6 4 -8 6.5z" fill="#F7A1A8"/>
      ${pbHead("#F4B860")}${PET_SHINE}<path d="M50 21v7M44 22l1 6M56 22l-1 6" stroke="#E39B3F" stroke-width="2.5" stroke-linecap="round"/>`,
    face: m => `${petEyes(m)}${petCheeks()}<path d="M48 49h4l-2 2.5z" fill="#E0707A"/>${petMouth(m)}
      <path d="M30 50h-9M30 54l-8 2M70 50h9M70 54l8 2" stroke="#B9844A" stroke-width="1.2" stroke-linecap="round"/>`
  },
  penguin: {
    body: `${PET_SHADOW}<path d="M28 66c-6 6 -8 14 -5 20c4 -1 8 -6 9 -12z" fill="#33415A"${PB_OL}/><path d="M72 66c6 6 8 14 5 20c-4 -1 -8 -6 -9 -12z" fill="#33415A"${PB_OL}/>
      ${pbBody("#3B4A66")}<path d="M37 75C36 85 42 92.5 50 92.5S64 85 63 75C61 68 56 65 50 65S39 68 37 75Z" fill="#fff"/>
      <path d="M35 96c1 -3 4 -5 8 -5c3 0 5 2 6 5z" fill="#F5A623"${PB_OL}/><path d="M51 96c1 -3 3 -5 6 -5c4 0 7 2 8 5z" fill="#F5A623"${PB_OL}/>
      ${pbHead("#3B4A66")}${PET_SHINE}
      <path d="M50 37c-3 -5 -9 -7 -13 -4c-5 4 -5 12 -1 17c4 5 9 8 14 8s10 -3 14 -8c4 -5 4 -13 -1 -17c-4 -3 -10 -1 -13 4z" fill="#fff"/>`,
    face: m => `${petEyes(m, 42, 58, 46)}${petCheeks(54)}<path d="M45 51h10l-5 5z" fill="#F5A623" stroke="#C9821A" stroke-width=".6" stroke-linejoin="round"/>`
  },
  owl: {
    body: `${PET_SHADOW}<path d="M29 32c-3 -6 -3 -13 -1 -18c5 3 10 7 12 11z" fill="#9C6B4E"${PB_OL}/><path d="M71 32c3 -6 3 -13 1 -18c-5 3 -10 7 -12 11z" fill="#9C6B4E"${PB_OL}/>
      <path d="M30 64c-6 5 -8 14 -5 22c4 1 9 -3 10 -9c1 -5 -1 -10 -5 -13z" fill="#85593F"${PB_OL}/><path d="M70 64c6 5 8 14 5 22c-4 1 -9 -3 -10 -9c-1 -5 1 -10 5 -13z" fill="#85593F"${PB_OL}/>
      ${pbBody("#9C6B4E")}${pbBelly("#EBD7BA")}<path d="M44 76l2 2l2 -2M52 76l2 2l2 -2M48 83l2 2l2 -2" fill="none" stroke="#B48A66" stroke-width="1.4"/>
      <path d="M41 96l3 -4l3 4M53 96l3 -4l3 4" fill="none" stroke="#F0A13A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${pbHead("#9C6B4E")}${PET_SHINE}<circle cx="40" cy="44" r="9.5" fill="#FFF6E6"/><circle cx="60" cy="44" r="9.5" fill="#FFF6E6"/>`,
    face: m => `${petEyes(m, 40, 60, 44, 4)}<path d="M47 51h6l-3 6z" fill="#F0A13A" stroke="#C9821A" stroke-width=".6" stroke-linejoin="round"/>`
  },
  rabbit: {
    body: `${PET_SHADOW}<path d="M42 25c-6 -7 -8 -17 -5 -22c3 -2 7 2 8 9c1 5 0 9 -1 13z" fill="#F4EFEA" stroke="#D9D0C7" stroke-width="1.5"/><path d="M58 25c6 -7 8 -17 5 -22c-3 -2 -7 2 -8 9c-1 5 0 9 1 13z" fill="#F4EFEA" stroke="#D9D0C7" stroke-width="1.5"/>
      <path d="M41.5 21c-3 -5 -4 -11 -2.5 -14c1.8 0 3.5 3 4 7c.3 3 0 5 -1.5 7z" fill="#F7B3BE"/><path d="M58.5 21c3 -5 4 -11 2.5 -14c-1.8 0 -3.5 3 -4 7c-.3 3 0 5 1.5 7z" fill="#F7B3BE"/>
      <circle cx="73" cy="87" r="6" fill="#fff" stroke="#D9D0C7" stroke-width="1.5"/>
      ${pbBody("#F4EFEA", ` stroke="#D9D0C7" stroke-width="1.5"`)}${pbArms("#F4EFEA", ` stroke="#D9D0C7" stroke-width="1.2"`)}${pbFeet("#fff", ` stroke="#D9D0C7" stroke-width="1.2"`)}
      ${pbHead("#F4EFEA", ` stroke="#D9D0C7" stroke-width="1.5"`)}${PET_SHINE}`,
    face: m => `${petEyes(m)}${petCheeks()}<path d="M48 49h4l-2 2.5z" fill="#E0707A"/>${petMouth(m)}`
  },
  hamster: {
    body: `${PET_SHADOW}<circle cx="31" cy="25" r="7.5" fill="#E9B97A"${PB_OL}/><circle cx="69" cy="25" r="7.5" fill="#E9B97A"${PB_OL}/><circle cx="31" cy="25" r="4" fill="#F7B3BE"/><circle cx="69" cy="25" r="4" fill="#F7B3BE"/>
      ${pbBody("#E9B97A")}${pbBelly("#FFF5E6")}${pbFeet("#F7B3BE")}
      ${pbHead("#E9B97A")}${PET_SHINE}<path d="M33 52c0 -6 8 -9 17 -9s17 3 17 9s-8 11 -17 11s-17 -5 -17 -11z" fill="#FFF5E6"/>
      <path d="M40 66c-2 2 -2 5 1 6c2 .5 4 -1 4 -3s-2 -4 -5 -3zM60 66c2 2 2 5 -1 6c-2 .5 -4 -1 -4 -3s2 -4 5 -3z" fill="#F7B3BE"${PB_OL}/>`,
    face: m => `${petEyes(m, 41, 59, 45)}<ellipse cx="32" cy="53" rx="6" ry="4.5" fill="#F28C9B" opacity=".45"/><ellipse cx="68" cy="53" rx="6" ry="4.5" fill="#F28C9B" opacity=".45"/>
      <path d="M48 50h4l-2 2.5z" fill="#E0707A"/>${petMouth(m, 55)}`
  }
};

/* ---------------- 着せ替え(slot ごとに1つ) ---------------- */
const WEAR_SLOTS = { head: "頭", neck: "首", face: "顔" };
const WEARS = [
  { id: "wear:ribbon", slot: "head", name: "リボン", desc: "頭にピンクのリボン", price: 60,
    art: `<g transform="translate(66 23) rotate(15)"><path d="M0 0L-11 -7L-11 7ZM0 0L11 -7L11 7Z" fill="#F06292"/><circle r="3.2" fill="#D94A7A"/></g>` },
  { id: "wear:beret", slot: "head", name: "ベレー帽", desc: "画家のような赤い帽子", price: 80,
    art: `<g transform="rotate(-10 50 20)"><ellipse cx="50" cy="22" rx="22" ry="8.5" fill="#C0392B"/><rect x="48.5" y="10" width="3" height="5" rx="1.5" fill="#8E2A20"/></g>` },
  { id: "wear:hachimaki", slot: "head", name: "はちまき", desc: "本番前の気合い", price: 80,
    art: `<path d="M30 31q20 -7 40 0v6q-20 -7 -40 0z" fill="#fff" stroke="#D33A3A" stroke-width="1.2"/><circle cx="50" cy="31" r="3" fill="#D33A3A"/><path d="M70 34l10 -5M70 35l9 5" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M70 34l10 -5M70 35l9 5" stroke="#D33A3A" stroke-width=".8" stroke-linecap="round"/>` },
  { id: "wear:diamondcrown", slot: "head", name: "ダイヤの王冠", desc: "大粒のダイヤをちりばめた最高級の王冠", price: 10000, lux: true,
    art: `<path d="M33 25L35 6L43 16L50 2L57 16L65 6L67 25Z" fill="#E6F2FB" stroke="#8FB7D6" stroke-width="1.2" stroke-linejoin="round"/><path d="M33 25h34v4h-34z" fill="#D4AF37"/>${[[50, 14, 3.2, "#7FB3E6"], [41, 19, 2, "#E5677F"], [59, 19, 2, "#E5677F"], [35, 10, 1.5, "#fff"], [65, 10, 1.5, "#fff"]].map(([x, y, r, c]) => `<path transform="translate(${x} ${y})" d="M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z" fill="${c}" stroke="#fff" stroke-width=".5"/>`).join("")}` },
  { id: "wear:crown", slot: "head", name: "王冠", desc: "金色にかがやく王冠", price: 300,
    art: `<path d="M35 24L37 8L44 17L50 5L56 17L63 8L65 24Z" fill="#F2C94C" stroke="#C99A1E" stroke-width="1.2" stroke-linejoin="round"/><circle cx="50" cy="18" r="2.2" fill="#E5484D"/>` },
  { id: "wear:flower", slot: "head", name: "花かんむり", desc: "春の花をあんだかんむり", price: 120, season: "spring",
    art: [[31, 30, "#F7A1C4"], [38, 24, "#FFE07A"], [46, 21, "#fff"], [54, 21, "#F7A1C4"], [62, 24, "#FFE07A"], [69, 30, "#fff"]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${c}" stroke="#E79AB4" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="1.5" fill="#F2A33A"/>`).join("") },
  { id: "wear:straw", slot: "head", name: "麦わら帽子", desc: "夏の日ざしに", price: 120, season: "summer",
    art: `<ellipse cx="50" cy="25" rx="32" ry="7" fill="#E8C872"/><path d="M33 25q0 -17 17 -17q17 0 17 17z" fill="#E8C872"/><path d="M33.6 19h32.8v4.5h-32.8z" fill="#D9534F"/>` },
  { id: "wear:witch", slot: "head", name: "魔女の帽子", desc: "ハロウィンのとんがり帽子", price: 150, season: "halloween",
    art: `<ellipse cx="50" cy="25" rx="28" ry="6" fill="#4B2E6F"/><path d="M37 25L55 2L64 25Z" fill="#5B3A85"/><path d="M38.5 20h24.5v4.5h-24.5z" fill="#FF8A2A"/>` },
  { id: "wear:santa", slot: "head", name: "サンタの帽子", desc: "冬だけのふわふわ帽子", price: 150, season: "winter",
    art: `<path d="M30 27Q50 2 74 14L67 27Z" fill="#D62C2C"/><rect x="28" y="23" width="44" height="7" rx="3.5" fill="#fff"/><circle cx="75" cy="14" r="4.5" fill="#fff"/>` },
  { id: "wear:shishi", slot: "head", name: "獅子舞の頭", desc: "お正月の縁起物", price: 150, season: "newyear",
    art: `<path d="M28 28q22 -26 44 0z" fill="#C62828"/><path d="M30 26q20 -8 40 0" fill="none" stroke="#2E7D32" stroke-width="3"/><circle cx="41" cy="16" r="2.6" fill="#fff"/><circle cx="59" cy="16" r="2.6" fill="#fff"/><circle cx="41" cy="16" r="1.2" fill="#222"/><circle cx="59" cy="16" r="1.2" fill="#222"/><path d="M44 23h12" stroke="#F2C94C" stroke-width="2.5" stroke-linecap="round"/>` },
  { id: "wear:scarf", slot: "neck", name: "マフラー", desc: "あたたかい赤のしま模様", price: 80,
    art: `<path d="M30 64q20 9 40 0v7q-20 9 -40 0z" fill="#E5484D"/><path d="M59 69l3 15l7 -1l-3 -15z" fill="#E5484D"/><path d="M36 67.5v6M44 69.5v6M52 70v6M60.5 77l6.5 -1" stroke="#fff" stroke-width="1.6" opacity=".8"/>` },
  { id: "wear:bowtie", slot: "neck", name: "蝶ネクタイ", desc: "きちんとした青い蝶ネクタイ", price: 60,
    art: `<path d="M50 68L41 63L41 73ZM50 68L59 63L59 73Z" fill="#2C4895"/><circle cx="50" cy="68" r="2.6" fill="#1E3170"/>` },
  { id: "wear:bell", slot: "neck", name: "鈴", desc: "歩くとちりんと鳴る(気がする)", price: 70,
    art: `<path d="M32 65q18 8 36 0" fill="none" stroke="#E5484D" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="71" r="4.5" fill="#F2C94C" stroke="#C99A1E"/><path d="M48 72.5h4" stroke="#8A6A10" stroke-width="1"/>` },
  { id: "wear:glasses", slot: "face", name: "丸めがね", desc: "かしこそうに見える", price: 80,
    art: `<g fill="none" stroke="#3A2F28" stroke-width="1.8"><circle cx="41" cy="44" r="7.5"/><circle cx="59" cy="44" r="7.5"/><path d="M48.5 44h3"/></g>` },
  // 週替わりの限定
  { id: "wear:tiara", slot: "head", name: "ティアラ", desc: "きらきらの小さな冠", price: 180, weekly: true,
    art: `<path d="M36 26l4 -8l5 6l5 -9l5 9l5 -6l4 8z" fill="#E8E8F0" stroke="#B8B8C8" stroke-width="1"/><circle cx="50" cy="17" r="2.2" fill="#E5677F"/><circle cx="40" cy="20" r="1.4" fill="#7FB3E6"/><circle cx="60" cy="20" r="1.4" fill="#7FB3E6"/>` },
  { id: "wear:headphones", slot: "head", name: "ヘッドホン", desc: "英語を聞きながら", price: 160, weekly: true,
    art: `<path d="M25 46q0 -28 25 -28q25 0 25 28" fill="none" stroke="#333" stroke-width="4"/><rect x="20" y="40" width="10" height="15" rx="4" fill="#E5484D"/><rect x="70" y="40" width="10" height="15" rx="4" fill="#E5484D"/>` },
  // スタンプカードのごほうび(買えない)
  { id: "wear:clover", slot: "neck", name: "四つ葉のバッジ", desc: "スタンプカード1枚目のごほうび", price: 0, reward: 1,
    art: `<g transform="translate(62 69)">${[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#43A047"/>`).join("")}<circle r="1.6" fill="#FFE07A"/></g>` },
  { id: "wear:cape", slot: "neck", name: "勇者のマント", desc: "スタンプカード5枚目のごほうび", price: 0, reward: 5,
    art: `<path d="M30 63q20 10 40 0l8 28q-28 8 -56 0z" fill="#8E2A20" opacity=".9"/><circle cx="50" cy="67" r="3.2" fill="#F2C94C"/>` },
  { id: "wear:shades", slot: "face", name: "サングラス", desc: "ちょっとワル", price: 100,
    art: `<path d="M32 40h16v5q-8 7 -16 0zM52 40h16v5q-8 7 -16 0z" fill="#222"/><path d="M48 41h4" stroke="#222" stroke-width="2"/>` }
];
const WEAR_BY = new Map(WEARS.map(w => [w.id, w]));
const SPARKLE = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -6L1.6 -1.6L6 0L1.6 1.6L0 6L-1.6 1.6L-6 0L-1.6 -1.6Z" fill="#F2C94C"/>`;

// 相棒の絵.stage は育ち具合(0〜3),mood は normal / happy / sleepy,wear は { head, neck, face }
// 相棒の絵(色ちがいは base の絵の色を置きかえる)
function petArt(key) {
  const a = PET_ART[key]; if (!a || !a.base) return a;
  const b = PET_ART[a.base], re = s => Object.entries(a.map).reduce((t, [f, r]) => t.split(f).join(r), s);
  return { body: re(b.body), glow: a.glow, face: m => { let f = re(b.face(m)); if (a.ink) f = f.split("#2B2622").join(a.ink); return f; } };
}
function petSVG(pet, { stage = 2, mood = "normal", wear = {}, cls = "", room = "", furn = null } = {}) {
  const a = petArt(String(pet).replace(/^pet:/, ""));
  if (!a) return "";
  const sc = PET_SCALE[stage] || 1;
  const on = ["neck", "face", "head"].map(s => (WEAR_BY.get(wear[s]) || {}).art || "").join("");
  const bg = ((ROOM_BY.get(room) || {}).art || "") + (furn && typeof furnArt === "function" ? furnArt(furn) : ""); // 部屋と家具(js/closet.js)

  const shine = a.glow ? `<circle cx="50" cy="60" r="44" fill="url(#petglow)"/><defs><radialGradient id="petglow"><stop offset="0" stop-color="#FFF3C4" stop-opacity=".9"/><stop offset="1" stop-color="#FFF3C4" stop-opacity="0"/></radialGradient></defs>` : "";
  return `<svg class="pet ${cls}${bg ? " inroom" : ""}${a.glow ? " glow" : ""}" viewBox="0 0 100 100" aria-hidden="true">${bg}<g class="petg">${shine}<g transform="translate(50 97) scale(${sc}) translate(-50 -97)">${a.body}${a.face(mood)}${on}</g>${stage >= 3 || a.glow ? SPARKLE(12, 30) + SPARKLE(88, 22, 0.8) + SPARKLE(90, 66, 0.6) : ""}${mood === "sleepy" ? `<text x="78" y="${stage ? 30 : 44}" font-size="11" fill="#8A93A6" font-weight="700">z</text><text x="86" y="${stage ? 22 : 36}" font-size="8" fill="#8A93A6" font-weight="700">z</text>` : ""}</g></svg>`;
}

/* ---------------- 今の相棒 ---------------- */
const petChosen = () => S.prefs.pet !== undefined;
const currentPet = () => (typeof currentItem === "function" ? currentItem("pet") : "pet:none");
const petOn = () => currentPet() !== "pet:none";
function currentWear() {
  const w = S.prefs.wear || {}, out = {};
  for (const s of Object.keys(WEAR_SLOTS)) if (w[s] && typeof ownsItem === "function" && ownsItem(w[s])) out[s] = w[s];
  return out;
}
function petStage(days = streaks().total) { let i = 0; PET_STAGES.forEach((s, k) => { if (days >= s.min) i = k; }); return i; }
function petMood(sk = streaks()) { return sk.today >= GOAL ? "happy" : sk.today > 0 ? "normal" : "sleepy"; }
function petLine(sk, mood) {
  const name = (ITEM_BY.get(currentPet()) || {}).name || "";
  if (mood === "happy") return sk.cur >= 3 ? `${sk.cur} 日連続で目標達成!すごい!` : `今日の目標 ${GOAL} 問を達成!えらい!`;
  if (mood === "normal") return `あと ${GOAL - sk.today} 問で今日の目標だよ.いっしょにがんばろう`;
  return sk.cur ? `zzz…(${name}は ${sk.cur} 日連続を守ってほしいみたい)` : "zzz…1問解いて起こしてね";
}
// ホームのマスコットのカード.まだ選んでいなければ,迎える案内を出す
function petCardHTML() {
  if (!petChosen()) return `<button class="petinv" data-go="closet" data-ctab="pet">${petSVG("pet:cat", { stage: 0, mood: "happy" })}<span><b>マスコットを迎えよう(無料)</b><span class="small muted">学習した日数で育ち,コインで着せ替えられます →</span></span></button>`;
  if (!petOn()) return "";
  const sk = streaks(), st = petStage(sk.total), mood = petMood(sk), next = PET_STAGES[st + 1], face = petFace();
  return `<div class="petcard">
    <button class="petbox${currentItem("room") !== "room:none" || Object.keys(currentFurn()).length ? " room" : ""}" id="pet-tap" aria-label="${esc(petName())}に話しかける">${petSVG(currentPet(), { stage: st, mood: face || (petFedToday() ? "happy" : mood), wear: currentWear(), room: currentItem("room"), furn: currentFurn() })}</button>
    <div class="petinfo"><span class="bubble" id="pet-say">${esc(petBelly().now >= BELLY_FULL ? `おなかいっぱい!${petLine(sk, mood).replace(/^zzz…/, "")}` : petBelly().now < BELLY_HUNGRY && sk.today > 0 ? `おなかすいた…いっしょに勉強したからかな.${petLine(sk, mood)}` : petFedToday() ? `${TREAT_BY.get(petFedToday()).name},おいしかった!${petLine(sk, mood).replace(/^zzz…/, "")}` : petLine(sk, mood))}</span>
      <span class="small muted"><b>${esc(petName())}</b> · ${PET_STAGES[st].name} · 学習 ${sk.total} 日${next ? `(${next.name}まであと ${next.min - sk.total} 日)` : ""}</span>
      ${typeof skillLineHTML === "function" ? skillLineHTML() : ""}
      ${bellyHTML()}
      ${loveHTML()}
      <span class="petlinks"><button class="linkbtn small" data-go="shop" data-stab="treat">おやつ</button><button class="linkbtn small" data-go="closet" data-ctab="wear">着せ替え</button><button class="linkbtn small" data-go="closet" data-ctab="room">部屋</button><button class="linkbtn small" data-go="closet" data-ctab="pet">相棒の部屋</button><button class="linkbtn small" id="pet-rename">名前</button></span></div>
  </div>`;
}
// 練習で AC したとき,相棒が画面の隅から顔を出す
function petPop(note = "♪") {
  if (!petOn() || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  document.querySelectorAll(".petpop").forEach(e => e.remove());
  const el = document.createElement("div");
  el.className = "petpop"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = petSVG(currentPet(), { stage: petStage(), mood: petFace() || "happy", wear: currentWear() }) + `<span class="note">${note}</span>`;
  document.body.append(el);
  setTimeout(() => el.remove(), 1600);
}

/* ---------------- ステッカー帳 ----------------
 * 節目のステッカー(記録から数える.p(c, sk) は [今の数, 目標])と,ショップで買うステッカー. */
const STICKERS_EARN = [
  { id: "e_day1", e: "🌱", name: "はじめの一歩", desc: "学習1日", p: (c, sk) => [sk.total, 1] },
  { id: "e_day7", e: "🌿", name: "1週間", desc: "学習7日", p: (c, sk) => [sk.total, 7] },
  { id: "e_day30", e: "🌳", name: "1か月", desc: "学習30日", p: (c, sk) => [sk.total, 30] },
  { id: "e_day100", e: "🏔️", name: "100日", desc: "学習100日", p: (c, sk) => [sk.total, 100] },
  { id: "e_streak3", e: "🔥", name: "3日連続", desc: "3日続けて学習", p: (c, sk) => [sk.max, 3] },
  { id: "e_streak7", e: "⚡", name: "7日連続", desc: "7日続けて学習", p: (c, sk) => [sk.max, 7] },
  { id: "e_streak30", e: "🌟", name: "30日連続", desc: "30日続けて学習", p: (c, sk) => [sk.max, 30] },
  { id: "e_ac100", e: "🍀", name: "100問", desc: "100問を AC", p: c => [c.acTotal, 100] },
  { id: "e_ac500", e: "🌻", name: "500問", desc: "500問を AC", p: c => [c.acTotal, 500] },
  { id: "e_ac1000", e: "👑", name: "1000問", desc: "1000問を AC", p: c => [c.acTotal, 1000] },
  { id: "e_contest1", e: "🎯", name: "本番デビュー", desc: "本番を1回", p: () => [S.contests.length, 1] },
  { id: "e_contest10", e: "🏅", name: "本番10回", desc: "本番を10回", p: () => [S.contests.length, 10] },
  { id: "e_daily7", e: "📅", name: "今日の問題", desc: "今日の問題を7日", p: c => [c.dailyDays, 7] },
  { id: "e_badge10", e: "🎖️", name: "実績10個", desc: "実績を10個", p: () => [Object.keys(S.badges).length, 10] },
  { id: "e_speed", e: "💨", name: "早解き", desc: "早解きを1回", p: c => [c.speedRuns, 1] },
  { id: "e_spell", e: "✏️", name: "つづり名人", desc: "つづり入力で50語 AC", p: c => [c.spellAC, 50] },
  { id: "e_feed10", e: "🧁", name: "おやつ係", desc: "おやつを10回あげる", p: () => [treatsEaten().length, 10] },
  { id: "e_love5", e: "💕", name: "大のなかよし", desc: "どれかの相棒となかよし Lv.5", p: () => [loveMax(), 5] },
  { id: "e_edu5", e: "🎓", name: "教養の扉", desc: "教養の長文を5題 AC", p: () => [eduAC(), 5] },
  { id: "e_weekly", e: "🏁", name: "週間コンテスト", desc: "週間コンテストに参加", p: c => [c.weekly, 1] },
  { id: "e_event", e: "🎪", name: "イベント完走", desc: "イベントで 360 pt", p: c => [c.evMax, 360] },
  { id: "e_mark", e: "📌", name: "しおり", desc: "ブックマーク10問", p: c => [c.marks, 10] },
  { id: "e_hungry", e: "🍽️", name: "ごはん係", desc: "ぺこぺこの相棒に5回おやつ", p: c => [c.hungryFeeds, 5] }
];
const STICKERS = [
  { id: "stk:cake", e: "🍰", name: "ケーキ", desc: "がんばったごほうび", price: 30 },
  { id: "stk:cat", e: "🐱", name: "ねこ", desc: "にゃー", price: 30 },
  { id: "stk:dog", e: "🐶", name: "いぬ", desc: "わん", price: 30 },
  { id: "stk:bear", e: "🧸", name: "くま", desc: "ぬいぐるみ", price: 30 },
  { id: "stk:rainbow", e: "🌈", name: "にじ", desc: "雨のあとに", price: 40 },
  { id: "stk:rocket", e: "🚀", name: "ロケット", desc: "レートが急上昇", price: 40 },
  { id: "stk:unicorn", e: "🦄", name: "ユニコーン", desc: "めったに会えない", price: 60 },
  { id: "stk:gem", e: "💎", name: "宝石", desc: "きらきら", price: 80 },
  { id: "stk:kadomatsu", e: "🎍", name: "門松", desc: "お正月だけ", price: 40, season: "newyear" },
  { id: "stk:sakura", e: "🌸", name: "桜", desc: "春だけ", price: 40, season: "spring" },
  { id: "stk:suika", e: "🍉", name: "すいか", desc: "夏だけ", price: 40, season: "summer" },
  { id: "stk:pumpkin", e: "🎃", name: "かぼちゃ", desc: "ハロウィンだけ", price: 40, season: "halloween" },
  { id: "stk:snowman", e: "⛄", name: "雪だるま", desc: "冬だけ", price: 40, season: "winter" },
  { id: "stk:tree", e: "🎄", name: "ツリー", desc: "冬だけ", price: 40, season: "winter" },
  { id: "stk:fox", e: "🦊", name: "きつね", desc: "こん", price: 30 },
  { id: "stk:penguin", e: "🐧", name: "ペンギン", desc: "よちよち", price: 30 },
  { id: "stk:turtle", e: "🐢", name: "かめ", desc: "ゆっくり着実に", price: 30 },
  { id: "stk:butterfly", e: "🦋", name: "ちょうちょ", desc: "ひらひら", price: 35 },
  { id: "stk:cactus", e: "🌵", name: "サボテン", desc: "水やりは少しで", price: 35 },
  { id: "stk:burger", e: "🍔", name: "ハンバーガー", desc: "休けいのおともに", price: 35 },
  { id: "stk:guitar", e: "🎸", name: "ギター", desc: "ロックに学ぶ", price: 40 },
  { id: "stk:violin", e: "🎻", name: "バイオリン", desc: "優雅に学ぶ", price: 40 }
];
function stickerBookHTML() {
  const c = badgeCtx(), sk = streaks();
  const earn = STICKERS_EARN.map(s => { const [x, n] = s.p(c, sk); return { s, got: x >= n, x: Math.min(x, n), n }; });
  // 買うステッカーは,持っているもの・いつでも買えるもの・今の季節のものを並べる(季節外で持っていないものは出さない)
  const shop = STICKERS.filter(s => ownsItem(s.id) || ((!s.season || inSeason(s.season)) && (!s.love || !s.love.pet || ownsItem(s.love.pet)))).map(s => ({ s, got: ownsItem(s.id) }));
  const all = earn.concat(shop), n = all.filter(x => x.got).length;
  const cell = ({ s, got, x, n }) => `<div class="stk${got ? " got" : ""}" title="${esc(s.name)}:${esc(s.desc)}">
    <span class="se" aria-hidden="true">${got ? s.e : "?"}</span><span class="sn">${esc(s.name)}</span>
    ${got ? "" : n ? `<span class="sp">${x}/${n}</span>` : `<span class="sp">ショップ</span>`}</div>`;
  return `<section class="rsec"><h2>ステッカー帳 <span class="small muted">${n}/${all.length}</span></h2>
    <p class="small muted rnote">学習の節目でもらえるステッカーと,ショップで買えるステッカーを貼っておく台紙です.</p>
    <div class="stkbook">${all.map(cell).join("")}</div>
    <div class="row" style="margin-top:10px"><button class="btn ghost sm" data-go="shop" data-stab="sticker">ショップでステッカーを見る</button></div></section>`;
}

/* ---------------- 名前・話しかける(単語のクイズ) ---------------- */
function petName() { const n = (S.prefs.petName || "").trim(); return n || (ITEM_BY.get(currentPet()) || {}).name || ""; }
function renamePet() {
  const v = prompt("相棒の名前(12文字まで.空にすると元の名前)", S.prefs.petName || "");
  if (v == null) return;
  S.prefs.petName = v.trim().slice(0, 12); save(); render();
}
// 話しかけると,苦手な単語 → 復習の時期が来た単語 → 解いたことのある単語 の順に1つ聞いてくる
let petQ = null;
function petQuizWord() {
  const weak = WORDS.filter(w => statusOf(w.id) === "WA");
  const due = dueWords();
  const seen = WORDS.filter(w => statusOf(w.id) === "AC");
  const pool = weak.length ? weak : due.length ? due : seen.length ? seen : WORDS.filter(w => w.d0 < 600);
  return pool[Math.floor(Math.random() * pool.length)];
}
// 選んだ表情(自動なら "")
function petFace() { const f = ITEM_BY.get(currentItem("face")); return f ? f.mood : ""; }
/* 話す言葉:時間帯・季節・連続日数・今日の数・育ち具合・なかよし度・勉強のこつから選ぶ.ときどき口ぐせを付ける */
const PET_TIPS = [
  "Part 5 は1問20秒が目安だよ.迷ったら次へ進もう.",
  "空所の前後だけで解ける問題も多いよ.まず品詞を見てみて.",
  "動詞の形に迷ったら,まず主語が単数か複数かを見よう.",
  "since があったら,現在完了を思い出してね.",
  "単語は語根で覚えると,知らない単語も推測できるよ.",
  "間違えた問題は,次の日に解き直すと忘れにくいんだって(忘却曲線).",
  "わからないときは「わからない」を押していいよ.復習に回るから.",
  "despite の後ろは名詞,although の後ろは文.ここはよく出るよ.",
  "長文は先に設問を読むと,探す場所がわかりやすいよ.",
  "当てずっぽうで当たると,復習から外れちゃう.正直がいちばん.",
  "寝る前に覚えたことは,眠っている間に記憶に残りやすいんだって.",
  "TOEIC のリスニングは公式問題集で練習しよう.ここは読む力をきたえる場所.",
  "本番モードはレートが動くよ.緊張したら深呼吸.",
  "1日20問を続けると,1か月で600問.けっこうすごいよね.",
  "知らない単語は,つづり入力で書いてみると覚えやすいよ.",
  "比較の文は than と as を見落とさないでね.",
  "関係代名詞は,先行詞が人か物かをまず確かめよう.",
  "if 節の中は,未来のことでも現在形.ひっかけに注意!",
  "記録の「草」を見ると,続けた日がわかってうれしくなるよ.",
  "今日の問題は全員同じ問題なんだって.友だちと答え合わせしてみて."
];
function petChatLines() {
  const sk = streaks(), h = new Date().getHours(), L = [];
  if (h >= 5 && h < 10) L.push("おはよう!朝の1問で頭がすっきりするよ.", "朝ごはんは食べた?今日もいっしょにがんばろう.");
  else if (h >= 10 && h < 17) L.push("お昼の休けいに1問どう?", "すき間時間の1問が,あとで効いてくるよ.");
  else if (h >= 17 && h < 22) L.push("おつかれさま!今日はどんな日だった?", "夜の復習タイムにしよう.");
  else L.push("夜ふかしはほどほどにね.", "眠くなったら,続きは明日にしよう.");
  if (sk.today === 0) L.push("まずは1問だけ解いてみよう.1問できたら,もう1問.");
  else if (sk.today < GOAL) L.push(`今日はもう ${sk.today} 問!あと ${GOAL - sk.today} 問で目標だよ.`);
  else L.push(`今日は ${sk.today} 問も解いたね.すごい!`);
  if (sk.cur >= 2) L.push(`${sk.cur} 日連続だね.この調子!`);
  if (sk.max >= 7) L.push(`いちばん長い連続は ${sk.max} 日.記録を更新しよう!`);
  const st = petStage(sk.total), next = PET_STAGES[st + 1];
  L.push(next ? `あと ${next.min - sk.total} 日学習すると,${next.name}になれるんだ.` : "名人になれたのは,あなたのおかげだよ.");
  L.push(`なかよし Lv.${petLove(sk).lv}.いつもありがとう.`);
  if (coins() >= 50) L.push(`コインが ${Math.max(0, coins())} 枚あるよ.ショップをのぞいてみない?`);
  if (!stampedToday()) L.push("今日のログインスタンプ,もう押した?");
  // 季節・行事・国・今週のイベントの豆知識(js/talk.js)
  return L.concat(PET_TIPS, typeof petTalkExtra === "function" ? petTalkExtra() : []);
}
function petChat() {
  const say = $("#pet-say"); if (!say) return;
  const L = petChatLines(), voice = PET_VOICE[currentPet().slice(4)] || "";
  let line = L[Math.floor(Math.random() * L.length)];
  if (voice && Math.random() < 0.5) line = line.replace(/[.!?]$/, "") + voice + "!";
  say.innerHTML = `${esc(line)}<span class="pq"><button class="btn ghost sm" id="pq-quiz">単語クイズ</button><button class="btn ghost sm" id="pq-more">もっと話す</button></span>`;
  $("#pq-quiz").onclick = petTalk; $("#pq-more").onclick = petChat;
}
function petTalk() {
  const say = $("#pet-say"); if (!say) return;
  petQ = petQuizWord(); if (!petQ) return;
  say.innerHTML = `ねえ,<b class="en">${esc(petQ.w)}</b> ってどういう意味だっけ?<span class="pq"><button class="btn ghost sm" id="pq-ans">答えを見る</button><button class="btn ghost sm" id="pq-solve">問題で解く</button></span>`;
  $("#pq-ans").onclick = () => { say.innerHTML = `<b class="en">${esc(petQ.w)}</b> は「${esc(petQ.m)}」だよ.${petQ.n ? `<span class="small muted"> ${esc(petQ.n)}</span>` : ""}<span class="pq"><button class="btn ghost sm" id="pq-next">もう1問</button><button class="btn ghost sm" id="pq-solve">問題で解く</button></span>`; bindPetQuiz(); };
  bindPetQuiz();
}
function bindPetQuiz() {
  const n = $("#pq-next"), s = $("#pq-solve");
  if (n) n.onclick = petTalk;
  if (s) s.onclick = () => { const id = petQ.id; petQ = null; startSolve("word", id, null, `${petName()}からの問題`, "play"); };
}
// 「あそぶ」のマスコットのカードの操作(nav.js の render から呼ぶ)
function bindPet() {
  const t = $("#pet-tap"), r = $("#pet-rename");
  if (t) t.onclick = () => { t.classList.remove("hop"); void t.offsetWidth; t.classList.add("hop"); petChat(); };
  bindBonus();
  if (r) r.onclick = renamePet;
  const c = $("#charm-go");
  if (c) c.onclick = buyCharm;
  $$(".petcard [data-feed]").forEach(b => b.onclick = () => feedPet(b.dataset.feed)); // おなかの横のおやつ
}

/* ---------------- おやつとなかよし度 ----------------
 * おやつはコインで買って,その場であげる(使い切り.S.uses に「使った時刻: id」で残る).
 * なかよし度は相棒ごと(js/love.js の loveOf).S.uses の値は "treat:cookie@pet:cat"(あげた相棒).
 * 高級なおやつ(lv)は,その相棒となかよし Lv. が足りないとあげられない.
 * おなか(0〜100):おやつで増え(BELLY_FILL),時間で減り(1時間に BELLY_DECAY),いっしょに勉強すると減る(AC 1問で 1).
 *   記録(S.uses のおやつと att の AC)から毎回計算するので保存しない.BELLY_FULL 以上は「おなかいっぱい」であげられない.
 *   BELLY_HUNGRY 未満(ぺこぺこ)のときにあげると,なかよしが2倍. */
const TREATS = [
  { id: "treat:cookie", e: "🍪", name: "クッキー", desc: "さくさくのクッキー(なかよし +1)", price: 10, pt: 1 },
  { id: "treat:strawberry", e: "🍓", name: "いちご", desc: "あまいいちご(なかよし +2)", price: 18, pt: 2 },
  { id: "treat:onigiri", e: "🍙", name: "おにぎり", desc: "元気が出るおにぎり(なかよし +3)", price: 25, pt: 3 },
  { id: "treat:cake", e: "🍰", name: "ショートケーキ", desc: "特別な日に(なかよし +5)", price: 40, pt: 5 },
  { id: "treat:parfait", e: "🍨", name: "特製パフェ", desc: "いちばんのごちそう(なかよし +10)", price: 75, pt: 10 },
  { id: "treat:dango", e: "🍡", name: "花見だんご", desc: "春だけ(なかよし +4)", price: 30, pt: 4, season: "spring" },
  { id: "treat:kakigori", e: "🍧", name: "かき氷", desc: "夏だけ(なかよし +4)", price: 30, pt: 4, season: "summer" },
  { id: "treat:candy", e: "🍬", name: "ハロウィンのあめ", desc: "ハロウィンだけ(なかよし +4)", price: 30, pt: 4, season: "halloween" },
  { id: "treat:mikan", e: "🍊", name: "こたつのみかん", desc: "冬だけ(なかよし +4)", price: 30, pt: 4, season: "winter" },
  { id: "treat:donut", e: "🍩", name: "限定ドーナツ", desc: "週替わりの限定(なかよし +6)", price: 35, pt: 6, weekly: true },
  { id: "treat:mochi", e: "🎍", name: "お雑煮", desc: "お正月だけ(なかよし +6)", price: 40, pt: 6, season: "newyear" },
  { id: "treat:juice", e: "🧃", name: "ジュース", desc: "ひと休みのジュース(なかよし +1)", price: 12, pt: 1 },
  { id: "treat:pudding", e: "🍮", name: "プリン", desc: "ぷるぷるのプリン(なかよし +4)", price: 32, pt: 4 },
  // 高級なおやつ(なかよし Lv. が上がるとあげられる)
  { id: "treat:melon", e: "🍈", name: "高級メロン", desc: "なかよし Lv.3 から(なかよし +15)", price: 110, pt: 15, lv: 3 },
  { id: "treat:sushi", e: "🍤", name: "特上天ぷら", desc: "なかよし Lv.5 から(なかよし +25)", price: 170, pt: 25, lv: 5 },
  { id: "treat:steak", e: "🥩", name: "和牛ステーキ", desc: "なかよし Lv.8 から(なかよし +40)", price: 260, pt: 40, lv: 8 },
  { id: "treat:course", e: "🍱", name: "特製お重", desc: "なかよし Lv.12 から(なかよし +70)", price: 420, pt: 70, lv: 12 },
  { id: "treat:royalcake", e: "🎂", name: "王様のケーキ", desc: "なかよし Lv.18 から(なかよし +120)", price: 700, pt: 120, lv: 18 }
];
const TREAT_BY = new Map(TREATS.map(x => [x.id, x]));
// あげたおやつ [時刻, おやつの id, 相棒].pet を付けるとその相棒の分だけ(treatOf・treatPetOf は js/love.js)
const treatsEaten = pet => Object.entries(S.uses || {}).filter(([, v]) => TREAT_BY.has(treatOf(v))).map(([t, v]) => [t, treatOf(v), treatPetOf(v)]).filter(e => !pet || e[2] === pet);
// その相棒となかよし Lv. が足りるか(高級なおやつ)
const treatOk = (x, pet = currentPet()) => !x.lv || loveOf(pet).lv >= x.lv;
const BELLY_DECAY = 5, BELLY_FULL = 90, BELLY_HUNGRY = 25;
const BELLY_FILL = x => Math.min(100, 10 + x.pt * 10); // クッキー 20 … パフェ 100
let BELLY_CACHE = { k: "", v: null };
// おなかの今の値と,ぺこぺこのときにあげたおまけの合計(おやつと AC を時刻順にたどる)
// おなかは相棒ごと(その相棒にあげたおやつで増える.勉強で減るのはみんな同じ)
function petBelly(now = Date.now(), pet = currentPet()) {
  const eaten = treatsEaten(pet), k = `${pet}:${eaten.map(e => e[0]).join()}:${S.att.length}:${Math.floor(now / 60000)}`;
  if (BELLY_CACHE.k === k) return BELLY_CACHE.v;
  const ev = eaten.map(([t, id]) => [+t, TREAT_BY.get(id)]);
  if (ev.length) { const t0 = Math.min(...ev.map(e => e[0])); for (const [, t, ok] of S.att) if (ok && t >= t0) ev.push([t, null]); }
  ev.sort((a, b) => a[0] - b[0]);
  let f = 0, last = ev.length ? ev[0][0] : now, bonus = 0, hungryFeeds = 0;
  for (const [t, x] of ev) {
    f = Math.max(0, f - BELLY_DECAY * (t - last) / 3600000); last = t;
    if (x) { if (f < BELLY_HUNGRY) { bonus += x.pt; hungryFeeds++; } f = Math.min(100, f + BELLY_FILL(x)); }
    else f = Math.max(0, f - 1);
  }
  f = Math.max(0, f - BELLY_DECAY * Math.max(0, now - last) / 3600000);
  const v = { now: Math.round(f), bonus, hungryFeeds };
  BELLY_CACHE = { k, v };
  return v;
}
const bellyLabel = f => (f >= BELLY_FULL ? "まんぷく" : f >= 60 ? "まんぞく" : f >= BELLY_HUNGRY ? "ふつう" : f > 0 ? "ぺこぺこ" : "からっぽ");
// 今の相棒のなかよし度(js/love.js)
const petLove = () => loveOf(currentPet());
// ホームの相棒のカードの「おなか」と,すぐあげられるおやつ(安い順に3つ)
function bellyHTML() {
  const f = petBelly().now, quick = TREATS.filter(x => onSale(x) && treatOk(x)).sort((a, b) => a.price - b.price).slice(0, 3);
  return `<span class="belly small"><span class="nw">おなか</span><span class="pbar b-${f < BELLY_HUNGRY ? "low" : f >= BELLY_FULL ? "full" : "mid"}"><span style="width:${f}%"></span></span><span class="nw">${bellyLabel(f)}</span></span>
    ${f < BELLY_FULL ? `<span class="quickfeed">${quick.map(x => `<button class="btn ghost sm" data-feed="${x.id}" title="${esc(x.name)}">${x.e}<span class="small">${x.price}</span></button>`).join("")}</span>` : ""}`;
}
// 今日あげた最後のおやつ(なければ null)
function petFedToday() {
  const k = dateKey(Date.now()), today = treatsEaten(currentPet()).filter(([t]) => dateKey(+t) === k).sort((a, b) => +a[0] - +b[0]);
  return today.length ? today[today.length - 1][1] : null;
}
function feedPet(id) {
  const x = TREAT_BY.get(id);
  if (!x || !onSale(x)) return;
  if (!petOn()) { toast("先にマスコットを迎えてください."); return; }
  if (!treatOk(x)) { toast(`<b>${esc(x.name)}はまだあげられません</b><br><span class="small">${esc(petName())}となかよし Lv.${x.lv} になるとあげられます(今 Lv.${petLove().lv}).</span>`); return; }
  const belly = petBelly().now;
  if (belly >= BELLY_FULL) { toast(`<b>${esc(petName())}はおなかいっぱいです</b><br><span class="small">いっしょに勉強するとおなかがすきます(AC 1問で −1,1時間で −${BELLY_DECAY}).</span>`); return; }
  if (coins() < x.price) { toast(`コインが ${x.price - Math.max(0, coins())} 枚足りません.`); return; }
  const hungry = belly < BELLY_HUNGRY;
  if (!confirm(`${x.e} ${x.name}を ${x.price} コインで買って,${petName()}にあげますか?${hungry ? "\n(おなかがすいているので,なかよしが2倍になります)" : ""}`)) return;
  const pet = currentPet(), before = petLove().lv;
  S.uses = Object.assign({}, S.uses, { [Date.now()]: `${id}@${pet}` }); save(); // どの相棒にあげたかも残す
  const after = petLove().lv, now = petBelly().now, up = loveUpText(pet, before, after);
  petPop(x.e);
  toast(`<b>${esc(petName())}が${esc(x.name)}を食べました</b><br><span class="small">${after > before ? `なかよし Lv.${after} になりました!${up ? `<br>${esc(up)}` : ""}` : `なかよし +${hungry ? x.pt * 2 : x.pt}${hungry ? "(ぺこぺこだったので2倍)" : ""}`} · おなか ${bellyLabel(now)}</span>`);
  if (after > before && !reduceMotion()) playFx("fx:confetti");
  checkBadges(); render();
}

/* ---------------- 部屋(ホームの相棒の後ろの景色) ---------------- */
const ROOMS = [
  { id: "room:none", name: "なし", desc: "背景なし", price: 0, art: "" },
  { id: "room:meadow", name: "草原", desc: "晴れた日の原っぱ", price: 60,
    art: `<rect width="100" height="100" fill="#CDEBFF"/><circle cx="82" cy="18" r="8" fill="#FFE07A"/><ellipse cx="50" cy="106" rx="85" ry="36" fill="#9BD48A"/><g fill="#fff"><circle cx="14" cy="80" r="2"/><circle cx="86" cy="84" r="2"/><circle cx="76" cy="76" r="1.6"/></g><g fill="#F7A1C4"><circle cx="20" cy="88" r="2"/><circle cx="90" cy="92" r="1.8"/></g>` },
  { id: "room:classroom", name: "教室", desc: "黒板のある教室", price: 80,
    art: `<rect width="100" height="100" fill="#F3E9D2"/><rect x="10" y="6" width="80" height="34" rx="2" fill="#2F5D46" stroke="#8A6A43" stroke-width="2"/><text x="18" y="27" font-size="11" fill="#fff" font-family="serif" opacity=".9">ABC</text><path d="M58 22h22M58 29h16" stroke="#fff" stroke-width="1.5" opacity=".7"/><rect y="82" width="100" height="18" fill="#C89B6D"/>` },
  { id: "room:library", name: "図書館", desc: "本がぎっしりの本棚", price: 100,
    art: `<rect width="100" height="100" fill="#E9DCC7"/>${[8, 36].map(y => `<rect x="0" y="${y + 24}" width="100" height="3" fill="#8A6A43"/>` + [["#C0392B", 0, 7], ["#2C4895", 8, 6], ["#E8A33D", 15, 8], ["#3E7A4B", 24, 5], ["#8E44AD", 30, 7], ["#C0392B", 68, 6], ["#2C4895", 75, 8], ["#E8A33D", 84, 6], ["#3E7A4B", 91, 7]].map(([c, x, w]) => `<rect x="${x}" y="${y + 4}" width="${w}" height="20" fill="${c}" opacity=".85"/>`).join("")).join("")}<rect y="86" width="100" height="14" fill="#B58A5C"/>` },
  { id: "room:night", name: "夜空", desc: "月と星の夜", price: 100,
    art: `<rect width="100" height="100" fill="#1E2A4A"/><circle cx="80" cy="20" r="9" fill="#FFF3C4"/><circle cx="84" cy="17" r="8" fill="#1E2A4A"/><g fill="#fff">${[[12, 14], [30, 8], [52, 18], [20, 40], [88, 44], [64, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1"/>`).join("")}</g><ellipse cx="50" cy="108" rx="80" ry="30" fill="#2C3E66"/>` },
  { id: "room:palace", name: "宮殿", desc: "シャンデリアと赤いじゅうたんの大広間", price: 6000, lux: true,
    art: `<rect width="100" height="100" fill="#5A1E2E"/><path d="M0 0h100v60h-100z" fill="#7A2A3E"/>${[14, 50, 86].map(x => `<rect x="${x - 4}" y="10" width="8" height="58" fill="#D4AF37" opacity=".85"/>`).join("")}<g fill="#F7E7A1"><circle cx="50" cy="16" r="9" opacity=".9"/>${[38, 44, 50, 56, 62].map(x => `<circle cx="${x}" cy="24" r="1.8"/>`).join("")}</g><path d="M30 100L42 68h16l12 32z" fill="#B71C1C"/><path d="M40 100l5 -32M60 100l-5 -32" stroke="#D4AF37" stroke-width="1"/><rect y="68" width="100" height="3" fill="#D4AF37"/>` },
  { id: "room:beach", name: "海辺", desc: "青い海と白い砂", price: 100,
    art: `<rect width="100" height="100" fill="#BFE6FF"/><rect y="52" width="100" height="22" fill="#5BB6E8"/><path d="M0 56q10 -3 20 0t20 0t20 0t20 0t20 0" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/><rect y="74" width="100" height="26" fill="#F3DDA6"/><circle cx="18" cy="16" r="7" fill="#FFE07A"/>` },
  { id: "room:sakura", name: "桜の木の下", desc: "春だけの桜", price: 120, season: "spring",
    art: `<rect width="100" height="100" fill="#FDEFF4"/><path d="M12 100V40" stroke="#8A5A44" stroke-width="5"/>${[[6, 30], [16, 22], [24, 34], [4, 44], [20, 46], [30, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#F8C3D6"/>`).join("")}<ellipse cx="50" cy="106" rx="80" ry="28" fill="#B9E2A0"/>` },
  { id: "room:fireworks", name: "花火", desc: "夏だけの夜空の花火", price: 120, season: "summer",
    art: `<rect width="100" height="100" fill="#14183A"/>${[[24, 22, "#FF8A65"], [76, 18, "#FFE07A"], [52, 34, "#81D4FA"]].map(([x, y, c]) => `<g stroke="${c}" stroke-width="1.6" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<path d="M${x + Math.cos(a) * 4} ${y + Math.sin(a) * 4}L${(x + Math.cos(a) * 11).toFixed(1)} ${(y + Math.sin(a) * 11).toFixed(1)}"/>`; }).join("")}</g>`).join("")}` },
  { id: "room:pumpkin", name: "かぼちゃ畑", desc: "ハロウィンだけの夕暮れ", price: 120, season: "halloween",
    art: `<rect width="100" height="100" fill="#4B2E6F"/><rect y="40" width="100" height="40" fill="#7A3E6F" opacity=".6"/><rect y="80" width="100" height="20" fill="#3B2A1E"/>${[[12, 84], [88, 86]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="7" fill="#FF8A2A"/><rect x="${x - 1}" y="${y - 10}" width="2" height="4" fill="#3E7A4B"/>`).join("")}` },
  { id: "room:space", name: "宇宙", desc: "週替わりの限定.星と土星", price: 160, weekly: true,
    art: `<rect width="100" height="100" fill="#0F0B1E"/><g fill="#fff">${[[10, 10], [24, 30], [44, 8], [86, 40], [70, 12], [8, 50], [92, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1"/>`).join("")}</g><circle cx="78" cy="24" r="9" fill="#E8B04B"/><ellipse cx="78" cy="24" rx="15" ry="4" fill="none" stroke="#F7DC8A" stroke-width="1.8" transform="rotate(-15 78 24)"/>` },
  { id: "room:castle", name: "お城", desc: "スタンプカード2枚目のごほうび", price: 0, reward: 2,
    art: `<rect width="100" height="100" fill="#D6ECFF"/><g fill="#B7A6D9"><rect x="14" y="30" width="16" height="50"/><rect x="70" y="30" width="16" height="50"/><rect x="26" y="44" width="48" height="36"/><path d="M12 30l10 -14l10 14zM68 30l10 -14l10 14z" fill="#7E6BB3"/></g><rect x="44" y="60" width="12" height="20" rx="6" fill="#7E6BB3"/><rect y="80" width="100" height="20" fill="#9BD48A"/>` },
  { id: "room:snow", name: "雪景色", desc: "冬だけの雪の日", price: 120, season: "winter",
    art: `<rect width="100" height="100" fill="#DDE9F5"/><ellipse cx="50" cy="104" rx="85" ry="32" fill="#fff"/><g fill="#fff">${[[10, 12], [28, 30], [46, 10], [70, 26], [88, 12], [16, 52], [84, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2"/>`).join("")}</g><path d="M80 78l6 -14l6 14z" fill="#3E7A4B"/>` }
];
const ROOM_BY = new Map(ROOMS.map(r => [r.id, r]));

/* ---------------- 称号(ホームに出す.条件を満たすと買える) ---------------- */
const eduAC = () => READING.filter(p => /教養/.test(p.kind) && passageStatus(p) === "AC").length;
const TITLES = [
  { id: "title:none", name: "なし", desc: "称号を出さない", price: 0, need: () => true },
  { id: "title:wordhunter", name: "単語ハンター", desc: "単語を100語 AC", price: 60, need: c => c.wordAC >= 100 },
  { id: "title:grammar", name: "文法の探究者", desc: "文法を50問 AC", price: 80, need: c => c.gramAC >= 50 },
  { id: "title:reader", name: "長文の旅人", desc: "長文を10題 AC", price: 80, need: c => c.passDone >= 10 },
  { id: "title:night", name: "夜ふかし学者", desc: "夜中(0〜3時)に解いたことがある", price: 100, need: c => c.night },
  { id: "title:early", name: "早起きの鳥", desc: "朝(5〜6時)に解いたことがある", price: 100, need: c => c.morning },
  { id: "title:roots", name: "語根マスター", desc: "語根の問題を50問 AC", price: 150, need: c => c.rootAC >= 50 },
  { id: "title:hero", name: "本番の勇者", desc: "本番を10回", price: 150, need: () => S.contests.length >= 10 },
  { id: "title:edu", name: "教養人", desc: "教養の長文を5題 AC", price: 200, need: () => eduAC() >= 5 },
  { id: "title:streak", name: "継続は力なり", desc: "30日連続で学習", price: 200, need: () => streaks().max >= 30 },
  { id: "title:legend", name: "伝説の受験生", desc: "2000問を AC", price: 500, need: c => c.acTotal >= 2000 },
  { id: "title:tycoon", name: "大富豪", desc: "ゴージャス.持っているだけで一目置かれる", price: 50000, lux: true, need: () => true },
  { id: "title:kaikin", name: "皆勤賞", desc: "スタンプカード4枚目のごほうび", price: 0, reward: 4, need: () => true }
];
// 称号(1つの称号か,上の句・下の句の組み合わせ.js/closet.js の titleText).押すと相棒の部屋の称号を開く
function titleChipHTML() {
  const t = typeof titleText === "function" ? titleText() : (currentItem("title") === "title:none" ? "" : ITEM_BY.get(currentItem("title")).name);
  return t ? `<div class="titlechip" data-go="closet" data-ctab="title">🏷 <b>${esc(t)}</b></div>` : "";
}

/* ---------------- 連続日数のお守り ----------------
 * 昨日学習せず,おとといは学習(またはお守り)していたときだけ,昨日の分を守れる(S.uses に "charm:日付").
 * 守った日は連続日数には数えるが,学習した日数・草・今日の問題には数えない. */
function charmTarget(now = Date.now()) {
  const has = k => !!S.days[k] || charmDays().includes(k);
  const y = dateKey(now - DAY), y2 = dateKey(now - 2 * DAY);
  if (has(y) || !has(y2)) return null;
  let n = 0, d = now - 2 * DAY;
  while (has(dateKey(d))) { n++; d -= DAY; }
  return { k: y, n };
}
function charmBarHTML() {
  const c = charmTarget();
  if (!c) return "";
  return `<div class="charmbar"><span>昨日は学習がなく,<b>${c.n} 日</b>の連続が切れています.お守りで昨日を守れます.</span><button class="btn sm" id="charm-go" ${coins() < CHARM_PRICE ? "disabled" : ""}>${COIN_SVG}${CHARM_PRICE}</button></div>`;
}
function buyCharm() {
  const c = charmTarget();
  if (!c) { toast("今は使えません(昨日休んで,おとといは学習した日に使えます)."); return; }
  if (coins() < CHARM_PRICE) { toast(`コインが ${CHARM_PRICE - Math.max(0, coins())} 枚足りません.`); return; }
  if (!confirm(`お守り(${CHARM_PRICE} コイン)で昨日(${fmtDate(new Date(c.k + "T12:00:00").getTime())})を守り,連続 ${c.n} 日をつなげますか?`)) return;
  S.uses = Object.assign({}, S.uses, { [Date.now()]: "charm:" + c.k }); save();
  toast(`<b>連続日数を守りました</b><br><span class="small">今日も解くと ${c.n + 2} 日連続です.</span>`);
  checkBadges(); render();
}
