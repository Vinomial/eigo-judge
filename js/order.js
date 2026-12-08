"use strict";
/* 英語ジャッジ:語順の並べかえ(練習モードの dom "order".記録の id は od_ + 単語の id)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 単語の例文(q.ex)を語句のかたまり(ordChunks.冠詞・前置詞・助動詞などの短い語は次の語とまとめ,6つまで)に分けて並べかえる.
 * 訳(q.ja)を見て,下の語句を順に押して英文を作る.判定はつなげた文字列が例文と同じか(同じ語句どうしの入れかえは正解になる).
 * 例文が ORD_MIN〜ORD_MAX 語で,文の終わりの記号があり,TOEIC で一般的な語(tag なし)だけを使う.
 * 間隔反復は od_ の id で別に数える(つづり入力の sp_ と同じ).いろいろな練習の「語順の並べかえ」(#md-order)から. */
const ORDER = id => "od_" + id;
const ORD_MIN = 6, ORD_MAX = 16, ORD_N = 10, ORD_PARTS = 6;
const ORD_GLUE = new Set("a an the to of in on at for with by from into about my your his her its our their this that these those will would can could may might must should shall has have had is are was were be been am do does did very more most not no so as".split(" "));
const ordToks = ex => String(ex).replace(/\s+/g, " ").trim().split(" ");
// 語句のかたまり(短い機能語は次の語とまとめる.多ければ短い隣どうしをまとめて ORD_PARTS 個まで)
function ordChunks(ex) {
  const ws = ordToks(ex), out = [];
  let cur = [];
  ws.forEach((w, i) => { cur.push(w); if (i === ws.length - 1 || !ORD_GLUE.has(w.toLowerCase())) { out.push(cur.join(" ")); cur = []; } });
  while (out.length > ORD_PARTS) {
    let bi = 0, bl = Infinity;
    for (let i = 0; i < out.length - 1; i++) { const l = out[i].length + out[i + 1].length; if (l < bl) { bl = l; bi = i; } }
    out.splice(bi, 2, out[bi] + " " + out[bi + 1]);
  }
  return out;
}
const ordOK = w => { const n = ordToks(w.ex || "").length; return !w.tag && n >= ORD_MIN && n <= ORD_MAX && /[.?!]$/.test(String(w.ex).trim()) && new Set(ordChunks(w.ex)).size >= 3; };
const ORD_WORDS = WORDS.filter(ordOK);
const ORD_BY = new Map(ORD_WORDS.map(w => [w.id, w]));
// 並べる順(最初から正しい順にならないように)
function ordSt(q) {
  const ch = ordChunks(q.ex), right = ch.join(" ");
  let order = shuffle(ch.map((_, i) => i));
  for (let k = 0; k < 5 && order.map(i => ch[i]).join(" ") === right; k++) order = shuffle(order);
  return { sel: null, order, pick: [], idk: false, done: false };
}
const ordText = (q, st) => { const ch = ordChunks(q.ex); return st.pick.map(i => ch[i]).join(" "); };
const orderRight = (item, st) => !st.idk && ordText(item.q, st) === ordChunks(item.q.ex).join(" ");
// 出す順:復習の時期が来た問題 → まだ解いていない問題(今の単語の実力に近い難易度から)→ 間違えた問題
function orderQueue() {
  const now = Date.now(), est = estimate("word"), sr = w => S.srs[ORDER(w.id)];
  const due = ORD_WORDS.filter(w => sr(w) && sr(w).due <= now).sort((a, b) => sr(a).due - sr(b).due);
  const fresh = ORD_WORDS.filter(w => !S.res[ORDER(w.id)]).sort((a, b) => Math.abs(a.d - est) - Math.abs(b.d - est)).slice(0, 60);
  const wa = ORD_WORDS.filter(w => statusOf(ORDER(w.id)) === "WA");
  const seen = new Set(), out = [];
  for (const w of [...due, ...shuffle(fresh.slice(0, 30)), ...wa]) if (!seen.has(w.id) && out.length < ORD_N) { seen.add(w.id); out.push({ dom: "order", id: w.id }); }
  return out;
}
function startOrder(from = "modes") {
  const q = orderQueue();
  if (!q.length) { toast("並べかえの問題がありません."); return; }
  startQueue(q, "order", q[0].id, "語順の並べかえ", from);
}
function orderBoxHTML(item, st) {
  const ch = ordChunks(item.q.ex), all = st.pick.length === ch.length, ok = st.done && orderRight(item, st);
  return `<div class="ordline${st.done ? (ok ? " right" : " wrong") : ""}" aria-label="並べた英文">${st.pick.length ? st.pick.map((i, k) => `<button class="ochip on en" data-ok="${k}"${st.done ? " disabled" : ""}>${esc(ch[i])}</button>`).join("") : `<span class="small muted">下の語句を順に押して英文を作ります</span>`}</div>
    <div class="ordpool">${st.order.map(i => st.pick.includes(i) ? `<span class="ochip used en" aria-hidden="true">${esc(ch[i])}</span>` : `<button class="ochip en" data-oi="${i}"${st.done ? " disabled" : ""}>${esc(ch[i])}</button>`).join("")}</div>
    <div class="row ordbtns"><button class="btn grow" id="od-ok"${st.done || !all ? " disabled" : ""}>答える</button><button class="btn ghost" id="od-reset"${st.done || !st.pick.length ? " disabled" : ""}>やり直す</button></div>`;
}
function orderItemHTML(item, st) {
  const q = item.q;
  return metaHTML("word", q.d, ORDER(q.id)).replace(`<span>${DOMAINS.word}`, "<span>並べかえ") + `<p class="small muted" style="margin:0">訳に合うように語句を並べかえる</p><p class="ordja">${esc(q.ja)}</p>
    <div id="od-box">${orderBoxHTML(item, st)}</div>
    <div class="choices"><button class="choice idk" type="button" id="od-idk"${st.done ? " disabled" : ""}><span class="key">?</span>わからない</button></div>`;
}
// 語句を押すと下の行に足し,上の行の語句を押すと外す.全部並べると「答える」
function bindOrder(card, item, st, onDone) {
  const box = card.querySelector("#od-box");
  const draw = () => { box.innerHTML = orderBoxHTML(item, st); wire(); };
  const wire = () => {
    box.querySelectorAll("[data-oi]").forEach(b => b.onclick = () => { st.pick.push(+b.dataset.oi); draw(); });
    box.querySelectorAll("[data-ok]").forEach(b => b.onclick = () => { st.pick.splice(+b.dataset.ok, 1); draw(); });
    box.querySelector("#od-reset").onclick = () => { st.pick = []; draw(); };
    box.querySelector("#od-ok").onclick = () => { if (st.pick.length === ordChunks(item.q.ex).length) onDone(); };
  };
  wire();
  card.querySelector("#od-idk").onclick = () => { st.idk = true; onDone(); };
}
function markOrder(card, item, st) {
  const box = card.querySelector("#od-box"); if (box) box.innerHTML = orderBoxHTML(item, st);
  const idk = card.querySelector("#od-idk"); if (idk) idk.disabled = true;
}
function orderEditorialHTML(item, st) {
  const q = item.q, mine = st && st.pick.length && !orderRight(item, st) ? `<p class="small">あなたの並べ方:<span class="en down">${esc(ordText(q, st))}</span></p>` : "";
  return `<div class="editorial"><h3>正しい語順</h3><p class="en exsay">${esc(q.ex)}${speakBtn(q.ex, "例文を聞く")}</p><p>${q.ja}</p>${mine}
    <p class="small muted">この例文の単語:<b class="en">${esc(q.w)}</b>(${esc(q.m)})</p></div>`;
}
