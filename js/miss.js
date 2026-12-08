"use strict";
/* 英語ジャッジ:選んだ誤答の傾向(WA のときに選んだ選択肢から,間違いの型を自動で分ける)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 記録は S.miss { 問題 id: { k: MISS の鍵, t } }(最後に WA したときの型.同期する).
 *   単語:選んだ語が正解とどういう関係か(取り違えやすい語の組 CONFUSE・同じ語根・つづりの近い語・品詞の違う語・それ以外).
 *   文法:選んだ選択肢と正解の文字の形から推定する(同じ語の別の形なら「語形」か「時制・態・動詞の形」,接続詞・前置詞どうし,代名詞・関係詞どうし,それ以外は「語の選び違い」).
 *   「わからない」・未解答・長文・語法・つづり入力は分けない(選んだ物がないか,型を決められないため).
 * 苦手をなくすの「傾向」のタブの「選んだ誤答の傾向」(missMapHTML)で数え,型ごとに解き直せる(startMiss). */
const MISS = {
  conf: "取り違えやすい語",
  root: "同じ語根の語(接辞の見分け)",
  spell: "つづりの似た語",
  pos: "品詞の違う語",
  mean: "意味の近い語",
  form: "語形(品詞)の取り違え",
  verb: "時制・態・動詞の形",
  conn: "接続詞・前置詞の選び違い",
  pron: "代名詞・関係詞の選び違い",
  vocab: "語の意味の選び違い"
};
const MISS_DOM = { word: ["conf", "root", "spell", "pos", "mean"], grammar: ["form", "verb", "conn", "pron", "vocab"] };
const MISS_TIP = {
  conf: "似た語の組は,解説の「取り違えやすい語」を並べて見比べましょう.",
  root: "同じ語根の語は,接辞(前に付く部品・後ろに付く部品)の意味で見分けます.",
  spell: "つづりの近い語は,つづり入力で書き分けると覚えやすくなります.",
  pos: "品詞が違う語を選んでいます.例文の空所の前後から,入る品詞を先に決めましょう.",
  form: "空所の前後(冠詞・前置詞・be 動詞など)から,入る品詞を先に決めましょう.",
  verb: "主語と時を表す語(yesterday・since・by the time など)から,時制と能動・受動を決めましょう.",
  conn: "後ろが文(主語 + 動詞)なら接続詞,名詞のまとまりなら前置詞です.意味の向き(逆接・理由)も確かめましょう.",
  pron: "何を指すか・節の中で主語か目的語かで,代名詞・関係詞を決めます."
};
const MS_AUX = new Set("will would shall should can could may might must have has had having be been being is are was were am do does did to not".split(" "));
const MS_CONN = new Set("although though because since while whereas unless if whether once until till as so but and or yet nor however therefore moreover nevertheless nonetheless otherwise despite instead meanwhile furthermore consequently thus hence even spite due owing according regardless rather order case addition prior provided providing given except besides before after ahead only that like unlike".split(" "));
const MS_PREP = new Set("in on at by for with from to of about into onto over under between among through throughout during within without against toward towards across along around behind beyond near upon via per than beside above below past out off up down away".split(" "));
const MS_PRON = new Set("who whom whose which that what whoever whomever whatever whichever where when why how he him his she her hers it its they them their theirs themselves himself herself itself we us our ours ourselves you your yours yourself yourselves i me my mine myself one ones another other others each either neither this these those such else some any all both".split(" "));
const MS_CMP = /(er|est)$/, MS_SUF = /(ly|tion|sion|ment|ness|ity|ive|ous|able|ible|ance|ence|ancy|ency|ant|ent|ful|al|ic|ist|ism|ure|ery|ory|ize|ise|ify)$/;
const msToks = s => String(s).toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean);
const msPre = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
const msSame = (a, b) => a !== b && msPre(a, b) >= Math.min(4, a.length, b.length);
// 文法:正解 a と選んだ b(選択肢の文字列)から型を推定する
function missGram(a, b) {
  const ta = msToks(a), tb = msToks(b);
  if (!ta.length || !tb.length) return "vocab";
  const ca = ta.filter(w => !MS_AUX.has(w)), cb = tb.filter(w => !MS_AUX.has(w));
  const la = ca[ca.length - 1], lb = cb[cb.length - 1];
  // 同じ語の別の形(decide / decision,complete / completed / has been completed)
  if (la && lb && (la === lb || msSame(la, lb))) {
    const xa = ta.filter(w => MS_AUX.has(w)).join(" "), xb = tb.filter(w => MS_AUX.has(w)).join(" ");
    if (xa !== xb) return "verb";
    if (MS_SUF.test(la) || MS_SUF.test(lb)) return "form";
    // 比較の形(light / lighter / lightest).offer / offered のような動詞の形は除く
    return (MS_CMP.test(la) || MS_CMP.test(lb)) && !/(ed|ing)$/.test(la + " " + lb) && !/(ed|ing) /.test(la + " " + lb) ? "form" : "verb";
  }
  if (!ca.length || !cb.length) return ta.length + tb.length <= 4 ? "verb" : "vocab"; // 助動詞・be 動詞どうし(is / are,does / doing)
  const conn = ts => ts.length <= 4 && ts.some(w => MS_CONN.has(w) || MS_PREP.has(w)) && ts.every(w => MS_CONN.has(w) || MS_PREP.has(w) || MS_AUX.has(w) || w.length <= 3);
  if (ta.every(w => MS_PRON.has(w)) && tb.every(w => MS_PRON.has(w))) return "pron";
  if (conn(ta) && conn(tb)) return "conn";
  return "vocab";
}
// 単語:正解の語 q と選んだ語 w
function missWord(q, w) {
  if (!w || w.id === q.id) return null;
  if (confusables(q).includes(w)) return "conf";
  const r = rootOf(q);
  if (r && rootOf(w) === r) return "root";
  if (spellSim(q, w) > 0.42) return "spell";
  if (posOf(w) !== posOf(q)) return "pos";
  return "mean";
}
// dom と問題,選んだ答え s(answerOf と同じ形.単語は選んだ単語の id,文法は元の並びの添字)から型
function missKind(dom, q, s) {
  if (s == null || s === -1) return null;
  if (dom === "word") return missWord(q, WORD_BY.get(s));
  if (dom === "grammar") return q.c && q.c[s] != null && s !== q.a ? missGram(q.c[q.a], q.c[s]) : null;
  return null;
}
// WA を記録したときに呼ぶ(練習・本番).型が決まれば残して,その型を返す
function noteMiss(dom, q, s, t = Date.now()) {
  const k = missKind(dom, q, s);
  if (!k) return null;
  const old = (S.miss || {})[q.id];
  S.miss = Object.assign({}, S.miss, { [q.id]: { k, t: Math.max(t, ((old && old.t) || 0) + 1) } });
  return k;
}
// 型ごとの問題 id(新しい順)
const missIds = k => Object.entries(S.miss || {}).filter(([id, v]) => v && v.k === k && Q_BY.has(id)).sort((a, b) => b[1].t - a[1].t).map(([id]) => id);
// 練習の判定の下:「間違いの型:品詞の違う語(これまで 4 問)」
function missNoteHTML(k) {
  if (!k || !MISS[k]) return "";
  const n = missIds(k).length;
  return `<p class="small missnote">間違いの型:<b>${MISS[k]}</b>${n > 1 ? `(これまで ${n} 問)` : ""}${MISS_TIP[k] ? ` <span class="muted">${MISS_TIP[k]}</span>` : ""} <button class="linkbtn" data-go="trend" data-jump="missmap">傾向を見る</button></p>`;
}
// 弱点の地図の「選んだ誤答の傾向」
function missMapHTML() {
  const block = dom => {
    const rows = MISS_DOM[dom].map(k => { const ids = missIds(k); return { k, n: ids.length, wa: ids.filter(id => statusOf(id) !== "AC").length }; }).filter(x => x.n);
    if (!rows.length) return "";
    const all = rows.reduce((a, x) => a + x.n, 0), max = Math.max(1, ...rows.map(x => x.n)), top = rows.slice().sort((a, b) => b.n - a.n)[0];
    return `<h3>${dom === "word" ? "単語" : "文法"}<span class="small muted">(${all} 問)</span></h3>
      <div class="whyrows">${rows.sort((a, b) => b.n - a.n).map(x => `<div class="whyrow"><span class="wyl">${MISS[x.k]}</span><span class="wyb"><span style="width:${(100 * x.n / max).toFixed(0)}%"></span></span><span class="small nw">${x.n} 問${x.wa ? ` · 未 AC ${x.wa}` : ""}</span><button class="btn ghost sm" data-missgo="${x.k}">解き直す</button></div>`).join("")}</div>
      ${all >= 3 && MISS_TIP[top.k] ? `<p class="small muted">一番多いのは「${MISS[top.k]}」です.${MISS_TIP[top.k]}</p>` : ""}`;
  };
  const body = block("word") + block("grammar");
  return `<section class="rsec" id="missmap"><h2>選んだ誤答の傾向</h2>
    ${body ? `<p class="small muted">WA のときに選んだ選択肢から,間違いの型を自動で分けています(問題ごとに最後の WA.文法は文字の形からの推定なので目安です).</p>${body}`
    : `<p class="small muted">単語・文法で WA になると,選んだ選択肢から間違いの型(品詞の取り違え・つづりの似た語・時制など)を自動で分けて,ここに集計します.</p>`}
  </section>`;
}
function startMiss(k, from = "trend") {
  const ids = missIds(k).map((id, i) => ({ id, i, ac: statusOf(id) === "AC" })).sort((a, b) => a.ac - b.ac || a.i - b.i).slice(0, TK_WHY).map(x => x.id);
  const us = ids.map(unitOfId).filter(Boolean);
  if (!us.length) { toast("当てはまる問題はありません."); return; }
  startQueue(us, us[0].dom, us[0].id, `誤答の傾向:${MISS[k]}(${us.length} 問)`, from);
}
