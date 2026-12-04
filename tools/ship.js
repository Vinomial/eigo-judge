// 公開を1回で行う(npm run ship).使い方:
//   npm run ship                       … コミットの題は更新履歴の最新の題
//   npm run ship -- -m "コミットの題"   … 題を指定する
//   npm run ship -- --trailer "Co-Authored-By: …"  … コミットの最後に行を足す(何回でも)
//   npm run ship -- --safe             … 手元で全部のテストを通してから push する(前のやり方.遅いが,落ちる版を push しない)
// 手順(ふつう):絵文字の画像を写す → ?v= を上げ,更新履歴を確かめる → 速い検査だけ(lint・データの検査・合わせ方.数秒)
//   → コミット → push → GitHub Actions(画面のテストと同期・規則のテストを別々の機械で同時に)を見届ける.
//   待っている間に手元でも全部のテストを回し,手元で落ちたらすぐ知らせて GitHub の処理を止める(どちらにしても,テストに落ちた版は公開されない).
//   GitHub 側の一時的な不具合で公開(deploy)だけが失敗したときは,手で動かし直す(workflow_dispatch.2回まで).
//   push しても処理が始まらないときも,手で動かす.テストが落ちたときは,落ちたところを出して止まる.
// 先に更新履歴を足しておく(npm run log -- "題" "項目" …).GitHub CLI(gh)にログインしておく.
"use strict";
const path = require("path");
const vm = require("vm");
const fs = require("fs");
const os = require("os");
const { execSync, spawnSync, spawn } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PAGES = "https://vinomial.github.io/eigo-judge/";
const say = m => console.log(m);
let local = null; // 手元で回している全部のテスト
const fail = m => { if (local && local.child.exitCode == null) local.child.kill(); console.error("× " + m); process.exit(1); };
const sh = (cmd, quiet = true) => execSync(cmd, { cwd: ROOT, encoding: "utf8", stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit" });
const trySh = cmd => { try { return sh(cmd); } catch (e) { return null; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hasJava = () => trySh("java -version 2>&1") != null;
const run = (cmd, args) => spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" }).status === 0;

// 引数
const args = process.argv.slice(2), trailers = [];
let msg = null, safe = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "-m") msg = args[++i];
  else if (args[i] === "--trailer") trailers.push(args[++i]);
  else if (args[i] === "--safe") safe = true;
}
// GitHub の一時的な不具合と分かる文(このときは動かし直せば通る)
const TRANSIENT = [/has timed out/, /Fetching artifact metadata failed/, /No artifacts named "github-pages"/, /Deployment request failed/, /HTTP 5\d\d/, /Server Error/, /Internal server error/i, /Bad Gateway/i];
// 全部のテスト(画面・同期・規則).Java がなければ同期と規則は GitHub に任せる
const FULL = `npm run -s test:ui${hasJava() ? " && npm run -s test:sync && npm run -s test:rules" : ""}`;

(async () => {
  if ((trySh("git rev-parse --abbrev-ref HEAD") || "").trim() !== "main") fail("main ブランチで実行してください.");
  if (trySh("gh --version") == null) fail("GitHub CLI(gh)が見つかりません.インストールして gh auth login してください.");

  // 1. 絵文字の画像(新しい絵文字を使っていれば写す)
  spawnSync("node", ["tools/emoji.js"], { cwd: ROOT, stdio: "inherit" });
  // 2. 公開の準備(番号・更新履歴)と検査
  if (safe) {
    if (!run("node", ["tools/release.js"])) fail("公開の準備で止まりました(上の × を直してから,もう一度 npm run ship).");
    if (hasJava()) for (const s of ["test:sync", "test:rules"]) { say(`… npm run ${s}`); if (!run("npm", ["run", "-s", s])) fail(`npm run ${s} が通りません.`); }
  } else {
    if (!run("node", ["tools/release.js", "--no-test"])) fail("公開の準備で止まりました(上の × を直してから,もう一度 npm run ship).");
    say("… 速い検査(lint・データの検査・合わせ方)");
    for (const [c, a] of [["npx", ["eslint", "."]], ["node", ["tools/check.js"]], ["node", ["tools/test-merge.js"]]]) {
      const out = spawnSync(c, a, { cwd: ROOT, encoding: "utf8" });
      if (out.status !== 0) { console.error(out.stdout + out.stderr); fail(`${c} ${a.join(" ")} が通りません.`); }
    }
    say("✓ 速い検査に合格");
  }

  // 3. コミットと push
  if (!(trySh("git status --porcelain") || "").trim()) fail("変更がありません.");
  if (!msg) { const c = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/changelog.js"), "utf8"), c); msg = c.window.CHANGELOG[0].title; }
  const full = trailers.length ? `${msg}\n\n${trailers.join("\n")}` : msg;
  sh("git add -A");
  spawnSync("git", ["commit", "-q", "-F", "-"], { cwd: ROOT, input: full, stdio: ["pipe", "inherit", "inherit"] });
  const sha = sh("git rev-parse HEAD").trim();
  say(`✓ コミット ${sha.slice(0, 7)}「${msg}」`);
  if (spawnSync("git", ["push", "-q", "origin", "main"], { cwd: ROOT, stdio: "inherit" }).status !== 0) fail("push できませんでした.");
  say("✓ push しました.GitHub Actions のテストと公開を待ちます(3分ほど)…");

  // 4. 待つ間に,手元でも全部のテストを回す(落ちたらすぐ知らせる)
  if (!safe) {
    const logFile = path.join(os.tmpdir(), `eigo-judge-ship-${process.pid}.log`), out = fs.openSync(logFile, "w");
    local = { child: spawn("sh", ["-c", FULL], { cwd: ROOT, stdio: ["ignore", out, out] }), logFile };
    say("… 手元でも全部のテストを回しています");
  }
  const localFailed = () => local && local.child.exitCode != null && local.child.exitCode !== 0;
  const localTail = () => fs.readFileSync(local.logFile, "utf8").split("\n").filter(l => /FAIL|件合格|件失敗|^\s{7}\S|Error/.test(l)).slice(-25).join("\n");

  // 5. GitHub Actions を見届ける
  const runs = () => { const o = trySh(`gh run list --commit ${sha} --limit 10 --json databaseId,status,conclusion,event,createdAt`); try { return o ? JSON.parse(o) : []; } catch (e) { return []; } };
  const t0 = Date.now(), seen = new Set(), handled = new Set(); // handled:もう扱った失敗の回(動かし直したあと,新しい回が出るまで待つ)
  let retries = 0, dispatched = false, localOk = false;
  while (Date.now() - t0 < 30 * 60 * 1000) {
    await sleep(10000);
    if (local && !localOk && local.child.exitCode === 0) { localOk = true; say("✓ 手元の全部のテストに合格"); }
    const list = runs();
    const latest = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (localFailed()) {
      console.error(localTail());
      if (latest && latest.status !== "completed") trySh(`gh run cancel ${latest.databaseId}`);
      fail("手元のテストで落ちました.GitHub の処理も止めました(公開はされず,前の版のまま).直してから npm run ship し直してください.");
    }
    if (!latest) {
      if (!dispatched && Date.now() - t0 > 90 * 1000) { trySh("gh workflow run test.yml --ref main"); dispatched = true; say("… push で処理が始まらないので,手で動かしました"); }
      continue;
    }
    if (handled.has(latest.databaseId)) continue;
    if (latest.status !== "completed") { if (!seen.has(latest.databaseId)) { seen.add(latest.databaseId); say(`… GitHub で処理中(${latest.event})`); } continue; }
    if (latest.conclusion === "success") {
      if (local && local.child.exitCode == null) local.child.kill(); // GitHub で同じテストに通ったので,手元の分は止める
      say(`\n✓ 公開しました:${PAGES}(反映まで1分ほどかかることがあります.push から ${Math.round((Date.now() - t0) / 1000)} 秒)`);
      process.exit(0);
    }
    // 失敗:どこで落ちたか(ジョブの名前が行の頭に付く.ui / sync はテスト,deploy は公開)
    const log = trySh(`gh run view ${latest.databaseId} --log-failed`) || "";
    const deployOnly = /^deploy\t/m.test(log) && !/^(ui|sync|test)\t/m.test(log);
    if ((deployOnly || (TRANSIENT.some(re => re.test(log)) && !/FAIL/.test(log))) && retries < 2) {
      retries++; handled.add(latest.databaseId);
      say(`… GitHub 側の一時的な不具合で公開に失敗しました.動かし直します(${retries} 回目)`);
      trySh("gh workflow run test.yml --ref main");
      continue;
    }
    console.error(log.split("\n").filter(l => /FAIL|Error|error|×|failed/.test(l)).slice(-25).join("\n"));
    fail(`GitHub Actions で失敗しました(gh run view ${latest.databaseId} --log-failed で全部見られます).公開はされていません(前の版のまま).`);
  }
  fail("30分待っても終わりませんでした.gh run list で確かめてください.");
})();
