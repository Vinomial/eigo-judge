"use strict";
/* 英語ジャッジ:相棒ごとのなかよし度と,なかよしのごほうび
 *   なかよし度は相棒ごと(loveOf(相棒)).= その相棒にあげたおやつの pt + ぺこぺこのときのおまけ + いっしょにいた日数(迎えてから学習した日).
 *   おやつの記録は S.uses の値 "treat:cookie@pet:cat"(あげた相棒).@ のない古い記録は,最初に計算したときの相棒(S.prefs.loveLegacy)にあげたことにする.
 *   レベルは上がるほど上がりにくい(Lv → Lv+1 に loveNeed(Lv) pt.15,20,25,…).記録から毎回計算するので保存しない.
 *   ごほうび(LOVE_REWARDS):レベルごとのコイン(coinParts の「なかよしのごほうび」.相棒ごとにもらえる)と,
 *     その相棒だけの品(Lv.5 ステッカー,Lv.10 称号)と,どの相棒でも最初に届いたときの品(Lv.7 着せ替え,Lv.15 部屋,Lv.20 称号,Lv.30 ステッカー).
 *     品物には love: { pet, lv } を付ける(pet がなければどの相棒でもよい).買えない.ownsItem が loveOf から判断する.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言(と,先に読み込んだファイルの値を使う初期化)だけにし,起動の処理は main.js に置く. */

