// 画面のテスト:相棒ごとのなかよし度とごほうび・高級なおやつ・ブックマークの分野.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("なかよし度:相棒ごとにたまり,レベルが上がるほど上がりにくい.レベルでコインと品(相棒ごとのステッカー・称号など)がもらえる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      useItem("pet", "pet:cat"); save();
      const H = 3600000, t0 = Date.now() - 10 * H;
      const c0 = coinsEarned(), n0 = normalRewards().c;
      // 王様のケーキ(120)を1時間おきに4つ.最初だけからっぽなので2倍(+120) → 600 pt
      S.uses = {}; for (let i = 0; i < 4; i++) S.uses[t0 + i * H] = "treat:royalcake@pet:cat";
      save();
      const cat = loveOf("pet:cat"), pen = loveOf("pet:penguin");
      return {
        needs: [1, 2, 3, 9].map(loveNeed), cat: [cat.p, cat.lv], pen: [pen.p, pen.lv],
        stk: ownsItem("stk:love-cat"), title: ownsItem("title:love-cat"), ribbon: ownsItem("wear:loveribbon"), room: ownsItem("room:lovehouse"),
        penTitle: ownsItem("title:love-penguin"), coins: loveCoins().c, earned: coinsEarned() - c0 - (normalRewards().c - n0) // おやつの通常ミッションの分は別
      };
    });
    assert.deepStrictEqual(r.needs, [15, 20, 25, 55], "上がるほど必要な pt が増えない");
    assert.deepStrictEqual(r.cat, [600, 14]);
    assert.deepStrictEqual(r.pen, [0, 1], "ほかの相棒のなかよし度まで上がった");
    assert.ok(r.stk && r.title && r.ribbon && !r.room, "レベルのごほうびの品が違う");
    assert.ok(!r.penTitle, "なかよしでない相棒の称号を持っている");
    assert.strictEqual(r.coins, 20 + 30 + 40 + 50 + 60 + 70 + 80 + 90 + 120 + 150);
    assert.strictEqual(r.earned, r.coins, "ごほうびのコインがコインに入らない");
    // ホームのカードと相棒の部屋に出る
    await p.evaluate(() => go("play"));
    assert.match(await p.textContent(".petcard .love"), /なかよし Lv\.14/);
    assert.match(await p.textContent(".petcard"), /Lv\.15 のごほうび/);
    await p.evaluate(() => { closetTab = "pet"; go("closet"); });
    assert.ok(await p.evaluate(() => document.querySelectorAll(".loverow").length >= 3), "相棒の部屋になかよし度の一覧がない");
    assert.ok(!(await overflowX(p)), "相棒の部屋が横にはみ出した");
    // ペンギンに替えると,ペンギンのなかよし度(Lv.1)になる.おやつはペンギンにあげたことになる
    const r2 = await p.evaluate(() => {
      useItem("pet", "pet:penguin"); S.earn = { 1: "skill:2000-01-01:stamp:cat:3000" }; save();
      feedPet("treat:cookie");
      return { lv: petLove().lv, last: Object.values(S.uses).pop(), cat: loveOf("pet:cat").lv };
    });
    assert.deepStrictEqual(r2, { lv: 1, last: "treat:cookie@pet:penguin", cat: 14 });
    await p.done();
  });

  T.test("高級なおやつ:なかよし Lv. が足りないとあげられず,ショップにも条件が出る", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      useItem("pet", "pet:cat"); S.earn = { 1: "skill:2000-01-01:stamp:cat:3000" }; save();
      const n0 = Object.keys(S.uses).length;
      feedPet("treat:melon");
      const blocked = Object.keys(S.uses).length === n0;
      shopTab = "treat"; go("shop");
      const shop = document.querySelector("#main").textContent;
      return { blocked, cond: /なかよし Lv\.3 から/.test(shop), btn: !!document.querySelector('[data-feed="treat:melon"]') };
    });
    assert.ok(r.blocked, "Lv.1 で高級メロンをあげられた");
    assert.ok(r.cond && !r.btn, "ショップに条件が出ない(またはあげるボタンが出ている)");
    await p.done();
  });

  T.test("ブックマーク:単語だけ・文法だけなど,分野を選んで解ける(解き直しの画面とブックマークの画面)", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      WORDS.slice(0, 3).forEach(w => setMark(w.id, { on: true }));
      GRAM.slice(0, 2).forEach(q => setMark(q.id, { on: true }));
      save(); go("drill");
      const btns = [...document.querySelectorAll("[data-mkdom]")].map(b => b.dataset.mkdom);
      document.querySelector('[data-mkdom="word"]').click();
      const q = pState.queue.map(u => u.dom);
      pState = null; go("marks");
      const labs = [...document.querySelectorAll(".mklab")].map(x => x.textContent);
      return { btns, q, labs, go: document.querySelector("#mk-go").textContent };
    });
    assert.deepStrictEqual(r.btns, ["word", "grammar"]);
    assert.deepStrictEqual(r.q, ["word", "word", "word"], "単語だけにならない");
    assert.deepStrictEqual(r.labs, ["対象", "分野", "順番"]);
    assert.match(r.go, /単語の 3 問/, "選んだ分野が覚えられていない");
    assert.ok(!(await overflowX(p)), "ブックマークの画面が横にはみ出した");
    await p.done();
  });
};
