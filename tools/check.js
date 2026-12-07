// 問題データの検査.使い方: node tools/check.js
// 問題を追加・修正したら実行し,エラーが 0 件であることを確かめる.
//   node tools/check.js --vocab   長文に出てくるのに単語データにない語を一覧する
//   node tools/check.js --text ファイル   任意の英文に出てくるのに単語データにない語を,回数の多い順に出す
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["words.js", "vocab.js", "grammar.js", "reading.js", "usage.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8"), ctx, { filename: f });
}
const { AFFIX, ROOT, WORDS, THM, GRAM, READING, IRREG, CONFUSE, USAGE, THM_PRE } = ctx.window;

const errors = [];
const err = (id, msg) => errors.push(`${id}: ${msg}`);
// 語法の問題(data/usage.js):種類と答え,正しい文に見出しの語が入っているか,誤りの文があるか,id が重ならないか
{
  const ids = new Set(), ANS = { v: ["t", "i", "b"], n: ["c", "u", "b"], f: ["to", "ing", "b"] };
  const PREPS = ["on", "in", "at", "for", "of", "to", "with", "about", "from", "by", "into", "over", "under", "against", "between", "among", "through", "toward", "behind", "beyond", "during", "within", "without", "across", "after", "before"];
  for (const x of USAGE || []) {
    const id = `us_${x.k}_${String(x.w).toLowerCase().replace(/[^a-z]+/g, "_")}`;
    if (ids.has(id)) err(id, "語法の問題が重なっている"); ids.add(id);
    if (x.k === "p") {
      // 前置詞:答えは前置詞.誤答の候補(alt か既定の一覧)に答えを除いて3つ以上ある.正しい文に「見出し + 前置詞」が入っている
      if (!PREPS.includes(x.a)) err(id, "前置詞の答え a が前置詞の一覧にない");
      if (x.alt && (x.alt.length < 3 || x.alt.includes(x.a) || x.alt.some(y => !PREPS.includes(y)))) err(id, "alt は答えを含まない前置詞3つ以上");
      if (x.ok && !new RegExp("\\b" + x.a + "\\b", "i").test(x.ok)) err(id, "正しい文に答えの前置詞が入っていない");
    } else if (!ANS[x.k] || !ANS[x.k].includes(x.a)) err(id, "種類 k か答え a が正しくない");
    if (!x.m || !x.ok || !x.n) err(id, "意味 m・正しい文 ok・覚え方 n のどれかがない");
    if (x.a !== "b" && !x.ng) err(id, "誤りの文 ng がない(両方で使う語以外は必要)");
    if (x.ok && !new RegExp("\\b" + x.w.split(" ").pop().slice(0, -1), "i").test(x.ok)) err(id, "正しい文に見出しの語が入っていない");
    if (x.ng && x.ng === x.ok) err(id, "正しい文と誤りの文が同じ");
  }
}
// js/ のファイルは同じ大域の名前を共有するので,一番外側の宣言の名前が重なると読み込みで止まる(groupOf を2つの場所で宣言したことがある)
{
  const seen = new Map();
  for (const f of fs.readdirSync(path.join(__dirname, "..", "js")).filter(f => f.endsWith(".js"))) {
    const src = fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
    for (const m of src.matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      if (seen.has(m[1])) err("js/" + f, `一番外側の名前 ${m[1]} が js/${seen.get(m[1])} と重なっている`);
      else seen.set(m[1], f);
    }
  }
}
const dRange = (id, d) => { if (!(typeof d === "number" && d >= 100 && d <= 3200)) err(id, `難易度 d が不正 (${d})`); };
const ids = new Set();
const uniqueId = (id, re) => {
  if (!re.test(id)) err(id, `id の形式が不正 (${re})`);
  if (ids.has(id)) err(id, "id が重複");
  ids.add(id);
};
const choices4 = (id, c, a) => {
  if (!Array.isArray(c) || c.length !== 4) err(id, "選択肢は4つにする");
  else if (new Set(c).size !== 4) err(id, "選択肢が重複");
  if (!(Number.isInteger(a) && a >= 0 && a < (c || []).length)) err(id, `正解の添字 a が範囲外 (${a})`);
};
// 誤答の選択肢ごとの説明 x(省略可).選択肢と同じ並びで4つ.正解の位置は空にする
const checkX = (id, q) => {
  if (q.x == null) return;
  if (!Array.isArray(q.x) || q.x.length !== 4) return err(id, "x は選択肢と同じ4つにする");
  q.x.forEach((t, i) => { if (i !== q.a && !t) err(id, `x[${i}] (誤答の説明) がない`); });
};
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 単語(words.js: 語根から導く単語 w1…,vocab.js: 語根のない単語 v_…)
const meanings = new Map(), spellings = new Map();
for (const w of WORDS) {
  const plain = !w.p.length;
  uniqueId(w.id, plain ? /^v_[a-z_]+$/ : /^w\d+$/);
  dRange(w.id, w.d);
  for (const k of plain ? ["w", "m", "ex", "ja", "pos"] : ["w", "m", "n", "ex", "ja"]) if (!w[k]) err(w.id, `${k} がない`);
  if (plain) {
    if (!"vnadpx".includes(w.pos)) err(w.id, `品詞 pos が不正 (${w.pos})`);
  } else {
    if (w.p.map(p => p[0]).join("") !== w.w) err(w.id, `部品をつなげても ${w.w} にならない (${w.p.map(p => p[0]).join("+")})`);
    if (w.p.filter(p => p[1] === "r").length !== 1) err(w.id, "語根はちょうど1つにする");
    for (const p of w.p) {
      const key = p[2] || p[0];
      if (p[1] === "r" && !ROOT[key]) err(w.id, `語根 ${key} が ROOT にない`);
      else if (p[1] === "a" && !AFFIX[key]) err(w.id, `接辞 ${key} が AFFIX にない`);
      else if (p[1] !== "r" && p[1] !== "a") err(w.id, `部品の種類 ${p[1]} が不正`);
    }
  }
  if (spellings.has(w.w.toLowerCase())) err(w.id, `つづりが ${spellings.get(w.w.toLowerCase())} と同じ`);
  spellings.set(w.w.toLowerCase(), w.id);
  if (meanings.has(w.m)) err(w.id, `意味 m が ${meanings.get(w.m)} と同じ(判定できない)`);
  meanings.set(w.m, w.id);
  // 例文で太字になる語(js/solve.js と同じ規則)
  const m = (w.ex || "").match(new RegExp("\\b(" + reEsc(w.w.slice(0, -1)) + "\\w*)", "i"));
  if (!m) err(w.id, "例文に単語が含まれていない");
  else if (!m[1].toLowerCase().startsWith(w.w.slice(0, Math.min(w.w.length, 4)).toLowerCase())) err(w.id, `例文で太字になる語が違う (${m[1]})`);
}
const used = { r: new Set(), a: new Set() };
WORDS.forEach(w => w.p.forEach(p => used[p[1]] && used[p[1]].add(p[2] || p[0])));
Object.keys(ROOT).forEach(k => { if (!used.r.has(k)) err(`ROOT.${k}`, "どの単語にも使われていない"); });
Object.keys(AFFIX).forEach(k => { if (!used.a.has(k)) err(`AFFIX.${k}`, "どの単語にも使われていない"); });
// 取り違えやすい語の組:どの語も単語データにあること(ないと選択肢に並ばない)
const spelled = new Set(WORDS.map(w => w.w));
(CONFUSE || []).forEach(g => g.forEach(w => { if (!spelled.has(w)) err(`CONFUSE.${w}`, "単語データにない"); }));

