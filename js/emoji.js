"use strict";
/* 英語ジャッジ:絵文字を画像(SVG)で表示する
 *   絵文字は端末によって見た目が違い,出ないこともあるので,画面に出た絵文字を icons/emoji/ の SVG に置きかえる(Twemoji.CC-BY 4.0).
 *   画面が変わるたびに(MutationObserver)新しく入った文字を調べるので,絵文字を書く側は何もしなくてよい.
 *   置きかえるのは絵文字として表示される文字だけ(♥ ★ ✓ ☰ などの記号はそのまま).svg の中・入力欄・option は置きかえない.
 *   画像は tools/emoji.js で写す(新しい絵文字を使ったら `node tools/emoji.js`.tools/check.js が足りない画像を調べる).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

const EMOJI_RE = /(?:\p{RI}{2}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️|(?=[\u{1F000}-\u{1FAFF}])\p{Extended_Pictographic})\p{EMod}?(?:‍(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️?)\p{EMod}?)*)/gu;
const emojiFile = s => { const cps = [...s].map(c => c.codePointAt(0).toString(16)); return (cps.includes("200d") ? cps : cps.filter(c => c !== "fe0f")).join("-"); };
const EMOJI_SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "OPTION", "SELECT", "TITLE", "NOSCRIPT"]);
function emojiImg(e) {
  const img = document.createElement("img");
  img.className = "emoimg"; img.alt = e; img.draggable = false; img.decoding = "async";
  img.src = `icons/emoji/${emojiFile(e)}.svg`;
  // 画像がなければ元の文字に戻す(.noemo を付けて,もう一度置きかえないようにする.付けないと置きかえと戻しが無限に続く)
  img.onerror = () => { const s = document.createElement("span"); s.className = "noemo"; s.textContent = e; img.replaceWith(s); };
  return img;
}
// 文字のまとまり(テキストノード)の絵文字を画像に置きかえる
function emojifyText(node) {
  const s = node.nodeValue;
  EMOJI_RE.lastIndex = 0;
  if (!s || !EMOJI_RE.test(s)) return;
  EMOJI_RE.lastIndex = 0;
  const p = node.parentNode;
  if (!p || EMOJI_SKIP.has(p.nodeName) || (p.closest && (p.closest("svg") || p.closest(".noemo")))) return;
  const frag = document.createDocumentFragment();
  let last = 0;
  for (const m of s.matchAll(EMOJI_RE)) {
    if (m.index > last) frag.append(s.slice(last, m.index));
    frag.append(emojiImg(m[0]));
    last = m.index + m[0].length;
  }
  if (last < s.length) frag.append(s.slice(last));
  node.replaceWith(frag);
}
function emojify(root) {
  if (!root) return;
  if (root.nodeType === 3) { emojifyText(root); return; }
  if (root.nodeType !== 1 || EMOJI_SKIP.has(root.nodeName)) return;
  // 先に全体の文字に絵文字があるかだけを見る(問題一覧のように大きな画面で,文字を1つずつたどらないように)
  EMOJI_RE.lastIndex = 0;
  if (!EMOJI_RE.test(root.textContent || "")) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach(emojifyText);
}
// 画面に入ったものを順に置きかえる(main.js で始める)
function startEmoji() {
  emojify(document.body);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === "characterData") emojifyText(m.target);
      else m.addedNodes.forEach(n => emojify(n));
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
