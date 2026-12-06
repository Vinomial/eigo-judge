"use strict";
/* 英語ジャッジ:月ごとのパス(無料)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * その月の AC で経験値(EXP)がたまり,PASS_NEED ごとに1段進む(全部で PASS_TIERS 段).
 *   EXP:問題ごとに1日1回の AC で 1,初めての AC はさらに +1(長文は設問ごと).att から数えるので保存しない.
 * 段ごとのごほうび(PASS_REWARD):コイン・ガチャチケット(5段ごと)・その月のステッカー・最後の段はその月だけの相棒の色ちがい.
 *   相棒とステッカーは月(1〜12月)ごとに決まっていて,どの年でもその月のパスを最後まで進めればもらえる(品物の own が判断する.買えない).
 * コインは coinParts の「月のパス」,チケットは ticketParts の「月のパス」. */

const PASS_TIERS = 30, PASS_NEED = 15;
// 段ごとのごほうび.t:チケットの枚数,stk:その月のステッカー,pet:その月の相棒,c:コイン
function passReward(tier) {
  if (tier === PASS_TIERS) return { pet: true };
  if (tier === 12) return { stk: true };
  if (tier % 5 === 0) return { t: 1 };
  return { c: 10 };
}
// 月ごとの相棒(色ちがい)とステッカー.base の元の色を map で置きかえる(js/pet.js の PET_ART)
const PASS_MONTHS = [
  { m: 1, e: "🎍", pet: "hatsuyume", name: "はつゆめふくろう", desc: "1月のパスの相棒.夜空の色のふくろう", base: "owl", map: { "#9C6B4E": "#3F4C8C", "#85593F": "#2C366B", "#EBD7BA": "#F2E3A0", "#B48A66": "#5A67A8" }, stk: "初夢" },
  { m: 2, e: "💐", pet: "chocoinu", name: "チョコいぬ", desc: "2月のパスの相棒.チョコレート色のいぬ", base: "dog", map: { "#E3B07A": "#8A5A3C", "#A86B3C": "#5A3523", "#C8894F": "#6E4530" }, ink: "#FFF3E0", stk: "花束" },
  { m: 3, e: "🌸", pet: "uguisu", name: "うぐいすひよこ", desc: "3月のパスの相棒.うぐいす色のひよこ", base: "chick", map: { "#F7C948": "#B5C96A", "#FFD95A": "#CADB86", "#F2B705": "#93A84A" }, stk: "春の芽" },
  { m: 4, e: "🌼", pet: "sakuraham", name: "さくらハムスター", desc: "4月のパスの相棒.桜色のハムスター", base: "hamster", map: { "#E9B97A": "#F2A7BF" }, stk: "花畑" },
  { m: 5, e: "🐞", pet: "wakaba", name: "わかばくま", desc: "5月のパスの相棒.若葉色のくま", base: "bear", map: { "#A8744F": "#6FAF6A", "#D9A77E": "#9ED096", "#E3C3A0": "#D9F0D2" }, stk: "てんとう虫" },
  { m: 6, e: "☔", pet: "ajisai", name: "あじさいペンギン", desc: "6月のパスの相棒.あじさい色のペンギン", base: "penguin", map: { "#33415A": "#7B6CC2", "#3B4A66": "#5E52A8", "#F5A623": "#F2A7D8" }, stk: "雨の日" },
  { m: 7, e: "🎋", pet: "amanogawa", name: "あまのがわねこ", desc: "7月のパスの相棒.夜空の色のねこ", base: "cat", map: { "#F4B860": "#3A4C8A", "#E39B3F": "#26356B", "#FCE6C4": "#C9D4F5", "#B9844A": "#1C2852" }, ink: "#FFF6C4", stk: "七夕" },
  { m: 8, e: "🪷", pet: "himawari", name: "ひまわりきつね", desc: "8月のパスの相棒.ひまわり色のきつね", base: "fox", map: { "#F08A3C": "#F2C230", "#5A3420": "#7A5A12", "#6B3A1E": "#8A6514" }, stk: "はすの花" },
  { m: 9, e: "🎑", pet: "otsukimi", name: "おつきみうさぎ", desc: "9月のパスの相棒.月の色のうさぎ", base: "rabbit", map: { "#D9D0C7": "#F2DC94", "#F4EFEA": "#FFF6D6" }, stk: "お月見" },
  { m: 10, e: "🍂", pet: "momiji", name: "もみじパンダ", desc: "10月のパスの相棒.もみじ色のパンダ", base: "panda", map: { "#2B2B2B": "#C2452D", "#FAFAF7": "#FFF1E0", "#D9D9D2": "#F2C9A8" }, stk: "落ち葉" },
  { m: 11, e: "🍠", pet: "kurihitsuji", name: "くりひつじ", desc: "11月のパスの相棒.くり色のひつじ", base: "sheep", map: { "#FFFDF7": "#B07A4F", "#E5DFD3": "#8E5C38", "#F2E3CF": "#C9976A" }, stk: "焼きいも" },
  { m: 12, e: "🎄", pet: "hoshikingyo", name: "ほしぞらきんぎょ", desc: "12月のパスの相棒.星空の色のきんぎょ", base: "kingyo", map: { "#F7A072": "#3E5AA8", "#F2542D": "#2A3F85", "#FFD7C2": "#C9D6F7", "#FFB199": "#7F95D6" }, ink: "#FFF6C4", stk: "星空" }
];
const passPetId = m => `pet:pass${String(m).padStart(2, "0")}`;
const passStkId = m => `stk:pass${String(m).padStart(2, "0")}`;
const ymOf = t => dateKey(t).slice(0, 7); // "2026-12"
// 月ごとの EXP(att から数える.att が変わったときだけ数え直す)
let passCache = { key: "", exp: {} };
function passExpAll() {
  const key = S.att.length + ":" + (S.att.length ? S.att[S.att.length - 1][1] : 0);
  if (passCache.key === key) return passCache.exp;
  const exp = {}, seen = new Set(), first = new Set();
  for (const [id, t, ok] of S.att.slice().sort((a, b) => a[1] - b[1])) {
    if (!ok) continue;
    const ym = ymOf(t), k = id + "|" + dateKey(t);
    if (!seen.has(k)) { seen.add(k); exp[ym] = (exp[ym] || 0) + 1; }
    if (!first.has(id)) { first.add(id); exp[ym] = (exp[ym] || 0) + 1; }
  }
  passCache = { key, exp };
  return exp;
}
const passExp = (ym = ymOf(Date.now())) => passExpAll()[ym] || 0;
const passTier = (ym = ymOf(Date.now())) => Math.min(PASS_TIERS, Math.floor(passExp(ym) / PASS_NEED));
// その月(1〜12)のパスを,どれかの年で tier 段まで進めたか
const passReached = (m, tier) => Object.keys(passExpAll()).some(ym => +ym.slice(5) === m && passTier(ym) >= tier);
// これまでのごほうびの合計(coinParts・ticketParts から)
function passTotals() {
  let n = 0, c = 0, t = 0;
  for (const ym of Object.keys(passExpAll())) for (let i = 1; i <= passTier(ym); i++) { const r = passReward(i); if (r.c) { n++; c += r.c; } if (r.t) t += r.t; }
  return { n, c, t };
}