const LOVE_MAX = 50;
const loveNeed = lv => 10 + 5 * lv; // Lv → Lv+1 に要る pt
function loveLevel(p) {
  let lv = 1, into = p;
  while (lv < LOVE_MAX && into >= loveNeed(lv)) { into -= loveNeed(lv); lv++; }
  return { lv, into, need: loveNeed(lv) };
}
const loveTotal = lv => { let s = 0; for (let k = 1; k < lv; k++) s += loveNeed(k); return s; }; // Lv にするのに要る合計
// おやつの記録の値 → おやつの id と,あげた相棒
const treatOf = v => String(v).split("@")[0].replace(/#g$/, ""); // #g は畑で育てたおやつ(js/garden.js)
function legacyPet() {
  if (!S.prefs.loveLegacy && petChosen() && petOn()) S.prefs.loveLegacy = currentPet();
  return S.prefs.loveLegacy || "pet:cat";
}
const treatPetOf = v => { const s = String(v), i = s.indexOf("@"); return i >= 0 ? s.slice(i + 1) : legacyPet(); };
// 相棒を迎えた時刻(いっしょにいた日を数え始める).前からの相棒は最初から.分からなければ最初におやつをあげた時刻
function petGotAt(pet) {
  if (S.prefs.loveLegacy === pet) return 0;
  if (S.owned && S.owned[pet]) return +S.owned[pet] || 0;
  let t = null;
  for (const [k, v] of Object.entries(S.uses || {})) {
    const s = String(v);
    if ((s.startsWith("gacha") && s.endsWith(":" + pet)) || (TREAT_BY.has(treatOf(s)) && treatPetOf(s) === pet)) t = t == null ? +k : Math.min(t, +k);
  }
  return t;
}
function petTogether(pet) {
  const t = petGotAt(pet); if (t == null) return 0;
  const k0 = dateKey(t);
  return Object.keys(S.days).filter(k => S.days[k] > 0 && k >= k0).length;
}
let LOVE_CACHE = { k: "", m: new Map() };
function loveOf(pet) {
  if (!pet || pet === "pet:none") return Object.assign({ p: 0, treats: 0, days: 0, bonus: 0 }, loveLevel(0));
  legacyPet(); // 前からの相棒を決めておく(その相棒は,学習した日をすべていっしょにいた日に数える)
  const k = `${Object.keys(S.uses || {}).join()}:${Object.keys(S.days).length}:${Object.keys(S.owned || {}).length}:${S.att.length}:${S.prefs.loveLegacy || ""}:${Math.floor(Date.now() / 60000)}`;
  if (LOVE_CACHE.k !== k) LOVE_CACHE = { k, m: new Map() };
  if (LOVE_CACHE.m.has(pet)) return LOVE_CACHE.m.get(pet);
  const treats = treatsEaten(pet).reduce((a, [, id]) => a + TREAT_BY.get(id).pt, 0);
  const days = petTogether(pet), bonus = petBelly(Date.now(), pet).bonus;
  const p = treats + days + bonus;
  const v = Object.assign({ p, treats, days, bonus }, loveLevel(p));
  LOVE_CACHE.m.set(pet, v);
  return v;
}
// なかよし度のある相棒(持っている相棒と,おやつをあげたことのある相棒)
function lovePets() {
  const s = new Set(ITEMS.pet.filter(x => x.id !== "pet:none" && !x.love && ownsItem(x.id)).map(x => x.id));
  treatsEaten().forEach(([, , pet]) => s.add(pet));
  if (S.prefs.loveLegacy) s.add(S.prefs.loveLegacy);
  return [...s].filter(id => ITEM_BY.has(id) && id !== "pet:none");
}
const loveMax = () => Math.max(1, ...lovePets().map(id => loveOf(id).lv));

/* ---------------- ごほうび ---------------- */
const LOVE_REWARDS = [
  { lv: 2, c: 20 }, { lv: 3, c: 30 }, { lv: 4, c: 40 }, { lv: 5, c: 50, item: "stk" }, { lv: 6, c: 60 }, { lv: 7, c: 70, item: "wear:loveribbon" },
  { lv: 8, c: 80 }, { lv: 9, c: 90 }, { lv: 10, c: 120, item: "title" }, { lv: 12, c: 150 }, { lv: 15, c: 200, item: "room:lovehouse" },
  { lv: 20, c: 300, item: "title:lovemaster" }, { lv: 25, c: 400 }, { lv: 30, c: 500, item: "stk:loveforever" }
];
const PET_EMOJI = { cat: "🐱", penguin: "🐧", owl: "🦉", rabbit: "🐰", hamster: "🐹", dog: "🐶", chick: "🐤", bear: "🐻", fox: "🦊", panda: "🐼", dragon: "🐲", kingyo: "🐠", ghost: "🕯️", snowman: "⛄", sheep: "🐑", sakuraneko: "🌸", kuroneko: "🐈‍⬛", shirokuma: "🐻‍❄️", goldcat: "🪙", golddragon: "✨" };
const lovePetKey = id => id.slice(4);
// 相棒ごとの品(Lv.5 ステッカーと Lv.10 称号)と,どの相棒でもよい品
const LOVE_ITEMS = { sticker: [], title: [], wear: [], room: [] };
ITEMS.pet.filter(x => x.id !== "pet:none").forEach(x => {
  const k = lovePetKey(x.id), e = PET_EMOJI[k] || PET_EMOJI[speciesOf(x.id)] || "💞";
  LOVE_ITEMS.sticker.push({ id: `stk:love-${k}`, e, name: `${x.name}の思い出`, desc: `${x.name}となかよし Lv.5 でもらえるステッカー`, price: 0, love: { pet: x.id, lv: 5 } });
  LOVE_ITEMS.title.push({ id: `title:love-${k}`, name: `${x.name}の親友`, desc: `${x.name}となかよし Lv.10 でもらえる称号`, price: 0, love: { pet: x.id, lv: 10 }, need: () => true });
});
LOVE_ITEMS.wear.push({ id: "wear:loveribbon", slot: "head", name: "ハートのリボン", desc: "どれかの相棒となかよし Lv.7 でもらえる", price: 0, love: { lv: 7 },
  art: `<g transform="translate(50 20)"><path d="M0 0C-4 -6 -14 -8 -14 -1C-14 4 -6 4 0 0Z" fill="#F25C8A"/><path d="M0 0C4 -6 14 -8 14 -1C14 4 6 4 0 0Z" fill="#F25C8A"/><path d="M0 -3.4C-1.6 -5.4 -4 -5 -4 -3C-4 -1.4 -2 0 0 1.6C2 0 4 -1.4 4 -3C4 -5 1.6 -5.4 0 -3.4Z" fill="#FFD1E0"/></g>` });
LOVE_ITEMS.room.push({ id: "room:lovehouse", name: "なかよしの家", desc: "どれかの相棒となかよし Lv.15 でもらえる部屋", price: 0, love: { lv: 15 },
  art: `<rect width="100" height="100" fill="#FFE9F1"/><path d="M0 70h100v30H0z" fill="#F7C6D6"/>${[[16, 18], [84, 22], [30, 40], [72, 46], [50, 12]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.55)" d="M0 6C-8 0 -9 -4 -9 -6a4.5 4.5 0 0 1 9 -1a4.5 4.5 0 0 1 9 1c0 2 -1 6 -9 12Z" fill="#F25C8A" opacity=".55"/>`).join("")}<rect x="8" y="56" width="18" height="16" rx="2" fill="#FFFFFF" stroke="#E8A1B8"/><rect x="74" y="56" width="18" height="16" rx="2" fill="#FFFFFF" stroke="#E8A1B8"/>` });
LOVE_ITEMS.title.push({ id: "title:lovemaster", name: "なかよしマスター", desc: "どれかの相棒となかよし Lv.20 でもらえる称号", price: 0, love: { lv: 20 }, need: () => true });
LOVE_ITEMS.sticker.push({ id: "stk:loveforever", e: "💖", name: "永遠の相棒", desc: "どれかの相棒となかよし Lv.30 でもらえるステッカー", price: 0, love: { lv: 30 } });
Object.entries(LOVE_ITEMS).forEach(([k, list]) => list.forEach(x => { ITEMS[k].push(x); ITEM_BY.set(x.id, x); if (k === "wear") WEAR_BY.set(x.id, x); if (k === "room") ROOM_BY.set(x.id, x); }));
// なかよしの品を持っているか(相棒ごとの品はその相棒のレベル,ほかは一番高いレベル)
const ownsLove = x => (x.love.pet ? loveOf(x.love.pet).lv : loveMax()) >= x.love.lv;
// その相棒のレベルのごほうびの品(相棒ごとの品の id に直す)
const rewardItem = (r, pet) => (r.item === "stk" ? `stk:love-${lovePetKey(pet)}` : r.item === "title" ? `title:love-${lovePetKey(pet)}` : r.item);
const rewardText = (r, pet) => [`コイン ${r.c}`, r.item ? `「${(ITEM_BY.get(rewardItem(r, pet)) || {}).name}」` : ""].filter(Boolean).join(" と ");
// なかよしのごほうびのコイン(相棒ごと.coinParts から)
function loveCoins() {
  let n = 0, c = 0;
  lovePets().forEach(id => { const lv = loveOf(id).lv; LOVE_REWARDS.forEach(r => { if (r.lv <= lv) { n++; c += r.c; } }); });
  return { n, c };
}
const nextLoveReward = pet => LOVE_REWARDS.find(r => r.lv > loveOf(pet).lv);
// レベルが上がったときのお知らせ(feedPet から.上がった分のごほうびをまとめる)
function loveUpText(pet, from, to) {
  const got = LOVE_REWARDS.filter(r => r.lv > from && r.lv <= to);
  return got.length ? `ごほうび:${got.map(r => rewardText(r, pet)).join(",")}` : "";
}
// 相棒のカードのなかよし度
function loveHTML(pet = currentPet()) {
  const l = loveOf(pet), nx = nextLoveReward(pet);
  return `<span class="love small" title="なかよし度(この相棒にあげたおやつと,いっしょに学習した日数でたまる)"><span class="hearts">${"♥".repeat(Math.min(5, l.lv))}${"♡".repeat(Math.max(0, 5 - l.lv))}</span><span class="nw">なかよし Lv.${l.lv}</span><span class="pbar"><span style="width:${(100 * l.into / l.need).toFixed(0)}%"></span></span><span class="nw muted">${l.into}/${l.need}</span></span>
    ${nx ? `<span class="small muted lovenext">Lv.${nx.lv} のごほうび:${esc(rewardText(nx, pet))}</span>` : ""}`;
}
// 相棒の部屋:相棒ごとのなかよし度とごほうびの一覧
function loveTableHTML() {
  const pets = lovePets().map(id => ({ id, l: loveOf(id) })).sort((a, b) => b.l.p - a.l.p);
  if (!pets.length) return "";
  return `<h3>なかよし度</h3><p class="small muted">相棒ごとにたまります(その相棒にあげたおやつ + いっしょに学習した日数).レベルが上がるほど,次のレベルまでの pt が増えます.</p>
    <div class="lovelist">${pets.map(({ id, l }) => { const nx = nextLoveReward(id); return `<div class="loverow"><span class="lpet">${petSVG(id, { stage: 2, mood: "happy" })}</span><span class="lb"><b>${esc(ITEM_BY.get(id).name)}</b> <span class="small">Lv.${l.lv}</span><span class="pbar"><span style="width:${(100 * l.into / l.need).toFixed(0)}%"></span></span><span class="small muted">${nx ? `Lv.${nx.lv}:${esc(rewardText(nx, id))}` : "ごほうびをすべてもらいました"}</span></span></div>`; }).join("")}</div>
    <details class="small"><summary>ごほうびの一覧</summary><ul class="lovereward">${LOVE_REWARDS.map(r => `<li>Lv.${r.lv}:コイン ${r.c}${r.item ? ` · ${r.item === "stk" ? "その相棒のステッカー" : r.item === "title" ? "称号「(相棒)の親友」" : `「${esc(ITEM_BY.get(r.item).name)}」(どの相棒でも1回)`}` : ""}</li>`).join("")}</ul></details>`;
}
