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
 * ごほうび:勝つたびにガチャチケット1枚(ticketParts の「ボス戦」),勝った回数でボスの品(BOSS_ITEMS.品物の own が判断する.買えない). */

const BOSS_HP = 100, BOSS_HIT = 10, BOSS_HEAL = 5;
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
// その週の戦い(list はその週の文法の解答.時刻順)
function bossFight(k, list) {
  const seen = new Set();
  let hp = BOSS_HP, win = null, hits = 0, heals = 0;
  for (const [id, t, ok, g] of list) {
    if (g.t !== k || win) continue;
    const key = id + "|" + dateKey(t) + "|" + (ok ? 1 : 0); if (seen.has(key)) continue; seen.add(key);
    if (ok) { hp = Math.max(0, hp - BOSS_HIT); hits++; } else { hp = Math.min(BOSS_HP, hp + BOSS_HEAL); heals++; }
    if (hp === 0) win = t;
  }
  return { hp, win, hits, heals };
}
// 文法の解答を時刻順にたどり,週ごとのボスと戦いの様子を1回でまとめて出す(att が変わったときだけ数え直す)
let bossCache = { key: "", weeks: {}, st: {}, last: "" };
function bossAll() {
  const key = bossCacheKey();
  if (bossCache.key === key) return bossCache;
  const byWk = new Map();
  for (const a of S.att) { const g = GRAM_BY.get(a[0]); if (!g) continue; const wk = weekKey(a[1]); if (!byWk.has(wk)) byWk.set(wk, []); byWk.get(wk).push([a[0], a[1], a[2], g]); }
  const st = {}, weeks = {};
  for (const wk of [...byWk.keys()].sort()) {
    const list = byWk.get(wk).sort((a, b) => a[1] - b[1]), k = bossPick(st, wk);
    weeks[wk] = Object.assign({ k }, bossFight(k, list), { list });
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
// 戦いの様子(その週の att から)
function bossState(wk = weekKey()) {
  const w = bossAll().weeks[wk], k = w ? w.k : bossOf(wk), f = w || { hp: BOSS_HP, win: null, hits: 0, heals: 0 };
  const h = [...k].reduce((a, c) => a + c.charCodeAt(0), 0) + [...wk].reduce((a, c) => a + c.charCodeAt(0), 0);
  return { k, wk, hp: f.hp, win: f.win, hits: f.hits, heals: f.heals, kind: BOSS_KINDS[h % BOSS_KINDS.length], left: GRAM.filter(q => q.t === k).length };
}
// これまでに勝った週
const bossWinList = () => Object.keys(bossAll().weeks).filter(wk => bossAll().weeks[wk].win).sort();
const bossWins = () => bossWinList().length;
const bossName = s => `「${THM[s.k].name}」の${s.kind.n}`;

// ボスの絵(体の色は種類で,HP が減ると傷がつく)
function bossSVG(s, cls = "") {
  const { c, d } = s.kind, hurt = s.hp < BOSS_HP / 2, down = s.hp === 0;
  return `<svg class="bosssvg ${cls}${down ? " down" : ""}" viewBox="0 0 120 110" aria-hidden="true">
    <ellipse cx="60" cy="102" rx="40" ry="6" fill="rgba(0,0,0,.18)"/>
    <path d="M18 92c-6-30 8-66 42-68c34 2 48 38 42 68c-2 8-12 10-20 6c-6 6-14 6-22 2c-8 4-16 4-22-2c-8 4-18 2-20-6z" fill="${c}" stroke="${d}" stroke-width="3"/>
    <path d="M38 28l-8-16l16 10M82 28l8-16l-16 10" fill="${d}"/>
    ${down ? `<path d="M40 50l12 10M52 50l-12 10M68 50l12 10M80 50l-12 10" stroke="#222" stroke-width="4" stroke-linecap="round"/>`
      : `<circle cx="46" cy="56" r="9" fill="#fff"/><circle cx="74" cy="56" r="9" fill="#fff"/><circle cx="48" cy="58" r="4.5" fill="#222"/><circle cx="72" cy="58" r="4.5" fill="#222"/><path d="M36 44l16 6M84 44l-16 6" stroke="${d}" stroke-width="4" stroke-linecap="round"/>`}
    <path d="M44 78q16 ${down ? -6 : 10} 32 0" stroke="#222" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    ${hurt ? `<path d="M26 70l10 4M90 74l8-6M60 34l4 8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>` : ""}
  </svg>`;
}
const bossBarHTML = s => `<span class="bosshp"><span class="pbar boss"><span style="width:${(100 * s.hp / BOSS_HP).toFixed(0)}%"></span></span><span class="small nw">HP ${s.hp}/${BOSS_HP}</span></span>`;
// ホームのバナー用の短い文
function bossLineText() {
  const s = bossState();
  return s.win ? "今週のボスを倒しました!" : `${bossName(s)} · HP ${s.hp}/${BOSS_HP}`;
}
// 練習で判定したあと(js/solve.js):ボスの定理の問題ならダメージを出す
function bossHitHTML(q, ok) {
  if (!q || !q.t) return "";
  const s = bossState();
  if (s.k !== q.t) return "";
  if (s.win && s.win < Date.now() - 2000) return `<p class="bosshit small">⚔️ 今週のボスはもう倒しました.</p>`;
  return `<p class="bosshit small">${ok ? `⚔️ ボスに <b>${BOSS_HIT}</b> ダメージ!` : `💦 ボスが ${BOSS_HEAL} 回復した…`} ${s.win ? "<b>ボスを倒した!</b> ガチャチケットを1枚もらいました." : `残り HP ${s.hp}`}</p>`;
}

/* ---------------- 画面:ボス戦(view "boss") ---------------- */
function renderBoss() {
  const s = bossState(), wins = bossWins(), pet = petOn() ? currentPet() : null, next = BOSS_ITEMS.find(x => x.wins > wins);
  const seen = S.prefs.bossSeen && S.prefs.bossSeen.wk === s.wk ? S.prefs.bossSeen.hp : BOSS_HP;
  const hitNow = seen > s.hp; // 前に見たときより HP が減っていればダメージの動き
  S.prefs.bossSeen = { wk: s.wk, hp: s.hp }; save();
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">今週のボス · あと ${weekLeft(Date.now())} 日 · 勝った回数 ${wins}</div><b class="dtitle">⚔️ ボス戦</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <section class="rsec bossstage${s.win ? " won" : ""}">
      <div class="bfield">
        ${pet ? `<div class="bpet">${petSVG(pet, { stage: petStage(), mood: s.win ? "happy" : "normal", wear: currentWear() })}</div>` : ""}
        <div class="bmon">${bossSVG(s, hitNow ? "hit" : "")}${hitNow ? `<span class="bdmg">-${seen - s.hp}</span>` : ""}</div>
      </div>
      <b class="bname">${esc(bossName(s))}</b>
      ${bossBarHTML(s)}
      <p class="small">${s.win ? "🎉 <b>勝ちました!</b> ガチャチケットを1枚もらいました.来週は新しいボスが来ます." : `この定理の問題を AC すると ${BOSS_HIT} ダメージ,WA だとボスが ${BOSS_HEAL} 回復します(問題ごとに1日1回).あと ${Math.ceil(s.hp / BOSS_HIT)} 回の AC で勝てます.`}</p>
      ${s.win ? "" : `<div class="row"><button class="btn" id="boss-go">⚔️ たたかう(${THM_N} 問)</button><button class="btn ghost" data-go="defs">定理を読む</button></div>`}
    </section>
    <section class="rsec"><h3>このボスの定理</h3><p><b>${esc(THM[s.k].name)}</b></p><p class="small muted">${esc(THM[s.k].s || "")}</p>
      <p class="small muted">今週は AC ${s.hits} 回 · WA ${s.heals} 回.ボスは週の初めに,それまでの正答率が一番低い定理から選びます(苦手がなければランダム).</p></section>
    <section class="rsec"><h3>勝った回数のごほうび</h3><ul class="bossrw">${BOSS_ITEMS.map(x => `<li class="${wins >= x.wins ? "got" : ""}"><span class="pre">${x.e}</span><span><b>${esc(x.name)}</b><span class="small muted">${x.wins} 回勝つ · ステッカー</span></span>${wins >= x.wins ? `<span class="tag on">もらった</span>` : ""}</li>`).join("")}</ul>
      ${next ? `<p class="small muted">次のごほうびまで,あと ${next.wins - wins} 回.勝つたびにガチャチケット1枚.</p>` : ""}</section>`;
  const b = $("#boss-go"); if (b) b.onclick = () => startTheorem(s.k, "boss");
  bindGo();
}
