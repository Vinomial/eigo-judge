"use strict";
/* 英語ジャッジ:いろいろな練習(画面 modes).今日の問題・早解き・語根の問題・つづり入力.どれも練習モードで,レートは動かない.
 *   - 今日の問題:日付から決まる5題(単語2・文法2・短い長文1).全員同じ問題になる.解き終えた日は S.daily に残る
 *   - 早解き:時間内に何点取れるか(AC で +1,WA で -1,「わからない」は0点).解答の履歴(att)には入れず,S.speed に残す
 *   - 語根の問題:語根・接辞の意味を問う(id は root_spect,affix_pre).練習モードの dom "root"(js/solve.js)
 *   - つづり入力:意味を見て英単語を打ち込む(id は sp_ + 単語の id).練習モードの dom "spell"
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const MODE_N = 20; // 語根・つづりの1回の問題数

/* ---------------- 今日の問題 ---------------- */
// 日付の文字列から決まる乱数(全員が同じ問題になるように)
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 難易度は作った人の見積もり(d0)で選ぶ(推定した難易度は人によって違うため)
// 選び方:問題ごとに「日付・枠・id」から決まる値を出し,いちばん小さい問題を選ぶ(rendezvous hashing).
// 一覧の何番目かで選ぶと,問題を足しただけでその日の5題が変わってしまう.この方法なら,足した問題がたまたま選ばれたときしか変わらない.
function dailySet(k = dateKey(Date.now())) {
  let slot = 0;
  const one = list => { const tag = `eigo-judge:${k}:${slot++}:`; let best = null, bv = 2; for (const q of list) { const v = seeded(tag + q.id)(); if (v < bv) { bv = v; best = q; } } return best; };
  const band = (list, lo, hi) => list.filter(q => q.d0 >= lo && q.d0 < hi);
  const short = READING.filter(p => toeicOK(p) && !p.part6 && p.qs.length === 3 && p.s.length <= 9 && avg(p.qs.map(q => q.d0)) < 1100);
  return [
    { dom: "word", id: one(band(WORDS.filter(toeicOK), 300, 800)).id }, { dom: "word", id: one(band(WORDS.filter(toeicOK), 800, 1400)).id },
    { dom: "grammar", id: one(band(GRAM, 300, 900)).id }, { dom: "grammar", id: one(band(GRAM, 900, 1500)).id },
    { dom: "reading", id: one(short.length ? short : READING).id }
  ];
}
// 採点する設問の id(長文は設問ごと)
const dailyIds = set => set.flatMap(x => (x.dom === "reading" ? PASS_BY.get(x.id).qs.map(q => q.id) : [x.id]));
// 今日の問題を続けて解いた日数(今日まだなら昨日まで)
function dailyStreak() {
  const has = k => !!(S.daily || {})[k];
  let d = Date.now(), n = 0;
  if (!has(dateKey(d))) d -= DAY;
  while (has(dateKey(d))) { n++; d -= DAY; }
  return n;
}
function dailyMaxStreak() {
  let max = 0, run = 0, prev = null;
  for (const k of Object.keys(S.daily || {}).sort()) {
    const t = new Date(k + "T12:00:00").getTime();
    run = prev != null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1;
    prev = t; max = Math.max(max, run);
  }
  return max;
}
function startDaily(from = "home") {
  const k = dateKey(Date.now()), set = dailySet(k);
  startQueue(set, set[0].dom, set[0].id, `今日の問題(${fmtDate(Date.now())})`, from);
  pState.daily = { k, need: dailyIds(set), got: {} };
}
// 練習モードで1問(長文は設問ごと)判定したときに js/solve.js から呼ぶ.全部解き終えたら記録する
function dailyTick(id, ok) {
  const z = pState && pState.daily;
  if (!z || !z.need.includes(id)) return;
  z.got[id] = ok ? 1 : 0;
  if (Object.keys(z.got).length < z.need.length || (S.daily || {})[z.k]) return;
  const ac = Object.values(z.got).reduce((a, x) => a + x, 0);
  S.daily = Object.assign({}, S.daily, { [z.k]: { t: Date.now(), n: z.need.length, ac } });
  save();
  skillTick("daily");
  toast(`<b>今日の問題を解き終えました</b><br><span class="small">${z.need.length} 問中 ${ac} 問 AC · ${dailyStreak()} 日連続 · 🎲 すごろくのサイコロ +1</span>`);
}
// ホームの上に出す「今日の問題」.今日まだ解き終えていない日だけ出す(続けている人には,今日解かないと途切れることも書く)
// これまでの今日の問題(直近14日).問題は日付から決まるので,あとから同じ5題を開ける(解き直しても,その日の「解き終えた」には数えない)
const DAILY_HIST = 14;
function dailyHistHTML() {
  const days = Array.from({ length: DAILY_HIST }, (_, i) => dateKey(Date.now() - (i + 1) * DAY));
  const md = k => `${+k.slice(5, 7)}/${+k.slice(8)}`;
  return `<details class="dhist"><summary>これまでの今日の問題(直近${DAILY_HIST}日)</summary><div class="dhlist">${days.map(k => {
    const r = (S.daily || {})[k], ids = dailyIds(dailySet(k));
    const dots = ids.map(id => { const s = statusOf(id); return `<i class="${s ? "st-" + s.toLowerCase() : ""}"></i>`; }).join("");
    return `<div class="dhrow"><span class="dhd">${md(k)}</span><span class="small ${r ? "up" : "muted"}">${r ? `済 ${r.ac}/${r.n}` : "未"}</span><span class="dhdots" aria-label="問題ごとの今の状態">${dots}</span><button class="btn ghost sm" data-dailyrev="${k}">見る</button></div>`;
  }).join("")}</div><p class="small muted">「見る」で,その日の5題を練習で開きます(解説も読めます).解き直しても,その日の「解き終えた」には数えません.点は今の問題の状態(AC は緑,WA は橙).</p></details>`;
}
function reviewDaily(k) {
  const set = dailySet(k);
  startQueue(set, set[0].dom, set[0].id, `今日の問題(${+k.slice(5, 7)}/${+k.slice(8)})の振り返り`, "modes");
}
function dailyHomeHTML() {
  if ((S.daily || {})[dateKey(Date.now())]) return "";
  const sk = dailyStreak();
  return `<button class="okhome todo daily-todo" data-go="daily"><span class="okic" aria-hidden="true">📅</span><div class="okt"><b>今日の問題をまだ解いていません</b><span class="small muted">単語2・文法2・長文1 の5題 · 解き終えるとコイン +5${sk ? ` · <b>${sk} 日連続中</b>(今日解くとつながります)` : ""}</span></div><span class="btn sm">解く</span></button>`;
}

