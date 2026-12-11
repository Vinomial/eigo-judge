"use strict";
/* 英語ジャッジ:音を聞いて単語を選ぶ(練習モードの dom "listen".記録の id は ls_ + 単語の id)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * リスニングの対策ではなく,「見れば分かるのに音で分からない語」を減らすための練習.端末の読み上げ(say)で単語を読み,つづりの4つから選ぶ.
 * 誤答は意味→英語の単語の問題と同じ選び方(wordDistractors.つづりの近い語が多い).st は { rev: true, choices: 単語の id }.判定・選択肢の表示は単語の問題と同じ.
 * 問題を出すとすぐ1回読む(iPhone などは最初の1回だけ押さないと鳴らないことがあるので「聞く」ボタンを大きく出す).「ゆっくり」は速さ LS_SLOW.
 * 間隔反復は ls_ の id で別に数える(つづり入力の sp_ と同じ).いろいろな練習の #md-listen,「やる」の listen. */
const LISTEN = id => "ls_" + id;
const LS_N = 10, LS_SLOW = 0.6;
const LS_MODES = { auto: "おまかせ", due: "復習", wa: "WA の単語", ac: "AC 済み", new: "未挑戦" };
const lsSt = w => statusOf(LISTEN(w.id));
function listenSt(q) {
  const ds = wordDistractors(q, true);
  return { sel: null, rev: true, choices: shuffle([q, ...ds]).map(w => w.id) };
}
// 出す順.auto:復習 → 意味を AC した単語(見れば分かる語を音でも)→ 実力に近い単語
function listenQueue(mode = "auto") {
  const now = Date.now(), est = estimate("word"), sr = w => S.srs[LISTEN(w.id)];
  const due = WORDS.filter(w => sr(w) && sr(w).due <= now).sort((a, b) => sr(a).due - sr(b).due);
  let list;
  if (mode === "due") list = due;
  else if (mode === "wa") list = shuffle(WORDS.filter(w => lsSt(w) === "WA"));
  else if (mode === "ac") list = shuffle(WORDS.filter(w => lsSt(w) === "AC"));
  else if (mode === "new") list = pickNear(WORDS.filter(w => !S.res[LISTEN(w.id)]), est, LS_N);
  else {
    const known = WORDS.filter(w => !sr(w) && statusOf(w.id) === "AC");
    const near = pickNear(WORDS.filter(w => !sr(w) && !known.includes(w)), est, LS_N);
    list = [...due, ...shuffle(known), ...near];
  }
  return list.slice(0, LS_N).map(w => ({ dom: "listen", id: w.id }));
}
function listenCounts() {
  const n = { AC: 0, WA: 0, fresh: 0 };
  WORDS.forEach(w => { if (!S.res[LISTEN(w.id)]) n.fresh++; else n[lsSt(w)] = (n[lsSt(w)] || 0) + 1; });
  return { ac: n.AC, wa: n.WA, fresh: n.fresh, due: WORDS.filter(w => { const s = S.srs[LISTEN(w.id)]; return s && s.due <= Date.now(); }).length };
}
function startListen(from = "modes", mode = "auto") {
  if (!SPEAK) { toast("この端末は読み上げに対応していないので,聞き取りの練習はできません."); return; }
  const q = listenQueue(mode);
  if (!q.length) { toast(`${LS_MODES[mode]}の単語はありません.`); return; }
  startQueue(q, "listen", q[0].id, `聞き取り(${LS_MODES[mode]})`, from);
}
function listenItemHTML(item, st) {
  const q = item.q;
  return metaHTML("word", q.d, LISTEN(q.id)).replace(`<span>${DOMAINS.word}`, "<span>聞き取り") + `<p class="small muted" style="margin:0">音を聞いて,その単語を選ぶ</p>
    <div class="lsplay"><button class="lsbig" type="button" id="ls-say" aria-label="単語を聞く"><span aria-hidden="true">🔊</span> 聞く</button><button class="btn ghost sm" type="button" id="ls-slow">🐢 ゆっくり</button></div>
    ${choicesHTML(st.choices.map(id => WORD_BY.get(id).w), st, true)}`;
}
// 問題を出したら1回読む.「聞く」「ゆっくり」で何度でも
function bindListen(card, item, st) {
  const a = card.querySelector("#ls-say"), b = card.querySelector("#ls-slow");
  if (a) a.onclick = () => say(item.q.w);
  if (b) b.onclick = () => say(item.q.w, LS_SLOW);
  if (!st.done && !st.played) { st.played = true; setTimeout(() => { if (pState && pState.st === st) say(item.q.w); }, 250); }
}
function listenEditorialHTML(item) {
  const q = item.q;
  return `<div class="editorial"><h3>聞こえた単語</h3><p class="word en">${esc(q.w)}${speakBtn(q.w)}</p><p class="small muted">つづりと音を結びつけておくと,長文や会話でも気づけます.</p></div>` + editorialBody({ dom: "word", q });
}
