"use strict";
/* 英語ジャッジ:はじめてガイド(チュートリアルのミッション)で,ゲームの機能を1つずつ試しながら解放する
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 最初は学習の機能(問題・本番・記録・ミッション・相棒)だけ.TUTORIAL のミッションを順に達成すると,次の機能が解放され,
 *   次のミッションはその機能を1回試すもの(解く → ガチャを引く → イベントの問題を AC → ボスにダメージ → パスの EXP).
 *   達成は記録から決まる(保存しない).前のミッションを達成した時刻より後の行動だけを数える(先に解いていた分では進まない).
 *   ごほうび:ミッション1つでガチャチケット1枚(ticketParts の「はじめてガイド」.1つ目のチケットで2つ目のガチャを無料で引ける).
 *   たくさん解いている人(TUT_SKIP_N 問以上か TUT_SKIP_DAYS 日以上)は,ミッションに関係なく全部解放(前から使っている人が困らないように).
 *   まだの画面は go が止めて,今のミッションを知らせる.ランチャーは鍵の印,バナーとヘッダーのガチャは出さない.
 *   「すべて今すぐ表示する」で全部を出せる(S.prefs.unlockAll.端末ごと).
 *   解放したら1回だけ知らせる(checkBadges → unlockCheck.見た段階は S.prefs.unlSeen.起動したときに今の段階を見たことにする). */
const TUT_SKIP_N = 150, TUT_SKIP_DAYS = 5;
// at(t0, att):前のミッションを達成した時刻 t0 より後で,このミッションを達成した時刻(まだなら null).att は時刻順の AC の解答
// (前より後の行動だけを数えるので,解放したばかりの機能を実際に試さないと進まない)
const TUTORIAL = [
  { id: "t1", goal: "問題を3問解こう", hint: "「▶ 今日のおすすめ」から.1問ごとに AC / WA が分かります", go: "menu",
    at: () => { const a = S.att.map(x => x[1]).sort((x, y) => x - y); return a.length >= 3 ? a[2] : null; },
    views: ["gacha", "shop"], name: "ガチャ・ショップ", e: "🎰" },
  { id: "t2", goal: "ガチャを1回引こう", hint: "もらったガチャチケットで無料で引けます", go: "gacha",
    at: t0 => { const g = gachaPulls().find(x => x.t >= t0); return g ? g.t : null; },
    views: ["event", "evcal"], name: "イベント", e: "🎪" },
  { id: "t3", goal: "イベントの問題を1問 AC しよう", hint: "今週のイベントの分野の問題を AC するとポイントがたまります", go: "event",
    at: (t0, acs) => { const a = acs.find(([id, t]) => t > t0 && eventOf(weekKey(t)).match(id, { wasWA: !!(S.res[id] && S.res[id].wa) })); return a ? a[1] : null; },
    views: ["boss"], name: "ボス戦", e: "⚔️" },
  { id: "t4", goal: "ボスに1回ダメージを与えよう", hint: "ボスの定理の文法問題を AC します", go: "boss",
    at: (t0, acs) => { const a = acs.find(([id, t]) => { const g = t > t0 && GRAM_BY.get(id); return g && g.t === bossOf(weekKey(t)); }); return a ? a[1] : null; },
    views: ["pass", "zukan"], name: "月のパス・図鑑", e: "🎟️" },
  { id: "t5", goal: `月のパスの EXP を${PASS_NEED}ためよう`, hint: "AC するたびに EXP がたまります(初めての AC は2倍)", go: "pass",
    at: (t0, acs) => { const seen = new Set(); let exp = 0; for (const [id, t] of acs) { if (t <= t0) continue; const k = id + "|" + dateKey(t); if (!seen.has(k)) { seen.add(k); exp++; } if (exp >= PASS_NEED) return t; } return null; },
    views: ["rank"], name: "ランキング", e: "👑" }
];
// 達成したミッションの数(順番どおりに.前を達成した時刻より後の行動だけを数える)
let tutCache = { key: "", n: 0 };
function tutDone() {
  const key = S.att.length + ":" + (S.att.length ? S.att[S.att.length - 1][1] : 0) + ":" + Object.keys(S.uses || {}).length;
  if (tutCache.key === key) return tutCache.n;
  const acs = S.att.filter(x => x[2]).sort((a, b) => a[1] - b[1]);
  let n = 0, t0 = 0;
  for (const t of TUTORIAL) { const at = t.at(t0, acs); if (at == null) break; t0 = at; n++; }
  tutCache = { key, n };
  return n;
}
const tutSkip = () => S.att.length >= TUT_SKIP_N || streaks().total >= TUT_SKIP_DAYS;
// 解放した段階(0〜TUTORIAL.length)
const unlockLevel = () => (S.prefs.unlockAll || tutSkip() ? TUTORIAL.length : tutDone());
// その画面の鍵(解放済みなら null.鍵は,その画面を解放するミッション)
function lockOf(v) {
  const i = TUTORIAL.findIndex(t => t.views.includes(v));
  return i >= 0 && unlockLevel() <= i ? TUTORIAL[i] : null;
}
// ごほうび(ticketParts から)
const tutTickets = () => { const n = tutDone(); return { n, c: n }; };
function lockToast(t) {
  const cur = TUTORIAL[unlockLevel()];
  toast(`🔒 <b>${esc(t.name)}</b>はまだ解放されていません<br><span class="small">はじめてガイドのミッション「${esc(cur.goal)}」を進めると,順に解放されます</span>`);
}
// 新しく解放した段階を1回だけ知らせる
function unlockCheck() {
  const lv = unlockLevel(), seen = S.prefs.unlSeen;
  if (seen == null) { S.prefs.unlSeen = lv; return ""; }
  if (lv <= seen) return "";
  S.prefs.unlSeen = lv; save();
  const got = TUTORIAL.slice(seen, lv), next = TUTORIAL[lv];
  return `🔓 <b>${got.map(t => `${t.e} ${esc(t.name)}`).join(" · ")} を解放!</b>${lv <= tutDone() ? " 🎫 ガチャチケット +" + got.length : ""}<br><span class="small">${next ? `次のミッション:${esc(next.goal)}` : "はじめてガイドはこれで全部です"}</span>`;
}
// ホームの上のガイド(全部解放するまで):今のミッションだけを1つ出す(縦に長くしない).進み具合は点で
function unlockGuideHTML() {
  const lv = unlockLevel();
  if (lv >= TUTORIAL.length) return "";
  const cur = TUTORIAL[lv];
  return `<div class="hguide"><div class="hgtop"><b>🔰 はじめてガイド</b><span class="tutdots" aria-label="${lv} / ${TUTORIAL.length} 達成">${TUTORIAL.map((t, i) => `<i class="${i < lv ? "done" : i === lv ? "cur" : ""}"></i>`).join("")}</span><button class="linkbtn small" id="unl-all">すべて表示</button></div>
    <div class="hgrow"><div class="hgmain"><b>${lv + 1}. ${esc(cur.goal)}</b><span class="small muted">${esc(cur.hint)} · 達成で ${cur.e} ${esc(cur.name)}を解放 · 🎫 +1</span></div><button class="btn sm" data-go="${cur.go}">やってみる</button></div></div>`;
}
function bindUnlock() {
  const b = $("#unl-all");
  if (b) b.onclick = () => { if (!confirm("ガチャ・イベント・パスなど,ゲームの機能をすべて今すぐ表示しますか?")) return; S.prefs.unlockAll = 1; S.prefs.unlSeen = TUTORIAL.length; save(); render(); };
}
