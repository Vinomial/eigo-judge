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
    await p.evaluate(() => go("home"));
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

  T.test("ヘッダーの相棒の部屋:今の相棒の顔のボタンで相棒の部屋が開く.狭い画面でも題は1行で,ヘッダーがはみ出さない", async () => {
    for (const w of [320, 375]) {
      const p = await open({ width: w });
      const before = await p.evaluate(() => !!document.querySelector("#hdr-pet svg") && !document.querySelector("#hdr-pet svg.pet"));
      assert.ok(before, "相棒がいないときに足あとが出ない");
      await p.evaluate(() => { useItem("pet", "pet:penguin"); save(); render(); });
      assert.ok(await p.evaluate(() => !!document.querySelector("#hdr-pet svg.pet")), "相棒の顔が出ない");
      await p.click("#hdr-pet");
      assert.strictEqual(await p.evaluate(() => view), "closet");
      const r = await p.evaluate(() => { const h = document.querySelector("header h1"); return { lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight || 20)), right: document.querySelector(".hdr-r").getBoundingClientRect().right <= innerWidth }; });
      assert.ok(r.lines <= 1 && r.right, `${w}px でヘッダーが崩れた(${JSON.stringify(r)})`);
      assert.ok(!(await overflowX(p)));
      await p.done();
    }
  });
};