// 文法
const stems = new Map();
for (const g of GRAM) {
  uniqueId(g.id, /^g\d+$/);
  dRange(g.id, g.d);
  if ((g.q.match(/____/g) || []).length !== 1) err(g.id, "空所 ____ はちょうど1つにする");
  if (!THM[g.t]) err(g.id, `定理 ${g.t} が THM にない`);
  choices4(g.id, g.c, g.a);
  if (!g.why || !g.ja) err(g.id, "why / ja がない");
  checkX(g.id, g);
  if (stems.has(g.q)) err(g.id, `問題文が ${stems.get(g.q)} と同じ`);
  stems.set(g.q, g.id);
}
Object.keys(THM).forEach(k => { if (!GRAM.some(g => g.t === k)) err(`THM.${k}`, "どの問題にも使われていない"); });
// 定理の木(THM_PRE):すべての定理に前提の一覧があり,ない定理を指さず,輪になっていない
Object.keys(THM).forEach(k => { if (!THM_PRE || !Array.isArray(THM_PRE[k])) err(`THM_PRE.${k}`, "定理の前提(THM_PRE)がない"); });
Object.entries(THM_PRE || {}).forEach(([k, ps]) => { if (!THM[k]) err(`THM_PRE.${k}`, "THM にない定理"); ps.forEach(x => { if (!THM[x]) err(`THM_PRE.${k}`, `前提 ${x} が THM にない`); }); });
{
  const st = {}, loop = k => { if (st[k] === 1) return true; if (st[k] === 2) return false; st[k] = 1; const r = (THM_PRE[k] || []).some(loop); st[k] = 2; return r; };
  Object.keys(THM_PRE || {}).forEach(k => { if (loop(k)) err(`THM_PRE.${k}`, "前提が輪になっている"); });
}

