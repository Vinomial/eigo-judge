"use strict";
/* 英語ジャッジ:推定 TOEIC スコア(モデルは js/rating.js の toeicModel)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 分野ごとの実力(単語・文法・長文)を,本番のパフォーマンス(補正なしの平均 aperf)と,練習の最初の解答(新しい TQ_BLOCK 件.作った人の難易度 d0 で測る)から出し,
 *   TOEIC の Part 5 と Part 6・7 の予想正答率 → リーディングの点数 → リスニング(測っていない)を足した合計点にする.
 *   表示のレートは参加回数が少ないうちは低め(補正)だが,こちらは補正のない実力から出すので,レートの色と点数がずれて見えることがある(画面に書く).
 * 実際の点数 S.scores { t, score, l?, r? }:
 *   r(リーディング)があれば,その日の実力でモデルの R が r になるずれ shift を求め,新しい記録ほど重く平均する(±TQ_SHIFT_MAX まで).
 *   合計だけなら合計で合わせる.l と r の両方があれば,その人のリスニングとリーディングの差 gap を使う.
 * TOEIC では一般的でない問題(tag)は数えない. */
const TQ_BLOCK = 60, TQ_MIN = 30, TQ_SHIFT_MAX = 500;
const TQ_DOMS = ["word", "grammar", "reading"];
const tqOK = (dom, q) => (dom === "reading" ? toeicOK(Q_PASSAGE.get(q.id)) : toeicOK(q));
// 分野ごとの実力(until の時点まで).src は何から出したか
function tqAbilities(until = Infinity) {
  const first = new Map();
  for (const [id, t, ok] of S.att) if (t <= until && !first.has(id) && Q_BY.has(id)) first.set(id, { t, ok, ...Q_BY.get(id) });
  const out = {}, src = {};
  let n = 0;
  for (const dom of TQ_DOMS) {
    const ps = S.contests.filter(c => c.t <= until && c.perf && c.perf[dom] != null).map(c => c.perf[dom]);
    const xs = [...first.values()].filter(x => x.dom === dom && tqOK(dom, x.q)).sort((a, b) => a.t - b.t);
    const c = ps.length ? Rating.aperf(ps) : null;
    const pr = xs.length >= TQ_MIN ? Rating.rawPerformance(xs.slice(-TQ_BLOCK).map(x => ({ d: x.q.d0, ok: x.ok }))) : null;
    // 本番が多いほど本番を重く(1回なら 0.4,3回以上で 0.7)
    const wc = Math.min(0.7, 0.25 + 0.15 * ps.length);
    out[dom] = c != null && pr != null ? wc * c + (1 - wc) * pr : c != null ? c : pr;
    src[dom] = { contest: ps.length, practice: Math.min(xs.length, TQ_BLOCK), c, pr };
    n += ps.length + (pr != null ? 1 : 0);
  }
  return { ab: out, src, n };
}
// 実際の点数から合わせ直す値(until の時点までの記録.その時点の実力で比べる)
let TQ_CAL = { k: "", v: null };
function tqCalib(until = Infinity) {
  const list = (S.scores || []).filter(x => x.t <= until).sort((a, b) => b.t - a.t);
  const k = until + ":" + S.att.length + ":" + S.contests.length + ":" + list.map(x => `${x.t}/${x.score}/${x.l}/${x.r}`).join(",");
  if (TQ_CAL.k === k) return TQ_CAL.v;
  let gn = 0, gd = 0, sn = 0, sd = 0;
  list.forEach((x, i) => {
    const w = Math.pow(0.7, i);
    if (x.l != null && x.r != null) { gn += (x.l - x.r) * w; gd += w; }
  });
  const gap = gd ? Math.max(-150, Math.min(250, gn / gd)) : Rating.LR_GAP;
  list.forEach((x, i) => {
    const a = tqAbilities(x.t + DAY); if (!Object.values(a.ab).some(v => v != null)) return;
    const w = Math.pow(0.7, i);
    // R が分かればリーディングで,なければ合計で合わせる(合計のときは,その人の差 gap を使って R に直す)
    const target = x.r != null ? x.r : (x.score - gap) / 2;
    let lo = -TQ_SHIFT_MAX, hi = TQ_SHIFT_MAX;
    for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2; if (Rating.toeicModel(a.ab, { shift: m, gap }).R < target) lo = m; else hi = m; }
    sn += (lo + hi) / 2 * w; sd += w;
  });
  const v = { shift: sd ? Math.round(sn / sd) : 0, gap: Math.round(gap), n: list.length, lr: gd > 0 };
  TQ_CAL = { k, v };
  return v;
}
// 推定 TOEIC スコア(until の時点.実際の点数で合わせ直す).{ score, lo, hi, R, L, a5, a67, raw(合わせる前), cal, src }
function toeicAt(until = Infinity, useCal = true) {
  const a = tqAbilities(until);
  const cal = useCal ? tqCalib(until) : { shift: 0, gap: Rating.LR_GAP, n: 0 };
  const m = Rating.toeicModel(a.ab, cal), m0 = Rating.toeicModel(a.ab);
  if (!m) return null;
  const w = Math.round((40 + 160 / Math.sqrt(1 + a.n)) * (cal.n ? 0.7 : 1) / 5) * 5; // 材料が少ないうちは幅を広く
  const cl = v => Math.max(10, Math.min(990, v));
  return { score: m.total, lo: cl(m.total - w), hi: cl(m.total + w), R: m.R, L: m.L, a5: m.a5, a67: m.a67, raw: m0.total, cal, src: a.src, ab: a.ab };
}
const toeicEst = () => toeicAt();
// 本番1回のパフォーマンスを合計点に換算(全分野がその実力として.実際の点数での合わせ直しも入れる)
const toeicOfPerf = perf => Math.max(10, Math.min(990, Rating.toeic(perf, tqCalib())));
// 目標の点数に当たる実力(レートの推移のグラフの線)
const toeicGoalRate = () => Rating.toeicInv(toeicGoal(), tqCalib());
