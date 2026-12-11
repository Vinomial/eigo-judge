"use strict";
/* 英語ジャッジ:ガチャと相棒の特技
 *   ガチャ:コインで引く.出た結果は S.uses にそのまま残す(同期する.同期で結果が変わらない).
 *     記録の形:"gacha2:ガチャの回:払った枚数:品物の id"(品物の id に ":" を含むので最後に置く).前の版の "gacha:品物の id:枚数" も読む.
 *     目玉との交換は "gachax:ガチャの回:品物の id",1日1回の半額は "gachad:日付"(どちらも0枚).
 *     ガチャチケットで引いた分は "gacha2:ガチャの回:T:品物の id"(コインは0枚.チケットの数は js/mission.js の tickets).
 *   ガチャの回(BANNERS):季節(お正月・春・夏・ハロウィン・冬)の間はその季節のガチャ.「恒常ガチャ」(std)はいつでも引ける.
 *     季節の間は,限定と恒常を切り替えて引ける(gachaSel.交換ポイントは回ごと).
 *     季節のガチャには目玉(pick.SSR)と,その季節にしか出ない品(品物に banner)がある.目玉は SSR が出たときの半分.
 *   珍しさ:N / R / SR / SSR(RARITY の重み).同じ珍しさの中では品物の重み gw(相棒は PET_GW で出にくい).
 *   天井:SSR が出ないまま GACHA_PITY 回目は SSR 確定.さらに,同じ回で引いた回数が GACHA_SPARK たまると目玉と交換できる.
 *   ダブりは珍しさに応じてコインが戻る(coinParts の「ガチャのダブり」).
 *   ガチャ限定の品(品物に gacha: 珍しさ.値段 0)はショップでは買えず,ownsItem / ownsTheme が S.uses から判断する.
 *   相棒の特技:種(ねこ・ペンギン …)ごとに特技の種類が決まり(SPECIES_SKILL),黄金や色ちがいは量が違う(PET_POWER).
 *     もらったコインは S.earn { 時刻: "skill:日付:条件:相棒:枚数" } に残す(同期する).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言(と,先に読み込んだファイルの値を使う初期化)だけにし,起動の処理は main.js に置く. */

/* ---------------- 値段・確率・天井 ---------------- */
const RARITY = {
  N: { w: 50, back: 5, name: "N", cls: "rn" },
  R: { w: 33, back: 12, name: "R", cls: "rr" },
  SR: { w: 14, back: 40, name: "SR", cls: "rsr" },
  SSR: { w: 3, back: 150, name: "SSR", cls: "rssr" }
};
const GACHA_PRICE = 150, GACHA_TEN = 1350, GACHA_DAILY = 75; // 1回・10連(SR 以上1つ確定)・1日1回の半額
const GACHA_PITY = 50, GACHA_SPARK = 100; // SSR 確定までの回数・目玉と交換できる回数
const PET_GW = 0.35; // 相棒は同じ珍しさの中で出にくい
const PICK_RATE = 0.5; // SSR のうち目玉になる割合

