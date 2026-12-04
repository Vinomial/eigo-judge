// 絵文字の画像(icons/emoji/)をそろえる道具.`node tools/emoji.js` で,アプリ(js/・data/・index.html)に出てくる絵文字の SVG を
// node_modules/@twemoji/svg から icons/emoji/ に写し,使っていないものを消す.`--check` を付けると,足りない画像を数えるだけ(tools/check.js から使う).
// 絵文字は端末によって見た目が違う(出ないこともある)ので,画面ではこの SVG に置きかえて表示する(js/emoji.js).
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "icons", "emoji");
const SRC = path.join(ROOT, "node_modules", "@twemoji", "svg");
// js/emoji.js と同じ見つけ方(絵文字として表示される文字だけ.♥ ★ ✓ などの記号は置きかえない)
const EMOJI_RE = /(?:\p{RI}{2}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️|(?=[\u{1F000}-\u{1FAFF}])\p{Extended_Pictographic})\p{EMod}?(?:‍(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️?)\p{EMod}?)*)/gu;
const emojiFile = s => { const cps = [...s].map(c => c.codePointAt(0).toString(16)); return (cps.includes("200d") ? cps : cps.filter(c => c !== "fe0f")).join("-"); };

function usedEmoji() {
  const files = ["index.html", ...["js", "data"].flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".js")).map(f => path.join(d, f)))];
  const set = new Map();
  for (const f of files) for (const m of fs.readFileSync(path.join(ROOT, f), "utf8").matchAll(EMOJI_RE)) set.set(emojiFile(m[0]), m[0]);
  return set;
}
function missing() {
  const have = fs.existsSync(OUT) ? new Set(fs.readdirSync(OUT)) : new Set();
  return [...usedEmoji()].filter(([f]) => !have.has(f + ".svg"));
}
if (require.main === module) {
  if (process.argv.includes("--check")) {
    const m = missing();
    console.log(m.length ? `絵文字の画像が足りません:${m.map(([, e]) => e).join(" ")}(node tools/emoji.js で写す)` : "絵文字の画像:そろっています");
    process.exit(m.length ? 1 : 0);
  }
  if (!fs.existsSync(SRC)) { console.error("node_modules/@twemoji/svg がありません.npm install を実行してください."); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const used = usedEmoji(), keep = new Set(), none = [];
  for (const [f, e] of used) {
    const from = path.join(SRC, f + ".svg");
    if (!fs.existsSync(from)) { none.push(e); continue; }
    fs.copyFileSync(from, path.join(OUT, f + ".svg")); keep.add(f + ".svg");
  }
  let removed = 0;
  for (const f of fs.readdirSync(OUT)) if (f.endsWith(".svg") && !keep.has(f)) { fs.unlinkSync(path.join(OUT, f)); removed++; }
  console.log(`絵文字 ${keep.size} 個を写しました(消した画像 ${removed} 個).${none.length ? `画像のない絵文字:${none.join(" ")}` : ""}`);
}
module.exports = { EMOJI_RE, emojiFile, usedEmoji, missing };
