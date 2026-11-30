// Firestore のアクセス規則(firestore.rules)のテスト.エミュレーターで動かす.
// 使い方: npm run test:rules   (Java が必要.初回は npm install)
// エミュレーターは firebase.json の設定で起動する.
"use strict";
const fs = require("fs");
const path = require("path");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, getDoc, setDoc, deleteDoc, collection, getDocs } = require("firebase/firestore");

(async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-eigo",
    firestore: { rules: fs.readFileSync(path.join(__dirname, "..", "firestore.rules"), "utf8"), host: "127.0.0.1", port: 8080 }
  });
  const alice = env.authenticatedContext("alice").firestore();
  const bob = env.authenticatedContext("bob").firestore();
  const anon = env.unauthenticatedContext().firestore();
  const ok = { data: JSON.stringify({ att: [] }), updatedAt: Date.now(), ver: 2 };
  let n = 0;
  const t = async (name, p) => { await p; n++; console.log("ok  " + name); };

  await t("本人は自分の文書を作れる", assertSucceeds(setDoc(doc(alice, "users/alice"), ok)));
  await t("本人は自分の文書を読める", assertSucceeds(getDoc(doc(alice, "users/alice"))));
  await t("本人は自分の文書を更新できる", assertSucceeds(setDoc(doc(alice, "users/alice"), { ...ok, updatedAt: Date.now() + 1 })));
  await t("他人の文書は読めない", assertFails(getDoc(doc(bob, "users/alice"))));
  await t("他人の文書は書けない", assertFails(setDoc(doc(bob, "users/alice"), ok)));
  await t("他人の文書は消せない", assertFails(deleteDoc(doc(bob, "users/alice"))));
  await t("ログインしていない人は読めない", assertFails(getDoc(doc(anon, "users/alice"))));
  await t("ログインしていない人は書けない", assertFails(setDoc(doc(anon, "users/anon"), ok)));
  await t("一覧の取得(全員の文書を読む)はできない", assertFails(getDocs(collection(alice, "users"))));
  await t("決まった項目以外は書けない", assertFails(setDoc(doc(alice, "users/alice"), { ...ok, admin: true })));
  await t("data が文字列でなければ書けない", assertFails(setDoc(doc(alice, "users/alice"), { ...ok, data: { att: [] } })));
  await t("data が大きすぎれば書けない", assertFails(setDoc(doc(alice, "users/alice"), { ...ok, data: "x".repeat(900001) })));
  await t("data がちょうど上限なら書ける", assertSucceeds(setDoc(doc(alice, "users/alice"), { ...ok, data: "x".repeat(900000) })));
  await t("users 以外の場所には書けない", assertFails(setDoc(doc(alice, "other/x"), ok)));
  await t("users の下の別の場所には書けない", assertFails(setDoc(doc(alice, "users/alice/sub/x"), ok)));
  await t("本人は自分の文書を消せる", assertSucceeds(deleteDoc(doc(alice, "users/alice"))));
  // みんなの解答(stats)
  const st = { a: "w1:1:812,g1:0:640", n: 2, updatedAt: Date.now(), v: 1 };
  await t("stats:本人は自分の分を書ける", assertSucceeds(setDoc(doc(alice, "stats/alice"), st)));
  await t("stats:ログインしている人は他人の分も読める", assertSucceeds(getDoc(doc(bob, "stats/alice"))));
  await t("stats:ログインしている人は一覧を読める", assertSucceeds(getDocs(collection(bob, "stats"))));
  await t("stats:ログインしていない人は読めない", assertFails(getDocs(collection(anon, "stats"))));
  await t("stats:他人の分は書けない", assertFails(setDoc(doc(bob, "stats/alice"), st)));
  await t("stats:他人の分は消せない", assertFails(deleteDoc(doc(bob, "stats/alice"))));
  await t("stats:決まった項目以外は書けない(メールアドレスなど)", assertFails(setDoc(doc(alice, "stats/alice"), { ...st, email: "a@example.com" })));
  await t("stats:大きすぎれば書けない", assertFails(setDoc(doc(alice, "stats/alice"), { ...st, a: "x".repeat(200001) })));
  await t("stats:本人は自分の分を消せる", assertSucceeds(deleteDoc(doc(alice, "stats/alice"))));
  // 問題の報告
  const { addDoc } = require("firebase/firestore");
  const rp = { id: "g1", why: "answer", text: "B も正解では", ver: 58, uid: "alice", t: Date.now() };
  await t("reports:ログインしている人は報告を書ける", assertSucceeds(addDoc(collection(alice, "reports"), rp)));
  await t("reports:他人の uid では書けない", assertFails(addDoc(collection(bob, "reports"), rp)));
  await t("reports:ログインしていない人は書けない", assertFails(addDoc(collection(anon, "reports"), rp)));
  await t("reports:決まった理由以外は書けない", assertFails(addDoc(collection(alice, "reports"), { ...rp, why: "spam" })));
  await t("reports:長すぎる文は書けない", assertFails(addDoc(collection(alice, "reports"), { ...rp, text: "x".repeat(501) })));
  await t("reports:報告は読めない(作者が管理画面で読む)", assertFails(getDocs(collection(alice, "reports"))));
  // 週間コンテスト
  const we = { nick: "たろう", ac: 7, n: 11, sec: 480, perf: 1020, t: Date.now() };
  await t("weekly:自分の結果を書ける", assertSucceeds(setDoc(doc(alice, "weekly/2026-11-30/e/alice"), we)));
  await t("weekly:同じ週の結果は直せない(1回だけ)", assertFails(setDoc(doc(alice, "weekly/2026-11-30/e/alice"), { ...we, ac: 11 })));
  await t("weekly:他人の結果は書けない", assertFails(setDoc(doc(bob, "weekly/2026-11-30/e/alice"), we)));
  await t("weekly:ログインしている人は全員分を読める", assertSucceeds(getDocs(collection(bob, "weekly/2026-11-30/e"))));
  await t("weekly:ログインしていない人は読めない", assertFails(getDocs(collection(anon, "weekly/2026-11-30/e"))));
  await t("weekly:正解数が問題数を超えると書けない", assertFails(setDoc(doc(bob, "weekly/2026-11-30/e/bob"), { ...we, ac: 12 })));
  await t("weekly:メールアドレスなどは書けない", assertFails(setDoc(doc(bob, "weekly/2026-11-30/e/bob"), { ...we, email: "b@example.com" })));
  await t("weekly:長すぎる名前は書けない", assertFails(setDoc(doc(bob, "weekly/2026-11-30/e/bob"), { ...we, nick: "x".repeat(17) })));
  await t("weekly:問題ごとの正誤 r を書ける", assertSucceeds(setDoc(doc(bob, "weekly/2026-12-07/e/bob"), { ...we, r: "10110011101" })));
  await t("weekly:r が 0 と 1 以外なら書けない", assertFails(setDoc(doc(alice, "weekly/2026-12-07/e/alice"), { ...we, r: "10x" })));
  await t("weekly:週の形でない場所には書けない", assertFails(setDoc(doc(bob, "weekly/abc/e/bob"), we)));
  await t("weekly:他人の結果は消せない", assertFails(deleteDoc(doc(bob, "weekly/2026-11-30/e/alice"))));
  await t("weekly:自分の結果は消せる", assertSucceeds(deleteDoc(doc(alice, "weekly/2026-11-30/e/alice"))));
  // レートのランキング
  const rk = { nick: "たろう", all: 812, word: 900, grammar: null, reading: 640, n: 5, updatedAt: Date.now() };
  await t("ranks:自分の分を書ける", assertSucceeds(setDoc(doc(alice, "ranks/alice"), rk)));
  await t("ranks:自分の分を直せる", assertSucceeds(setDoc(doc(alice, "ranks/alice"), { ...rk, all: 850 })));
  await t("ranks:他人の分は書けない", assertFails(setDoc(doc(bob, "ranks/alice"), rk)));
  await t("ranks:ログインしている人は一覧を読める", assertSucceeds(getDocs(collection(bob, "ranks"))));
  await t("ranks:ログインしていない人は読めない", assertFails(getDocs(collection(anon, "ranks"))));
  await t("ranks:レートが数でなければ書けない", assertFails(setDoc(doc(alice, "ranks/alice"), { ...rk, all: "812" })));
  await t("ranks:決まった項目以外は書けない", assertFails(setDoc(doc(alice, "ranks/alice"), { ...rk, email: "a@example.com" })));
  await t("ranks:自分の分は消せる", assertSucceeds(deleteDoc(doc(alice, "ranks/alice"))));
  await env.cleanup();
  console.log(`\n${n} 件のテストに合格しました`);
  process.exit(0);
})().catch(e => { console.error("失敗:", e.message || e); process.exit(1); });