/* ---------------- ガチャ限定の品 ---------------- */
const appIconSVG = (bg, fg, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/>${extra}<path d="M22 33l7 7 14-16" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const appIconPic = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/>${body}</svg>`;
const APPICONS = [
  { id: "appicon:std", name: "いつもの", desc: "青い四角に白いチェック", price: 0, svg: appIconSVG("#2C4895", "#FFFFFF") },
  { id: "appicon:sakura", name: "さくら", desc: "桜色のアイコン", price: 0, gacha: "R", svg: appIconSVG("#F4A7C0", "#FFFFFF", `<circle cx="50" cy="14" r="5" fill="#FFFFFF" opacity=".7"/>`) },
  { id: "appicon:mint", name: "ミント", desc: "さわやかな緑のアイコン", price: 0, gacha: "R", svg: appIconSVG("#3FB28A", "#FFFFFF") },
  { id: "appicon:night", name: "夜空", desc: "星の出た紺色のアイコン", price: 0, gacha: "R", svg: appIconSVG("#1B2340", "#F2D45C", `<circle cx="14" cy="14" r="2" fill="#FFF"/><circle cx="50" cy="12" r="1.6" fill="#FFF"/><circle cx="52" cy="50" r="1.8" fill="#FFF"/>`) },
  { id: "appicon:ocean", name: "うみ", desc: "深い青のアイコン", price: 0, gacha: "R", svg: appIconSVG("#1F7FA8", "#FFFFFF", `<path d="M0 54q8-6 16 0t16 0t16 0t16 0V64H0Z" fill="#8FD3F0" opacity=".6"/>`) },
  { id: "appicon:lemon", name: "レモン", desc: "明るい黄色のアイコン", price: 0, gacha: "R", svg: appIconSVG("#F2C94C", "#5A4500") },
  { id: "appicon:grape", name: "ぶどう", desc: "紫のアイコン", price: 0, gacha: "R", svg: appIconSVG("#7B4FB8", "#FFFFFF") },
  { id: "appicon:mono", name: "モノクロ", desc: "黒地に白のチェック", price: 0, gacha: "R", svg: appIconSVG("#1E1E22", "#FFFFFF") },
  { id: "appicon:cat", name: "ねこ", desc: "ねこの耳が生えたアイコン", price: 0, gacha: "SR", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 26L12 4L26 16ZM56 26L52 4L38 16Z" fill="#F4B860"/><rect y="10" width="64" height="54" rx="16" fill="#F4B860"/><circle cx="23" cy="34" r="4" fill="#2B2622"/><circle cx="41" cy="34" r="4" fill="#2B2622"/><path d="M27 44q5 4 10 0" fill="none" stroke="#2B2622" stroke-width="3" stroke-linecap="round"/></svg>` },
  { id: "appicon:crown", name: "王冠", desc: "赤地に金の王冠", price: 0, gacha: "SR", svg: appIconPic("#B3261E", `<path d="M12 44L16 20L26 32L32 16L38 32L48 20L52 44Z" fill="#F2C94C"/><rect x="12" y="46" width="40" height="6" rx="2" fill="#F2C94C"/>`) },
  { id: "appicon:star", name: "一番星", desc: "紺色の空に大きな星", price: 0, gacha: "SR", svg: appIconPic("#24305E", `<path transform="translate(32 33)" d="M0 -20L5.9 -6.5L20 -6.2L8.8 2.6L12.9 16.4L0 8.2L-12.9 16.4L-8.8 2.6L-20 -6.2L-5.9 -6.5Z" fill="#F2D45C"/>`) },
  { id: "appicon:heart", name: "ハート", desc: "桃色の地に白いハート", price: 0, gacha: "SR", svg: appIconPic("#E86A92", `<path d="M32 50C18 40 12 32 12 24a10 10 0 0 1 20-3a10 10 0 0 1 20 3c0 8-6 16-20 26Z" fill="#FFFFFF"/>`) },
  { id: "appicon:rainbow", name: "にじ", desc: "7色のしま模様", price: 0, gacha: "SSR", svg: appIconPic("#FFFFFF", ["#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#3949AB", "#8E24AA"].map((c, i) => `<rect x="0" y="${i * 9.2}" width="64" height="9.4" fill="${c}"/>`).join("") + `<path d="M22 33l7 7 14-16" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`) },
  { id: "appicon:gold", name: "黄金", desc: "金色に輝く最高のアイコン", price: 0, gacha: "SSR", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF2B0"/><stop offset=".5" stop-color="#E2B33C"/><stop offset="1" stop-color="#A57A10"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#g)"/><path d="M22 33l7 7 14-16" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>` },
  // 季節のガチャだけで出る
  { id: "appicon:kagami", name: "鏡もち", desc: "お正月のアイコン", price: 0, gacha: "SR", banner: "newyear", svg: appIconPic("#C8102E", `<ellipse cx="32" cy="46" rx="20" ry="9" fill="#FFFFFF"/><ellipse cx="32" cy="34" rx="14" ry="7" fill="#FFFFFF"/><circle cx="32" cy="24" r="6" fill="#F2A541"/>`) },
  { id: "appicon:yozakura", name: "夜桜", desc: "夜空に咲く桜(春)", price: 0, gacha: "SR", banner: "spring", svg: appIconPic("#2A2350", [[20, 22], [44, 18], [32, 40], [16, 46], [48, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#F7B8CF"/><circle cx="${x}" cy="${y}" r="2" fill="#E86A92"/>`).join("")) },
  { id: "appicon:hanabi", name: "花火", desc: "夜空の打ち上げ花火(夏)", price: 0, gacha: "SR", banner: "summer", svg: appIconPic("#141A3A", Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<line x1="32" y1="30" x2="${(32 + 22 * Math.cos(a)).toFixed(1)}" y2="${(30 + 22 * Math.sin(a)).toFixed(1)}" stroke="${["#F2C94C", "#F06292", "#4FC3F7"][i % 3]}" stroke-width="3" stroke-linecap="round"/>`; }).join("")) },
  { id: "appicon:pumpkin", name: "かぼちゃ", desc: "ハロウィンのかぼちゃ", price: 0, gacha: "SR", banner: "halloween", svg: appIconPic("#2B1B3D", `<ellipse cx="32" cy="38" rx="22" ry="18" fill="#F28C28"/><rect x="29" y="14" width="6" height="8" rx="2" fill="#4E7A2A"/><path d="M22 34l5-5 5 5ZM32 34l5-5 5 5ZM22 44q10 6 20 0" fill="#2B1B3D"/>`) },
  { id: "appicon:snow", name: "雪の結晶", desc: "冬の雪の結晶", price: 0, gacha: "SR", banner: "winter", svg: appIconPic("#5B8FC7", Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 32 32)"><line x1="32" y1="32" x2="32" y2="10" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/><path d="M26 16l6 5l6-5" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/></g>`).join("")) }
];
const GACHA_THEMES = [
  { id: "galaxy", name: "銀河", desc: "紫の夜空に星がまたたく", price: 0, gacha: "SR", tone: "dark",
    c: { bg: "#151229", surface: "#1F1A3A", sunk: "#29224A", ink: "#ECE8FF", muted: "#A79FCC", line: "#3A3263", accent: "#B69CFF", on: "#15122A", ac: "#6FD3A0", wa: "#F2B05E", acBg: "#1E3B33", waBg: "#43301A", hl: "#4B3F7A" } },
  { id: "sunrise", name: "朝焼け", desc: "オレンジと桃色のあたたかい朝", price: 0, gacha: "SR", tone: "light",
    c: { bg: "#FFF4EC", surface: "#FFFFFF", sunk: "#FCE4D6", ink: "#3B2620", muted: "#86685C", line: "#F3D3C2", accent: "#E0663A", on: "#FFFFFF", ac: "#2D8460", wa: "#C2541E", acBg: "#DDF2E7", waBg: "#FBE2D3", hl: "#FFE8A8" } },
  { id: "matcha", name: "抹茶", desc: "落ち着いた緑と生成り", price: 0, gacha: "SR", tone: "light",
    c: { bg: "#F3F2E7", surface: "#FFFFFF", sunk: "#E6E5D4", ink: "#25301F", muted: "#66705A", line: "#D6D5BF", accent: "#5D7B3A", on: "#FFFFFF", ac: "#2F7F4F", wa: "#B5651D", acBg: "#DDEFE2", waBg: "#F5E5D3", hl: "#F2EDB8" } },
  { id: "deepsea", name: "深海", desc: "深い海の底の青い光", price: 0, gacha: "SR", tone: "dark",
    c: { bg: "#0B1220", surface: "#121B2E", sunk: "#1A2540", ink: "#E2E8F4", muted: "#8E9BB4", line: "#24304A", accent: "#5AA9FF", on: "#0B1220", ac: "#5AC489", wa: "#E6A24B", acBg: "#163327", waBg: "#3B2C18", hl: "#22355A" } },
  { id: "platinum", name: "プラチナ", desc: "白銀に輝く,ガチャでしか手に入らないテーマ", price: 0, gacha: "SSR", tone: "light",
    c: { bg: "#F2F4F7", surface: "#FFFFFF", sunk: "#E4E8EE", ink: "#1E2530", muted: "#5F6B7A", line: "#D0D6DF", accent: "#6E7F96", on: "#FFFFFF", ac: "#2E8066", wa: "#B5651D", acBg: "#DCEFE7", waBg: "#F5E5D3", hl: "#E9EEF6" } },
  { id: "pumpkin", name: "黒猫の夜", desc: "ハロウィンだけの,黒猫と月の夜", price: 0, gacha: "SR", banner: "halloween", tone: "dark",
    c: { bg: "#1D1428", surface: "#281C37", sunk: "#332446", ink: "#F6EBDD", muted: "#B9A6C9", line: "#43305A", accent: "#F28C28", on: "#1D1428", ac: "#7BD08F", wa: "#F2B05E", acBg: "#1F3A2A", waBg: "#45301A", hl: "#4E3466" } },
  { id: "snowfield", name: "ポインセチア", desc: "冬だけの赤と緑のテーマ", price: 0, gacha: "SR", banner: "winter", tone: "light",
    c: { bg: "#FBF5F2", surface: "#FFFFFF", sunk: "#F3E4DE", ink: "#2A1F1C", muted: "#7A6560", line: "#E8D3CB", accent: "#B3261E", on: "#FFFFFF", ac: "#2E7D4F", wa: "#B8641C", acBg: "#DCEFE2", waBg: "#F5E5D3", hl: "#FFE7A8" } }
];
// 相棒の色ちがい(PET_ART の base を色だけ替える).相棒の種は base で決まり,特技も種で決まる
const GACHA_PETS = [
  { id: "pet:sorairo", name: "そらいろねこ", desc: "空の色をしたねこ", price: 0, gacha: "SR", art: { base: "cat", map: { "#F4B860": "#9CC9F0", "#E39B3F": "#6FA8DC", "#FCE6C4": "#EAF5FF", "#B9844A": "#4F7FAF" } } },
  { id: "pet:shironeko", name: "しろねこ", desc: "ふわふわの白いねこ", price: 0, gacha: "SR", art: { base: "cat", map: { "#F4B860": "#F7F5F0", "#E39B3F": "#E3DED4", "#FCE6C4": "#FFFFFF", "#B9844A": "#C9C1B2" } } },
  { id: "pet:momoguma", name: "ももいろくま", desc: "桃色のくま", price: 0, gacha: "SR", art: { base: "bear", map: { "#A8744F": "#E89AB4", "#D9A77E": "#F4C1D2", "#E3C3A0": "#FFE3EC" } } },
  { id: "pet:kotei", name: "こうていペンギン", desc: "黒と金の大きなペンギン", price: 0, gacha: "SR", art: { base: "penguin", map: { "#33415A": "#23232B", "#3B4A66": "#33333D", "#F5A623": "#F2C94C" } } },
  { id: "pet:shirofukurou", name: "しろふくろう", desc: "雪のように白いふくろう", price: 0, gacha: "SR", art: { base: "owl", map: { "#9C6B4E": "#E9EAF0", "#85593F": "#C9CBD6", "#EBD7BA": "#FFFFFF", "#B48A66": "#AEB3C2" } } },
  { id: "pet:kurousagi", name: "くろうさぎ", desc: "つやつやの黒いうさぎ", price: 0, gacha: "SR", art: { base: "rabbit", map: { "#D9D0C7": "#4A4552", "#F4EFEA": "#6E6878" }, ink: "#F2D45C" } },
  { id: "pet:goldenham", name: "ゴールデンハムスター", desc: "こがね色のハムスター", price: 0, gacha: "SR", art: { base: "hamster", map: { "#E9B97A": "#E2A33C" } } },
  { id: "pet:kuroshiba", name: "くろしば", desc: "黒い毛の柴犬", price: 0, gacha: "SR", art: { base: "dog", map: { "#E3B07A": "#3B3533", "#A86B3C": "#1F1B1A", "#C8894F": "#2A2523" }, ink: "#F2E3C4" } },
  { id: "pet:pinkpiyo", name: "ももいろひよこ", desc: "桃色のひよこ", price: 0, gacha: "SR", art: { base: "chick", map: { "#F7C948": "#F7B3C9", "#FFD95A": "#FFC9DA", "#F2B705": "#E88FAF" } } },
  { id: "pet:gingitsune", name: "ぎんぎつね", desc: "銀色の毛並みのきつね", price: 0, gacha: "SR", art: { base: "fox", map: { "#F08A3C": "#C9CED8", "#5A3420": "#6B7280", "#6B3A1E": "#4B5563" } } },
  { id: "pet:akapanda", name: "あかパンダ", desc: "赤茶色のパンダ", price: 0, gacha: "SR", art: { base: "panda", map: { "#2B2B2B": "#B5532A", "#FAFAF7": "#FFF3E8", "#D9D9D2": "#F2D1B8" } } },
  { id: "pet:kuromeh", name: "くろひつじ", desc: "黒い毛のひつじ", price: 0, gacha: "SR", art: { base: "sheep", map: { "#FFFDF7": "#4A4552", "#E5DFD3": "#3A3540", "#F2E3CF": "#5B5566" } } },
  { id: "pet:demekin", name: "くろでめきん", desc: "黒い金魚", price: 0, gacha: "SR", art: { base: "kingyo", map: { "#F7A072": "#3A3A46", "#F2542D": "#22222B", "#FFD7C2": "#6A6A78", "#FFB199": "#55556A" } } },
  { id: "pet:ginryu", name: "銀のドラゴン", desc: "銀色に輝く伝説の竜", price: 0, gacha: "SSR", art: { base: "dragon", map: { "#6CC58A": "#C9D1DB", "#4FA56E": "#9AA6B5", "#8FD6A6": "#E6EBF1", "#F4E7A1": "#FFFFFF", "#E2CF7A": "#D8DEE6", "#2F6B45": "#4A5566", "#F2C94C": "#B9E2FF" }, glow: true } },
  { id: "pet:enryu", name: "炎のドラゴン", desc: "赤く燃える伝説の竜", price: 0, gacha: "SSR", art: { base: "dragon", map: { "#6CC58A": "#E0533A", "#4FA56E": "#B5321E", "#8FD6A6": "#F59A7A", "#F4E7A1": "#FFE3A1", "#E2CF7A": "#F2B05E", "#2F6B45": "#6B1A10", "#F2C94C": "#FFD54F" }, glow: true } },
  // 季節のガチャの目玉
  { id: "pet:kohakuneko", name: "紅白ねこ", desc: "お正月だけの紅白のねこ", price: 0, gacha: "SSR", banner: "newyear", art: { base: "cat", map: { "#F4B860": "#FFFFFF", "#E39B3F": "#D63C3C", "#FCE6C4": "#FFF5F5", "#B9844A": "#B3261E" }, glow: true } },
  { id: "pet:sakurausagi", name: "さくらうさぎ", desc: "春だけの桜色のうさぎ", price: 0, gacha: "SSR", banner: "spring", art: { base: "rabbit", map: { "#D9D0C7": "#F7C1D4", "#F4EFEA": "#FFF0F5" }, glow: true } },
  { id: "pet:umipen", name: "うみいろペンギン", desc: "夏だけの海の色のペンギン", price: 0, gacha: "SSR", banner: "summer", art: { base: "penguin", map: { "#33415A": "#2E9CCA", "#3B4A66": "#1F7FA8" }, glow: true } },
  { id: "pet:kabocha", name: "かぼちゃおばけ", desc: "ハロウィンだけのかぼちゃ色のおばけ", price: 0, gacha: "SSR", banner: "halloween", art: { base: "ghost", map: { "#FBFBFF": "#F7A541", "#D8D8E8": "#E07B1F" }, glow: true } },
  { id: "pet:yukiusagi", name: "ゆきうさぎ", desc: "冬だけの真っ白なうさぎ", price: 0, gacha: "SSR", banner: "winter", art: { base: "rabbit", map: { "#D9D0C7": "#FFFFFF", "#F4EFEA": "#EEF4FA" }, ink: "#C62828", glow: true } }
];
GACHA_PETS.forEach(p => { PET_ART[p.id.slice(4)] = p.art; PET_VOICE[p.id.slice(4)] = PET_VOICE[p.art.base] || ""; });
const GACHA_WEARS = [
  { id: "wear:gstar", slot: "head", name: "きらきら星", desc: "頭の上で光る星", price: 0, gacha: "R",
    art: `<path transform="translate(50 14)" d="M0 -9L2.6 -2.8L9 -2.8L3.9 1.2L5.8 7.8L0 3.8L-5.8 7.8L-3.9 1.2L-9 -2.8L-2.6 -2.8Z" fill="#F2C94C" stroke="#C99A1E" stroke-width="1"/>` },
  { id: "wear:gbowtie", slot: "neck", name: "星のブローチ", desc: "首元に光る星のブローチ", price: 0, gacha: "R",
    art: `<g transform="translate(50 68)"><path d="M0 -6L1.8 -1.9L6 -1.9L2.6 0.8L3.9 5.2L0 2.6L-3.9 5.2L-2.6 0.8L-6 -1.9L-1.8 -1.9Z" fill="#F2C94C" stroke="#C99A1E" stroke-width=".8"/></g>` },
  { id: "wear:gflower", slot: "head", name: "ひまわりのかみかざり", desc: "耳もとに大きなひまわり", price: 0, gacha: "R",
    art: `<g transform="translate(68 26)">${Array.from({ length: 10 }, (_, i) => `<ellipse rx="2.4" ry="5" transform="rotate(${i * 36}) translate(0 -5)" fill="#FFC928"/>`).join("")}<circle r="3.6" fill="#7A4A1E"/></g>` },
  { id: "wear:gglasses", slot: "face", name: "ハートのめがね", desc: "ハートの形の赤いめがね", price: 0, gacha: "R",
    art: `<g fill="none" stroke="#E53970" stroke-width="2">${[41, 59].map(x => `<path transform="translate(${x} 44)" d="M0 5C-6 1 -7 -2 -7 -4a3.5 3.5 0 0 1 7 -1a3.5 3.5 0 0 1 7 1c0 2 -1 5 -7 9Z"/>`).join("")}<path d="M48 43h4"/></g>` },
  { id: "wear:gscarf", slot: "neck", name: "水玉のスカーフ", desc: "首に巻いた水玉のスカーフ", price: 0, gacha: "R",
    art: `<g><path d="M32 64q18 8 36 0l-6 12l-12 -4l-12 4Z" fill="#3D7DC2"/>${[[40, 67], [50, 70], [60, 67], [46, 74], [55, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#FFFFFF"/>`).join("")}</g>` },
  { id: "wear:ghalo", slot: "head", name: "天使の輪", desc: "頭の上に浮かぶ金の輪", price: 0, gacha: "SR",
    art: `<ellipse cx="50" cy="14" rx="15" ry="4.5" fill="none" stroke="#F2C94C" stroke-width="3.2"/>` },
  { id: "wear:gtiara", slot: "head", name: "銀の髪かざり", desc: "宝石の付いた銀の髪かざり(頭の横)", price: 0, gacha: "SR",
    art: `<g transform="translate(66 22) rotate(25)"><rect x="-9" y="-2" width="18" height="4" rx="2" fill="#D8DEE6" stroke="#9AA6B5" stroke-width=".8"/><circle r="3" fill="#5AA9FF"/><circle cx="-6" r="1.6" fill="#E53970"/><circle cx="6" r="1.6" fill="#E53970"/></g>` },
  { id: "wear:gheadphone", slot: "head", name: "うさみみ", desc: "ぴんと立った白いうさぎの耳", price: 0, gacha: "SR",
    art: `<g><ellipse cx="40" cy="10" rx="5" ry="14" fill="#FFFFFF" stroke="#D8D0C7"/><ellipse cx="60" cy="10" rx="5" ry="14" fill="#FFFFFF" stroke="#D8D0C7"/><ellipse cx="40" cy="10" rx="2.4" ry="10" fill="#F7B3BE"/><ellipse cx="60" cy="10" rx="2.4" ry="10" fill="#F7B3BE"/><path d="M28 30q22 -14 44 0" fill="none" stroke="#D8D0C7" stroke-width="3"/></g>` },
  { id: "wear:gmedal", slot: "neck", name: "金メダル", desc: "首から下げた金メダル", price: 0, gacha: "SR",
    art: `<g><path d="M42 62L50 76L58 62" fill="none" stroke="#3D7DC2" stroke-width="3"/><circle cx="50" cy="80" r="6.5" fill="#F2C94C" stroke="#C99A1E" stroke-width="1.5"/></g>` },
  { id: "wear:gkadomatsu", slot: "head", name: "しめかざり", desc: "お正月の紅白のかざり", price: 0, gacha: "SR", banner: "newyear",
    art: `<g transform="translate(50 16)"><path d="M-10 0h20" stroke="#C8102E" stroke-width="4" stroke-linecap="round"/><path d="M-6 2v8M0 2v10M6 2v8" stroke="#FFFFFF" stroke-width="3"/></g>` },
  { id: "wear:gsantahat", slot: "head", name: "トナカイのつの", desc: "冬だけの茶色いつの", price: 0, gacha: "SR", banner: "winter",
    art: `<g stroke="#8A5A44" stroke-width="3" stroke-linecap="round" fill="none"><path d="M38 24L32 8M34 14l-6 -2M35 18l-5 2"/><path d="M62 24L68 8M66 14l6 -2M65 18l5 2"/></g>` },
  { id: "wear:gwitchhat", slot: "head", name: "こうもりのはね", desc: "ハロウィンだけの小さなこうもりのはね", price: 0, gacha: "SR", banner: "halloween",
    art: `<g fill="#3A2350"><path d="M50 20q-8 -10 -20 -6q4 4 2 8q-4 -2 -8 0q8 6 26 -2Z"/><path d="M50 20q8 -10 20 -6q-4 4 -2 8q4 -2 8 0q-8 6 -26 -2Z"/></g>` },
];
const GACHA_TITLES = [
  { id: "title:gluck", name: "幸運の持ち主", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gcollector", name: "コレクター見習い", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:galchemist", name: "単語の錬金術師", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gwizard", name: "文法の魔術師", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gtraveler", name: "長文の冒険家", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gstar", name: "星を集める者", desc: "ガチャで出る称号", price: 0, gacha: "SR", need: () => true },
  { id: "title:gsage", name: "英語の賢者", desc: "ガチャで出る称号", price: 0, gacha: "SR", need: () => true },
  { id: "title:glegend", name: "伝説の引き手", desc: "ガチャで出る最高の称号", price: 0, gacha: "SSR", need: () => true },
  { id: "title:gking", name: "ガチャの王", desc: "ガチャで出る最高の称号", price: 0, gacha: "SSR", need: () => true },
  { id: "title:gmoon", name: "月夜の読書家", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gdawn", name: "夜明けの開拓者", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gocean", name: "語彙の大海原", desc: "ガチャで出る称号", price: 0, gacha: "SR", need: () => true },
  { id: "title:gguard", name: "英語の守護者", desc: "ガチャで出る称号", price: 0, gacha: "SR", need: () => true },
  { id: "title:gtime", name: "時を超える学徒", desc: "ガチャで出る最高の称号", price: 0, gacha: "SSR", need: () => true }
];
const GACHA_STAMPS = [
  { id: "stamp:gperfect", name: "Nice!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "R", txt: "Nice!" },
  { id: "stamp:gwonder", name: "Wonderful!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "R", txt: "Wonderful!" },
  { id: "stamp:gmanten", name: "満点!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "R", txt: "満点!" },
  { id: "stamp:gbrilliant", name: "Brilliant!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "SR", txt: "Brilliant!" },
  { id: "stamp:ggenius", name: "天才!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "SR", txt: "天才!" },
  { id: "stamp:gkami", name: "神!", desc: "ガチャで出る最高の正解スタンプ", price: 0, gacha: "SSR", txt: "神!" },
  { id: "stamp:gsuper", name: "Super!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "N", txt: "Super!" },
  { id: "stamp:gyatta", name: "やったね!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "N", txt: "やったね!" },
  { id: "stamp:gawesome", name: "Awesome!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "N", txt: "Awesome!" },
  { id: "stamp:gsugoi", name: "すばらしい!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "N", txt: "すばらしい!" },
  { id: "stamp:gfantastic", name: "Fantastic!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "R", txt: "Fantastic!" },
  { id: "stamp:gkanpeki", name: "完璧!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "SR", txt: "完璧!" }
];
const GACHA_STICKERS = [
  ["clover", "🍀", "よつば", "N"], ["rainbow", "🌙", "おつきさま", "N"], ["dice", "🎲", "サイコロ", "N"], ["balloon", "🎈", "ふうせん", "N"],
  ["candy", "🧁", "カップケーキ", "N"], ["sun", "🌞", "おひさま", "N"], ["rocket", "🛸", "UFO", "N"], ["music", "🎵", "おんぷ", "N"],
  ["pencil", "✏️", "えんぴつ", "N"], ["book", "📚", "本", "N"], ["coffee", "☕", "コーヒー", "N"], ["bread", "🥐", "クロワッサン", "N"],
  ["sushi", "🍣", "おすし", "N"], ["onigiri", "🍜", "ラーメン", "N"], ["leaf", "🍁", "もみじ", "N"], ["shell", "🐚", "かい", "N"],
  ["globe", "🌏", "ちきゅう", "N"], ["bulb", "💡", "ひらめき", "N"], ["trophy", "🏆", "トロフィー", "R"], ["medal", "🥇", "金メダル", "R"],
  ["crown", "👑", "おうかん", "R"], ["comet", "☄️", "すいせい", "R"], ["whale", "🐳", "くじら", "R"], ["dolphin", "🐬", "いるか", "R"],
  ["gem", "🔮", "すいしょう玉", "SR"], ["unicorn", "🌌", "ぎんが", "SR"], ["dragon", "🐉", "りゅう", "SR"], ["phoenix", "🔥", "ふしちょう", "SR"],
  // 季節のガチャだけで出る
  ["kadomatsu", "🧧", "お年玉", "N", "newyear"], ["daruma", "🎎", "ひなにんぎょう", "R", "spring"], ["dango", "🎏", "こいのぼり", "N", "spring"],
  ["watermelon", "🌻", "ひまわり", "N", "summer"], ["furin", "🎐", "ふうりん", "R", "summer"], ["jack", "👻", "おばけ", "N", "halloween"],
  ["bat", "🦇", "こうもり", "R", "halloween"], ["snowman", "🧤", "てぶくろ", "N", "winter"], ["tree", "🎁", "プレゼント", "R", "winter"],
  // 追加(2026-12)
  ["octopus", "🐙", "たこ", "N"], ["lemon", "🍋", "れもん", "N"], ["kite", "🪁", "たこあげ", "N"], ["parrot", "🦜", "おうむ", "R"],
  ["carousel", "🎠", "メリーゴーランド", "R"], ["planet", "🪐", "わくせい", "SR"], ["volcano", "🌋", "かざん", "SR"], ["shooting", "💫", "ながれぼし", "SSR"],
  // 追加(2026-12 その2)
  ["flamingo", "🦩", "フラミンゴ", "N"], ["bee", "🐝", "みつばち", "N"], ["mushroom", "🍄", "きのこ", "N"], ["tulip", "🌷", "チューリップ", "N"],
  ["cherry", "🍒", "さくらんぼ", "N"], ["kiwi", "🥝", "キウイ", "N"], ["bowling", "🎳", "ボウリング", "N"], ["palette", "🎨", "パレット", "N"], ["coral", "🪸", "さんご", "N"],
  ["compass", "🧭", "コンパス", "R"], ["telescope", "🔭", "ぼうえんきょう", "R"], ["moai", "🗿", "モアイ", "R"], ["peacock", "🦚", "くじゃく", "R"], ["giraffe", "🦒", "きりん", "R"], ["wheel", "🎡", "かんらんしゃ", "R"],
  ["castle", "🏰", "おしろ", "SR"], ["fairy", "🧚", "ようせい", "SR"], ["swan", "🦢", "はくちょう", "SR"], ["wand", "🪄", "まほうのつえ", "SSR"]
].map(([k, e, name, r, banner]) => Object.assign({ id: "stk:g" + k, e, name, desc: banner ? `${SEASONS[banner].name}のガチャで出るステッカー` : "ガチャで出るステッカー", price: 0, gacha: r }, banner ? { banner } : {}));

// ショップの一覧にも並べる(買えないが,持っていれば使える)
ITEMS.appicon = APPICONS;
ITEMS.theme.push(...GACHA_THEMES);
GACHA_THEMES.forEach(t => THEME_BY.set(t.id, t));
ITEMS.pet.push(...GACHA_PETS);
ITEMS.wear.push(...GACHA_WEARS);
GACHA_WEARS.forEach(w => WEAR_BY.set(w.id, w));
ITEMS.title.push(...GACHA_TITLES);
ITEMS.stamp.push(...GACHA_STAMPS);
ITEMS.sticker.push(...GACHA_STICKERS);
ITEMS.gacha = [];
[...APPICONS, ...GACHA_THEMES, ...GACHA_PETS, ...GACHA_WEARS, ...GACHA_TITLES, ...GACHA_STAMPS, ...GACHA_STICKERS].forEach(x => ITEM_BY.set(x.id, x));
SHOP_TABS.appicon = "アプリのアイコン";
SHOP_TABS.gacha = "ガチャ";
PREF_KEY.appicon = "appicon";
DEFAULT_ITEM.appicon = "appicon:std";
SHOP_GROUPS.find(g => g.k === "look").tabs.push("appicon");
SHOP_GROUPS.unshift({ k: "gacha", e: "🎰", name: "ガチャ", tabs: ["gacha"] });
SHOP_NOTE.appicon = "選んだアイコンは,ブラウザのタブと,画面の上の「英語ジャッジ」の横に出ます.ホーム画面に追加したアイコンは,アプリの側からは変えられません.iPhone では,ホーム画面のアイコンを一度消して,Safari の共有ボタン →「ホーム画面に追加」で追加し直すと,選んだアイコンになります(Android はアプリのアイコンは変わりません).いつもの以外はガチャで出ます.";
const GACHA_POOL = [...ITEM_BY.values()].filter(x => x.gacha);
const gachaWeight = x => (kindOf(x.id) === "pet" ? PET_GW : 1);

/* ---------------- ガチャの回(季節で目玉が変わる) ---------------- */
const BANNERS = {
  std: { name: "恒常ガチャ", pick: "pet:enryu", note: "いつでも引けるガチャ(季節の品は出ません)" },
  newyear: { name: "お正月ガチャ", pick: "pet:kohakuneko" },
  spring: { name: "春のさくらガチャ", pick: "pet:sakurausagi" },
  summer: { name: "夏の海ガチャ", pick: "pet:umipen" },
  halloween: { name: "ハロウィンガチャ", pick: "pet:kabocha" },
  winter: { name: "冬の雪ガチャ", pick: "pet:yukiusagi" }
};
const bannerKey = (t = shopNow()) => Object.keys(SEASONS).find(k => inSeason(k, t)) || "std";
// 同じ季節でも年ごとに別の回(お正月は年をまたぐので,12月なら翌年の回)
function bannerRun(t = shopNow()) {
  const k = bannerKey(t);
  if (k === "std") return "std";
  const d = new Date(t), s = SEASONS[k];
  return `${k}-${d.getFullYear() + (s.from > s.to && mmdd(t) >= s.from ? 1 : 0)}`;
}
// 今引くガチャ:季節の間は限定(季節)と恒常を選べる.季節の外は恒常だけ
let gachaSel = "limited";
const activeKey = () => (gachaSel === "std" ? "std" : bannerKey());
const activeRun = () => (activeKey() === "std" ? "std" : bannerRun());
// evg はイベントの週だけ出る品(js/event.js)
const bannerPool = (k = bannerKey()) => GACHA_POOL.filter(x => (!x.banner || x.banner === k) && (!x.evg || (typeof eventOf === "function" && eventOf(weekKey(shopNow())).id === x.evg)));
const bannerPick = (k = bannerKey()) => ITEM_BY.get(BANNERS[k].pick);

/* ---------------- まだ来ていないガチャの品は見せない ----------------
 * 季節のガチャの品(banner)とイベントの品(evg)は,そのガチャ(季節・イベントの週)が一度来るまで,
 * ショップ・相棒の部屋・集めた数に出さない(先に中身が分かると,新しいガチャが来たときの楽しみが減るため).
 * 「来た」は,ガチャを始めた日 GACHA_EPOCH から今日までに,その季節・イベントの週があったか.持っている品はいつでも出す. */
const GACHA_EPOCH = "2026-11-30";
let arrivedCache = { k: "", banners: new Set(), events: new Set() };
function gachaArrivals() {
  const now = shopNow(), k = dateKey(now);
  if (arrivedCache.k === k) return arrivedCache;
  const banners = new Set(), events = new Set();
  for (let t = new Date(GACHA_EPOCH + "T12:00:00").getTime(); t <= now + DAY / 2; t += DAY) { const b = bannerKey(t); if (b !== "std") banners.add(b); }
  if (typeof eventOf === "function") for (let w = weekKey(new Date(GACHA_EPOCH + "T12:00:00").getTime()); w <= weekKey(now); w = nextWeek(w)) events.add(eventOf(w).id);
  return (arrivedCache = { k, banners, events });
}
const gachaArrived = x => !x || !x.gacha || ((!x.banner || gachaArrivals().banners.has(x.banner)) && (!x.evg || gachaArrivals().events.has(x.evg))) || ownsItem(x.id);

/* ---------------- 新しいガチャの告知(新マスコット登場) ----------------
 * 季節のガチャが始まったら,その回(bannerRun)ごとに1回だけ画面いっぱいに知らせ(gachaNewFx),ホームの上にもカードを出す.
 * イベントの週のガチャの品(evg)も,その週の新しい品として知らせる.見た印は S.prefs.gnSeen(知らせを見た)と S.prefs.gnVisit(ガチャの画面を開いた). */
function gachaNews() {
  const k = bannerKey(), wk = weekKey(shopNow());
  const evItems = GACHA_POOL.filter(x => x.evg && typeof eventOf === "function" && eventOf(wk).id === x.evg);
  if (k === "std" && !evItems.length) return null;
  const key = `${k === "std" ? "" : bannerRun()}|${evItems.length ? wk : ""}`;
  const pick = k === "std" ? null : bannerPick(k), items = k === "std" ? [] : GACHA_POOL.filter(x => x.banner === k);
  return { key, k, pick, items, evItems, ev: evItems.length ? eventOf(wk) : null, name: k === "std" ? "恒常ガチャ" : BANNERS[k].name };
}
// short:画面いっぱいの知らせ用(新マスコットの名前は大きく出すので,ここでは言わない)
const gachaNewsText = (n, short) => (n.pick ? `${short ? "" : `新マスコット「${n.pick.name}」登場!`}${n.name}に,季節だけの品が ${n.items.length} 種類` : "") + (n.evItems.length ? `${n.pick ? "." : ""}${n.ev.name}の品「${n.evItems.map(x => x.name).join("」「")}」も出ます` : "");
// ホームの上のカード(まだガチャの画面を開いていない間)
function gachaNewsHomeHTML() {
  const n = gachaNews();
  if (!n || S.prefs.gnVisit === n.key) return "";
  return `<button class="hbn hb-gacha gnews" data-go="gacha"><span class="hbpv" aria-hidden="true">${n.pick ? petSVG(n.pick.id, { stage: 2, mood: "happy" }) : `<span class="hbe">🎰</span>`}</span><span class="hbt"><b><span class="gnnew">NEW</span> 新しいガチャが来ました!</b><span class="small">${esc(gachaNewsText(n))}</span></span></button>`;
}
// 画面いっぱいの告知(アプリを開いたとき.その回に1回だけ.まだ何も解いていない人には出さない)
function gachaNewsFx() {
  const n = gachaNews();
  if (!n || S.prefs.gnSeen === n.key || !S.att.length || lockOf("gacha") || document.querySelector(".gnfx")) return;
  S.prefs.gnSeen = n.key; save();
  const el = document.createElement("div");
  el.className = "gnfx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "新しいガチャ");
  el.innerHTML = `<div class="gnbox"><div class="gnrays" aria-hidden="true"></div><p class="gnhead">NEW!</p><b class="gntitle">${esc(n.name)}${n.pick ? "" : ` · ${esc(n.ev.name)}`}</b>
    ${n.pick ? `<div class="gnbig">${petSVG(n.pick.id, { stage: 2, mood: "happy" })}</div><p class="gnname">新マスコット「<b>${esc(n.pick.name)}</b>」登場!</p>` : `<div class="gnbig gnemo">🎰</div>`}
    <p class="small">${esc(gachaNewsText(n, true))}.</p>
    <div class="row"><button class="btn" id="gn-go">ガチャを見る</button><button class="btn ghost" id="gn-close">あとで</button></div></div>`;
  document.body.append(el);
  const close = () => el.remove();
  el.querySelector("#gn-close").onclick = close;
  el.querySelector("#gn-go").onclick = () => { close(); go("gacha"); };
}

/* ---------------- 引いた記録 ---------------- */
// 前の版で id が重なっていた品(深海は,ショップのテーマ「深夜」と同じ "midnight" だった)の記録を読みかえる
const GACHA_RENAME = { midnight: "deepsea" };
const gachaId = id => GACHA_RENAME[id] || id;
function gachaPulls() {
  const out = [];
  for (const [t, v0] of Object.entries(S.uses || {})) {
    const v = String(v0);
    if (v.startsWith("gacha2:")) { const [, run, price, ...id] = v.split(":"); out.push({ t: +t, run, price: +price || 0, ticket: price === "T", id: gachaId(id.join(":")) }); }
    else if (v.startsWith("gacha:")) { const s = v.slice(6), i = s.lastIndexOf(":"); out.push({ t: +t, run: "std", price: +s.slice(i + 1) || 0, id: gachaId(s.slice(0, i)) }); }
  }
  return out.sort((a, b) => a.t - b.t);
}
const gachaSwaps = () => Object.values(S.uses || {}).filter(v => String(v).startsWith("gachax:")).map(v => { const [, run, ...id] = String(v).split(":"); return { run, id: gachaId(id.join(":")) }; });
let gachaOwnCache = { key: "", set: new Set() };
function gachaOwned() {
  const key = Object.keys(S.uses || {}).length + ":" + (S.updatedAt || 0);
  if (gachaOwnCache.key !== key) gachaOwnCache = { key, set: new Set([...gachaPulls().map(p => p.id), ...gachaSwaps().map(s => s.id)]) };
  return gachaOwnCache.set;
}
const ownsGacha = id => gachaOwned().has(id);
// ダブり:2回目以降に出た分は,珍しさに応じてコインが戻る
function gachaBack() {
  const seen = new Set(gachaSwaps().map(s => s.id)); let n = 0, c = 0;
  for (const p of gachaPulls()) { if (seen.has(p.id)) { n++; c += RARITY[(ITEM_BY.get(p.id) || {}).gacha || "N"].back; } else seen.add(p.id); }
  return { n, c };
}
// SSR 確定まであと何回(最後の SSR からの回数)
function sinceSSR() { let n = 0; for (const p of gachaPulls()) n = (ITEM_BY.get(p.id) || {}).gacha === "SSR" ? 0 : n + 1; return n; }
// 目玉と交換するための回数(この回で引いた回数 − 交換した分)
const sparkPoints = (run = activeRun()) => gachaPulls().filter(p => p.run === run).length - GACHA_SPARK * gachaSwaps().filter(s => s.run === run).length;
const dailyHalfUsed = () => Object.values(S.uses || {}).some(v => v === "gachad:" + dateKey(Date.now()));

/* ---------------- 引く ---------------- */
function rollRarity(minSR) {
  const luck = petSkill().gacha === "luck" ? petSkill().x : 1;
  const ws = Object.entries(RARITY).map(([k, r]) => [k, k === "SSR" ? r.w * luck : r.w]).filter(([k]) => !minSR || k === "SR" || k === "SSR");
  let x = Math.random() * ws.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of ws) { if ((x -= w) < 0) return k; }
  return ws[ws.length - 1][0];
}
function rollItem(r, k = bannerKey()) {
  const pick = bannerPick(k);
  if (r === "SSR" && pick && Math.random() < PICK_RATE) return pick;
  const pool = bannerPool(k).filter(x => x.gacha === r && x !== pick);
  let y = Math.random() * pool.reduce((a, x) => a + gachaWeight(x), 0);
  for (const x of pool) { if ((y -= gachaWeight(x)) < 0) return x; }
  return pool[pool.length - 1];
}
// 値段.half は1日1回の半額(1回だけ).きつねの特技なら割り引く
function gachaCost(n, half = false) {
  const base = half ? GACHA_DAILY : n === 10 ? GACHA_TEN : GACHA_PRICE * n;
  const sk = petSkill();
  return sk.gacha === "discount" ? Math.round(base * (1 - sk.x)) : base;
}
/* ステップアップガチャ(季節のガチャだけ):5段で1周.段が進むほど回数が増えて当たりやすく,最後の段は SSR が1つ確定.
 * 段は S.uses の "gstep:回:段" の数で決まる(コインは gacha2 の記録に入るので,この記録は 0 枚). */
const GACHA_STEPS = [{ n: 1, c: 75 }, { n: 3, c: 375 }, { n: 5, c: 600, g: ["SR"] }, { n: 10, c: 1200, g: ["SR", "SR"] }, { n: 10, c: 1350, g: ["SSR"] }];
const stepCount = (run = activeRun()) => Object.values(S.uses || {}).filter(v => String(v).startsWith(`gstep:${run}:`)).length;
const stepNow = (run = activeRun()) => stepCount(run) % GACHA_STEPS.length;
const stepText = s => `${s.n} 回${s.g ? `(${s.g.includes("SSR") ? "SSR" : `SR 以上 ${s.g.length} つ`}確定)` : ""}`;
function stepUpHTML() {
  if (activeKey() === "std") return "";
  const i = stepNow(), s = GACHA_STEPS[i], have = Math.max(0, coins());
  return `<section class="gstep"><div class="trow"><b>🪜 ステップアップ</b><span class="small muted">${stepCount() >= GACHA_STEPS.length ? `${Math.floor(stepCount() / GACHA_STEPS.length) + 1} 周目 · ` : ""}5段目は SSR 確定</span></div>
    <ol class="gsteps">${GACHA_STEPS.map((x, j) => `<li class="${j < i ? "done" : j === i ? "cur" : ""}"><b>${j + 1}</b><span class="small">${x.n}回</span><span class="small">${COIN_SVG}${x.c}</span>${x.g ? `<span class="gsg">${x.g.includes("SSR") ? "SSR" : "SR+"}</span>` : ""}</li>`).join("")}</ol>
    <button class="btn" id="gacha-step" ${have < s.c ? "disabled" : ""}>${i + 1} 段目を引く:${stepText(s)} ${COIN_SVG}${s.c}</button></section>`;
}
let gachaLast = [];
function pullGacha(n, half = false, ticket = false, step = null) {
  if (half && (n !== 1 || dailyHalfUsed())) return;
  if (ticket && tickets() < n) { toast(`ガチャチケットが ${n - tickets()} 枚足りません.`); return; }
  const cost = ticket ? 0 : step ? step.c : gachaCost(n, half);
  if (coins() < cost) { toast(`コインが ${cost - Math.max(0, coins())} 枚足りません.`); return; }
  const t0 = Date.now(), each = Math.round(cost / n), k = activeKey(), run = activeRun(), out = [];
  let since = sinceSSR();
  for (let i = 0; i < n; i++) {
    const r = since + 1 >= GACHA_PITY ? "SSR" : rollRarity(false);
    const x = rollItem(r, k);
    out.push(x);
    since = r === "SSR" ? 0 : since + 1;
  }
  // 確定:10連は SR 以上1つ.ステップアップは段ごと(足りなければ後ろから置きかえる)
  const need = step ? step.g || [] : n === 10 ? ["SR"] : [], hi = x => x.gacha === "SR" || x.gacha === "SSR";
  for (let i = n - 1; i >= 0 && out.filter(x => x.gacha === "SSR").length < need.filter(g => g === "SSR").length; i--) if (out[i].gacha !== "SSR") out[i] = rollItem("SSR", k);
  for (let i = n - 1; i >= 0 && out.filter(hi).length < need.length; i--) if (!hi(out[i])) out[i] = rollItem(rollRarity(true), k);
  const owned = new Set(gachaOwned()), add = {};
  gachaLast = out.map((x, i) => { const dup = owned.has(x.id); owned.add(x.id); add[t0 + i] = `gacha2:${run}:${ticket ? "T" : i === n - 1 ? cost - each * (n - 1) : each}:${x.id}`; return { x, dup }; });
  if (half) add[t0 + n] = "gachad:" + dateKey(t0);
  if (step) add[t0 + n + 1] = `gstep:${run}:${stepNow(run)}`;
  S.uses = Object.assign({}, S.uses, add);
  save();
  checkBadges(); render();
  gachaFx(gachaLast); // 演出(結果は先に保存してあるので,途中で閉じても失われない)
}
// 天井:この回で GACHA_SPARK 回引いたら,目玉と交換できる
function swapPick() {
  const run = activeRun(), pick = bannerPick(activeKey());
  if (!pick || sparkPoints(run) < GACHA_SPARK) return;
  if (!confirm(`交換ポイントを ${GACHA_SPARK} 使って「${pick.name}」と交換しますか?`)) return;
  S.uses = Object.assign({}, S.uses, { [Date.now()]: `gachax:${run}:${pick.id}` });
  save();
  gachaLast = [{ x: pick, dup: false }];
  toast(`<b>「${esc(pick.name)}」と交換しました</b>`);
  checkBadges(); render();
  gachaFx(gachaLast);
}

/* ---------------- 画面(ショップの「ガチャ」タブ) ---------------- */
function gachaPreview(x) {
  const kind = kindOf(x.id);
  return kind === "appicon" ? `<span class="gapp">${x.svg}</span>` : kind === "pet" ? petSVG(x.id, { stage: 2, mood: "happy" }) : kind === "sticker" ? `<span class="gemo">${x.e}</span>`
    : kind === "theme" ? swatchHTML(x) : kind === "wear" ? petSVG(petOn() ? currentPet() : "pet:cat", { stage: 2, mood: "happy", wear: { [x.slot]: x.id } }) : kind === "stamp" ? stampHTML(x.id) : kind === "room" ? previewHTML(kind, x) : `<span class="titlechip gtitle">${esc(x.name)}</span>`; // 称号は名前の札で見せる
}
// own を渡すと(このガチャだけの品の一覧),ダブり / NEW の代わりに持っているかを出す
// ガチャのカード:どの品も同じ大きさ(縦長のカード.名前は2行まで,種類と結果は1行).珍しさで枠と光が変わる
const RAR_STARS = { N: 1, R: 2, SR: 3, SSR: 4 };
const RAR_PLATE = { N: ["#C9CED6", "#8A93A0"], R: ["#7FB6EA", "#2F6DB5"], SR: ["#C6A8FF", "#6A42C9"], SSR: ["#FFE08A", "#C98A12"] };
// 称号(上の句・下の句・称号)の絵:文字だけにせず,リボンの付いた金属の札にする(長い名前は札の幅に縮める)
function titlePlateSVG(name, rar = "N") {
  const [a, b] = RAR_PLATE[rar] || RAR_PLATE.N, id = "gpl" + rar, len = [...name].length, fit = len * 15 > 96 ? ` textLength="96" lengthAdjust="spacingAndGlyphs"` : "";
  return `<svg class="gplate" viewBox="0 0 120 84" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <path d="M8 40l14-8v28l-14-8 6-6z" fill="${b}"/><path d="M112 40l-14-8v28l14-8-6-6z" fill="${b}"/>
    <rect x="16" y="26" width="88" height="36" rx="8" fill="url(#${id})" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>
    <rect x="20" y="30" width="80" height="28" rx="5" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1"/>
    <path d="M60 6l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="${a}" stroke="${b}" stroke-width="1.5"/>
    <text x="60" y="49.5" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" stroke="rgba(0,0,0,.45)" stroke-width="2.5" paint-order="stroke"${fit}>${esc(name)}</text></svg>`;
}
function gachaArt(x) {
  const kind = kindOf(x.id);
  return kind === "tpre" || kind === "tsuf" || kind === "title" ? titlePlateSVG(x.name, x.gacha) : gachaPreview(x);
}
function gachaCardHTML({ x, dup, own }) {
  const r = RARITY[x.gacha], kind = kindOf(x.id), list = own !== undefined, isNew = !list && !dup;
  // 結果(持っている・ダブり)は絵の下に重ねる札にする(行を増やさず,どのカードも同じ並びにするため)
  const note = list ? (own ? `<b class="gown">✓ 持っている</b>` : "") : dup ? `ダブり <span class="gback">${COIN_SVG}+${r.back}</span>` : "";
  return `<div class="gcard ${r.cls}${list && own ? " owned" : ""}${isNew ? " isnew" : ""}"><div class="gcin">
    <span class="grar"><span class="gst" aria-hidden="true">${"★".repeat(RAR_STARS[x.gacha])}</span>${r.name}</span>
    ${list && own ? `<span class="gownmark" aria-hidden="true">✓</span>` : ""}${isNew ? `<span class="gnewb">NEW</span>` : ""}
    <div class="gpv">${gachaArt(x)}${note ? `<span class="gnote">${note}</span>` : ""}</div>
    <b class="gnm">${esc(x.name)}</b><span class="gkd">${SHOP_TABS[kind]}</span></div></div>`;
}
// ガチャの画面:「引く」と「中身(ラインナップ)」を切り替える
let gachaView = "pull", gachaKindF = "all", gachaOwnOnly = false;
function gachaHTML() {
  return `<div class="seg gview" role="tablist" aria-label="ガチャの画面">${[["pull", "🎰 引く"], ["list", `📋 中身(${bannerPool(activeKey()).length} 種類)`]].map(([v, t]) => `<button role="tab" data-gview="${v}" aria-pressed="${gachaView === v}" aria-selected="${gachaView === v}">${t}</button>`).join("")}</div>`
    + (gachaView === "list" ? gachaLineupHTML() : gachaPullHTML());
}
// 品物1つの出る確率(SSR の半分は目玉.同じ珍しさの中は品物の重み)
function itemRate(x, k = activeKey()) {
  const total = Object.values(RARITY).reduce((a, r) => a + r.w, 0), pr = RARITY[x.gacha].w / total, pick = bannerPick(k);
  if (x === pick) return pr * PICK_RATE;
  const same = bannerPool(k).filter(y => y.gacha === x.gacha && y !== pick), sum = same.reduce((a, y) => a + gachaWeight(y), 0);
  return pr * (x.gacha === "SSR" && pick ? 1 - PICK_RATE : 1) * gachaWeight(x) / sum;
}
const pctText = p => (p >= 0.01 ? `${(100 * p).toFixed(2)}%` : `${(100 * p).toFixed(3)}%`);
// 中身の一覧(珍しさごと.種類と「持っていない品だけ」で絞れる.テーマは試せる)
function gachaLineupHTML() {
  const k = activeKey(), pool = bannerPool(k), own = gachaOwned(), pick = bannerPick(k);
  const kinds = [...new Set(pool.map(x => kindOf(x.id)))];
  const shown = pool.filter(x => (gachaKindF === "all" || kindOf(x.id) === gachaKindF) && (!gachaOwnOnly || !own.has(x.id)));
  const byR = ["SSR", "SR", "R", "N"].map(r => {
    const list = shown.filter(x => x.gacha === r).sort((a, b) => (b === pick) - (a === pick) || kindOf(a.id).localeCompare(kindOf(b.id)));
    if (!list.length) return "";
    const all = pool.filter(x => x.gacha === r);
    return `<section class="glsec"><h3><span class="grar ${RARITY[r].cls}">${r}</span> <span class="small muted">持っている ${all.filter(x => own.has(x.id)).length}/${all.length} · この珍しさが出る確率 ${pctText(RARITY[r].w / Object.values(RARITY).reduce((a, y) => a + y.w, 0))}</span></h3>
      <div class="gline">${list.map(x => `<div class="gitem ${RARITY[r].cls}${own.has(x.id) ? " own" : ""}${x === pick ? " pick" : ""}">
        <div class="gpv">${gachaArt(x)}</div><b>${esc(x.name)}</b>
        <span class="small muted">${SHOP_TABS[kindOf(x.id)]} · ${pctText(itemRate(x, k))}</span>
        <span class="small">${own.has(x.id) ? "✓ 持っている" : "まだ持っていない"}${x === pick ? " · 目玉" : x.banner || x.evg ? " · 期間限定" : ""}</span>
        ${kindOf(x.id) === "theme" ? `<button class="btn ghost sm" data-gtry="${x.id}">${previewTheme === x.id ? "試し中" : "試す"}</button>` : kindOf(x.id) === "appicon" ? `<button class="btn ghost sm" data-gtryicon="${x.id}">タブで試す</button>` : ""}
      </div>`).join("")}</div></section>`;
  }).join("");
  return `<div class="glineup">
    <p class="small muted">このガチャ(${esc(BANNERS[k].name)})で出る品の一覧です.確率は1回あたり.テーマは「試す」でこの画面にいる間だけ使えます(ほかの画面に移ると元に戻ります).</p>
    ${previewTheme ? `<div class="banner">「${esc((THEME_BY.get(previewTheme) || {}).name || "")}」を試しています. <button class="linkbtn small" id="gtry-end">元に戻す</button></div>` : ""}
    <div class="gfilt"><div class="seg sm" role="group" aria-label="種類">${[["all", "すべて"], ...kinds.map(x => [x, SHOP_TABS[x]])].map(([v, t]) => `<button data-gkind="${v}" aria-pressed="${gachaKindF === v}">${t}</button>`).join("")}</div>
      <label class="small"><input type="checkbox" id="gown-only"${gachaOwnOnly ? " checked" : ""}> 持っていない品だけ</label></div>
    ${byR || `<p class="small muted">当てはまる品はありません.</p>`}</div>`;
}
function gachaPullHTML() {
  const have = Math.max(0, coins()), own = gachaOwned(), left = GACHA_PITY - sinceSSR();
  const season = bannerKey(), k = activeKey(), b = BANNERS[k], pick = bannerPick(k), sp = sparkPoints(), sk = petSkill(), tk = tickets();
  const pool = bannerPool(k), limited = pool.filter(x => x.banner === k || x.evg);
  const byR = Object.keys(RARITY).map(r => { const all = GACHA_POOL.filter(x => x.gacha === r && gachaArrived(x)); return `<span class="${RARITY[r].cls} gcount"><b>${r}</b> ${all.filter(x => own.has(x.id)).length}/${all.length}</span>`; }).join("");
  const total = Object.values(RARITY).reduce((a, r) => a + r.w, 0), half = !dailyHalfUsed();
  return `<div class="gacha">
    ${season !== "std" ? `<div class="seg gsel" role="group" aria-label="ガチャの種類">${[["limited", BANNERS[season].name], ["std", "恒常ガチャ"]].map(([v, t]) => `<button data-gsel="${v}" aria-pressed="${(gachaSel === "std" ? "std" : "limited") === v}">${t}</button>`).join("")}</div>` : ""}
    <div class="gbanner b-${k}"><div class="gbt"><b class="gtitle">${esc(b.name)}</b><span class="small">${k === "std" ? esc(b.note) : esc(seasonLabel(k).replace("の限定品", "のガチャ"))}</span>
      <span class="small">目玉:<b>${esc(pick.name)}</b>(SSR の半分はこれ)</span></div><div class="gpick">${gachaPreview(pick)}</div></div>
    <div class="gbtns">
      ${half ? `<button class="btn gdaily" id="gacha-half" ${have < gachaCost(1, true) ? "disabled" : ""}><b>今日の1回</b><span class="gp">${COIN_SVG}${gachaCost(1, true)}</span><span class="small">1日1回 半額</span></button>` : ""}
      <button class="btn" id="gacha-1" ${have < gachaCost(1) ? "disabled" : ""}><b>1回</b><span class="gp">${COIN_SVG}${gachaCost(1)}</span></button>
      <button class="btn" id="gacha-10" ${have < gachaCost(10) ? "disabled" : ""}><b>10連</b><span class="gp">${COIN_SVG}${gachaCost(10)}</span><span class="small">SR 以上1つ確定</span></button>
    </div>
    ${stepUpHTML()}
    <div class="gticket"><span>🎫 ガチャチケット <b>${tk}</b> 枚</span>
      <button class="btn ghost sm" id="gacha-t1" ${tk < 1 ? "disabled" : ""}>チケットで1回</button>
      <button class="btn ghost sm" id="gacha-t10" ${tk < 10 ? "disabled" : ""}>チケット10枚で10連</button>
      <button class="linkbtn small" data-go="missions">チケットをもらう →</button></div>
    <div class="gpity">
      <div><span class="small muted">SSR 確定まで</span><b>あと ${left} 回</b><span class="pbar"><span style="width:${(100 * (GACHA_PITY - left) / GACHA_PITY).toFixed(0)}%"></span></span></div>
      <div><span class="small muted">交換ポイント(目玉と交換)</span><b>${Math.min(sp, GACHA_SPARK)} / ${GACHA_SPARK}</b><span class="pbar"><span style="width:${Math.min(100, 100 * sp / GACHA_SPARK).toFixed(0)}%"></span></span>
        ${sp >= GACHA_SPARK ? `<button class="btn sm" id="gacha-swap">「${esc(pick.name)}」と交換</button>` : ""}</div>
    </div>
    ${sk.gacha ? `<p class="small petskill">相棒の特技:${esc(skillText(sk))}</p>` : ""}
    ${gachaLast.length ? `<h3>結果</h3><div class="gres">${gachaLast.map(gachaCardHTML).join("")}</div><p class="small muted">出た品はショップのそれぞれの種類のタブで「使う」から使えます.</p>` : ""}
    ${limited.length ? `<h3>このガチャだけの品 <span class="small muted">持っている ${limited.filter(x => own.has(x.id)).length}/${limited.length}</span></h3><div class="gres glim">${limited.map(x => gachaCardHTML({ x, own: own.has(x.id) })).join("")}</div><p class="small muted">季節やイベントが過ぎると出なくなります(出た品はずっと使えます).</p>` : ""}
    <h3>集めた数</h3><div class="gcounts">${byR}</div>
    <details class="small"><summary>出る確率・天井・ダブり</summary>
      <p>${Object.entries(RARITY).map(([r, x]) => `${r} ${Math.round(1000 * x.w / total) / 10}%(ダブりはコイン ${x.back} 枚)`).join(" · ")}</p>
      <p class="muted">SSR が出たときの半分は目玉の「${esc(pick.name)}」です.同じ珍しさの中では,相棒はほかの品より出にくくなっています.SSR が出ないまま ${GACHA_PITY} 回目は SSR が確定します.このガチャで ${GACHA_SPARK} 回引くと,交換ポイントで目玉と交換できます(季節のガチャのポイントは,その季節が過ぎると使えません).今このガチャで出る品は ${pool.length} 種類です.引いた結果はログインした端末どうしで共有されます.</p></details>
  </div>`;
}
// ガチャの画面(ショップから独立.ヘッダーのボタンとホームから)
function renderGachaPage() {
  const nw = gachaNews(); if (nw && S.prefs.gnVisit !== nw.key) { S.prefs.gnVisit = nw.key; S.prefs.gnSeen = nw.key; save(); } // 開いたら告知は済み
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">コイン ${Math.max(0, coins())} 枚 · 🎫 ${tickets()} 枚</div><b class="dtitle">🎰 ガチャ</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>${gachaHTML()}`;
  bindGacha(); bindGo();
}
function bindGacha() {
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on("#gacha-half", () => pullGacha(1, true));
  on("#gacha-1", () => pullGacha(1));
  on("#gacha-10", () => pullGacha(10));
  on("#gacha-step", () => { const s = GACHA_STEPS[stepNow()]; pullGacha(s.n, false, false, s); });
  on("#gacha-t1", () => pullGacha(1, false, true));
  on("#gacha-t10", () => pullGacha(10, false, true));
  $$("[data-gsel]").forEach(b => b.onclick = () => { gachaSel = b.dataset.gsel; gachaLast = []; render(); });
  on("#gacha-swap", swapPick);
  $$("[data-gview]").forEach(b => b.onclick = () => { gachaView = b.dataset.gview; render(); });
  $$("[data-gkind]").forEach(b => b.onclick = () => { gachaKindF = b.dataset.gkind; render(); });
  const oo = $("#gown-only"); if (oo) oo.onchange = () => { gachaOwnOnly = oo.checked; render(); };
  $$("[data-gtry]").forEach(b => b.onclick = () => { previewTheme = b.dataset.gtry; applyTheme(previewTheme); render(); });
  $$("[data-gtryicon]").forEach(b => b.onclick = () => { applyAppIcon(b.dataset.gtryicon, true); toast("ブラウザのタブとヘッダーのアイコンで試しています(ほかの画面に移ると元に戻ります)."); });
  on("#gtry-end", () => { previewTheme = null; applyTheme(currentTheme()); render(); });
}

/* ---------------- アプリのアイコン ---------------- */
// アプリのアイコン:ブラウザのタブ(favicon)と,ヘッダーの「英語ジャッジ」の横に出す.
// ホーム画面に追加するときの画像(apple-touch-icon)も選んだアイコンにする(iPhone は追加し直すと変わる.追加済みのアイコンはアプリから変えられない).
// trial は「試す」(ホーム画面用の画像は変えない)
let appIconShown = "";
function applyAppIcon(id = currentItem("appicon"), trial = false) {
  const x = ITEM_BY.get(id), link = document.querySelector('link[rel="icon"]');
  if (!x || !link) return;
  const std = id === "appicon:std", src = std ? "icons/icon.svg" : "data:image/svg+xml," + encodeURIComponent(x.svg);
  link.href = src;
  const logo = document.getElementById("hdr-logo");
  if (logo) logo.innerHTML = `<img src="${src}" alt="" width="24" height="24">`;
  appIconShown = trial ? id : "";
  if (trial) return;
  const touch = document.querySelector('link[rel="apple-touch-icon"]');
  if (!touch) return;
  if (std) { touch.href = "icons/apple-touch-icon.png"; return; }
  // SVG を 180×180 の PNG にして渡す(ホーム画面のアイコンは PNG が要るため)
  try {
    const img = new Image();
    img.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = 180; c.getContext("2d").drawImage(img, 0, 0, 180, 180); touch.href = c.toDataURL("image/png"); } catch (e) { /* noop */ } };
    img.src = src;
  } catch (e) { /* 画像にできない環境では何もしない */ }
}

/* ---------------- 相棒の特技 ----------------
 * 種(PET_ART の base.base がなければその相棒自身)ごとに特技の種類が決まる.c は基本のコイン,x はガチャへの効果の強さ.
 * 黄金・季節・ガチャの色ちがいは PET_POWER で同じ特技を強くする(倍率). */
const SPECIES_SKILL = {
  cat: { on: "stamp", c: 2, desc: "ログインスタンプを押すと" },
  penguin: { on: "daily", c: 3, desc: "今日の問題を解き終えると" },
  owl: { on: "goal", c: 3, desc: `1日 ${GOAL} 問を達成すると` },
  rabbit: { on: "speed", c: 3, desc: "早解きを終えると" },
  hamster: { on: "ac10", c: 3, desc: "その日 AC が10問になると" },
  dog: { on: "contest", c: 5, desc: "本番を解くと" },
  chick: { on: "firstac", c: 2, desc: "その日最初に AC すると" },
  bear: { on: "spell", c: 3, desc: "つづり入力で AC すると" },
  fox: { gacha: "discount", x: 0.1, desc: "ガチャが安くなる" },
  panda: { on: "root", c: 3, desc: "語根の問題で AC すると" },
  dragon: { gacha: "luck", x: 1.5, desc: "ガチャの SSR が出やすくなる" },
  ghost: { on: "night", c: 4, desc: "夜(21時から)に AC すると" },
  kingyo: { on: "usage", c: 4, desc: "語法の問題で AC すると" },
  snowman: { on: "reading", c: 4, desc: "長文を1題まるごと AC すると" },
  sheep: { on: "omikuji", c: 4, desc: "おみくじを引くと" }
};
// 同じ種の中での強さ(倍率).書いていない相棒は1倍
const PET_POWER = {
  "pet:goldcat": 3, "pet:sakuraneko": 1.5, "pet:kuroneko": 1.5, "pet:sorairo": 2, "pet:shironeko": 2, "pet:kohakuneko": 3,
  "pet:shirokuma": 1.5, "pet:momoguma": 2, "pet:kotei": 2, "pet:umipen": 3, "pet:shirofukurou": 2, "pet:kurousagi": 2, "pet:sakurausagi": 3, "pet:yukiusagi": 3,
  "pet:goldenham": 2, "pet:kuroshiba": 2, "pet:pinkpiyo": 2, "pet:gingitsune": 1.5, "pet:akapanda": 2, "pet:kuromeh": 2, "pet:demekin": 2, "pet:kabocha": 3,
  "pet:golddragon": 1.35, "pet:ginryu": 1.25, "pet:enryu": 1.25
};
const speciesOf = id => { const k = id.slice(4), a = PET_ART[k]; return a && a.base ? a.base : k; };
function skillOf(id) {
  const base = SPECIES_SKILL[speciesOf(id)]; if (!base) return {};
  const pw = PET_POWER[id] || 1;
  return base.gacha ? Object.assign({}, base, { x: base.gacha === "discount" ? Math.min(0.3, Math.round(base.x * pw * 100) / 100) : Math.round(base.x * pw * 100) / 100 }) : Object.assign({}, base, { c: Math.round(base.c * pw) });
}
const SKILL_MULT = [1, 1.5, 2, 3]; // ちび・こども・おとな・名人
const petSkill = () => (petOn() ? skillOf(currentPet()) : {});
const skillCoins = (sk = petSkill(), stage = petStage()) => (sk.c ? Math.round(sk.c * SKILL_MULT[stage]) : 0);
// 特技の説明.coin を渡すとその枚数で書く
function skillText(sk, coin) {
  if (sk.gacha === "discount") return `${sk.desc}(${Math.round(sk.x * 100)}% 引き)`;
  if (sk.gacha === "luck") return `${sk.desc}(${sk.x} 倍)`;
  return `${sk.desc}コイン +${coin != null ? coin : sk.c}${coin != null ? "" : "(育つと増える)"}`;
}
// ショップの相棒の説明に特技を書き足す
ITEMS.pet.forEach(x => { const sk = skillOf(x.id); if (sk.desc && !x.desc.includes("特技")) x.desc += `.特技:${skillText(sk)}`; });
const skillEarns = () => Object.values(S.earn || {}).filter(v => String(v).startsWith("skill:")).map(v => { const [, day, on, pet, c] = String(v).split(":"); return { day, on, pet: "pet:" + pet, c: +c || 0 }; });
function skillTotal() { const es = skillEarns(); return { n: es.length, c: es.reduce((a, e) => a + e.c, 0) }; }
// 条件を満たしたら,その日1回だけコインをもらう.on が "progress" のときは,その日の数で決まる条件(goal / ac10 / firstac / night)をまとめて調べる
function skillTick(on) {
  const sk = petSkill();
  if (!sk.on) return;
  if (on === "progress" ? !["goal", "ac10", "firstac", "night"].includes(sk.on) : sk.on !== on) return;
  const now = new Date(), k = dateKey(now.getTime()), n = S.days[k] || 0, ac = S.dayAc[k] || 0;
  if (sk.on === "goal" && n < GOAL) return;
  if (sk.on === "ac10" && ac < 10) return;
  if (sk.on === "firstac" && ac < 1) return;
  if (sk.on === "night" && (now.getHours() < 21 || !S.att.some(([, t, ok]) => ok && t >= new Date(k + "T21:00:00").getTime()))) return;
  if (skillEarns().some(e => e.day === k && e.on === sk.on)) return;
  const c = skillCoins(sk);
  S.earn = Object.assign({}, S.earn, { [Date.now()]: `skill:${k}:${sk.on}:${currentPet().slice(4)}:${c}` });
  save();
  toast(`<b>${esc(petName())}の特技!コイン +${c}</b><br><span class="small">${esc(sk.desc)}もらえます(1日1回)</span>`);
  if (typeof petPop === "function") petPop("+" + c);
}
const skillLineHTML = () => { const sk = petSkill(); return sk.desc ? `<span class="small petskill">特技:${esc(skillText(sk, sk.c ? skillCoins(sk) : null))}</span>` : ""; };

/* ---------------- ガチャの演出 ----------------
 * 画面いっぱいにカプセルを出し,揺れて光ってから,裏向きのカードを並べて1枚ずつめくる(10連でも中身が順に分かる).
 * カプセルの色は一番良い結果の珍しさ.SR・SSR のときは,ときどき低い色から始めて「昇格!」で色が上がる(昇格演出).
 * 画面を押すと飛ばせる.動きを減らす設定(prefers-reduced-motion)ではすぐにカードを出す. */
const GFX_ORDER = ["N", "R", "SR", "SSR"];
const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
let gfxTimers = [];
function closeGachaFx() { gfxTimers.forEach(clearTimeout); gfxTimers = []; const el = document.getElementById("gfx"); if (el) el.remove(); }
// 昇格演出の段階.best が SR / SSR のとき,ときどき下の色から始める
function gfxSteps(best) {
  const i = GFX_ORDER.indexOf(best);
  if (i < 2) return [best];
  const r = Math.random(), from = best === "SSR" ? (r < 0.25 ? 1 : r < 0.55 ? 2 : 3) : (r < 0.4 ? 1 : 2);
  return GFX_ORDER.slice(from, i + 1);
}
// 結果のカードは,まず裏向きで並べ,1枚ずつめくる(GFX_FLIP ごと.SR・SSR はめくる前に光ってためる).
// 裏のカードを押すとその1枚,カードの外を押すと全部をすぐにめくる.全部めくると OK が出る
const GFX_FLIP = 420, GFX_HOLD = { SR: 650, SSR: 1100 };
function gachaFx(results) {
  closeGachaFx();
  const best = results.reduce((b, { x }) => (GFX_ORDER.indexOf(x.gacha) > GFX_ORDER.indexOf(b) ? x.gacha : b), "N");
  const steps = gfxSteps(best), many = results.length > 1;
  const el = document.createElement("div");
  el.id = "gfx"; el.className = "gfx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "ガチャの結果");
  el.innerHTML = `<div class="gstage"><div class="gcap r-${steps[0]}" id="gcap"><span class="gcap-top"></span><span class="gcap-band"></span></div><div class="gup" id="gup" hidden>昇格!</div></div>
    <p class="gfxcount" id="gfxcount" hidden></p>
    <div class="gfxcards${many ? " many" : ""}" id="gfxcards" hidden></div>
    <p class="gskip small" id="gskip">押すと飛ばせます</p>
    <button class="btn gfxok" id="gfxok" hidden>OK</button>`;
  document.body.append(el);
  const cap = el.querySelector("#gcap"), up = el.querySelector("#gup"), box = el.querySelector("#gfxcards"), skip = el.querySelector("#gskip"), cnt = el.querySelector("#gfxcount");
  const opened = new Set();
  let dealt = false, celebrated = false;
  // 1枚めくる
  const flip = i => {
    if (opened.has(i)) return;
    opened.add(i);
    const slot = box.querySelector(`.gslot[data-i="${i}"]`);
    slot.classList.remove("charge");
    slot.innerHTML = `<div class="gflip">${gachaCardHTML(results[i])}</div>`;
    const g = results[i].x.gacha;
    if (g === "SSR" || g === "SR") slot.classList.add("burst");
    if (many) cnt.textContent = `${opened.size} / ${results.length}`;
    if (opened.size === results.length) done();
  };
  const done = () => {
    gfxTimers.forEach(clearTimeout); gfxTimers = [];
    skip.hidden = true;
    el.querySelector("#gfxok").hidden = false;
    if (!celebrated) { celebrated = true; if (best === "SSR") playFx("fx:goldshower"); else if (best === "SR") playFx("fx:stars"); }
  };
  const flipAll = () => results.forEach((_, i) => flip(i));
  // 裏向きのカードを並べ,順にめくる
  const deal = () => {
    if (dealt) return; dealt = true;
    gfxTimers.forEach(clearTimeout); gfxTimers = [];
    el.querySelector(".gstage").hidden = true;
    box.innerHTML = results.map((r, i) => `<div class="gslot" data-i="${i}" style="--i:${i}"><button class="gcback r-${r.x.gacha}" aria-label="${i + 1}枚目をめくる"><span class="gcbmark">?</span></button></div>`).join("");
    box.hidden = false;
    if (many) { cnt.hidden = false; cnt.textContent = `0 / ${results.length}`; skip.textContent = "カードを押すとめくれます · 外を押すと全部めくる"; }
    box.querySelectorAll(".gcback").forEach(b => b.onclick = e => { e.stopPropagation(); flip(+b.closest(".gslot").dataset.i); });
    if (reduceMotion()) { flipAll(); return; }
    let t = many ? 500 : 250;
    results.forEach((r, i) => {
      const hold = GFX_HOLD[r.x.gacha] || 0;
      if (hold) gfxTimers.push(setTimeout(() => { if (!opened.has(i)) box.querySelector(`.gslot[data-i="${i}"]`).classList.add("charge"); }, t));
      t += hold;
      gfxTimers.push(setTimeout(() => flip(i), t));
      t += GFX_FLIP;
    });
  };
  el.querySelector("#gfxok").onclick = e => { e.stopPropagation(); closeGachaFx(); };
  // 1回目に押すとカプセルを飛ばして裏のカードへ,2回目は全部めくる
  el.onclick = () => { if (!dealt) deal(); else flipAll(); };
  if (reduceMotion()) { deal(); return; }
  // 揺れる → (昇格のたびに光って色が上がる) → はじけて裏向きのカード
  let t = 900;
  cap.classList.add("shake");
  steps.slice(1).forEach(r => {
    gfxTimers.push(setTimeout(() => { cap.className = `gcap r-${r} shake up`; up.hidden = false; up.classList.remove("pop"); void up.offsetWidth; up.classList.add("pop"); }, t));
    t += 800;
  });
  gfxTimers.push(setTimeout(() => { cap.classList.add("burst"); }, t));
  gfxTimers.push(setTimeout(deal, t + 450));
}
