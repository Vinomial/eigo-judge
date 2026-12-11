"use strict";
/* 英語ジャッジ:キーボード操作と起動
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- キーボード操作 ---------------- */
// 1〜4(または A〜D): 選択肢を選ぶ.本番では ← → で前後の問題へ移る.
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.target.closest && e.target.closest("svg")) return;
  if (e.target.closest && e.target.closest("input, textarea, select")) return; // 文字を打っている間(つづり入力など)は選ばない
  const card = $("#qcard"); if (!card) return;
  const single = (view === "list" && pState && pState.dom !== "reading" && pState.dom !== "order") // 並べかえは語句を押して並べるので,数字のキーで「わからない」を押さない || (view === "contest" && contestRunning() && !pendingNav && !cState.confirming)
    || (view === "speed" && spState && !spState.done && !spState.lock);
  if (!single) return;
  // 5(または 0)は「わからない」
  const k = e.key.toLowerCase(), idx = "12345".indexOf(k) >= 0 ? "12345".indexOf(k) : k === "0" ? 4 : "abcd".indexOf(k);
  if (idx >= 0) {
    const b = card.querySelectorAll(".choice")[idx];
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  } else if (view === "contest" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
    const b = $(e.key === "ArrowRight" ? "#next-btn" : "#prev-btn");
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  }
});

// ブラウザに保存データを消されにくくする(対応している環境のみ)
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* noop */ }
// ガチャの「深海」を使っていた人は,id が "midnight" から "deepsea" に変わったので設定を読みかえる(ショップの「深夜」と重なっていた)
if (S.prefs.theme === "midnight" && !(S.owned || {}).midnight && ownsGacha("deepsea")) S.prefs.theme = "deepsea";
repriceItems(); // 値段の見直し(js/theme.js.全部の品がそろってから)
giftInit(); // プレゼントボックスの受け取りの記録がなければ,今の数を受け取ったことにする(js/gift.js)
applyLook(); // テーマ・フォント・タブのアイコン(js/shop.js)
startEmoji(); // 絵文字を画像にする(js/emoji.js)
applyEstD();
EST_SEEN = S.att.length; // これより後の解答で動いた難易度を「自分の解答で動いた」として履歴に残す
restoreContest();
unlockCheck(); // 前から使っている人は,今解放されている段階を見たことにする(起動のたびに知らせない)
render();
comebackFx(); // 何日かあいて戻ってきたら「おかえり」(js/bonus.js)
reviewFx(); // 週の最初に開いたとき,先週のふりかえり(js/review.js)
gachaNewsFx(); // 新しいガチャが来ていたら,開いたときに1回だけ知らせる(js/gacha.js.おかえりが出ているときは次に開いたとき)
if (window.Sync) { Sync.on(onSyncChange); Sync.start(); }
