"use strict";
/* 英語ジャッジ:ボス戦(週ごと)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 週(月曜〜日曜)ごとに,自分の苦手な文法の定理がボスになる(bossOf).
 *   選び方:その週が始まる前の解答だけで定理ごとの正答率を出し,3回以上解いて 80% 未満のうち一番低いもの.
 *   なければ,週から決まる定理(pickBy.全員同じ).週の途中で解いてもボスは変わらない.
 * 戦い方:その週にボスの定理の問題を AC すると BOSS_HIT のダメージ,WA だとボスが BOSS_HEAL 回復する(どちらも問題ごとに1日1回).
 *   HP が 0 になったら勝ち.att から数えるので保存しない.
 * レベル:その週より前に勝った回数 + 1(BOSS_LV_MAX まで).レベルが上がると HP が増え(bossMax),
 *   特性(ボスに有利.回復が増える・ダメージを減らす)と弱点(こちらに有利.難しい問題・連続 AC でダメージが増える)が付く(BOSS_TRAITS.週から決まる).
 * ごほうび:勝つたびにガチャチケット1枚(Lv.5 以上は2枚.ticketParts の「ボス戦」= bossTickets),勝った回数でボスの品(BOSS_ITEMS.品物の own が判断する.買えない). */

const BOSS_HP = 100, BOSS_HIT = 10, BOSS_HEAL = 5, BOSS_LV_MAX = 10;
const bossMax = lv => BOSS_HP + 25 * (Math.min(lv, BOSS_LV_MAX) - 1);
// 特性(bad)と弱点(weak).hit はダメージ,heal は回復,day は日をまたいだときの回復.x は { d, fresh, first, combo, hp, max }
const BOSS_TRAITS = [
  { id: "regen", n: "再生", e: "💚", d: "WA のときの回復が2倍", heal: (v) => v * 2 },
  { id: "armor", n: "かたい皮", e: "🛡️", d: "易しい問題(難易度 900 未満)の AC はダメージ半分", hit: (v, x) => (x.d < 900 ? v / 2 : v) },
  { id: "guard", n: "朝の守り", e: "🌅", d: "その日最初の AC はガードされる(ダメージ 0)", hit: (v, x) => (x.first ? 0 : v) },
  { id: "rage", n: "いかり", e: "💢", d: "HP が半分を切ると,WA の回復が3倍", heal: (v, x) => (x.hp < x.max / 2 ? v * 3 : v) },
  { id: "night", n: "夜の回復", e: "🌙", d: "日をまたぐたびに HP が 10 回復", day: 10 },
  { id: "hard", n: "難問に弱い", e: "🎯", d: "難しい問題(難易度 1400 以上)の AC はダメージ2倍", weak: true, hit: (v, x) => (x.d >= 1400 ? v * 2 : v) },
  { id: "combo", n: "連撃に弱い", e: "⚡", d: "同じ日に続けて AC すると,2回目から +5", weak: true, hit: (v, x) => (x.combo >= 2 ? v + 5 : v) },
  { id: "fresh", n: "初見に弱い", e: "✨", d: "初めて解く問題の AC はダメージ1.5倍", weak: true, hit: (v, x) => (x.fresh ? v * 1.5 : v) }
];
// レベルごとの特性・弱点の数
const bossTraitN = lv => ({ bad: lv >= 7 ? 3 : lv >= 5 ? 2 : lv >= 2 ? 1 : 0, weak: lv >= 6 ? 2 : lv >= 3 ? 1 : 0 });
function bossTraits(wk, lv) {
  const n = bossTraitN(lv);
  return [...pickBy("bosst:" + wk, BOSS_TRAITS.filter(t => !t.weak), n.bad), ...pickBy("bossw:" + wk, BOSS_TRAITS.filter(t => t.weak), n.weak)];
}
const BOSS_KINDS = [
  { n: "スライム", c: "#6CC58A", d: "#3F8F5C" }, { n: "ゴーレム", c: "#9AA6B5", d: "#5F6B7A" }, { n: "まじん", c: "#9B7BD8", d: "#6447A8" },
  { n: "かいじゅう", c: "#E0784F", d: "#A9472A" }, { n: "ゆきおに", c: "#8EC5F0", d: "#4F86B5" }, { n: "やみのとり", c: "#5A5F7A", d: "#33374D" }
];
const BOSS_ITEMS = [
  { id: "stk:boss1", e: "⚔️", name: "はじめての勝利", wins: 1 },
  { id: "stk:boss3", e: "🗡️", name: "ボスハンター", wins: 3 },
  { id: "stk:boss5", e: "🏹", name: "歴戦の勇者", wins: 5 },
  { id: "stk:boss10", e: "🐲", name: "竜を倒す者", wins: 10 },
  { id: "stk:boss20", e: "🔱", name: "定理の覇者", wins: 20 }
].map(x => Object.assign({ desc: `ボスに ${x.wins} 回勝つ`, price: 0, boss: x.wins, how: `ボスに ${x.wins} 回勝つ`, own: () => bossWins() >= x.wins }, x));
BOSS_ITEMS.forEach(x => { ITEMS.sticker.push(x); ITEM_BY.set(x.id, x); });