// 長文(本文 s の要素は文か,表・グラフ・文書の見出しのブロック)
for (const r of READING) {
  uniqueId(r.id, /^r\d+$/);
  if (!(r.target > 0)) err(r.id, "target がない");
  if (!r.ja) err(r.id, "ja がない");
  r.s.forEach((b, i) => {
    if (typeof b === "string") return;
    if (b.t === "table") {
      if (!Array.isArray(b.rows) || !b.rows.length) err(r.id, `s[${i}] 表に rows がない`);
      else if (new Set([...(b.head ? [b.head] : []), ...b.rows].map(x => x.length)).size !== 1) err(r.id, `s[${i}] 表の列数がそろっていない`);
    } else if (b.t === "bar") {
      if (!Array.isArray(b.items) || b.items.some(x => typeof x[1] !== "number")) err(r.id, `s[${i}] グラフの items が不正`);
    } else if (b.t === "doc") {
      if (!b.title) err(r.id, `s[${i}] 文書の見出しに title がない`);
    } else err(r.id, `s[${i}] ブロックの種類 ${b.t} が不正`);
  });
  if (r.part6) {
    const blanks = r.s.filter(b => typeof b === "string").join(" ").match(/\[\d\]/g) || [];
    if (r.qs.length !== 4) err(r.id, "Part 6 の設問は4問にする");
    if (blanks.join("") !== r.qs.map((_, k) => `[${k + 1}]`).join("")) err(r.id, `Part 6 の空所 [1]〜[${r.qs.length}] が本文に順に1つずつない (${blanks.join("")})`);
  } else if (r.qs.length !== 3 && !(r.qs.length === 5 && r.s.filter(b => b && b.t === "doc").length >= 2)) err(r.id, "設問は3問にする(3つの文書を読み比べる長文だけ5問まで)");
  r.qs.forEach((q, k) => {
    uniqueId(q.id, new RegExp(`^${r.id}q${k + 1}$`));
    dRange(q.id, q.d);
    choices4(q.id, q.c, q.a);
    // 選択肢の訳 cj(c と同じ並びの4つ)と設問の訳 qj.判定後に見せる.Part 6 は文を入れる空所だけ(語の形を選ぶ空所には要らない)
    const needJ = !r.part6 || q.c.every(c => c.split(" ").length >= 4);
    if (needJ && (!Array.isArray(q.cj) || q.cj.length !== 4 || q.cj.some(t => !t))) err(q.id, "選択肢の訳 cj(c と同じ並びの4つ)がない");
    if (q.cj && (!Array.isArray(q.cj) || q.cj.length !== 4)) err(q.id, "cj は選択肢と同じ4つにする");
    if (!r.part6 && !q.qj) err(q.id, "設問の訳 qj がない");
    if (!Array.isArray(q.ev) || !q.ev.length) err(q.id, "根拠 ev がない");
    else q.ev.forEach(e => {
      const [i, row] = Array.isArray(e) ? e : [e];
      const b = r.s[i];
      if (!Number.isInteger(i) || b == null) err(q.id, `根拠 ev の添字が不正 (${JSON.stringify(e)})`);
      else if (row != null && (typeof b === "string" || !(b.rows || b.items) || !(b.rows || b.items)[row])) err(q.id, `根拠 ev の行が不正 (${JSON.stringify(e)})`);
    });
    if (!q.why) err(q.id, "why がない");
    checkX(q.id, q);
  });
}