/* ---------------- 早解き ---------------- */
const SPEED = { word: { name: "単語", sec: 60 }, grammar: { name: "文法", sec: 180 } };
let spState = null;
const speedScore = x => x.ac - x.wa;
const speedBest = dom => Math.max(-Infinity, ...(S.speed || []).filter(x => x.dom === dom).map(speedScore));
function speedNext() {
  const z = spState, est = estimate(z.dom);
  const list = z.dom === "word" ? WORDS : GRAM, near = list.filter(q => Math.abs(q.d - est) <= 400 && !z.seen.has(q.id));
  const pool = near.length >= 5 ? near : list.filter(q => !z.seen.has(q.id));
  const q = pool[Math.floor(Math.random() * pool.length)];
  z.seen.add(q.id);
  z.item = { dom: z.dom, q }; z.st = newSt(z.item); z.lock = false;
}
function startSpeed(dom) {
  stopSpeed();
  spState = { dom, sec: SPEED[dom].sec, start: Date.now(), ac: 0, wa: 0, idk: 0, log: [], res: [], seen: new Set(), done: false };
  speedNext();
  view = "speed"; pendingNav = null; render(); toTop();
  spState.timer = setInterval(speedTick, 200);
}
function stopSpeed() { if (spState && spState.timer) { clearInterval(spState.timer); spState.timer = null; } }
const speedLeft = () => Math.max(0, spState.sec - (Date.now() - spState.start) / 1000);
function speedTick() {
  if (!spState || spState.done) return;
  const left = speedLeft(), el = $("#sp-left"), bar = $("#sp-bar");
  if (el) el.textContent = fmtSec(left);
  if (bar) bar.style.width = (100 * left / spState.sec).toFixed(1) + "%";
  if (left <= 0) finishSpeed();
}
function finishSpeed() {
  const z = spState; stopSpeed(); z.done = true;
  const best = speedBest(z.dom), score = speedScore(z);
  S.speed = [...(S.speed || []), { t: Date.now(), dom: z.dom, sec: z.sec, ac: z.ac, wa: z.wa }];
  // 解いた問題の AC / WA を問題一覧などに反映する(「わからない」は WA).解答の履歴には入れない(recordQuick)
  z.res.forEach(([id, ok, t]) => recordQuick(id, !!ok, t));
  save(); skillTick("speed"); render(); checkBadges();
  if (score > best && best > -Infinity) toast(`<b>自己ベスト更新</b> ${SPEED[z.dom].name}の早解きで ${score} 点(前は ${best} 点)`);
}
function renderSpeed() {
  const z = spState, m = $("#main");
  if (!z) { go("modes"); return; }
  if (z.done) {
    const score = speedScore(z), best = speedBest(z.dom);
    const wrong = z.log.filter(x => !x.ok);
    m.innerHTML = `<div class="shophead"><div><div class="lab">早解き · ${SPEED[z.dom].name}</div><b class="dtitle">結果</b></div><button class="btn ghost sm" data-go="modes">← もどる</button></div>
      <div class="card spres"><div class="spscore">${score} <span>点</span></div>
        <p class="small">AC ${z.ac} · WA ${z.wa} · わからない ${z.idk}(${fmtSec(z.sec)})· 自己ベスト ${best} 点</p>
        <p class="small muted">解いた ${z.res.length} 問の AC / WA は問題一覧に反映しました(「わからない」は WA.難易度の推定とコインには使いません).</p>
        <div class="row"><button class="btn grow" id="sp-again">もう一度</button></div></div>
      ${wrong.length ? `<section class="rsec"><h2>間違えた問題</h2><div class="cwlist">${wrong.map(x => `<div class="cwrow"><b class="en">${esc(x.w)}</b><span>${esc(x.m)}</span></div>`).join("")}</div></section>` : ""}`;
    $("#sp-again").onclick = () => startSpeed(z.dom);
    return;
  }
  m.innerHTML = `<div class="sptop"><span class="small muted">早解き · ${SPEED[z.dom].name}</span><span class="sptime" id="sp-left">${fmtSec(speedLeft())}</span><span class="small"><b>${speedScore(z)}</b> 点 · AC ${z.ac} · WA ${z.wa}</span></div>
    <div class="qprog"><span id="sp-bar" style="width:${(100 * speedLeft() / z.sec).toFixed(1)}%"></span></div>
    <div class="card" id="qcard">${itemHTML(z.item, z.st)}</div>
    <div class="row"><button class="btn ghost sm" id="sp-quit">やめる(記録しない)</button></div>`;
  $("#sp-quit").onclick = () => { stopSpeed(); spState = null; go("modes"); };
  const card = $("#qcard");
  bindChoices(card, z.st, () => {
    if (z.lock || z.done) return;
    z.lock = true;
    const ok = isCorrect(z.item, z.st), idk = z.st.sel === IDK;
    if (ok) z.ac++; else if (idk) z.idk++; else z.wa++;
    z.res.push([z.item.q.id, ok ? 1 : 0, Date.now()]);
    const q = z.item.q;
    if (!ok) z.log.push({ ok, w: z.dom === "word" ? q.w : q.q.replace("____", q.c[q.a].toUpperCase()), m: z.dom === "word" ? q.m : q.ja });
    markChoices(card, z.item, z.st);
    setTimeout(() => { if (spState !== z || z.done) return; speedNext(); renderSpeed(); }, ok ? 250 : 900);
  });
}

