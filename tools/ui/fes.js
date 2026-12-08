// 画面のテスト:行事のフェスと告知・相棒の話と絵・絵文字の画像・便利なボタン・期間限定のショップ.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("フェス:クリスマス・お正月などの週はフェスになり,ごほうびが豪華(ガチャチケットの節目・ログインボーナス).1週間前と月の初めに告知する", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const xmas = eventOf("2026-12-21"), ny = eventOf("2026-12-28"), past = eventOf("2025-12-22");
      // クリスマスの週に 230 問を初めて AC(1問 2pt)→ 460 pt でガチャチケット3枚
      const t = new Date("2026-12-22T12:00:00").getTime();
      WORDS.slice(0, 230).forEach((w, i) => record(w.id, true, t + i * 1000));
      save();
      return {
        ids: [xmas.id, ny.id, xmas.sp, past.sp || false], ticket: evTickets(), parts: ticketParts().find(x => x.name === "フェスのごほうび").n,
        login: loginOf("2026-12-21") === EV_LOGIN_SP && loginOf("2026-12-07") === EV_LOGIN,
        soon: evAnnounces(new Date("2026-12-15T12:00:00").getTime()).some(a => a.id === "evsoon"),
        month: evAnnounces(new Date("2027-01-03T12:00:00").getTime()).some(a => a.id === "evmonth"),
        items: EV_SPECIAL.every(s => ITEM_BY.has("pet:ev" + s.id) && THEME_BY.has("ev" + s.id))
      };
    });
    assert.deepStrictEqual(r.ids, ["christmas", "newyear", true, false]);
    assert.strictEqual(r.ticket, 3); assert.strictEqual(r.parts, 3);
    assert.ok(r.login, "フェスのログインボーナスが特別版でない");
    assert.ok(r.soon, "1週間前に予告が出ない"); assert.ok(r.month, "月の初めに今月のイベントが出ない");
    assert.ok(r.items, "フェスの品がそろっていない");
    await p.done();
  });

  T.test("相棒:季節・行事・国・イベントの豆知識を話す.絵は楕円の胴ではなく形を描く(影とほっぺ以外の楕円を使わない)", async () => {
    const p = await open();
    const r = await p.evaluate(() => {
      const oct = petTalkExtra(new Date("2026-10-20T12:00:00").getTime()), dec = petTalkExtra(new Date("2026-12-10T12:00:00").getTime());
      const species = Object.entries(PET_ART).filter(([, a]) => !a.base).map(([k, a]) => [k, (a.body.match(/<ellipse/g) || []).length]);
      return { halloween: oct.some(l => /ハロウィン|Samhain|jack-o'-lantern/.test(l)), month: oct.some(l => /October/.test(l)), xmas: dec.some(l => /Xmas|クリスマス/.test(l)), country: dec.filter(l => l.startsWith("🌏")).length, bad: species.filter(([, n]) => n > 1).map(([k]) => k) };
    });
    assert.ok(r.halloween && r.month && r.xmas, "季節・行事の豆知識がない");
    assert.strictEqual(r.country, 4, "国の豆知識がない");
    assert.deepStrictEqual(r.bad, [], "胴などに楕円を使っている相棒がある");
    await p.done();
  });

  T.test("絵文字:画面の絵文字は画像(icons/emoji)で出す.画像がない絵文字は文字のまま(置きかえをくり返して止まらない)", async () => {
    const p = await open({ width: 375 });
    await p.waitForTimeout(200);
    const n = await p.evaluate(() => document.querySelectorAll("#main img.emoimg").length);
    assert.ok(n > 5, "絵文字が画像になっていない");
    await p.evaluate(() => document.body.insertAdjacentHTML("beforeend", `<p id="emo-x">🦕</p>`)); // 画像を入れていない絵文字
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ noemo: !!document.querySelector("#emo-x .noemo"), alive: 1 + 1 }));
    assert.ok(r.noemo && r.alive === 2, "画像のない絵文字で止まった");
    await p.done();
  });

  T.test("便利なボタン:受け取れるものはまとめて受け取れ,やることがあるとホームとあそぶのタブに赤い点.右下の「解く」で今日のおすすめが始まる", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => go("play"));
    const before = await p.evaluate(() => ({ claim: !!document.querySelector("#claim-all"), home: document.querySelector('#nav [data-v="home"]').classList.contains("hasdot"), play: document.querySelector('#nav [data-v="play"]').classList.contains("hasdot") }));
    assert.deepStrictEqual(before, { claim: true, home: true, play: true });
    await p.click("#claim-all");
    // 受け取ると,プレゼントボックスと同じ演出(rewardFx)で合計を見せる.通知を何枚も重ねない
    const r = await p.evaluate(() => ({ stamp: stampedToday(), login: evLoginToday(), claim: !!document.querySelector("#claim-all"), fx: !!document.querySelector(".rwfx"), toasts: document.querySelectorAll(".toast:not(.out)").length <= 1 }));
    assert.deepStrictEqual(r, { stamp: true, login: true, claim: false, fx: true, toasts: true });
    await p.click("#rw-ok"); await p.waitForFunction(() => !document.querySelector(".rwfx"));
    // 右下の「解く」は,ホームを下へスクロールして上の「今日のおすすめ」が見えなくなると出る
    await p.setViewportSize({ width: 375, height: 520 }); // ホームが短いので,画面を低くして上の帯が見えなくなるようにする
    await p.evaluate(() => go("home"));
    await p.evaluate(() => { const sc = document.getElementById("scroller"); sc.scrollTop = sc.scrollHeight; });
    await p.waitForFunction(() => !document.getElementById("fab-go").classList.contains("away"));
    await p.click("#fab-go");
    assert.match(await p.evaluate(() => pState && pState.label), /今日のおすすめ/);
    await p.done();
  });

  T.test("ショップの期間限定:本日限定セール・今週だけ・季節・イベントの週だけを残りの期間つきでまとめ,そこから買える", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      SHOP_NOW = new Date("2026-12-04T12:00:00").getTime();
      S.earn = { 1: "skill:2000-01-01:stamp:cat:5000" }; save();
      shopTab = "limited"; go("shop");
      const secs = [...document.querySelectorAll(".limsec h3")].map(h => h.textContent);
      const b = document.querySelector(".limsec [data-buy]"), id = b && b.dataset.buy;
      if (b) b.click();
      SHOP_NOW = 0;
      return { secs, bought: !!id && ownsItem(id) };
    });
    assert.ok(r.secs.some(s => /本日限定/.test(s)) && r.secs.some(s => /今週だけ/.test(s)) && r.secs.some(s => /冬の限定品/.test(s)), JSON.stringify(r.secs));
    assert.ok(r.bought, "期間限定の分類から買えない");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });
};