// 長文に出てくる語が単語データにあるか(参考.基本語と固有名詞は除く)
const basicFile = path.join(__dirname, "basic-words.txt");
const basic = new Set(fs.existsSync(basicFile) ? fs.readFileSync(basicFile, "utf8").split(/\s+/).filter(Boolean) : []);
const forms = new Set();
for (const w of WORDS) {
  const b = w.w.toLowerCase();
  (w.f || []).forEach(x => { forms.add(x); forms.add(x + "s"); });
  if (!/^[a-z-]+$/.test(b)) { b.split(/[^a-z]+/).forEach(x => forms.add(x)); continue; }
  [b, b + "s", b + "es", b + "d", b + "ed", b + "ing", b + "ly"].forEach(f => forms.add(f));
  if (b.endsWith("e")) forms.add(b.slice(0, -1) + "ing");
  if (/[^aeiou]y$/.test(b)) [b.slice(0, -1) + "ies", b.slice(0, -1) + "ied", b.slice(0, -1) + "ily"].forEach(f => forms.add(f));
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(b)) [b + b.slice(-1) + "ed", b + b.slice(-1) + "ing"].forEach(f => forms.add(f));
}
const baseOf = t => { // 基本語の変化形を元の形に戻す
  if (basic.has(t)) return t;
  for (const [re, to] of [[/ies$/, "y"], [/ied$/, "y"], [/ier$/, "y"], [/iest$/, "y"], [/ily$/, "y"], [/es$/, ""], [/s$/, ""], [/ed$/, ""], [/ed$/, "e"], [/d$/, ""], [/ing$/, ""], [/ing$/, "e"], [/er$/, ""], [/er$/, "e"], [/est$/, ""], [/est$/, "e"], [/ly$/, ""], [/(.)\1ed$/, "$1"], [/(.)\1ing$/, "$1"], [/(.)\1er$/, "$1"], [/(.)\1est$/, "$1"]]) {
    if (re.test(t) && basic.has(t.replace(re, to))) return t.replace(re, to);
  }
  return null;
};
const known = t => forms.has(t) || forms.has((IRREG || {})[t]) || baseOf(t) != null || basic.has((IRREG || {})[t]);
// --text ファイル:任意の英文(問題文・論文など)に出てくるのに単語データにない語を,出てきた回数の多い順に出して終わる(語を足す候補を探すため)
const ti = process.argv.indexOf("--text");
if (ti > 0) {
  const cnt = new Map(), txt = fs.readFileSync(process.argv[ti + 1], "utf8");
  for (const line of txt.split(/\n/)) {
    (line.match(/[A-Za-z]+(?:[-'’][A-Za-z]+)*/g) || []).forEach(tok => {
      tok = tok.replace(/n['’]t$/i, "").replace(/['’]\w+$/, "");
      if (/^[A-Z]/.test(tok) && tok.slice(1) !== tok.slice(1).toLowerCase()) return; // 全部大文字・途中に大文字の語(略語・名前)は除く
      const t = tok.toLowerCase();
      (t.includes("-") && !known(t) ? t.split("-") : [t]).forEach(x => { if (x.length >= 3 && !known(x)) cnt.set(x, (cnt.get(x) || 0) + 1); });
    });
  }
  console.log([...cnt].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w}(${n})`).join(" "));
  process.exit(0);
}
const missing = new Map();
for (const r of READING) {
  const texts = [];
  r.s.forEach(b => { if (typeof b === "string") texts.push(b); else if (b.t !== "doc") texts.push(...[b.cap || "", ...(b.head || []), ...(b.rows || b.items || []).flat()].map(String)); });
  r.qs.forEach(q => texts.push(q.q, ...q.c));
  for (const text of texts) {
    // 文頭以外で大文字から始まる語は固有名詞とみなす.文頭の語は小文字にして調べる
    const toks = text.match(/[A-Za-z]+(?:[-'’][A-Za-z]+)*/g) || [];
    toks.forEach((tok, i) => {
      tok = tok.replace(/n['’]t$/i, "").replace(/['’]\w+$/, ""); // don't → do,company's → company
      const cap = /^[A-Z]/.test(tok), t = tok.toLowerCase();
      if (t.length < 3 || (cap && i > 0) || /^[A-Z]+$/.test(tok)) return;
      const parts = t.includes("-") && !known(t) ? t.split("-") : [t];
      parts.forEach(x => { if (x.length >= 3 && !known(x)) missing.set(x, (missing.get(x) || new Set()).add(r.id)); });
    });
  }
}

// 集計(参考)
const pos = [0, 0, 0, 0];
GRAM.forEach(g => pos[g.a]++);
READING.forEach(r => r.qs.forEach(q => pos[q.a]++));
const bands = a => [0, 400, 800, 1200, 1600, 2000, 2400, 2800].map(m => a.filter(d => d >= m && (m === 2800 || d < m + 400)).length).join(" / ");
const perThm = Object.keys(THM).map(k => GRAM.filter(g => g.t === k).length);
// 1つの定理は10〜50問(定理ごとの練習は1回10問まで)
Object.keys(THM).forEach((k, i) => { if (perThm[i] < 10 || perThm[i] > 50) err(k, `定理の問題は10〜50問にする(今 ${perThm[i]} 問)`); });
const plainN = WORDS.filter(w => !w.p.length).length;

console.log(`単語 ${WORDS.length} 語(語根から導く ${WORDS.length - plainN},語根なし ${plainN}.語根 ${Object.keys(ROOT).length},接辞 ${Object.keys(AFFIX).length}) / 文法 ${GRAM.length} 問(定理 ${Object.keys(THM).length}) / 長文 ${READING.length} 題 ${READING.reduce((a, r) => a + r.qs.length, 0)} 問(図表つき ${READING.filter(r => r.s.some(b => typeof b !== "string" && b.t !== "doc")).length} 題)`);
console.log(`難易度の分布(灰 / 茶 / 緑 / 水 / 青 / 黄 / 橙 / 赤): 単語 ${bands(WORDS.map(w => w.d))} ・ 文法 ${bands(GRAM.map(g => g.d))} ・ 長文の設問 ${bands(READING.flatMap(r => r.qs.map(q => q.d)))}`);
console.log(`定理ごとの問題数: 最少 ${Math.min(...perThm)} / 最多 ${Math.max(...perThm)}`);
console.log(`誤答の説明つき: 文法 ${GRAM.filter(g => g.x).length} 問 / 長文 ${READING.flatMap(r => r.qs).filter(q => q.x).length} 問 / Part 6 ${READING.filter(r => r.part6).length} 題`);
console.log(`文法・長文の正解位置: A ${pos[0]} / B ${pos[1]} / C ${pos[2]} / D ${pos[3]}`);
console.log(`長文に出てくるが単語データにない語: ${missing.size} 語${missing.size && !process.argv.includes("--vocab") ? "(--vocab で一覧)" : ""}`);
if (process.argv.includes("--vocab")) console.log([...missing].sort().map(([w, s]) => `${w}(${[...s].join(",")})`).join(" "));
// index.html:js/ と data/ のファイルをすべて読み込んでいるか,?v= の番号がそろっているか
{
  const root = path.join(__dirname, ".."), html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const srcs = [...html.matchAll(/(?:src|href)="((?:js|data|css)\/[^"?]+)(?:\?v=(\d+))?"/g)];
  for (const dir of ["js", "data"]) for (const f of fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith(".js"))) {
    if (!srcs.some(m => m[1] === `${dir}/${f}`)) err("index.html", `${dir}/${f} を読み込んでいない`);
  }
  const vs = new Set(srcs.map(m => m[2]));
  if (vs.size !== 1 || vs.has(undefined)) err("index.html", `?v= の番号がそろっていない(${[...vs].join(", ")})`);
}

// 絵文字の画像(icons/emoji/)がそろっているか.新しい絵文字を使ったら node tools/emoji.js で写す
{ const miss = require("./emoji").missing(); if (miss.length) err("icons/emoji", `絵文字の画像が足りない:${miss.map(([, e]) => e).join(" ")}(node tools/emoji.js で写す)`); }

if (errors.length) { console.log(`\nエラー ${errors.length} 件`); errors.forEach(e => console.log("  " + e)); process.exit(1); }
console.log("エラーなし");
