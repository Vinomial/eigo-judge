// 更新履歴(data/changelog.js)の先頭に1件足す.使い方:
//   npm run log -- "題" "利用者から見て変わったこと1" "変わったこと2" …
// id は今の最新 +1,日付は今日.書き方は「利用者から見て何が変わったか」(画面の文と同じく句読点は「,」「.」).
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const FILE = path.join(__dirname, "..", "data", "changelog.js");
const [title, ...items] = process.argv.slice(2);
if (!title || !items.length) {
  console.error('使い方:npm run log -- "題" "変わったこと1" "変わったこと2" …(項目は1つ以上)');
  process.exit(1);
}
const src = fs.readFileSync(FILE, "utf8");
const c = { window: {} }; vm.runInNewContext(src, c);
const log = c.window.CHANGELOG || [];
const id = (log[0] ? log[0].id : 0) + 1;
const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const js = s => JSON.stringify(s);
const entry = `  {\n    id: ${id}, date: ${js(date)}, title: ${js(title)},\n    items: [\n${items.map(x => `      ${js(x)}`).join(",\n")}\n    ]\n  },\n`;
const marker = "window.CHANGELOG = [\n";
if (!src.includes(marker)) { console.error("data/changelog.js の形が想定と違います(window.CHANGELOG = [ が見つかりません)."); process.exit(1); }
fs.writeFileSync(FILE, src.replace(marker, marker + entry));
console.log(`✓ 更新履歴に id ${id}「${title}」(${items.length} 項目)を足しました`);
