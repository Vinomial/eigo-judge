// 画面のテスト:ガチャの中身(ラインナップ)・ガチャの品を試す・アプリのアイコンの反映.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("ガチャの中身:そのガチャで出る品を珍しさごとに確率つきで並べ,種類と「持っていない品だけ」で絞れる.確率を足すと100%", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      go("gacha"); document.querySelector('[data-gview="list"]').click();
      const n = document.querySelectorAll(".gitem").length, pool = bannerPool(activeKey());
      const sum = pool.reduce((a, x) => a + itemRate(x), 0);
      document.querySelector('[data-gkind="theme"]').click();
      const themes = document.querySelectorAll(".gitem").length;
      return { n, all: pool.length, sum, themes, themeN: pool.filter(x => kindOf(x.id) === "theme").length };
    });
    assert.strictEqual(r.n, r.all, "中身の数が合わない");
    assert.ok(Math.abs(r.sum - 1) < 1e-9, `確率の合計が ${r.sum}`);
    assert.strictEqual(r.themes, r.themeN, "種類で絞れない");
    assert.ok(!(await overflowX(p)), "中身の一覧が横にはみ出した");
    await p.done();
  });

  T.test("ガチャの品を試す:中身からガチャのテーマを試せ,ほかの画面に移ると元に戻る.アイコンもタブとヘッダーで試せる", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => { gachaView = "list"; go("gacha"); });
    await p.click('[data-gtry]');
    const tried = await p.evaluate(() => [document.documentElement.dataset.theme, !!THEME_BY.get(document.documentElement.dataset.theme).gacha]);
    assert.ok(tried[1], "ガチャのテーマを試せない");
    await p.evaluate(() => { document.querySelector('[data-gkind="appicon"]').click(); });
    await p.click('[data-gtryicon]');
    const icon = await p.evaluate(() => ({ fav: document.querySelector('link[rel="icon"]').href.startsWith("data:"), logo: document.querySelector("#hdr-logo img").src.startsWith("data:") }));
    assert.deepStrictEqual(icon, { fav: true, logo: true }, "アイコンを試せない");
    await p.evaluate(() => go("play"));
    const back = await p.evaluate(() => ({ theme: document.documentElement.dataset.theme, fav: document.querySelector('link[rel="icon"]').getAttribute("href") }));
    assert.deepStrictEqual(back, { theme: "auto", fav: "icons/icon.svg" }, "ほかの画面に移っても元に戻らない");
    await p.done();
  });

  T.test("アプリのアイコン:使うとヘッダーの横とタブに出て,ホーム画面に追加するときの画像(apple-touch-icon)も PNG で差しかわる", async () => {
    const p = await open();
    await p.evaluate(() => { S.uses = { [Date.now()]: "gacha2:std:100:appicon:mint" }; save(); useItem("appicon", "appicon:mint"); applyLook(); });
    await p.waitForTimeout(400);
    const r = await p.evaluate(() => ({ logo: document.querySelector("#hdr-logo img").src.startsWith("data:image/svg"), touch: document.querySelector('link[rel="apple-touch-icon"]').href.slice(0, 22) }));
    assert.ok(r.logo, "ヘッダーにアイコンが出ない");
    assert.strictEqual(r.touch, "data:image/png;base64,", "ホーム画面用の画像が差しかわらない");
    await p.evaluate(() => { useItem("appicon", "appicon:std"); applyLook(); });
    assert.strictEqual(await p.evaluate(() => document.querySelector('link[rel="apple-touch-icon"]').getAttribute("href")), "icons/apple-touch-icon.png");
    await p.done();
  });

  T.test("ヘッダー:ゲームのボタン(相棒・ガチャ)は置かず,あそぶのタブの相棒から相棒の部屋が開く.狭い画面でも題は1行で,ヘッダーがはみ出さない", async () => {
    for (const w of [320, 375]) {
      const p = await open({ width: w });
      assert.deepStrictEqual(await p.evaluate(() => [!!document.querySelector("#hdr-pet"), !!document.querySelector("#hdr-gacha")]), [false, false], "ヘッダーにゲームのボタンがある");
      await p.evaluate(() => { useItem("pet", "pet:penguin"); save(); go("play"); });
      assert.ok(await p.evaluate(() => !!document.querySelector(".petcard svg.pet")), "あそぶに相棒がいない");
      await p.click('.lbtn[data-go="closet"]');
      assert.strictEqual(await p.evaluate(() => view), "closet");
      const r = await p.evaluate(() => { const h = document.querySelector("header h1"); return { lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight || 20)), right: document.querySelector(".hdr-r").getBoundingClientRect().right <= innerWidth }; });
      assert.ok(r.lines <= 1 && r.right, `${w}px でヘッダーが崩れた(${JSON.stringify(r)})`);
      assert.ok(!(await overflowX(p)));
      await p.done();
    }
  });
  T.test("ヘッダー:ミッション(今日のまだのデイリーの数)とプレゼント(受け取れる数)を数字つきで出し,押すとその画面へ移る.すべての機能のボタンは置かない", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      render();
      const n = dailyState().filter(x => !x.done).length, g = giftCount();
      const badge = id => { const b = document.querySelector(id + " .nbadge"); return b ? +b.textContent : 0; };
      const out = { menu: !!document.querySelector("#hdr-menu"), ms: badge("#hdr-ms"), n, gift: badge("#hdr-gift"), g };
      document.querySelector("#hdr-ms").click(); out.v1 = view;
      document.querySelector("#hdr-gift").click(); out.v2 = view;
      return out;
    });
    assert.strictEqual(r.menu, false, "すべての機能のボタンが残っている");
    assert.ok(r.n > 0); assert.strictEqual(r.ms, r.n, "ミッションの数が合わない");
    assert.strictEqual(r.gift, r.g, "プレゼントの数が合わない");
    assert.deepStrictEqual([r.v1, r.v2], ["missions", "gifts"]);
    await p.done();
  });
};
