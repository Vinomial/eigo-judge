// 画面のテスト:ショップとテーマ.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open } = require("./helpers");

module.exports = T => {
  T.test("ショップ:フォント・アイコン・演出を買って使え,ほかの端末用に S.owned に入る", async () => {
    const p = await open();
    const r = await p.evaluate(async () => {
      const now = Date.now(); for (let i = 0; i < 600; i++) record(ALLQ[i][1].id, true, now - i); save();
      shopTab = "icon"; go("shop");
      document.querySelector('[data-buy="icon:emoji"]').click();
      shopTab = "font"; renderShop(); document.querySelector('[data-buy="font:maru"]').click();
      shopTab = "fx"; renderShop(); document.querySelector('[data-buy="fx:stars"]').click();
      go("home");
      return { emo: document.querySelectorAll("#nav .emo").length, font: getComputedStyle(document.documentElement).getPropertyValue("--font-ja").trim(), fx: currentItem("fx"), owned: Object.keys(S.owned).sort(), spent: coinsSpent(), want: ["font:maru", "fx:stars", "icon:emoji"].reduce((a, id) => a + ITEM_BY.get(id).price, 0) };
    });
    assert.strictEqual(r.emo, 5, "タブのアイコンが絵文字にならない");
    assert.match(r.font, /Zen Maru Gothic/);
    assert.strictEqual(r.fx, "fx:stars");
    assert.deepStrictEqual(r.owned, ["font:maru", "fx:stars", "icon:emoji"]);
    assert.strictEqual(r.spent, r.want);
    await p.evaluate(() => { useItem("icon", "icon:pixel"); });
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll("#nav .emo").length), 5, "持っていないアイコンに変わった");
    await p.evaluate(() => { useItem("icon", "icon:line"); });
    assert.strictEqual(await p.evaluate(() => document.querySelectorAll("#nav svg:not(.pix)").length), 5, "標準のアイコンに戻らない");
    await p.done();
  });

  T.test("ショップ:コインは記録から数え,足りなければ買えず,買うとテーマが変わり,再読み込みしても残る.試したテーマは画面を移ると戻る", async () => {
    const p = await open();
    assert.strictEqual(await p.evaluate(() => coins()), 0);
    await p.evaluate(() => go("shop"));
    assert.ok(await p.isDisabled('[data-buy="floss"]'), "コインがないのに買える");
    await p.click('[data-try="floss"]');
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), "floss", "試せない");
    await p.evaluate(() => go("home"));
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), "auto", "試したテーマが戻らない");
    const earned = await p.evaluate(() => {
      const now = Date.now();
      for (let i = 0; i < 130; i++) record(ALLQ[i][1].id, true, now - i);
      record(ALLQ[0][1].id, true, now + 5); // 同じ問題・同じ日の2回目の AC は数えない
      save(); return coinsEarned() - evCoins().c - missionCoins("daily").c - missionCoins("weekly").c - normalRewards().c - passTotals().c - ghostWins().length * GHOST_COIN; // イベントとミッション(通常ミッションも)・月のパス・先週の自分に勝った日の分は別に数える
    });
    // AC 130(問題ごとに1日1回)+ 1日20問以上の日 10 + 初めての AC 130 + 週の目標(50問で15,100問で15)(イベントの節目の分は別に数える)
    assert.strictEqual(earned, 130 + 10 + 130 + 30, "コインの数え方が違う");
    await p.evaluate(() => go("shop"));
    await p.click('[data-buy="floss"]');
    const r = await p.evaluate(() => ({ theme: document.documentElement.dataset.theme, owned: !!S.owned.floss, left: coins() - (coinsEarned() - ITEM_BY.get("floss").price), bg: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() }));
    assert.deepStrictEqual([r.theme, r.owned, r.left, r.bg.toUpperCase()], ["floss", true, 0, "#FBF3FA"]);
    await p.reload();
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), "floss", "再読み込みでテーマが戻った");
    await p.evaluate(() => { go("shop"); });
    await p.click('[data-use="dark"]');
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.tone), "dark");
    await p.done();
  });

  // テーマを6組に分けて,組ごとに別のテストにする(1つのテストだと40秒かかり,同時に動かしても全体が短くならないため)
  for (let part = 0; part < 6; part++) T.test(`全テーマで全画面が描け,横にはみ出さない(${part + 1}/6)`, async () => {
    const p = await open({ width: 375 });
    const bad = await p.evaluate(part => {
      const out = []; S.owned = Object.fromEntries(THEMES.map(t => [t.id, 1])); S.uses = Object.fromEntries(GACHA_THEMES.map((t, i) => [i + 1, `gacha:${t.id}:60`])); // ガチャ限定のテーマも
      for (const t of THEMES.filter((_, i) => i % 6 === part)) {
        setTheme(t.id);
        for (const v of ["home", "list", "contest", "record", "defs", "shop", "modes"]) { go(v); const sc = document.getElementById("scroller"); if (sc.scrollWidth > sc.clientWidth) out.push(t.id + ":" + v); }
      }
      return out;
    }, part);
    assert.deepStrictEqual(bad, []);
    await p.done();
  });

  T.test("品物の id は重ならない(ショップのテーマ「深夜」とガチャの「深海」が同じ id で,深夜が買えなかった件).前の記録も読みかえる", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const ids = Object.values(ITEMS).flat().map(x => x.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
      S.earn = { 1: "skill:2000-01-01:stamp:cat:3000" }; save();
      const before = ownsItem("midnight");
      buyItem("midnight");
      const bought = !!(S.owned || {}).midnight;
      // 前の版でガチャの深海を引いた記録("midnight")は,深海として持っていることになる
      S.uses = Object.assign({}, S.uses, { [Date.now() + 9]: "gacha2:std:100:midnight" }); save();
      return { dup: [...new Set(dup)], before, bought, deep: ownsItem("deepsea"), name: ITEM_BY.get("midnight").name };
    });
    assert.deepStrictEqual(r.dup, [], "同じ id の品物がある");
    assert.ok(!r.before && r.bought, "深夜のテーマが買えない");
    assert.strictEqual(r.name, "深夜");
    assert.ok(r.deep, "前の記録の深海が持っていることにならない");
    await p.done();
  });
};