/* ---------------- 語根の問題 ---------------- */
// 接辞が単語の中で語根より前か後ろか(接頭辞・接尾辞の表示に使う)
const affixSide = k => {
  let pre = 0, suf = 0;
  WORDS.forEach(w => { const r = w.p.findIndex(p => p[1] === "r"); w.p.forEach((p, i) => { if (p[1] === "a" && partKey(p) === k) (i < r ? pre++ : suf++); }); });
  return pre >= suf ? "接頭辞" : "接尾辞";
};
const ROOTQ = [
  ...Object.keys(ROOT).map(k => ({ id: "root_" + k, kind: "r", key: k, m: ROOT[k], label: "語根" })),
  ...Object.keys(AFFIX).map(k => ({ id: "affix_" + k, kind: "a", key: k, m: AFFIX[k], label: affixSide(k) }))
].map(x => Object.assign(x, { ws: WORDS.filter(w => w.p.some(p => p[1] === x.kind && partKey(p) === x.key)).sort((a, b) => a.d - b.d) }));
const ROOTQ_BY = new Map(ROOTQ.map(x => [x.id, x]));
// 語根・接辞の選択肢:同じ種類(語根なら語根,接頭辞なら接頭辞)から,意味の紛らわしくないもの
function rootSt(q) {
  const picked = [];
  const take = pool => { for (const x of shuffle(pool)) if (picked.length < 3 && x !== q && [q, ...picked].every(y => !overlaps(y.m, x.m))) picked.push(x); };
  take(ROOTQ.filter(x => x.kind === q.kind && x.label === q.label)); // 足りなければ,ほかの種類からも
  take(ROOTQ.filter(x => x.kind === q.kind));
  take(ROOTQ);
  // 一度解いた語根は,ときどき逆向き(意味 → 語根)で出す
  const rev = !!S.srs[q.id] && Math.random() < 0.4;
  return { sel: null, rev, choices: shuffle([q, ...picked]).map(x => x.id) };
}
function rootQueue(kind) {
  const list = ROOTQ.filter(x => kind === "all" || x.kind === kind), now = Date.now();
  const due = list.filter(x => S.srs[x.id] && S.srs[x.id].due <= now);
  const rest = shuffle(list.filter(x => !due.includes(x))).sort((a, b) => (statusOf(a.id) === "AC") - (statusOf(b.id) === "AC"));
  return [...due, ...rest].slice(0, MODE_N).map(x => ({ dom: "root", id: x.id }));
}
function startRoots(kind = "all", from = "modes") {
  const q = rootQueue(kind);
  startQueue(q, "root", q[0].id, `語根の問題(${kind === "r" ? "語根" : kind === "a" ? "接辞" : "語根と接辞"})`, from);
}
function rootItemHTML(item, st) {
  const q = item.q, ex = q.ws.slice(0, 3).map(w => w.w).join(" / ");
  if (st.rev) {
    return `<div class="qmeta"><span>${q.label}</span>${qMarkHTML(q.id)}</div><p class="small muted" style="margin:0">意味から${q.label}を選ぶ</p><p class="word jm">${esc(q.m)}</p>
      <p class="small muted">この意味の${q.label}は?</p>` + choicesHTML(st.choices.map(id => ROOTQ_BY.get(id).key), st, true);
  }
  return `<div class="qmeta"><span>${q.label}</span>${qMarkHTML(q.id)}</div><p class="word en">${esc(q.key)}</p><p class="sentence en small">例:${esc(ex)}</p>
    <p class="small muted">この${q.label}の意味は?</p>` + choicesHTML(st.choices.map(id => ROOTQ_BY.get(id).m), st, false);
}
function rootEditorialHTML(item) {
  const q = item.q, w = q.ws[0];
  return `<div class="editorial"><h3>定義</h3><p class="derive"><b class="en">${esc(q.key)}</b>(${q.label})= <b>${esc(q.m)}</b></p>
    ${w ? `<h3>導出の例</h3><p class="derive">${w.p.map(partHTML).join(" + ")} → <b class="en">${esc(w.w)}</b> <b>${esc(w.m)}</b></p>` : ""}
    <h3>この${q.label}を含む単語(${q.ws.length}語)</h3><div class="cwlist">${q.ws.map(x => `<div class="cwrow"><b class="en">${esc(x.w)}</b><span>${esc(x.m)}</span></div>`).join("")}</div></div>`;
}
const rootRight = (item, st, i) => st.choices[i] === item.q.id;