const wkStartT = wk => new Date(wk + "T00:00:00").getTime();
const bossCacheKey = () => S.att.length + ":" + (S.att.length ? S.att[S.att.length - 1][1] : 0);
// 定理ごとの正答率から,一番苦手な定理(3回以上・80% 未満).なければ週から決まる定理
function bossPick(st, wk) {
  const weak = Object.entries(st).filter(([k, s]) => THM[k] && s.n >= 3 && s.ac / s.n < 0.8).sort((a, b) => a[1].ac / a[1].n - b[1].ac / b[1].n || b[1].n - a[1].n);
  return weak.length ? weak[0][0] : pickBy("boss:" + wk, Object.keys(THM).map(id => ({ id })), 1)[0].id;
}
// その週の戦い(list はその週の文法の解答.時刻順).first は問題ごとに初めて解いた時刻
function bossFight(k, list, lv = 1, traits = [], first = null) {
  const seen = new Set(), max = bossMax(lv);
  let hp = max, win = null, hits = 0, heals = 0, day = "", combo = 0, acToday = 0, last = null;
  for (const [id, t, ok, g] of list) {
    if (g.t !== k || win) continue;
    const dk = dateKey(t), key = id + "|" + dk + "|" + (ok ? 1 : 0); if (seen.has(key)) continue; seen.add(key);
    if (dk !== day) { // 日をまたいだ
      if (day) { const gap = Math.round((new Date(dk + "T12:00:00") - new Date(day + "T12:00:00")) / DAY); traits.forEach(tr => { if (tr.day) hp = Math.min(max, hp + tr.day * gap); }); }
      day = dk; combo = 0; acToday = 0;
    }
    const x = { d: g.d, fresh: !first || first.get(id) === t, first: ok && acToday === 0, combo: ok ? combo + 1 : 0, hp, max };
    if (ok) {
      let v = BOSS_HIT; const notes = [];
      traits.forEach(tr => { if (tr.hit) { const w = tr.hit(v, x); if (w !== v) notes.push(tr); v = w; } });
      v = Math.round(v); hp = Math.max(0, hp - v); hits++; combo++; acToday++;
      last = { id, ok, v, notes };
    } else {
      let v = BOSS_HEAL; const notes = [];
      traits.forEach(tr => { if (tr.heal) { const w = tr.heal(v, x); if (w !== v) notes.push(tr); v = w; } });
      hp = Math.min(max, hp + v); heals++; combo = 0;
      last = { id, ok, v, notes };
    }
    if (hp === 0) win = t;
  }
  return { hp, max, win, hits, heals, last };
}
// 文法の解答を時刻順にたどり,週ごとのボスと戦いの様子を1回でまとめて出す(att が変わったときだけ数え直す)
let bossCache = { key: "", weeks: {}, st: {}, last: "" };
function bossAll() {
  const key = bossCacheKey();
  if (bossCache.key === key) return bossCache;
  const byWk = new Map(), first = new Map();
  for (const a of S.att) { const g = GRAM_BY.get(a[0]); if (!g) continue; if (!first.has(a[0]) || a[1] < first.get(a[0])) first.set(a[0], a[1]); const wk = weekKey(a[1]); if (!byWk.has(wk)) byWk.set(wk, []); byWk.get(wk).push([a[0], a[1], a[2], g]); }
  const st = {}, weeks = {};
  let wins = 0;
  for (const wk of [...byWk.keys()].sort()) {
    const list = byWk.get(wk).sort((a, b) => a[1] - b[1]), k = bossPick(st, wk), lv = Math.min(BOSS_LV_MAX, wins + 1), traits = bossTraits(wk, lv);
    weeks[wk] = Object.assign({ k, lv, traits }, bossFight(k, list, lv, traits, first), { list });
    if (weeks[wk].win) wins++;
    for (const [, , ok, g] of list) { const s = st[g.t] || (st[g.t] = { ac: 0, n: 0 }); s.n++; if (ok) s.ac++; }
  }
  bossCache = { key, weeks, st, last: [...byWk.keys()].sort().pop() || "" };
  return bossCache;
}
// その週のボス(定理の鍵).週の途中で解いてもボスは変わらない
function bossOf(wk = weekKey()) {
  const c = bossAll();
  if (c.weeks[wk]) return c.weeks[wk].k;
  // 解答のない週:それより前の解答だけで選ぶ
  if (!c.last || wk > c.last) return bossPick(c.st, wk);
  const t0 = wkStartT(wk), st = {};
  for (const [id, t, ok] of S.att) { if (t >= t0) continue; const g = GRAM_BY.get(id); if (!g) continue; const s = st[g.t] || (st[g.t] = { ac: 0, n: 0 }); s.n++; if (ok) s.ac++; }
  return bossPick(st, wk);
}
// その週のレベル(それより前に勝った回数 + 1)
function bossLv(wk) {
  const ws = bossAll().weeks;
  return Math.min(BOSS_LV_MAX, Object.keys(ws).filter(w => w < wk && ws[w].win).length + 1);
}
// 戦いの様子(その週の att から)
function bossState(wk = weekKey()) {
  const w = bossAll().weeks[wk], k = w ? w.k : bossOf(wk), lv = w ? w.lv : bossLv(wk), traits = w ? w.traits : bossTraits(wk, lv);
  const f = w || { hp: bossMax(lv), max: bossMax(lv), win: null, hits: 0, heals: 0, last: null };
  const h = [...k].reduce((a, c) => a + c.charCodeAt(0), 0) + [...wk].reduce((a, c) => a + c.charCodeAt(0), 0);
  return { k, wk, lv, traits, hp: f.hp, max: f.max, win: f.win, hits: f.hits, heals: f.heals, last: f.last, kind: BOSS_KINDS[h % BOSS_KINDS.length], left: GRAM.filter(q => q.t === k).length };
}
// これまでに勝った週
const bossWinList = () => Object.keys(bossAll().weeks).filter(wk => bossAll().weeks[wk].win).sort();
const bossWins = () => bossWinList().length;
// 勝った週ごとのチケット(Lv.5 以上は2枚)
const bossTickets = () => bossWinList().reduce((a, wk) => a + (bossAll().weeks[wk].lv >= 5 ? 2 : 1), 0);
const bossName = s => `${s.lv > 1 ? `Lv.${s.lv} ` : ""}「${THM[s.k].name}」の${s.kind.n}`;
// あと何回の AC で勝てるか(特性で変わるので目安)
const bossLeftN = s => Math.ceil(s.hp / BOSS_HIT);
const traitChip = t => `<span class="btrait ${t.weak ? "weak" : "bad"}" title="${esc(t.d)}">${t.e} ${esc(t.n)}</span>`;

