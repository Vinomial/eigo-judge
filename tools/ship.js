// 公開を1回で行う(npm run ship).使い方:
//   npm run ship                       … コミットの題は更新履歴の最新の題
//   npm run ship -- -m "コミットの題"   … 題を指定する
//   npm run ship -- --trailer "Co-Authored-By: …"  … コミットの最後に行を足す(何回でも)
// 手順:絵文字の画像を写す → npm run release(?v= を上げ,更新履歴を確かめ,npm test)→ 同期と規則のテスト(Java があれば)→ コミット → push
//   → GitHub Actions のテストと公開を見届ける.
//   GitHub 側の一時的な不具合で公開(deploy)だけが失敗したときは,手で動かし直す(workflow_dispatch.2回まで).
//   push しても処理が始まらないときも,手で動かす.テストが落ちたときは,落ちたところを出して止まる.
// 先に更新履歴を足しておく(npm run log -- "題" "項目" …).GitHub CLI(gh)にログインしておく.
"use strict";
const path = require("path");
const vm = require("vm");
const fs = require("fs");
const { execSync, spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PAGES = "https://vinomial.github.io/eigo-judge/";
const say = m => console.log(m);
const fail = m => { console.error("× " + m); process.exit(1); };
const sh = (cmd, quiet = true) => execSync(cmd, { cwd: ROOT, encoding: "utf8", stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit" });
const trySh = cmd => { try { return sh(cmd); } catch (e) { return null; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 引数
const args = process.argv.slice(2), trailers = [];
let msg = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "-m") msg = args[++i];
  else if (args[i] === "--trailer") trailers.push(args[++i]);
}
// GitHub の一時的な不具合と分かる文(このときは動かし直せば通る)
const TRANSIENT = [/Fetching artifact metadata failed/, /No artifacts named "github-pages"/, /Deployment request failed/, /HTTP 5\d\d/, /Server Error/, /Internal server error/i, /Bad Gateway/i];

(async () => {
  if ((trySh("git rev-parse --abbrev-ref HEAD") || "").trim() !== "main") fail("main ブランチで実行してください.");
  if (trySh("gh --version") == null) fail("GitHub CLI(gh)が見つかりません.インストールして gh auth login してください.");

  // 1. 絵文字の画像(新しい絵文字を使っていれば写す)
  spawnSync("node", ["tools/emoji.js"], { cwd: ROOT, stdio: "inherit" });
  // 2. 公開の準備(番号・更新履歴・テスト)
  const r = spawnSync("node", ["tools/release.js"], { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) fail("公開の準備で止まりました(上の × を直してから,もう一度 npm run ship).");
  // 同期とアクセス規則のテスト(GitHub Actions でも回るもの.Java があれば手元でも先に通す)
  if (trySh("java -version 2>&1") != null) {
    for (const s of ["test:sync", "test:rules"]) {
      say(`… npm run ${s}`);
      const out = spawnSync("npm", ["run", "-s", s], { cwd: ROOT, encoding: "utf8" });
      const lines = (out.stdout + out.stderr).split("\n").filter(l => /FAIL|件合格|件失敗|tests? (passed|failed)|合格/.test(l));
      lines.slice(-3).forEach(l => say("  " + l.trim()));
      if (out.status !== 0) fail(`npm run ${s} が通りません.`);
    }
  } else say("… Java がないので,同期と規則のテストは GitHub Actions に任せます");

  // 3. コミットと push
  if (!(trySh("git status --porcelain") || "").trim()) fail("変更がありません.");
  if (!msg) { const c = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/changelog.js"), "utf8"), c); msg = c.window.CHANGELOG[0].title; }
  const full = trailers.length ? `${msg}\n\n${trailers.join("\n")}` : msg;
  sh("git add -A");
  spawnSync("git", ["commit", "-q", "-F", "-"], { cwd: ROOT, input: full, stdio: ["pipe", "inherit", "inherit"] });
  const sha = sh("git rev-parse HEAD").trim();
  say(`✓ コミット ${sha.slice(0, 7)}「${msg}」`);
  const pu = spawnSync("git", ["push", "-q", "origin", "main"], { cwd: ROOT, stdio: "inherit" });
  if (pu.status !== 0) fail("push できませんでした.");
  say("✓ push しました.GitHub Actions のテストと公開を待ちます(4〜6分ほど)…");

  // 4. 見届ける
  const runs = () => { const out = trySh(`gh run list --commit ${sha} --limit 10 --json databaseId,status,conclusion,event,createdAt`); try { return out ? JSON.parse(out) : []; } catch (e) { return []; } };
  const t0 = Date.now(), seen = new Set(), handled = new Set(); // handled:もう扱った失敗の回(動かし直したあと,新しい回が出るまで待つ)
  let retries = 0, dispatched = false;
  while (Date.now() - t0 < 30 * 60 * 1000) {
    await sleep(15000);
    const list = runs();
    if (!list.length) {
      if (!dispatched && Date.now() - t0 > 90 * 1000) { trySh("gh workflow run test.yml --ref main"); dispatched = true; say("… push で処理が始まらないので,手で動かしました"); }
      continue;
    }
    const latest = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (handled.has(latest.databaseId)) continue;
    if (latest.status !== "completed") { if (!seen.has(latest.databaseId)) { seen.add(latest.databaseId); say(`… 処理中(${latest.event})`); } continue; }
    if (latest.conclusion === "success") { say(`\n✓ 公開しました:${PAGES}(反映まで1分ほどかかることがあります)`); process.exit(0); }
    // 失敗:どこで落ちたか
    const log = trySh(`gh run view ${latest.databaseId} --log-failed`) || "";
    const deployOnly = /^deploy\t/m.test(log) && !/^test\t/m.test(log);
    if ((deployOnly || TRANSIENT.some(re => re.test(log))) && retries < 2) {
      retries++; handled.add(latest.databaseId);
      say(`… GitHub 側の一時的な不具合で公開に失敗しました.動かし直します(${retries} 回目)`);
      trySh("gh workflow run test.yml --ref main");
      await sleep(20000);
      continue;
    }
    console.error(log.split("\n").filter(l => /FAIL|Error|error|×|failed/.test(l)).slice(-25).join("\n"));
    fail(`GitHub Actions で失敗しました(gh run view ${latest.databaseId} --log-failed で全部見られます).公開はされていません(前の版のまま).`);
  }
  fail("30分待っても終わりませんでした.gh run list で確かめてください.");
})();
