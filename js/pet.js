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
  { id: "pet:hamster", name: "ハムスター", desc: "ほおぶくろに単語をためる", price: 150 }
];
const PET_STAGES = [{ min: 0, name: "ちび" }, { min: 7, name: "こども" }, { min: 30, name: "おとな" }, { min: 100, name: "名人" }];
const PET_SCALE = [0.74, 0.85, 0.94, 1];

// 目(ふつう・にっこり・ねむい)
function petEyes(mood, x1 = 41, x2 = 59, y = 44, r = 3.2) {
  const ink = "#2B2622";
  if (mood === "happy") return [x1, x2].map(x => `<path d="M${x - 4} ${y + 1}q4 -5.5 8 0" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`).join("");
  if (mood === "sleepy") return [x1, x2].map(x => `<path d="M${x - 4} ${y + 1}h8" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`).join("");
  return [x1, x2].map(x => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/><circle cx="${x + 1}" cy="${y - 1.2}" r="${r * 0.32}" fill="#fff"/>`).join("");
}
const petCheeks = (y = 52) => `<ellipse cx="33" cy="${y}" rx="4.5" ry="3" fill="#F28C9B" opacity=".55"/><ellipse cx="67" cy="${y}" rx="4.5" ry="3" fill="#F28C9B" opacity=".55"/>`;
function petMouth(mood, y = 54) {
  if (mood === "happy") return `<path d="M45 ${y - 1}q5 7 10 0z" fill="#C8505A"/>`;
  if (mood === "sleepy") return `<circle cx="50" cy="${y}" r="1.6" fill="#7A4B4B"/>`;
  return `<path d="M46 ${y}q2 2.2 4 0q2 2.2 4 0" fill="none" stroke="#5A3A32" stroke-width="1.4" stroke-linecap="round"/>`;
}
// 相棒ごとの絵.face(mood) は顔の部品
const PET_ART = {
  cat: {
    body: `<path d="M70 85q22 -2 16 -24" fill="none" stroke="#E39B3F" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="50" cy="78" rx="23" ry="18" fill="#F4B860"/><ellipse cx="50" cy="82" rx="13" ry="11" fill="#FCE6C4"/>
      <path d="M27 34L29 13L45 24ZM73 34L71 13L55 24Z" fill="#F4B860"/><path d="M31 29L32 18L41 25ZM69 29L68 18L59 25Z" fill="#F7A1A8"/>
      <circle cx="50" cy="44" r="24" fill="#F4B860"/><path d="M50 21v7M44 22l1 6M56 22l-1 6" stroke="#E39B3F" stroke-width="2.5" stroke-linecap="round"/>`,
    face: m => `${petEyes(m)}${petCheeks()}<path d="M48 49h4l-2 2.5z" fill="#E0707A"/>${petMouth(m)}
      <path d="M30 50h-9M30 54l-8 2M70 50h9M70 54l8 2" stroke="#B9844A" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="41" cy="93" rx="6" ry="4" fill="#FCE6C4"/><ellipse cx="59" cy="93" rx="6" ry="4" fill="#FCE6C4"/>`
  },
  penguin: {
    body: `<ellipse cx="25" cy="74" rx="6" ry="12" transform="rotate(20 25 74)" fill="#33415A"/><ellipse cx="75" cy="74" rx="6" ry="12" transform="rotate(-20 75 74)" fill="#33415A"/>
      <ellipse cx="50" cy="76" rx="25" ry="20" fill="#3B4A66"/><ellipse cx="50" cy="79" rx="16" ry="15" fill="#fff"/>
      <circle cx="50" cy="44" r="24" fill="#3B4A66"/><ellipse cx="50" cy="49" rx="18" ry="14" fill="#fff"/>`,
    face: m => `${petEyes(m, 42, 58, 46)}${petCheeks(54)}<path d="M45 51h10l-5 5z" fill="#F5A623"/>
      <ellipse cx="41" cy="95" rx="7" ry="3.5" fill="#F5A623"/><ellipse cx="59" cy="95" rx="7" ry="3.5" fill="#F5A623"/>`
  },
  owl: {
    body: `<path d="M28 30L26 14L40 24ZM72 30L74 14L60 24Z" fill="#9C6B4E"/>
      <ellipse cx="50" cy="76" rx="25" ry="20" fill="#9C6B4E"/><ellipse cx="27" cy="76" rx="6" ry="13" fill="#85593F"/><ellipse cx="73" cy="76" rx="6" ry="13" fill="#85593F"/>
      <ellipse cx="50" cy="80" rx="15" ry="13" fill="#EBD7BA"/><path d="M44 76l2 2l2 -2M52 76l2 2l2 -2M48 83l2 2l2 -2" fill="none" stroke="#B48A66" stroke-width="1.4"/>
      <circle cx="50" cy="44" r="24" fill="#9C6B4E"/><circle cx="40" cy="44" r="9.5" fill="#FFF6E6"/><circle cx="60" cy="44" r="9.5" fill="#FFF6E6"/>`,
    face: m => `${petEyes(m, 40, 60, 44, 4)}<path d="M47 51h6l-3 6z" fill="#F0A13A"/>
      <path d="M41 95l3 -4l3 4M53 95l3 -4l3 4" fill="none" stroke="#F0A13A" stroke-width="2" stroke-linecap="round"/>`
  },
  rabbit: {
    body: `<ellipse cx="40" cy="17" rx="6.5" ry="16" transform="rotate(-8 40 17)" fill="#F4EFEA" stroke="#D9D0C7" stroke-width="1.5"/><ellipse cx="60" cy="17" rx="6.5" ry="16" transform="rotate(8 60 17)" fill="#F4EFEA" stroke="#D9D0C7" stroke-width="1.5"/>
      <ellipse cx="40" cy="18" rx="3" ry="11" transform="rotate(-8 40 18)" fill="#F7B3BE"/><ellipse cx="60" cy="18" rx="3" ry="11" transform="rotate(8 60 18)" fill="#F7B3BE"/>
      <circle cx="73" cy="86" r="6" fill="#fff" stroke="#D9D0C7" stroke-width="1.5"/>
      <ellipse cx="50" cy="78" rx="23" ry="18" fill="#F4EFEA" stroke="#D9D0C7" stroke-width="1.5"/>
      <circle cx="50" cy="44" r="24" fill="#F4EFEA" stroke="#D9D0C7" stroke-width="1.5"/>`,
    face: m => `${petEyes(m)}${petCheeks()}<path d="M48 49h4l-2 2.5z" fill="#E0707A"/>${petMouth(m)}
      <ellipse cx="41" cy="93" rx="6" ry="4" fill="#fff" stroke="#D9D0C7" stroke-width="1.2"/><ellipse cx="59" cy="93" rx="6" ry="4" fill="#fff" stroke="#D9D0C7" stroke-width="1.2"/>`
  },
  hamster: {
    body: `<circle cx="31" cy="25" r="7.5" fill="#E9B97A"/><circle cx="69" cy="25" r="7.5" fill="#E9B97A"/><circle cx="31" cy="25" r="4" fill="#F7B3BE"/><circle cx="69" cy="25" r="4" fill="#F7B3BE"/>
      <ellipse cx="50" cy="78" rx="24" ry="18" fill="#E9B97A"/><ellipse cx="50" cy="82" rx="15" ry="12" fill="#FFF5E6"/>
      <circle cx="50" cy="45" r="24" fill="#E9B97A"/><ellipse cx="50" cy="53" rx="17" ry="12" fill="#FFF5E6"/>`,
    face: m => `${petEyes(m, 41, 59, 45)}<ellipse cx="32" cy="53" rx="6" ry="4.5" fill="#F28C9B" opacity=".5"/><ellipse cx="68" cy="53" rx="6" ry="4.5" fill="#F28C9B" opacity=".5"/>
      <path d="M48 50h4l-2 2.5z" fill="#E0707A"/>${petMouth(m, 55)}
      <ellipse cx="44" cy="66" rx="4" ry="3" fill="#FFF5E6"/><ellipse cx="56" cy="66" rx="4" ry="3" fill="#FFF5E6"/>`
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
  { id: "wear:shades", slot: "face", name: "サングラス", desc: "ちょっとワル", price: 100,
    art: `<path d="M32 40h16v5q-8 7 -16 0zM52 40h16v5q-8 7 -16 0z" fill="#222"/><path d="M48 41h4" stroke="#222" stroke-width="2"/>` }
];
const WEAR_BY = new Map(WEARS.map(w => [w.id, w]));
const SPARKLE = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -6L1.6 -1.6L6 0L1.6 1.6L0 6L-1.6 1.6L-6 0L-1.6 -1.6Z" fill="#F2C94C"/>`;

// 相棒の絵.stage は育ち具合(0〜3),mood は normal / happy / sleepy,wear は { head, neck, face }
function petSVG(pet, { stage = 2, mood = "normal", wear = {}, cls = "", room = "" } = {}) {
  const a = PET_ART[String(pet).replace(/^pet:/, "")];
  if (!a) return "";
  const sc = PET_SCALE[stage] || 1;
  const on = ["neck", "face", "head"].map(s => (WEAR_BY.get(wear[s]) || {}).art || "").join("");
  const bg = (ROOM_BY.get(room) || {}).art || "";
  return `<svg class="pet ${cls}${bg ? " inroom" : ""}" viewBox="0 0 100 100" aria-hidden="true">${bg}<g transform="translate(50 97) scale(${sc}) translate(-50 -97)">${a.body}${a.face(mood)}${on}</g>${stage >= 3 ? SPARKLE(12, 30) + SPARKLE(88, 22, 0.8) + SPARKLE(90, 66, 0.6) : ""}${mood === "sleepy" ? `<text x="78" y="${stage ? 30 : 44}" font-size="11" fill="#8A93A6" font-weight="700">z</text><text x="86" y="${stage ? 22 : 36}" font-size="8" fill="#8A93A6" font-weight="700">z</text>` : ""}</svg>`;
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
  if (!petChosen()) return `<button class="petinv" data-go="shop" data-stab="pet">${petSVG("pet:cat", { stage: 0, mood: "happy" })}<span><b>マスコットを迎えよう(無料)</b><span class="small muted">学習した日数で育ち,コインで着せ替えられます →</span></span></button>`;
  if (!petOn()) return "";
  const sk = streaks(), st = petStage(sk.total), mood = petMood(sk), next = PET_STAGES[st + 1];
  const lv = petLove(sk);
  return `<div class="petcard">
    <button class="petbox${currentItem("room") !== "room:none" ? " room" : ""}" id="pet-tap" aria-label="${esc(petName())}に話しかける">${petSVG(currentPet(), { stage: st, mood: petFedToday() ? "happy" : mood, wear: currentWear(), room: currentItem("room") })}</button>
    <div class="petinfo"><span class="bubble" id="pet-say">${esc(petFedToday() ? `${TREAT_BY.get(petFedToday()).name},おいしかった!${petLine(sk, mood).replace(/^zzz…/, "")}` : petLine(sk, mood))}</span>
      <span class="small muted"><b>${esc(petName())}</b> · ${PET_STAGES[st].name} · 学習 ${sk.total} 日${next ? `(${next.name}まであと ${next.min - sk.total} 日)` : ""}</span>
      <span class="love small" title="なかよし度(おやつと学習した日数でたまる)"><span class="hearts">${"♥".repeat(Math.min(5, lv.lv))}${"♡".repeat(Math.max(0, 5 - lv.lv))}</span><span class="nw">なかよし Lv.${lv.lv}</span><span class="pbar"><span style="width:${(100 * lv.into / LOVE_STEP).toFixed(0)}%"></span></span></span>
      <span class="petlinks"><button class="linkbtn small" data-go="shop" data-stab="treat">おやつ</button><button class="linkbtn small" data-go="shop" data-stab="wear">着せ替え</button><button class="linkbtn small" data-go="shop" data-stab="room">部屋</button><button class="linkbtn small" id="pet-rename">名前</button></span></div>
  </div>`;
}
// 練習で AC したとき,相棒が画面の隅から顔を出す
function petPop(note = "♪") {
  if (!petOn() || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  document.querySelectorAll(".petpop").forEach(e => e.remove());
  const el = document.createElement("div");
  el.className = "petpop"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = petSVG(currentPet(), { stage: petStage(), mood: "happy", wear: currentWear() }) + `<span class="note">${note}</span>`;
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
  { id: "e_love5", e: "💕", name: "大のなかよし", desc: "なかよし Lv.5", p: (c, sk) => [petLove(sk).lv, 5] },
  { id: "e_edu5", e: "🎓", name: "教養の扉", desc: "教養の長文を5題 AC", p: () => [eduAC(), 5] }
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
  { id: "stk:tree", e: "🎄", name: "ツリー", desc: "冬だけ", price: 40, season: "winter" }
];
function stickerBookHTML() {
  const c = badgeCtx(), sk = streaks();
  const earn = STICKERS_EARN.map(s => { const [x, n] = s.p(c, sk); return { s, got: x >= n, x: Math.min(x, n), n }; });
  // 買うステッカーは,持っているもの・いつでも買えるもの・今の季節のものを並べる(季節外で持っていないものは出さない)
  const shop = STICKERS.filter(s => ownsItem(s.id) || !s.season || inSeason(s.season)).map(s => ({ s, got: ownsItem(s.id) }));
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
  if (s) s.onclick = () => { const id = petQ.id; petQ = null; startSolve("word", id, null, `${petName()}からの問題`, "home"); };
}
// ホームのマスコットのカードの操作(nav.js の render から呼ぶ)
function bindPet() {
  const t = $("#pet-tap"), r = $("#pet-rename");
  if (t) t.onclick = () => { t.classList.remove("hop"); void t.offsetWidth; t.classList.add("hop"); petTalk(); };
  if (r) r.onclick = renamePet;
  const c = $("#charm-go");
  if (c) c.onclick = buyCharm;
}

/* ---------------- おやつとなかよし度 ----------------
 * おやつはコインで買って,その場であげる(使い切り.S.uses に「使った時刻: id」で残る).
 * なかよし度 = あげたおやつの pt の合計 + 学習した日数.LOVE_STEP ごとにレベルが上がる. */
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
  { id: "treat:mochi", e: "🎍", name: "お雑煮", desc: "お正月だけ(なかよし +6)", price: 40, pt: 6, season: "newyear" }
];
const TREAT_BY = new Map(TREATS.map(x => [x.id, x]));
const LOVE_STEP = 15;
const treatsEaten = () => Object.entries(S.uses || {}).filter(([, v]) => TREAT_BY.has(v));
function petLove(sk = streaks()) {
  const p = treatsEaten().reduce((a, [, v]) => a + TREAT_BY.get(v).pt, 0) + sk.total;
  return { p, lv: 1 + Math.floor(p / LOVE_STEP), into: p % LOVE_STEP };
}
// 今日あげた最後のおやつ(なければ null)
function petFedToday() {
  const k = dateKey(Date.now()), today = treatsEaten().filter(([t]) => dateKey(+t) === k).sort((a, b) => +a[0] - +b[0]);
  return today.length ? today[today.length - 1][1] : null;
}
function feedPet(id) {
  const x = TREAT_BY.get(id);
  if (!x || !onSale(x)) return;
  if (!petOn()) { toast("先にマスコットを迎えてください."); return; }
  if (coins() < x.price) { toast(`コインが ${x.price - Math.max(0, coins())} 枚足りません.`); return; }
  if (!confirm(`${x.e} ${x.name}を ${x.price} コインで買って,${petName()}にあげますか?`)) return;
  const before = petLove().lv;
  S.uses = Object.assign({}, S.uses, { [Date.now()]: id }); save();
  const after = petLove().lv;
  petPop(x.e);
  toast(`<b>${esc(petName())}が${esc(x.name)}を食べました</b><br><span class="small">${after > before ? `なかよし Lv.${after} になりました!` : `なかよし +${x.pt}`}</span>`);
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
  { id: "room:beach", name: "海辺", desc: "青い海と白い砂", price: 100,
    art: `<rect width="100" height="100" fill="#BFE6FF"/><rect y="52" width="100" height="22" fill="#5BB6E8"/><path d="M0 56q10 -3 20 0t20 0t20 0t20 0t20 0" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/><rect y="74" width="100" height="26" fill="#F3DDA6"/><circle cx="18" cy="16" r="7" fill="#FFE07A"/>` },
  { id: "room:sakura", name: "桜の木の下", desc: "春だけの桜", price: 120, season: "spring",
    art: `<rect width="100" height="100" fill="#FDEFF4"/><path d="M12 100V40" stroke="#8A5A44" stroke-width="5"/>${[[6, 30], [16, 22], [24, 34], [4, 44], [20, 46], [30, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#F8C3D6"/>`).join("")}<ellipse cx="50" cy="106" rx="80" ry="28" fill="#B9E2A0"/>` },
  { id: "room:fireworks", name: "花火", desc: "夏だけの夜空の花火", price: 120, season: "summer",
    art: `<rect width="100" height="100" fill="#14183A"/>${[[24, 22, "#FF8A65"], [76, 18, "#FFE07A"], [52, 34, "#81D4FA"]].map(([x, y, c]) => `<g stroke="${c}" stroke-width="1.6" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<path d="M${x + Math.cos(a) * 4} ${y + Math.sin(a) * 4}L${(x + Math.cos(a) * 11).toFixed(1)} ${(y + Math.sin(a) * 11).toFixed(1)}"/>`; }).join("")}</g>`).join("")}` },
  { id: "room:pumpkin", name: "かぼちゃ畑", desc: "ハロウィンだけの夕暮れ", price: 120, season: "halloween",
    art: `<rect width="100" height="100" fill="#4B2E6F"/><rect y="40" width="100" height="40" fill="#7A3E6F" opacity=".6"/><rect y="80" width="100" height="20" fill="#3B2A1E"/>${[[12, 84], [88, 86]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="7" fill="#FF8A2A"/><rect x="${x - 1}" y="${y - 10}" width="2" height="4" fill="#3E7A4B"/>`).join("")}` },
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
  { id: "title:legend", name: "伝説の受験生", desc: "2000問を AC", price: 500, need: c => c.acTotal >= 2000 }
];
function titleChipHTML() {
  const id = currentItem("title");
  return id === "title:none" ? "" : `<div class="titlechip" data-go="shop" data-stab="title">🏷 <b>${esc(ITEM_BY.get(id).name)}</b></div>`;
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
