"use strict";
/* レート計算(AtCoder のアルゴリズムに準拠)
 *
 * 1. 問題の難易度 d:「レート d の人が 50% の確率で正解する」難しさ.
 *    レート X の人が難易度 d の問題に正解する確率は p(X, d) = 1 / (1 + 10^((d - X) / 400)).
 * 2. パフォーマンス:本番1回の出来.Σ p(X, d_i) = 正解数 となる X.
 *    全問正解・全問不正解では X が発散するので,正解数を [0.5, n - 0.5] に丸める.
 * 3. レート:過去のパフォーマンスを新しいものほど重く(0.9^i)平均し,参加回数が少ないうちは下げる補正をかける.
 *    回数を重ねると補正が消えて,レートはパフォーマンスの平均に近づく(AtCoder と同じ).
 * 4. 400 未満は 400 / e^((400 - R) / 400) で正の値に写す(AtCoder と同じ).
 */
(function (root) {
  const p = (X, d) => 1 / (1 + Math.pow(10, (d - X) / 400));
  const lowMap = r => (r >= 400 ? r : 400 / Math.exp((400 - r) / 400));

  // items: [{ d, ok }]  →  生のパフォーマンス(写像前)
  function rawPerformance(items) {
    const n = items.length;
    if (!n) return null;
    const score = Math.min(Math.max(items.filter(x => x.ok).length, 0.5), n - 0.5);
    if (n === 1) return items[0].d;
    let lo = -2000, hi = 5000;
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      const e = items.reduce((a, x) => a + p(mid, x.d), 0);
      if (e < score) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  function performance(items) {
    const r = rawPerformance(items);
    return r == null ? null : Math.round(lowMap(r));
  }

  // 参加回数による補正 f(n).f(1) = 1200,n → ∞ で 0.
  const F = n => { let a = 0, b = 0; for (let i = 1; i <= n; i++) { a += Math.pow(0.81, i); b += Math.pow(0.9, i); } return Math.sqrt(a) / b; };
  const F_INF = Math.sqrt(0.81 / 0.19) / 9;
  const correction = n => (F(n) - F_INF) / (F(1) - F_INF) * 1200;

  // perfs: 古い順のパフォーマンス列
  function aperf(perfs) { // 補正なしの重み付き平均(出題の難易度合わせに使う)
    let num = 0, den = 0;
    perfs.slice().reverse().forEach((x, i) => { const w = Math.pow(0.9, i + 1); num += Math.pow(2, x / 800) * w; den += w; });
    return den ? 800 * Math.log2(num / den) : null;
  }
  function rating(perfs) {
    if (!perfs.length) return null;
    return Math.round(lowMap(aperf(perfs) - correction(perfs.length)));
  }

  const TIERS = [
    { min: 0, color: "--r-gray", name: "灰", title: "入門" },
    { min: 400, color: "--r-brown", name: "茶", title: "初級" },
    { min: 800, color: "--r-green", name: "緑", title: "中級" },
    { min: 1200, color: "--r-cyan", name: "水", title: "上級" },
    { min: 1600, color: "--r-blue", name: "青", title: "熟練" },
    { min: 2000, color: "--r-yellow", name: "黄", title: "達人" },
    { min: 2400, color: "--r-orange", name: "橙", title: "名人" },
    { min: 2800, color: "--r-red", name: "赤", title: "伝説" }
  ];
  const tierOf = r => { let t = TIERS[0]; for (const x of TIERS) if (r >= x.min) t = x; return t; };

  /* 推定 TOEIC スコア(モデル.js/toeic.js から使う)
   *   1. TOEIC のリーディングの問題の難しさを,このアプリの難易度の物差しで正規分布 N(TQ_MU, TQ_SD) と置く
   *      (作った人の見積もり「TOEIC 550点の目安は難易度 800〜1000 帯」と,難易度 2400 以上は TOEIC の範囲を超える上級,に合わせた値).
   *   2. 実力 X の人の予想正答率 = その分布で p(X, d) を平均した値(tqAcc).
   *      Part 5(30問)は単語と文法の実力の平均,Part 6・7(16問・54問)は長文の実力(語彙も少し効く)で予想する.
   *   3. リーディングの正答率を点数に換算する(R_CONV.公式の換算表は公開されていないので,よく言われる目安).
   *   4. リスニングは測っていないので,リーディング + LR_GAP とする(日本の受験者の平均ではリスニングの方が高いと言われる).
   *      実際の点数(L と R)を記録すると,その人の差 gap とモデルのずれ shift で合わせ直す(js/toeic.js). */
  const TQ_MU = 820, TQ_SD = 550, LR_GAP = 55;
  const R_CONV = [[0, 5], [0.1, 10], [0.2, 45], [0.3, 90], [0.4, 150], [0.5, 215], [0.6, 280], [0.7, 340], [0.8, 395], [0.9, 450], [0.95, 475], [1, 495]];
  const TQ_Z = []; for (let z = -3; z <= 3.0001; z += 0.1) TQ_Z.push([z, Math.exp(-z * z / 2)]);
  const TQ_W = TQ_Z.reduce((a, x) => a + x[1], 0);
  const tqAcc = X => TQ_Z.reduce((a, [z, g]) => a + g * p(X, TQ_MU + TQ_SD * z), 0) / TQ_W;
  function rScore(acc) {
    for (let i = 1; i < R_CONV.length; i++) { const [a, s0] = R_CONV[i - 1], [b, s1] = R_CONV[i]; if (acc <= b) return s0 + (s1 - s0) * (acc - a) / (b - a); }
    return 495;
  }
  const r5 = v => Math.round(v / 5) * 5;
  // ab: 分野ごとの実力 { word, grammar, reading }(ないものは null).opt: { shift(実力に足すずれ), gap(L − R) }
  function toeicModel(ab, opt = {}) {
    const vals = ["word", "grammar", "reading"].map(k => ab[k]).filter(v => v != null);
    if (!vals.length) return null;
    const mean = vals.reduce((a, v) => a + v, 0) / vals.length, g = k => (ab[k] != null ? ab[k] : mean) + (opt.shift || 0);
    const a5 = tqAcc((g("word") + g("grammar")) / 2), a67 = tqAcc(0.8 * g("reading") + 0.2 * g("word"));
    const acc = (30 * a5 + 70 * a67) / 100;
    const R = Math.max(5, Math.min(495, r5(rScore(acc))));
    const L = Math.max(5, Math.min(495, r5(R + (opt.gap != null ? opt.gap : LR_GAP))));
    return { a5, a67, acc, R, L, total: R + L };
  }
  // 全分野が X の人の合計点(本番のパフォーマンスの換算など)
  const toeic = (X, opt) => toeicModel({ word: X, grammar: X, reading: X }, opt).total;
  // 合計点 → その点数に当たる実力(全分野が同じとして.目標の線など)
  function toeicInv(score, opt) {
    let lo = -1000, hi = 4000;
    for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (toeic(m, opt) < score) lo = m; else hi = m; }
    return Math.round((lo + hi) / 2);
  }

  const api = { p, performance, rawPerformance, correction, aperf, rating, TIERS, tierOf, toeic, toeicModel, toeicInv, tqAcc, rScore, LR_GAP };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Rating = api;
})(typeof window !== "undefined" ? window : this);
