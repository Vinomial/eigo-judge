// 画面のテスト用の道具:アプリを配る小さなサーバーと,ヘッドレスの Chromium.
// Chromium が見つからなければ `npm run browser` で入れる(playwright のキャッシュに入る).
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

// アプリのフォルダを配る.{ url, close }
// host・port を指定すると,その場所で待ち受ける(npm run serve で同じ Wi-Fi の iPhone から開くため.テストは 127.0.0.1 の空いた番号)
function serve(host = "127.0.0.1", port = 0) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const p = decodeURIComponent(req.url.split("?")[0]);
      const file = path.join(ROOT, p === "/" ? "index.html" : p);
      // 配るのはアプリのファイルだけ(.git・node_modules・設定ファイルなどは見せない)
      const rel = path.relative(ROOT, file).split(path.sep).join("/");
      const app = ["index.html", "manifest.webmanifest"].includes(rel) || /^(css|js|data|icons)\//.test(rel);
      if (!file.startsWith(ROOT) || !app || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(port, host, () => resolve({ url: `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${srv.address().port}/`, port: srv.address().port, close: () => srv.close() }));
  });
}

// Chromium の実行ファイルを探す(環境変数 CHROME_PATH → playwright-core の既定 → キャッシュの中の新しいもの)
function chromePath() {
  const { chromium } = require("playwright-core");
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try { const p = chromium.executablePath(); if (p && fs.existsSync(p)) return p; } catch (e) { /* 次へ */ }
  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split("-")[1] - +a.split("-")[1]) : [];
  for (const d of dirs) for (const sub of ["chrome-linux64/chrome", "chrome-linux/chrome", "chrome-linux-arm64/chrome", "chrome-mac/Chromium.app/Contents/MacOS/Chromium", "chrome-win/chrome.exe"]) {
    const p = path.join(cache, d, sub);
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Chromium が見つかりません.`npm run browser` で入れるか,環境変数 CHROME_PATH を指定してください.");
}
async function launch() {
  const { chromium } = require("playwright-core");
  return chromium.launch({ executablePath: chromePath(), args: ["--no-sandbox"] });
}

// 小さなテストの枠組み.test(名前, async 関数) を並べて run() で実行する.
// jobs 件ずつ同時に動かす(既定は1件ずつ.画面のテストは tools/test-ui.js が4件ずつにする).
// 同期のテストのように,前のテストの続きを操作するものは1件ずつのままにする.落ちたテストは最後にもう一度まとめて出す.
function suite(title) {
  const tests = [];
  return {
    test: (name, fn) => tests.push({ name, fn }),
    async run(ctx, jobs = 1) {
      let ok = 0, next = 0;
      const fails = [], t0 = Date.now(), times = [];
      console.log(`${title}(${tests.length} 件,同時に ${jobs} 件ずつ)`);
      const worker = async () => {
        while (next < tests.length) {
          const t = tests[next++];
          const s = Date.now();
          try { await t.fn(ctx); ok++; console.log("  ok   " + t.name); }
          catch (e) { const msg = String(e && e.message || e).split("\n").join("\n       "); fails.push([t.name, msg]); console.log("  FAIL " + t.name + "\n       " + msg); }
          times.push([Date.now() - s, t.name]);
        }
      };
      await Promise.all(Array.from({ length: jobs }, worker));
      if (fails.length) { console.log("\n落ちたテスト:"); fails.forEach(([n, m]) => console.log("  FAIL " + n + "\n       " + m)); }
      if (tests.length >= 20) { console.log("\n時間のかかったテスト:"); times.sort((a, b) => b[0] - a[0]).slice(0, 8).forEach(([ms, n]) => console.log(`  ${(ms / 1000).toFixed(1).padStart(5)} 秒  ${n.slice(0, 60)}`)); }
      console.log(`\n${ok} 件合格,${fails.length} 件失敗(${Math.round((Date.now() - t0) / 1000)} 秒)`);
      return fails.length;
    }
  };
}

module.exports = { serve, launch, suite, ROOT };