// ボスの絵(体の色は種類で,HP が減ると傷がつく)
function bossSVG(s, cls = "") {
  const { c, d } = s.kind, max = s.max || BOSS_HP, hurt = s.hp < max / 2, down = s.hp === 0, lv = s.lv || 1;
  // レベルが上がると,オーラ(Lv.4〜)・角が大きく(Lv.6〜)・王冠(Lv.8〜)
  return `<svg class="bosssvg ${cls}${down ? " down" : ""}" viewBox="0 0 120 110" aria-hidden="true">
    ${lv >= 4 && !down ? `<path d="M60 4c30 2 56 30 54 70c-1 18-20 30-54 30S7 92 6 74C4 34 30 6 60 4z" fill="${c}" opacity=".18"/>` : ""}
    <ellipse cx="60" cy="102" rx="40" ry="6" fill="rgba(0,0,0,.18)"/>
    <path d="M18 92c-6-30 8-66 42-68c34 2 48 38 42 68c-2 8-12 10-20 6c-6 6-14 6-22 2c-8 4-16 4-22-2c-8 4-18 2-20-6z" fill="${c}" stroke="${d}" stroke-width="3"/>
    ${lv >= 6 ? `<path d="M36 30l-14-26l22 16M84 30l14-26l-22 16" fill="${d}"/>` : `<path d="M38 28l-8-16l16 10M82 28l8-16l-16 10" fill="${d}"/>`}
    ${lv >= 8 ? `<path d="M44 22l4-12l6 8l6-12l6 12l6-8l4 12z" fill="#F5C542" stroke="#B8860B" stroke-width="1.5" stroke-linejoin="round"/>` : ""}
    ${down ? `<path d="M40 50l12 10M52 50l-12 10M68 50l12 10M80 50l-12 10" stroke="#222" stroke-width="4" stroke-linecap="round"/>`
      : `<circle cx="46" cy="56" r="9" fill="#fff"/><circle cx="74" cy="56" r="9" fill="#fff"/><circle cx="48" cy="58" r="4.5" fill="#222"/><circle cx="72" cy="58" r="4.5" fill="#222"/><path d="M36 44l16 6M84 44l-16 6" stroke="${d}" stroke-width="4" stroke-linecap="round"/>`}
    <path d="M44 78q16 ${down ? -6 : 10} 32 0" stroke="#222" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    ${hurt ? `<path d="M26 70l10 4M90 74l8-6M60 34l4 8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>` : ""}
  </svg>`;
}
const bossBarHTML = s => `<span class="bosshp"><span class="pbar boss"><span style="width:${(100 * s.hp / (s.max || BOSS_HP)).toFixed(0)}%"></span></span><span class="small nw">HP ${s.hp}/${s.max || BOSS_HP}</span></span>`;
// ホームのバナー用の短い文
function bossLineText() {
  const s = bossState();
  return s.win ? "今週のボスを倒しました!" : `${bossName(s)} · HP ${s.hp}/${s.max}`;
}
// 練習で判定したあと(js/solve.js):ボスの定理の問題ならダメージを出す(特性・弱点で変わった分も)
function bossHitHTML(q, ok) {
  if (!q || !q.t) return "";
  const s = bossState();
  if (s.k !== q.t) return "";
  if (s.win && s.win < Date.now() - 2000) return `<p class="bosshit small">⚔️ 今週のボスはもう倒しました.</p>`;
  const l = s.last && s.last.id === q.id && !!s.last.ok === !!ok ? s.last : null;
  if (!l) return `<p class="bosshit small">⚔️ この問題は今日もう数えました(問題ごとに1日1回).残り HP ${s.hp}</p>`;
  const why = l.notes.length ? ` <span class="muted">(${l.notes.map(t => `${t.e}${esc(t.n)}`).join("・")})</span>` : "";
  const tk = s.lv >= 5 ? 2 : 1;
  return `<p class="bosshit small">${ok ? (l.v ? `⚔️ ボスに <b>${l.v}</b> ダメージ!` : `🛡️ ガードされた!ダメージ 0`) : `💦 ボスが ${l.v} 回復した…`}${why} ${s.win ? `<b>ボスを倒した!</b> ガチャチケットを${tk}枚もらいました.` : `残り HP ${s.hp}`}</p>`;
}

/* ---------------- 画面:ボス戦(view "boss") ---------------- */
function renderBoss() {
  const s = bossState(), wins = bossWins(), pet = petOn() ? currentPet() : null, next = BOSS_ITEMS.find(x => x.wins > wins);
  const seen = S.prefs.bossSeen && S.prefs.bossSeen.wk === s.wk ? S.prefs.bossSeen.hp : s.max;
  const hitNow = seen > s.hp; // 前に見たときより HP が減っていればダメージの動き
  S.prefs.bossSeen = { wk: s.wk, hp: s.hp }; save();
  const tk = s.lv >= 5 ? 2 : 1, nx = bossTraitN(Math.min(BOSS_LV_MAX, s.lv + 1));
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">今週のボス · あと ${weekLeft(Date.now())} 日 · 勝った回数 ${wins}</div><b class="dtitle">⚔️ ボス戦</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <section class="rsec bossstage${s.win ? " won" : ""}">
      <div class="bfield">
        ${pet ? `<div class="bpet">${petSVG(pet, { stage: petStage(), mood: s.win ? "happy" : "normal", wear: currentWear() })}</div>` : ""}
        <div class="bmon">${bossSVG(s, hitNow ? "hit" : "")}${hitNow ? `<span class="bdmg">-${seen - s.hp}</span>` : ""}</div>
      </div>
      <b class="bname">${esc(bossName(s))}</b>
      ${bossBarHTML(s)}
      ${s.traits.length ? `<div class="btraits">${s.traits.map(traitChip).join("")}</div>` : ""}
      <p class="small">${s.win ? `🎉 <b>勝ちました!</b> ガチャチケットを${tk}枚もらいました.来週はもっと強いボスが来ます.` : `この定理の問題を AC すると ${BOSS_HIT} ダメージ,WA だとボスが ${BOSS_HEAL} 回復します(問題ごとに1日1回.特性・弱点で変わります).あと約 ${bossLeftN(s)} 回の AC で勝てます.`}</p>
      ${s.win ? "" : `<div class="row"><button class="btn" id="boss-go">⚔️ たたかう(${THM_N} 問)</button><button class="btn ghost" data-go="defs">定理を読む</button></div>`}
    </section>
    ${s.traits.length ? `<section class="rsec"><h3>特性と弱点</h3><ul class="btlist">${s.traits.map(t => `<li>${traitChip(t)}<span class="small">${esc(t.d)}</span></li>`).join("")}</ul>
      <p class="small muted">赤い札はボスに有利な特性,緑の札はボスの弱点です.弱点をつくと早く倒せます.</p></section>` : ""}
    <section class="rsec"><h3>ボスのレベル</h3><p class="small">今週のボスは <b>Lv.${s.lv}</b>(HP ${s.max}${s.lv >= 5 ? " · 勝つとチケット2枚" : ""}).勝つたびに次の週のボスのレベルが1つ上がり(Lv.${BOSS_LV_MAX} まで),HP が 25 ずつ増えます.</p>
      ${s.lv < BOSS_LV_MAX ? `<p class="small muted">Lv.${s.lv + 1} のボス:HP ${bossMax(s.lv + 1)} · 特性 ${nx.bad} つ · 弱点 ${nx.weak} つ${s.lv + 1 >= 5 ? " · 勝つとチケット2枚" : ""}.</p>` : ""}</section>
    <section class="rsec"><h3>このボスの定理</h3><p><b>${esc(THM[s.k].name)}</b></p><p class="small muted">${esc(THM[s.k].s || "")}</p>
      <p class="small muted">今週は AC ${s.hits} 回 · WA ${s.heals} 回.ボスは週の初めに,それまでの正答率が一番低い定理から選びます(苦手がなければランダム).</p></section>
    <section class="rsec"><h3>勝った回数のごほうび</h3><ul class="bossrw">${BOSS_ITEMS.map(x => `<li class="${wins >= x.wins ? "got" : ""}"><span class="pre">${x.e}</span><span><b>${esc(x.name)}</b><span class="small muted">${x.wins} 回勝つ · ステッカー</span></span>${wins >= x.wins ? `<span class="tag on">もらった</span>` : ""}</li>`).join("")}</ul>
      ${next ? `<p class="small muted">次のごほうびまで,あと ${next.wins - wins} 回.勝つたびにガチャチケット(Lv.5 からは2枚).</p>` : ""}</section>`;
  const b = $("#boss-go"); if (b) b.onclick = () => startTheorem(s.k, "boss");
  bindGo();
}
