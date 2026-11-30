"use strict";
/* 英語ジャッジ:ガチャと相棒の特技
 *   ガチャ:コインで引く.出た品は S.uses { 時刻: "gacha:品物の id:払った枚数" } に残す(同期する.出た結果をそのまま残すので,同期で結果が変わらない).
 *     ガチャ限定の品(品物に gacha: "N" | "R" | "SR" | "SSR")はショップでは買えず,ガチャで出たときだけ持てる(ownsItem が S.uses から判断する).
 *     ダブったら「かけら」としてコインが少し戻る(coinParts の「ガチャのダブり」.記録から数える).
 *     天井:SSR が出ないまま GACHA_PITY 回目になると SSR.10連は SR 以上が1つ確定.
 *   相棒の特技(PET_SKILL):相棒ごとに,条件を満たすとその日1回コインがもらえる(育つほど多い),またはガチャが安く・出やすくなる.
 *     もらったコインは S.earn { 時刻: "skill:日付:条件:相棒:枚数" } に残す(同期する).今の相棒で判断し,あとから相棒を替えても変わらない.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言(と,先に読み込んだファイルの値を使う初期化)だけにし,起動の処理は main.js に置く. */

/* ---------------- ガチャ限定の品 ---------------- */
const RARITY = {
  N: { w: 55, back: 3, name: "N", cls: "rn" },
  R: { w: 30, back: 8, name: "R", cls: "rr" },
  SR: { w: 12, back: 25, name: "SR", cls: "rsr" },
  SSR: { w: 3, back: 80, name: "SSR", cls: "rssr" }
};
const GACHA_PRICE = 60, GACHA_TEN = 540, GACHA_PITY = 60;
// アプリのアイコン(ブラウザのタブに出る小さな絵).SVG をその場で作る
const appIconSVG = (bg, fg, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/>${extra}<path d="M22 33l7 7 14-16" fill="none" stroke="${fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const APPICONS = [
  { id: "appicon:std", name: "いつもの", desc: "青い四角に白いチェック", price: 0, svg: appIconSVG("#2C4895", "#FFFFFF") },
  { id: "appicon:sakura", name: "さくら", desc: "桜色のアイコン", price: 0, gacha: "R", svg: appIconSVG("#F4A7C0", "#FFFFFF", `<circle cx="50" cy="14" r="5" fill="#FFFFFF" opacity=".7"/>`) },
  { id: "appicon:mint", name: "ミント", desc: "さわやかな緑のアイコン", price: 0, gacha: "R", svg: appIconSVG("#3FB28A", "#FFFFFF") },
  { id: "appicon:night", name: "夜空", desc: "星の出た紺色のアイコン", price: 0, gacha: "R", svg: appIconSVG("#1B2340", "#F2D45C", `<circle cx="14" cy="14" r="2" fill="#FFF"/><circle cx="50" cy="12" r="1.6" fill="#FFF"/><circle cx="52" cy="50" r="1.8" fill="#FFF"/>`) },
  { id: "appicon:cat", name: "ねこ", desc: "ねこの耳が生えたアイコン", price: 0, gacha: "SR", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 26L12 4L26 16ZM56 26L52 4L38 16Z" fill="#F4B860"/><rect y="10" width="64" height="54" rx="16" fill="#F4B860"/><circle cx="23" cy="34" r="4" fill="#2B2622"/><circle cx="41" cy="34" r="4" fill="#2B2622"/><path d="M27 44q5 4 10 0" fill="none" stroke="#2B2622" stroke-width="3" stroke-linecap="round"/></svg>` },
  { id: "appicon:crown", name: "王冠", desc: "赤地に金の王冠", price: 0, gacha: "SR", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#B3261E"/><path d="M12 44L16 20L26 32L32 16L38 32L48 20L52 44Z" fill="#F2C94C"/><rect x="12" y="46" width="40" height="6" rx="2" fill="#F2C94C"/></svg>` },
  { id: "appicon:gold", name: "黄金", desc: "金色に輝く最高のアイコン", price: 0, gacha: "SSR", svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF2B0"/><stop offset=".5" stop-color="#E2B33C"/><stop offset="1" stop-color="#A57A10"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#g)"/><path d="M22 33l7 7 14-16" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>` }
];
const GACHA_THEMES = [
  { id: "galaxy", name: "銀河", desc: "紫の夜空に星がまたたく", price: 0, gacha: "SR", tone: "dark",
    c: { bg: "#151229", surface: "#1F1A3A", sunk: "#29224A", ink: "#ECE8FF", muted: "#A79FCC", line: "#3A3263", accent: "#B69CFF", on: "#15122A", ac: "#6FD3A0", wa: "#F2B05E", acBg: "#1E3B33", waBg: "#43301A", hl: "#4B3F7A" } },
  { id: "sunrise", name: "朝焼け", desc: "オレンジと桃色のあたたかい朝", price: 0, gacha: "SR", tone: "light",
    c: { bg: "#FFF4EC", surface: "#FFFFFF", sunk: "#FCE4D6", ink: "#3B2620", muted: "#86685C", line: "#F3D3C2", accent: "#E0663A", on: "#FFFFFF", ac: "#2D8460", wa: "#C2541E", acBg: "#DDF2E7", waBg: "#FBE2D3", hl: "#FFE8A8" } },
  { id: "platinum", name: "プラチナ", desc: "白銀に輝く,ガチャでしか手に入らないテーマ", price: 0, gacha: "SSR", tone: "light",
    c: { bg: "#F2F4F7", surface: "#FFFFFF", sunk: "#E4E8EE", ink: "#1E2530", muted: "#5F6B7A", line: "#D0D6DF", accent: "#6E7F96", on: "#FFFFFF", ac: "#2E8066", wa: "#B5651D", acBg: "#DCEFE7", waBg: "#F5E5D3", hl: "#E9EEF6" } }
];
const GACHA_PETS = [
  { id: "pet:sorairo", name: "そらいろねこ", desc: "空の色をしたねこ.ガチャでしか会えない", price: 0, gacha: "SR" },
  { id: "pet:momoguma", name: "ももいろくま", desc: "桃色のくま.ガチャでしか会えない", price: 0, gacha: "SR" },
  { id: "pet:ginryu", name: "銀のドラゴン", desc: "銀色に輝く伝説の竜.ガチャの最高の当たり", price: 0, gacha: "SSR" }
];
Object.assign(PET_ART, {
  sorairo: { base: "cat", map: { "#F4B860": "#9CC9F0", "#E39B3F": "#6FA8DC", "#FCE6C4": "#EAF5FF", "#B9844A": "#4F7FAF" } },
  momoguma: { base: "bear", map: { "#A8744F": "#E89AB4", "#D9A77E": "#F4C1D2", "#E3C3A0": "#FFE3EC" } },
  ginryu: { base: "dragon", map: { "#6CC58A": "#C9D1DB", "#4FA56E": "#9AA6B5", "#8FD6A6": "#E6EBF1", "#F4E7A1": "#FFFFFF", "#E2CF7A": "#D8DEE6", "#2F6B45": "#4A5566", "#F2C94C": "#B9E2FF" }, glow: true }
});
Object.assign(PET_VOICE, { sorairo: "にゃ", momoguma: "クマ", ginryu: "ガオ" });
const GACHA_WEARS = [
  { id: "wear:gstar", slot: "head", name: "きらきら星", desc: "頭の上で光る星", price: 0, gacha: "R",
    art: `<path transform="translate(50 14)" d="M0 -9L2.6 -2.8L9 -2.8L3.9 1.2L5.8 7.8L0 3.8L-5.8 7.8L-3.9 1.2L-9 -2.8L-2.6 -2.8Z" fill="#F2C94C" stroke="#C99A1E" stroke-width="1"/>` },
  { id: "wear:gbowtie", slot: "neck", name: "ちょうネクタイ", desc: "首元に赤いちょうネクタイ", price: 0, gacha: "R",
    art: `<g transform="translate(50 68)"><path d="M0 0L-10 -6L-10 6ZM0 0L10 -6L10 6Z" fill="#D63C3C"/><circle r="2.6" fill="#9E2626"/></g>` },
  { id: "wear:ghalo", slot: "head", name: "天使の輪", desc: "頭の上に浮かぶ金の輪", price: 0, gacha: "SR",
    art: `<ellipse cx="50" cy="14" rx="15" ry="4.5" fill="none" stroke="#F2C94C" stroke-width="3.2"/>` }
];
const GACHA_TITLES = [
  { id: "title:gluck", name: "幸運の持ち主", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:gcollector", name: "コレクター見習い", desc: "ガチャで出る称号", price: 0, gacha: "R", need: () => true },
  { id: "title:glegend", name: "伝説の引き手", desc: "ガチャで出る最高の称号", price: 0, gacha: "SSR", need: () => true }
];
const GACHA_STAMPS = [
  { id: "stamp:gperfect", name: "Perfect!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "R", txt: "Perfect!" },
  { id: "stamp:ggenius", name: "天才!", desc: "ガチャで出る正解スタンプ", price: 0, gacha: "SR", txt: "天才!" }
];
const GACHA_STICKERS = [
  ["clover", "🍀", "よつば", "N"], ["rainbow", "🌈", "にじ", "N"], ["dice", "🎲", "サイコロ", "N"], ["balloon", "🎈", "ふうせん", "N"],
  ["candy", "🍬", "あめ", "N"], ["sun", "🌞", "おひさま", "N"], ["rocket", "🚀", "ロケット", "N"], ["music", "🎵", "おんぷ", "N"],
  ["gem", "💎", "宝石", "SR"], ["unicorn", "🦄", "ユニコーン", "SR"]
].map(([k, e, name, r]) => ({ id: "stk:g" + k, e, name, desc: "ガチャで出るステッカー", price: 0, gacha: r }));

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
SHOP_NOTE.appicon = "ブラウザのタブに出る小さなアイコンが変わります(ホーム画面に追加したアイコンは,追加し直すまで変わりません).いつもの以外はガチャで出ます.";
const GACHA_POOL = [...ITEM_BY.values()].filter(x => x.gacha);

/* ---------------- 引いた記録 ---------------- */
// [{ t, id, price }] 引いた順.値は "gacha:品物の id:払った枚数"(品物の id に ":" を含むので,最後の ":" で分ける)
function gachaPulls() {
  return Object.entries(S.uses || {}).filter(([, v]) => String(v).startsWith("gacha:")).map(([t, v]) => {
    const s = String(v).slice(6), i = s.lastIndexOf(":");
    return { t: +t, id: s.slice(0, i), price: +s.slice(i + 1) || 0 };
  }).sort((a, b) => a.t - b.t);
}
let gachaOwnCache = { key: "", set: new Set() };
function gachaOwned() {
  const key = Object.keys(S.uses || {}).length + ":" + (S.updatedAt || 0);
  if (gachaOwnCache.key !== key) gachaOwnCache = { key, set: new Set(gachaPulls().map(p => p.id)) };
  return gachaOwnCache.set;
}
const ownsGacha = id => gachaOwned().has(id);
// ダブり:2回目以降に出た分は,珍しさに応じてコインが戻る
function gachaBack() {
  const seen = new Set(); let n = 0, c = 0;
  for (const p of gachaPulls()) { if (seen.has(p.id)) { n++; c += RARITY[(ITEM_BY.get(p.id) || {}).gacha || "N"].back; } else seen.add(p.id); }
  return { n, c };
}
// 天井まであと何回(最後の SSR からの回数)
function sinceSSR() { let n = 0; for (const p of gachaPulls()) n = (ITEM_BY.get(p.id) || {}).gacha === "SSR" ? 0 : n + 1; return n; }

/* ---------------- 引く ---------------- */
function rollRarity(minSR) {
  const luck = petSkill().gacha === "luck";
  const ws = Object.entries(RARITY).map(([k, r]) => [k, k === "SSR" && luck ? r.w * 2 : r.w]).filter(([k]) => !minSR || k === "SR" || k === "SSR");
  let x = Math.random() * ws.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of ws) { if ((x -= w) < 0) return k; }
  return ws[ws.length - 1][0];
}
const gachaCost = n => { const base = n === 10 ? GACHA_TEN : GACHA_PRICE * n; return petSkill().gacha === "discount" ? Math.round(base * 0.9) : base; };
let gachaLast = [];
function pullGacha(n) {
  const cost = gachaCost(n);
  if (coins() < cost) { toast(`コインが ${cost - Math.max(0, coins())} 枚足りません.`); return; }
  const t0 = Date.now(), each = Math.round(cost / n), out = [];
  let since = sinceSSR();
  for (let i = 0; i < n; i++) {
    let r = since + 1 >= GACHA_PITY ? "SSR" : rollRarity(n === 10 && i === n - 1 && !out.some(x => x.gacha === "SR" || x.gacha === "SSR"));
    const pool = GACHA_POOL.filter(x => x.gacha === r);
    const x = pool[Math.floor(Math.random() * pool.length)];
    out.push(x);
    since = r === "SSR" ? 0 : since + 1;
  }
  const owned = new Set(gachaOwned()), add = {};
  gachaLast = out.map((x, i) => { const dup = owned.has(x.id); owned.add(x.id); add[t0 + i] = `gacha:${x.id}:${i === n - 1 ? cost - each * (n - 1) : each}`; return { x, dup }; });
  S.uses = Object.assign({}, S.uses, add);
  save();
  const best = out.some(x => x.gacha === "SSR") ? "SSR" : out.some(x => x.gacha === "SR") ? "SR" : "";
  if (best === "SSR") playFx("fx:goldshower"); else if (best === "SR") playFx("fx:stars");
  checkBadges(); render();
}

/* ---------------- 画面(ショップの「ガチャ」タブ) ---------------- */
function gachaCardHTML({ x, dup }) {
  const r = RARITY[x.gacha], kind = kindOf(x.id);
  const pv = kind === "appicon" ? `<span class="gapp">${x.svg}</span>` : kind === "pet" ? petSVG(x.id, { stage: 2, mood: "happy" }) : kind === "sticker" ? `<span class="gemo">${x.e}</span>`
    : kind === "theme" ? swatchHTML(x) : kind === "wear" ? petSVG(petOn() ? currentPet() : "pet:cat", { stage: 2, mood: "happy", wear: { [x.slot]: x.id } }) : kind === "stamp" ? stampHTML(x.id) : `<span class="gemo">🏷</span>`;
  return `<div class="gcard ${r.cls}"><span class="grar">${r.name}</span><div class="gpv">${pv}</div><b>${esc(x.name)}</b><span class="small muted">${SHOP_TABS[kind]}${dup ? ` · ダブり(コイン +${r.back})` : " · NEW"}</span></div>`;
}
function gachaHTML() {
  const have = Math.max(0, coins()), own = gachaOwned(), left = GACHA_PITY - sinceSSR();
  const sk = petSkill();
  const byR = Object.keys(RARITY).map(k => { const all = GACHA_POOL.filter(x => x.gacha === k); return `<span class="${RARITY[k].cls} gcount"><b>${k}</b> ${all.filter(x => own.has(x.id)).length}/${all.length}</span>`; }).join("");
  const total = Object.values(RARITY).reduce((a, r) => a + r.w, 0);
  return `<div class="gacha">
    <div class="gbanner"><div><b class="gtitle">英語ジャッジ ガチャ</b><span class="small">ガチャでしか手に入らない相棒・テーマ・アプリのアイコン・着せ替え・称号・スタンプ・ステッカー</span></div></div>
    <div class="gbtns">
      <button class="btn" id="gacha-1" ${have < gachaCost(1) ? "disabled" : ""}><b>1回</b><span class="gp">${COIN_SVG}${gachaCost(1)}</span></button>
      <button class="btn" id="gacha-10" ${have < gachaCost(10) ? "disabled" : ""}><b>10連</b><span class="gp">${COIN_SVG}${gachaCost(10)}</span><span class="small">SR 以上1つ確定</span></button>
    </div>
    <p class="small muted">あと <b>${left}</b> 回で SSR 確定(天井 ${GACHA_PITY} 回)${sk.gacha ? ` · 相棒の特技:${esc(sk.desc)}` : ""}</p>
    ${gachaLast.length ? `<h3>結果</h3><div class="gres">${gachaLast.map(gachaCardHTML).join("")}</div><p class="small muted">出た品はショップのそれぞれの種類のタブで「使う」から使えます.</p>` : ""}
    <h3>集めた数</h3><div class="gcounts">${byR}</div>
    <details class="small"><summary>出る確率とダブったとき</summary>
      <p>${Object.entries(RARITY).map(([k, r]) => `${k} ${Math.round(1000 * r.w / total) / 10}%(ダブりはコイン ${r.back} 枚)`).join(" · ")}</p>
      <p class="muted">同じ珍しさの中では,どの品も同じ確率です.ダブった品はコインに替わります.引いた結果はログインした端末どうしで共有されます.</p></details>
  </div>`;
}
function bindGacha() {
  const b1 = $("#gacha-1"), b10 = $("#gacha-10");
  if (b1) b1.onclick = () => pullGacha(1);
  if (b10) b10.onclick = () => pullGacha(10);
}

/* ---------------- アプリのアイコン ---------------- */
function applyAppIcon(id = currentItem("appicon")) {
  const x = ITEM_BY.get(id), link = document.querySelector('link[rel="icon"]');
  if (!x || !link) return;
  link.href = id === "appicon:std" ? "icons/icon.svg" : "data:image/svg+xml," + encodeURIComponent(x.svg);
}

/* ---------------- 相棒の特技 ---------------- */
// on: もらえる条件.c: もらえるコイン(育つほど増える).gacha: ガチャへの効果(discount 1割引き / luck SSR が2倍)
const PET_SKILL = {
  "pet:cat": { on: "stamp", c: 2, desc: "ログインスタンプを押すとコイン +2" },
  "pet:penguin": { on: "daily", c: 3, desc: "今日の問題を解き終えるとコイン +3" },
  "pet:owl": { on: "goal", c: 3, desc: `1日 ${GOAL} 問を達成するとコイン +3` },
  "pet:rabbit": { on: "speed", c: 3, desc: "早解きを終えるとコイン +3" },
  "pet:hamster": { on: "ac10", c: 3, desc: "その日 AC が10問になるとコイン +3" },
  "pet:dog": { on: "contest", c: 5, desc: "本番を解くとコイン +5" },
  "pet:chick": { on: "firstac", c: 2, desc: "その日最初の AC でコイン +2" },
  "pet:bear": { on: "spell", c: 3, desc: "つづり入力で AC するとコイン +3" },
  "pet:fox": { gacha: "discount", desc: "ガチャが1割引きになる" },
  "pet:panda": { on: "root", c: 3, desc: "語根の問題で AC するとコイン +3" },
  "pet:goldcat": { on: "stamp", c: 10, desc: "ログインスタンプを押すとコイン +10" },
  "pet:golddragon": { gacha: "luck", desc: "ガチャの SSR が2倍出やすくなる" },
  "pet:sakuraneko": { on: "daily", c: 5, desc: "今日の問題を解き終えるとコイン +5" },
  "pet:kingyo": { on: "speed", c: 5, desc: "早解きを終えるとコイン +5" },
  "pet:ghost": { on: "omikuji", c: 5, desc: "おみくじを引くとコイン +5" },
  "pet:snowman": { on: "goal", c: 5, desc: `1日 ${GOAL} 問を達成するとコイン +5` },
  "pet:sheep": { on: "stamp", c: 4, desc: "ログインスタンプを押すとコイン +4" },
  "pet:kuroneko": { on: "firstac", c: 4, desc: "その日最初の AC でコイン +4" },
  "pet:shirokuma": { on: "contest", c: 8, desc: "本番を解くとコイン +8" },
  "pet:dragon": { on: "contest", c: 10, desc: "本番を解くとコイン +10" },
  "pet:sorairo": { on: "stamp", c: 5, desc: "ログインスタンプを押すとコイン +5" },
  "pet:momoguma": { on: "daily", c: 6, desc: "今日の問題を解き終えるとコイン +6" },
  "pet:ginryu": { on: "goal", c: 10, desc: `1日 ${GOAL} 問を達成するとコイン +10` }
};
const SKILL_MULT = [1, 1.5, 2, 3]; // ちび・こども・おとな・名人
const petSkill = () => (petOn() && PET_SKILL[currentPet()]) || {};
const skillCoins = (sk = petSkill()) => (sk.c ? Math.round(sk.c * SKILL_MULT[petStage()]) : 0);
// ショップの相棒の説明に特技を書き足す
ITEMS.pet.forEach(x => { const sk = PET_SKILL[x.id]; if (sk && !x.desc.includes("特技")) x.desc += `.特技:${sk.desc}${sk.c ? "(育つと増える)" : ""}`; });
const skillEarns = () => Object.values(S.earn || {}).filter(v => String(v).startsWith("skill:")).map(v => { const [, day, on, pet, c] = String(v).split(":"); return { day, on, pet: "pet:" + pet, c: +c || 0 }; });
function skillTotal() { const es = skillEarns(); return { n: es.length, c: es.reduce((a, e) => a + e.c, 0) }; }
// 条件を満たしたら,その日1回だけコインをもらう.on が "progress" のときは,その日の数で決まる条件(goal / ac10 / firstac)をまとめて調べる
function skillTick(on) {
  const sk = petSkill();
  if (!sk.on) return;
  if (on === "progress" ? !["goal", "ac10", "firstac"].includes(sk.on) : sk.on !== on) return;
  const k = dateKey(Date.now()), n = S.days[k] || 0, ac = S.dayAc[k] || 0;
  if (sk.on === "goal" && n < GOAL) return;
  if (sk.on === "ac10" && ac < 10) return;
  if (sk.on === "firstac" && ac < 1) return;
  if (skillEarns().some(e => e.day === k && e.on === sk.on)) return;
  const c = skillCoins(sk);
  S.earn = Object.assign({}, S.earn, { [Date.now()]: `skill:${k}:${sk.on}:${currentPet().slice(4)}:${c}` });
  save();
  toast(`<b>${esc(petName())}の特技!コイン +${c}</b><br><span class="small">${esc(sk.desc.replace(/コイン \+\d+/, "").trim())}</span>`);
  if (typeof petPop === "function") petPop("+" + c);
}
const skillLineHTML = () => { const sk = petSkill(); return sk.desc ? `<span class="small petskill">特技:${esc(sk.desc.replace(/コイン \+\d+/, "コイン +" + skillCoins(sk)))}</span>` : ""; };