/* ---------------- つづり入力 ---------------- */
const SPELL = id => "sp_" + id; // 記録に使う id(単語の意味の問題とは別に数える)
const normSpell = s => String(s || "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
// ヒント:最初の文字と文字数(熟語は語ごと)
const spellHint = w => w.split(" ").map((x, i) => x.split("").map((c, j) => (i === 0 && j === 0) || /[^a-z]/i.test(c) ? c : "_").join(" ")).join("   ");
// 出す順.mode:auto(おまかせ:復習 → 意味を AC した単語 → 実力に近い単語)/ due(復習の時期)/ new(未挑戦)/ wa(最後が WA)/ ac(AC 済み)
const SPELL_MODES = { auto: "おまかせ", due: "復習", new: "未挑戦", wa: "WA の単語", ac: "AC 済み" };
const spSt = w => statusOf(SPELL(w.id));
function spellQueue(mode = "auto") {
  const now = Date.now(), est = estimate("word"), sp = w => S.srs[SPELL(w.id)];
  const due = WORDS.filter(w => sp(w) && sp(w).due <= now).sort((a, b) => sp(a).due - sp(b).due);
  let list;
  if (mode === "due") list = due;
  else if (mode === "wa") list = shuffle(WORDS.filter(w => spSt(w) === "WA"));
  else if (mode === "ac") list = shuffle(WORDS.filter(w => spSt(w) === "AC"));
  else if (mode === "new") list = pickNear(WORDS.filter(w => !S.res[SPELL(w.id)]), est, MODE_N);
  else {
    // 意味を答えられる(AC の)単語を,つづりも書けるように.なければ実力に近い単語から
    const known = WORDS.filter(w => !sp(w) && statusOf(w.id) === "AC");
    const near = pickNear(WORDS.filter(w => !sp(w) && !known.includes(w)), est, MODE_N);
    list = [...due, ...shuffle(known), ...near];
  }
  return list.slice(0, MODE_N).map(w => ({ dom: "spell", id: w.id }));
}
const spellDue = () => WORDS.filter(w => { const s = S.srs[SPELL(w.id)]; return s && s.due <= Date.now(); }).length;
// つづりの記録の数(AC / WA / 未挑戦 / 復習)
function spellCounts() {
  const n = { AC: 0, WA: 0, new: 0 };
  WORDS.forEach(w => { const s = S.res[SPELL(w.id)] ? spSt(w) : "new"; n[s] = (n[s] || 0) + 1; });
  return { ac: n.AC, wa: n.WA, fresh: n.new, due: spellDue() };
}
function startSpell(from = "modes", mode = "auto") {
  const q = spellQueue(mode);
  if (!q.length) { toast(`${SPELL_MODES[mode]}のつづりはありません.`); return; }
  startQueue(q, "spell", q[0].id, `つづり入力(${SPELL_MODES[mode]})`, from);
}
function spellItemHTML(item, st) {
  const q = item.q;
  const blank = esc(q.ex).replace(new RegExp("\\b(" + q.w.slice(0, -1) + "\\w*)", "i"), '<span class="blank">&nbsp;</span>');
  return metaHTML("word", q.d, SPELL(q.id)) + `<p class="small muted" style="margin:0">意味を見て英単語を打ち込む</p><p class="word jm">${esc(maskM(q.m, q))}</p>
    <p class="sentence en">${blank}</p><p class="en sphint" aria-label="ヒント">${esc(spellHint(q.w))} <span class="small muted">(${q.w.replace(/ /g, "").length} 文字)</span></p>
    <form class="spform" id="sp-form" autocomplete="off"><input id="sp-in" class="search en" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="英単語" value="${esc(st.ans || "")}"${st.done ? " disabled" : ""}>
    <button class="btn" id="sp-ok" type="submit"${st.done ? " disabled" : ""}>答える</button></form>
    <div class="choices"><button class="choice idk" type="button" id="sp-idk"${st.done ? " disabled" : ""}><span class="key">?</span>わからない</button></div>`;
}
const spellRight = (item, st) => !st.idk && normSpell(st.ans) === normSpell(item.q.w);

/* ---------------- 語法(自動詞と他動詞・数えられる名詞と数えられない名詞) ----------------
 * data/usage.js の USAGE.2つの出し方:種類を答える(他動詞か自動詞か,数えられるか,to do か -ing か,どの前置詞か)/ 正しい英文を選ぶ(ok と ng).
 * 前置詞(k = "p")は答え a が前置詞そのもので,選択肢は a と,alt(なければ USAGE_PREPS)から選んだ3つ.
 * id は us_v_discuss のように種類とつづり.練習モードの dom "usage".記録・間隔反復は語根の問題と同じ. */
const USAGE_Q = (window.USAGE || []).map(x => Object.assign({ id: `us_${x.k}_${x.w.toLowerCase().replace(/[^a-z]+/g, "_")}` }, x));
const USAGE_BY = new Map(USAGE_Q.map(x => [x.id, x]));
const USAGE_KIND = {
  v: { name: "動詞", labels: { t: "他動詞(目的語を直接とる)", i: "自動詞(前置詞が要る)", b: "両方で使う" } },
  n: { name: "名詞", labels: { c: "数えられる(a / -s を付ける)", u: "数えられない(a / -s を付けない)", b: "両方(意味で変わる)" } },
  f: { name: "動詞の後ろの形", labels: { to: "to do をとる", ing: "-ing をとる", b: "両方とる" } },
  p: { name: "前置詞", labels: null }
};
const USAGE_PREPS = ["on", "in", "at", "for", "of", "to", "with", "about", "from", "by"];
const USAGE_ASK = { v: "この動詞は,目的語を直接とる(他動詞)? 前置詞が要る(自動詞)?", n: "この名詞は数えられる?", f: "この動詞の後ろに動詞を続けるときの形は?", p: "＿＿ に入る前置詞は?" };
const USAGE_TITLE = { v: "自動詞と他動詞", n: "数えられる名詞・数えられない名詞", f: "to do と -ing", p: "前置詞の組み合わせ", all: "混ぜる" };
const usageHead = q => (q.k === "p" ? `${q.w} ＿＿` : q.w);
const usageAns = q => (q.k === "p" ? q.a : USAGE_KIND[q.k].labels[q.a]);
function usageSt(q) {
  // 正しい文を選ぶ問題は,誤りの文(ng)があるものだけ.一度解いたものは半分ほどこちらで出す
  const sent = q.ng && (S.srs[q.id] ? Math.random() < 0.5 : Math.random() < 0.3);
  if (sent) { const order = shuffle([0, 1]); return { sel: null, form: "sent", choices: order.map(i => (i ? q.ng : q.ok)), ans: order.indexOf(0) }; }
  if (q.k === "p") {
    const pool = shuffle((q.alt || USAGE_PREPS).filter(x => x !== q.a)).slice(0, 3), choices = shuffle([q.a, ...pool]);
    return { sel: null, form: "kind", choices, ans: choices.indexOf(q.a) };
  }
  const keys = Object.keys(USAGE_KIND[q.k].labels);
  return { sel: null, form: "kind", choices: keys.map(k => USAGE_KIND[q.k].labels[k]), ans: keys.indexOf(q.a) };
}
const usageRight = (item, st, i) => i === st.ans;
function usageQueue(kind) {
  const list = USAGE_Q.filter(x => kind === "all" || x.k === kind), now = Date.now();
  const due = list.filter(x => S.srs[x.id] && S.srs[x.id].due <= now);
  const rest = shuffle(list.filter(x => !due.includes(x))).sort((a, b) => (statusOf(a.id) === "AC") - (statusOf(b.id) === "AC"));
  return [...due, ...rest].slice(0, MODE_N).map(x => ({ dom: "usage", id: x.id }));
}
function startUsage(kind = "all", from = "modes") {
  const q = usageQueue(kind);
  startQueue(q, "usage", q[0].id, `語法の問題(${USAGE_TITLE[kind] || USAGE_TITLE.all})`, from);
}
function usageItemHTML(item, st) {
  const q = item.q, K = USAGE_KIND[q.k];
  if (st.form === "sent") return `<div class="qmeta"><span>語法 · ${K.name}</span>${qMarkHTML(q.id)}</div><p class="word en">${esc(usageHead(q))}</p><p class="small muted">${esc(q.m)}.正しい英文はどれ?</p>` + choicesHTML(st.choices, st, true);
  return `<div class="qmeta"><span>語法 · ${K.name}</span>${qMarkHTML(q.id)}</div><p class="word en">${esc(usageHead(q))}</p><p class="small muted">${esc(q.m)}</p>
    <p class="small muted">${USAGE_ASK[q.k]}</p>` + choicesHTML(st.choices, st, q.k === "p");
}
function usageEditorialHTML(item) {
  const q = item.q;
  return `<div class="editorial"><h3>答え</h3><p class="derive">${q.k === "p" ? `<b class="en">${esc(q.w)} ${esc(q.a)}</b>(${esc(q.m)})` : `<b class="en">${esc(q.w)}</b>(${esc(q.m)})は <b>${usageAns(q)}</b>`}</p>
    <h3>例文</h3><p class="en">○ ${esc(q.ok)}</p>${q.ng ? `<p class="en muted">× <s>${esc(q.ng)}</s></p>` : ""}
    <h3>覚え方</h3><p>${esc(q.n)}</p></div>`;
}

/* ---------------- 画面:いろいろな練習 ---------------- */
function modesHTML() {
  const k = dateKey(Date.now()), r = (S.daily || {})[k];
  const last7 = Array.from({ length: 7 }, (_, i) => dateKey(Date.now() - (6 - i) * DAY));
  const rootAC = kind => ROOTQ.filter(x => x.kind === kind && statusOf(x.id) === "AC").length, rootN = kind => ROOTQ.filter(x => x.kind === kind).length;
  const spc = spellCounts(), lsc = listenCounts();
  const usageAC = k => USAGE_Q.filter(x => x.k === k && statusOf(x.id) === "AC").length, usageN = k => USAGE_Q.filter(x => x.k === k).length;
  const best = d => { const b = speedBest(d); return b > -Infinity ? `自己ベスト ${b} 点` : "まだ記録なし"; };
  return `<div class="shophead"><div><div class="lab">練習モード</div><b class="dtitle">いろいろな練習</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <section class="rsec drill" id="md-daily"><h2>今日の問題</h2><p class="small muted rnote">日付で決まる5題.全員同じ問題 <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>日付で決まる5題(単語2・文法2・長文1)を解きます.全員同じ問題です.解き終えた日は「記録」の草に印が付きます.</p>
      <div class="dlyweek" aria-label="直近7日">${last7.map(d => `<span class="${(S.daily || {})[d] ? "on" : ""}" title="${d}">${+d.slice(8)}</span>`).join("")}</div>
      <div class="dgrid"><button class="dbtn" data-go="daily"><b>${r ? "もう一度解く" : "解く"}</b><span>${r ? `済み · ${r.ac}/${r.n} AC` : "未完"} · ${dailyStreak()} 日連続</span></button></div>
      <details class="mdhist"><summary class="small">これまでの今日の問題</summary>${dailyHistHTML()}</details></section>
    <section class="rsec drill" id="md-speed"><h2>早解き</h2><p class="small muted rnote">時間内にできるだけ多く.WA は −1 点 <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>時間内にできるだけ多く解きます.AC で +1 点,WA で −1 点,「わからない」は0点です.当てずっぽうは損になります.記録は解答の履歴に入りません.</p>
      <div class="dgrid">${Object.entries(SPEED).map(([d, x]) => `<button class="dbtn" data-speed="${d}"><b>${x.name}(${fmtSec(x.sec)})</b><span>${best(d)}</span></button>`).join("")}</div></section>
    <section class="rsec drill" id="md-root"><h2>語根の問題</h2><p class="small muted rnote">語根・接辞そのものの意味を答える <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>語根・接辞そのものの意味を答えます.単語を「導出」するための定義の確認です(1回 ${MODE_N} 問).</p>
      <div class="dgrid"><button class="dbtn" data-roots="r"><b>語根</b><span>AC ${rootAC("r")} / ${rootN("r")}</span></button><button class="dbtn" data-roots="a"><b>接辞</b><span>AC ${rootAC("a")} / ${rootN("a")}</span></button><button class="dbtn" data-roots="all"><b>混ぜる</b><span>語根と接辞</span></button></div></section>
    <section class="rsec drill" id="md-usage"><h2>語法</h2><p class="small muted rnote">前置詞が要るか・a や -s・to do か -ing か <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>覚えにくい「前置詞が要るか」「a や -s を付けるか」「to do か -ing か」「どの前置詞と組むか」を練習します.種類を答える問題と,正しい英文を選ぶ問題が出ます(1回 ${MODE_N} 問).</p>
      <div class="dgrid">${["v", "n", "f", "p"].map(k => `<button class="dbtn" data-usage="${k}"><b>${USAGE_TITLE[k]}</b><span>AC ${usageAC(k)} / ${usageN(k)}</span></button>`).join("")}<button class="dbtn" data-usage="all"><b>混ぜる</b><span>全部の種類</span></button></div></section>
    <section class="rsec drill" id="md-order"><h2>語順の並べかえ</h2><p class="small muted rnote">訳を見て語句を正しい順に並べる <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>単語の例文を語句のかたまりに分けて並べかえます.下の語句を順に押して英文を作り,上の行の語句を押すと外せます.文法と読む力の両方の練習になります(1回 ${ORD_N} 問).</p>
      <div class="dgrid"><button class="dbtn" data-act="order"><b>おまかせ</b><span>AC ${ORD_WORDS.filter(w => statusOf(ORDER(w.id)) === "AC").length} / ${ORD_WORDS.length}</span></button></div></section>
    <section class="rsec drill" id="md-listen"><h2>聞き取り</h2><p class="small muted rnote">🔊 の音だけを聞いて単語を選ぶ <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>端末の読み上げで単語を読み,つづりの4つから選びます.リスニングの対策ではなく,見れば分かるのに音で分からない語を減らすための練習です.「ゆっくり」でも聞けます(1回 ${LS_N} 語.レートは動きません).</p>
      ${SPEAK ? `<div class="spstat" aria-label="聞き取りの記録"><span class="ac">AC <b>${lsc.ac}</b></span><span class="wa">WA <b>${lsc.wa}</b></span><span>未挑戦 <b>${lsc.fresh}</b></span></div>
      <div class="dgrid">${[["auto", lsc.due ? `復習 ${lsc.due} 語から` : "見れば分かる単語から"], ["due", `${lsc.due} 語`], ["wa", `${lsc.wa} 語`], ["ac", `${lsc.ac} 語`], ["new", `${lsc.fresh} 語`]].map(([k, s]) => `<button class="dbtn" data-listen="${k}"><b>${LS_MODES[k]}</b><span>${s}</span></button>`).join("")}</div>` : `<p class="small muted">この端末は読み上げに対応していないので使えません.</p>`}</section>
    <section class="rsec drill" id="md-spell"><h2>つづり入力</h2><p class="small muted rnote">意味を見て英単語を打ち込む <button class="linkbtn mdmore" aria-expanded="false">くわしく</button></p><p class="small muted rnote mdlong" hidden>意味を見て英単語を打ち込みます.選択肢がないので,当てずっぽうの AC になりません.最初の文字と文字数がヒントに出ます(1回 ${MODE_N} 語).単語ごとに AC / WA を記録するので,WA の単語や AC 済みの単語だけを解き直せます.レートは動きません.</p>
      <div class="spstat" aria-label="つづりの記録"><span class="ac">AC <b>${spc.ac}</b></span><span class="wa">WA <b>${spc.wa}</b></span><span>未挑戦 <b>${spc.fresh}</b></span></div>
      <div class="dgrid">${[["auto", spc.due ? `復習 ${spc.due} 語から` : "復習 → 覚えた単語"], ["due", `${spc.due} 語`], ["wa", `${spc.wa} 語`], ["ac", `${spc.ac} 語`], ["new", `${spc.fresh} 語`]].map(([k, s]) => `<button class="dbtn" data-spell="${k}"><b>${SPELL_MODES[k]}</b><span>${s}</span></button>`).join("")}</div></section>`;
}
function bindModes() {
  $$(".mdmore").forEach(b => b.onclick = () => { const l = b.closest("p").nextElementSibling, on = l.hidden; l.hidden = !on; b.setAttribute("aria-expanded", on); b.textContent = on ? "閉じる" : "くわしく"; });
  $$("[data-speed]").forEach(b => b.onclick = () => startSpeed(b.dataset.speed));
  $$("[data-roots]").forEach(b => b.onclick = () => startRoots(b.dataset.roots, "modes"));
  $$("[data-spell]").forEach(b => b.onclick = () => startSpell("modes", b.dataset.spell));
  $$("[data-listen]").forEach(b => b.onclick = () => startListen("modes", b.dataset.listen));
  $$("[data-usage]").forEach(b => b.onclick = () => startUsage(b.dataset.usage, "modes"));
}