// 品物を作る(相棒・ステッカー).love.js より前に読み込むので,なかよしのごほうびもこの相棒の分が作られる
PASS_MONTHS.forEach(x => {
  const pet = { id: passPetId(x.m), name: x.name, desc: x.desc, price: 0, pass: x.m, how: `${x.m}月のパスの ${PASS_TIERS} 段目`, own: () => passReached(x.m, PASS_TIERS), art: Object.assign({ base: x.base, map: x.map }, x.ink ? { ink: x.ink } : {}) };
  const stk = { id: passStkId(x.m), e: x.e, name: `${x.stk}(${x.m}月のパス)`, desc: `${x.m}月のパスの12段目のステッカー`, price: 0, pass: x.m, how: `${x.m}月のパスの12段目`, own: () => passReached(x.m, 12) };
  ITEMS.pet.push(pet); ITEMS.sticker.push(stk);
  ITEM_BY.set(pet.id, pet); ITEM_BY.set(stk.id, stk);
  PET_ART[pet.id.slice(4)] = pet.art;
  PET_VOICE[pet.id.slice(4)] = PET_VOICE[x.base] || "";
  PET_POWER[pet.id] = 1.5;
});

/* ---------------- 画面:月のパス(view "pass") ---------------- */
function passMonthInfo(t = Date.now()) {
  const d = new Date(t), m = d.getMonth() + 1, end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return { ym: ymOf(t), m, left: Math.max(1, Math.ceil((end - t) / DAY)), info: PASS_MONTHS[m - 1] };
}
function passRewardHTML(r, m) {
  const x = PASS_MONTHS[m - 1];
  if (r.pet) return `<span class="prpet">${petSVG(passPetId(m), { stage: 2, mood: "happy" })}</span>`;
  if (r.stk) return `<span class="pre">${x.e}</span>`;
  if (r.t) return `<span class="pre">🎫</span>`;
  return `<span class="pre pcoin">${COIN_SVG}<b>${r.c}</b></span>`;
}
// ホームのバナー用の短い文
function passLineText() {
  const p = passMonthInfo(), tier = passTier(p.ym), exp = passExp(p.ym);
  return tier >= PASS_TIERS ? `${p.m}月のパスをすべて達成!` : `${tier}/${PASS_TIERS} 段 · 次の段まで ${PASS_NEED - (exp % PASS_NEED)} EXP · あと ${p.left} 日`;
}
function renderPass() {
  const p = passMonthInfo(), tier = passTier(p.ym), exp = passExp(p.ym), into = tier >= PASS_TIERS ? PASS_NEED : exp % PASS_NEED;
  const cells = Array.from({ length: PASS_TIERS }, (_, i) => {
    const n = i + 1, r = passReward(n), got = n <= tier;
    return `<li class="pcell${got ? " got" : ""}${n === tier + 1 ? " next" : ""}${r.pet ? " final" : ""}"><span class="pn">${n}</span>${passRewardHTML(r, p.m)}${got ? `<span class="pck" aria-label="達成">✓</span>` : ""}</li>`;
  }).join("");
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">${p.m}月 · あと ${p.left} 日 · 無料</div><b class="dtitle">🎟️ 月のパス</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <section class="rsec passhero">
      <div class="phpet">${petSVG(passPetId(p.m), { stage: 2, mood: "happy" })}</div>
      <div class="phinfo"><span class="small muted">${PASS_TIERS} 段目のごほうび</span><b>${esc(p.info.name)}</b><span class="small">${p.m}月だけの相棒.${passReached(p.m, PASS_TIERS) ? "<b>もう持っています</b>" : `あと ${Math.max(0, PASS_TIERS * PASS_NEED - exp)} EXP`}</span></div>
    </section>
    <section class="rsec">
      <div class="trow"><span><b>${tier}</b> / ${PASS_TIERS} 段</span><span class="small muted">EXP ${exp}(次の段まで ${tier >= PASS_TIERS ? 0 : PASS_NEED - into})</span></div>
      <div class="pbar"><span style="width:${(100 * into / PASS_NEED).toFixed(0)}%"></span></div>
      <p class="small muted">問題ごとに1日1回の AC で 1 EXP(初めての AC はもう 1 EXP).${PASS_NEED} EXP で1段進みます.コインは10枚ずつ,5段ごとにガチャチケット,12段目にステッカー,${PASS_TIERS} 段目に相棒.毎月1日に新しくなります.</p>
      <div class="row"><button class="btn" data-go="menu">▶ 今日のおすすめで EXP をためる</button></div>
    </section>
    <ol class="ptrack">${cells}</ol>`;
  bindGo();
}
