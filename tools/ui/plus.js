// 画面のテスト:試験日からの計画・文法の「なぜ」・長文の読む速さ・語順の並べかえ・相棒のおつかい・先週の自分と対戦・すごろく・定理カード.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

module.exports = T => {
  T.test("語順の並べかえ:訳を見て語句を押して並べ,正しい順なら AC.上の行を押すと外せる.od_ の id で記録し,解説に正しい英文", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = { n: ORD_WORDS.length };
      const w = ORD_WORDS[0], ch = ordChunks(w.ex);
      out.join = ch.join(" ") === ordToks(w.ex).join(" ");
      go("modes"); document.querySelector('#md-order [data-act="order"]').click();
      out.dom = pState.dom;
      // 1問目:正しい順に押す(一度まちがえて外す)
      const q = pState.item.q, chunks = ordChunks(q.ex), st = pState.st;
      const press = i => document.querySelector(`#od-box [data-oi="${i}"]`).click();
      press(st.order.find(i => i !== 0)); document.querySelector('#od-box [data-ok="0"]').click(); out.removed = st.pick.length === 0;
      chunks.forEach((_, i) => press(i));
      document.querySelector("#od-ok").click();
      out.ok = S.res["od_" + q.id] && S.res["od_" + q.id].last;
      out.ed = (document.querySelector("#result .editorial") || {}).textContent || "";
      out.ex = q.ex;
      // 2問目:逆順で WA
      document.querySelector("#next-btn").click();
      const q2 = pState.item.q, c2 = ordChunks(q2.ex);
      c2.map((_, i) => i).reverse().forEach(i => document.querySelector(`#od-box [data-oi="${i}"]`).click());
      const same = c2.slice().reverse().join(" ") === c2.join(" ");
      document.querySelector("#od-ok").click();
      out.ng = same ? "WA" : S.res["od_" + q2.id].last;
      out.unit = JSON.stringify(unitOfId("od_" + q2.id));
      return out;
    });
    assert.ok(r.n >= 300, `並べかえの問題が少ない(${r.n})`);
    assert.ok(r.join, "かたまりをつなげても元の文にならない");
    assert.strictEqual(r.dom, "order");
    assert.ok(r.removed, "並べた語句を外せない");
    assert.strictEqual(r.ok, "AC");
    assert.ok(r.ed.includes(r.ex), "解説に正しい英文がない");
    assert.strictEqual(r.ng, "WA");
    assert.match(r.unit, /"dom":"order"/);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("文法の「なぜ」:練習で文法を AC すると使った定理を4つから選び,選ぶまで解説をたたむ.結果を残して傾向で数え,選び違えた問題を解き直せる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      const pre = window.THM_PRE || {};
      out.noNear = GRAM.slice(0, 200).every(q => { const c = tpkChoices(q); const near = new Set([...(pre[q.t] || []), ...Object.keys(pre).filter(x => (pre[x] || []).includes(q.t))]); return c.length === 4 && c.includes(q.t) && !c.some(x => x !== q.t && near.has(x)); });
      const [a, b] = GRAM.slice(5, 7);
      startSolve("grammar", a.id, [a.id, b.id], "テスト", "list");
      document.querySelectorAll(".choice")[pState.st.order.indexOf(a.q === undefined ? a.a : a.a)].click();
      out.box = !!document.querySelector("#tpick"); out.hidden = document.querySelector("#result .editorial").hidden;
      document.querySelector(`[data-tpk="${a.t}"]`).click();
      out.e1 = S.tpk[a.id].e; out.open = !document.querySelector("#result .editorial").hidden;
      document.querySelector("#next-btn").click();
      document.querySelectorAll(".choice")[pState.st.order.indexOf(b.a)].click();
      const wrong = [...document.querySelectorAll("[data-tpk]")].find(x => x.dataset.tpk !== b.t); wrong.click();
      out.e2 = S.tpk[b.id].e;
      // WA では出さない・自動で次へのときは出さない
      const c = GRAM[8]; startSolve("grammar", c.id, [c.id], "テスト", "list");
      document.querySelectorAll(".choice")[pState.st.order.indexOf((c.a + 1) % 4)].click(); out.wa = !!document.querySelector("#tpick");
      save(); go("trend");
      out.map = document.getElementById("tpkmap").textContent;
      document.getElementById("tpk-go").click(); out.q = pState.queue.map(u => u.id);
      out.bid = b.id;
      return out;
    });
    assert.ok(r.noNear, "前提の定理が誤りの候補に入っている");
    assert.deepStrictEqual([r.box, r.hidden], [true, true], "AC のあとに定理を選ぶ欄が出ない・解説がたたまれない");
    assert.deepStrictEqual([r.e1, r.open, r.e2, r.wa], [1, true, 0, false]);
    assert.match(r.map, /1 \/ 2 問/);
    assert.deepStrictEqual(r.q, [r.bid]);
    await p.done();
  });

  T.test("長文の読む速さ:練習の長文で1分あたりの語数を結果に出し,傾向に推移を並べる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const ps = READING.filter(x => !x.part6 && !x.tag).slice(0, 3), now = Date.now() - DAY;
      ps.forEach((x, i) => x.qs.forEach(q => record(q.id, true, now + i * 1000, 60000 / x.qs.length * 2))); // 2分で解いた
      save();
      const list = wpmList(), want = ps.map(x => wpmOf(x, 120));
      go("trend");
      return { list: list.map(x => x.wpm), want, text: document.getElementById("wpm").textContent };
    });
    assert.deepStrictEqual(r.list, r.want);
    assert.ok(r.want.every(v => v > 20 && v < 400), JSON.stringify(r.want));
    assert.match(r.text, /語\/分/);
    await p.done();
  });

  T.test("試験日からの計画:記録で試験日を入れるとホームに今日のノルマと残りの日数,予定どおりかを出す.目標の点数を変えても試験日は残る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      go("home"); out.none = (document.querySelector(".plancard") || {}).textContent || "";
      recTab = "score"; go("record");
      const d = dateKey(Date.now() + 100 * DAY);
      document.getElementById("goal-d").value = d; document.getElementById("goal-dset").click();
      out.d = S.goal.d;
      document.getElementById("goal-v").value = "600"; document.getElementById("goal-set").click();
      out.kept = S.goal.d === d && S.goal.v === 600;
      const t = Date.now() - 2 * DAY;
      GRAM.slice(0, 40).forEach((q, i) => record(q.id, q.d0 < 900, t + i * 1000));
      save(); go("home");
      out.card = document.querySelector(".plancard").textContent;
      out.info = planInfo();
      return out;
    });
    assert.match(r.none, /受ける日/);
    assert.ok(r.d && r.kept, "試験日が消えた");
    assert.match(r.card, /あと 100 日/); assert.match(r.card, /今日のノルマ/);
    assert.ok(r.info.quota >= 20 && r.info.quota <= 60, JSON.stringify(r.info));
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("相棒のおつかい:行き先を選んで出すと,時間がたつと帰ってきて,受け取るとコイン(と,ときどきチケット).1日3回まで.まとめて受け取るにも入る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      go("play"); out.dest = document.querySelectorAll("[data-errand]").length;
      document.querySelector('[data-errand="town"]').click();
      out.s1 = errandState(); out.html = document.querySelector(".errand").textContent;
      const part = n => [partCoins(coinParts().find(x => x.name === n)), ticketParts().find(x => x.name === n).n];
      out.mid = errandState(Date.now() + 2 * HOUR).state;
      // 出した時刻を3時間前にずらして,帰ってきたことにする
      const [k, v] = Object.entries(S.uses).find(([, x]) => x === "errand:go:town");
      const u = Object.assign({}, S.uses); delete u[k]; u[+k - 3 * HOUR - 1000] = v; S.uses = u; save(); go("play");
      out.s3 = errandState().state; out.claim = claimables().includes("相棒のおつかい");
      const e = errandState(), rw = errandReward(e.t0, e.k);
      document.getElementById("errand-claim").click();
      out.got = part("相棒のおつかい"); // ほかのごほうび(実績など)と混ざらないよう,おつかいの分だけを見る
      out.rw = rw; out.s4 = errandState().state;
      // 古い記録(AC で帰る版)も読める
      out.old = errandReward(123456, "old").c >= 15;
      // 1日3回まで
      sendErrand("near"); const u2 = Object.assign({}, S.uses); const k2 = Object.keys(u2).find(x => u2[x] === "errand:go:near"); u2[Date.now() + 5] = "errand:back:" + k2; S.uses = u2;
      sendErrand("near"); out.third = errandState().state; go("play"); out.dest3 = document.querySelectorAll("[data-errand]").length;
      return out;
    });
    assert.strictEqual(r.dest, 3);
    assert.deepStrictEqual([r.s1.state, r.s1.k], ["out", "town"]);
    assert.match(r.html, /となり町の市場/);
    assert.strictEqual(r.mid, "out");
    assert.deepStrictEqual([r.s3, r.claim], ["back", true]);
    assert.deepStrictEqual(r.got, [r.rw.c, r.rw.t], "ごほうびが数に入らない");
    assert.ok(r.rw.c >= 15 && r.rw.c <= 30);
    assert.strictEqual(r.s4, "idle");
    assert.ok(r.old);
    assert.deepStrictEqual([r.third, r.dest3], ["out", 0]);
    await p.done();
  });

  T.test("先週の自分と対戦:先週の同じ曜日の AC 数を超えると勝ち(5問以上).勝った日はコイン", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const lw = Date.now() - 7 * DAY;
      WORDS.slice(0, 6).forEach((w, i) => record(w.id, true, lw + i));
      const out = { before: ghostState() };
      WORDS.slice(10, 17).forEach((w, i) => record(w.id, true, Date.now() + i));
      out.after = ghostState(); out.coin = partCoins(coinParts().find(x => x.name === "過去の自分に勝った日"));
      out.live = dateKey(Date.now()) >= GHOST_EPOCH;
      save(); go("play"); out.html = document.querySelector(".ghost").textContent;
      return out;
    });
    assert.deepStrictEqual([r.before.full, r.before.me, r.before.win], [6, 0, false]);
    // GHOST_EPOCH より前の日(GitHub Actions は UTC で動く)は勝ちに数えない
    assert.deepStrictEqual([r.after.me, r.after.win], [7, r.live]);
    assert.strictEqual(r.coin, r.live ? 10 : 0);
    assert.match(r.html, r.live ? /勝ち/ : /あと/);
    await p.done();
  });

  T.test("すごろく:サイコロは今日の問題で1つ・週間コンテストで3つ(AC では増えない).振ると目は記録から決まり,盤は今のマスと先の6マスだけ見え,止まったマスのごほうびが入る", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      WORDS.slice(0, 12).forEach((w, i) => record(w.id, true, Date.now() - 1000 + i));
      save(); go("play");
      out.launch = !!document.querySelector('.lbtn[data-go="sugoroku"]');
      out.d0 = sgState().dice;
      S.daily = { [dateKey(Date.now())]: { t: Date.now(), n: 5, ac: 5 } };
      S.contests = S.contests.concat([{ t: Date.now(), kind: "weekly", wk: weekKey(), items: [], perf: {} }]);
      save(); go("sugoroku");
      const s0 = sgState(); out.dice = s0.dice; out.src = [s0.todayDaily, s0.weekDone];
      out.cells = document.querySelectorAll("#sg-view .sgc").length;
      out.done = document.querySelectorAll(".sgsrc.on").length;
      const c0 = coins(), t0 = tickets();
      sgRollNow();
      const s1 = sgState(); out.pos = s1.pos; out.v = s1.log[0].v; out.fwd = s1.log[0].fwd; out.left = s1.dice; out.land = s1.log[0].land;
      out.gain = [coins() - c0, tickets() - t0]; out.sg = [s1.c, s1.t];
      out.same = JSON.stringify(sgState()) === JSON.stringify(s1);
      return out;
    });
    assert.ok(r.launch, "ランチャーにすごろくがない");
    assert.strictEqual(r.d0, 0, "AC だけでサイコロが増えた");
    assert.deepStrictEqual([r.dice, r.src], [4, [true, true]]);
    assert.strictEqual(r.cells, 7, "見えるマスが今のマスと先の6マスでない");
    assert.strictEqual(r.done, 2);
    assert.ok(r.v >= 1 && r.v <= 6);
    assert.strictEqual(r.pos, r.fwd ? r.v + 2 : r.v);
    assert.strictEqual(r.left, 3 + (r.land === "again" ? 1 : 0));
    assert.deepStrictEqual(r.gain, r.sg, "止まったマスのごほうびが入らない");
    assert.ok(r.same);
    // 演出:振ると画面いっぱいのサイコロが出て,押すと飛ばせる.飛ばしたあとに盤が新しい位置で描かれる
    await p.evaluate(() => { document.getElementById("sg-roll").click(); });
    assert.ok(await p.isVisible(".sgfx .sgcube"), "振る演出が出ない");
    await p.click(".sgfx");
    await p.waitForTimeout(100);
    const after = await p.evaluate(() => ({ fx: !!document.querySelector(".sgfx"), pos: sgState().pos, here: +document.querySelector("#sg-view .sgc.here").dataset.i, busy: sgBusy }));
    assert.deepStrictEqual([after.fx, after.here, after.busy], [false, after.pos, false]);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("つづり入力:単語ごとに AC / WA を記録し,WA の単語・AC 済み・未挑戦だけを解くモードがある", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      WORDS.slice(0, 3).forEach((w, i) => record(SPELL(w.id), true, Date.now() - 5000 + i));
      WORDS.slice(3, 5).forEach((w, i) => record(SPELL(w.id), false, Date.now() - 4000 + i));
      save(); go("modes");
      out.stat = document.querySelector("#md-spell .spstat").textContent.replace(/\s+/g, "");
      out.btns = [...document.querySelectorAll("#md-spell [data-spell]")].map(b => b.dataset.spell);
      document.querySelector('#md-spell [data-spell="wa"]').click();
      out.wa = pState.queue.map(x => x.id).sort();
      go("modes"); document.querySelector('#md-spell [data-spell="ac"]').click();
      out.ac = pState.queue.map(x => x.id).sort();
      go("modes"); document.querySelector('#md-spell [data-spell="new"]').click();
      out.newOk = pState.queue.every(x => !S.res[SPELL(x.id)]);
      out.want = { wa: WORDS.slice(3, 5).map(w => w.id).sort(), ac: WORDS.slice(0, 3).map(w => w.id).sort() };
      return out;
    });
    assert.match(r.stat, /AC3/); assert.match(r.stat, /WA2/);
    assert.deepStrictEqual(r.btns, ["auto", "due", "wa", "ac", "new"]);
    assert.deepStrictEqual(r.wa, r.want.wa);
    assert.deepStrictEqual(r.ac, r.want.ac);
    assert.ok(r.newOk);
    await p.done();
  });

  T.test("定理カード:図鑑の「定理カード」に定理ごとのカードが並び,全問 AC で ★★,押すとその定理を練習できる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const k = Object.keys(THM).find(x => (GRAM_BY_THM.get(x) || []).length >= 10);
      GRAM_BY_THM.get(k).forEach((q, i) => record(q.id, true, Date.now() - 5000 + i));
      save(); zkTab = "thm"; go("zukan");
      const card = document.querySelector(`[data-thc="${k}"]`);
      const out = { n: document.querySelectorAll(".thcard").length, lv: thmCard(k).lv, cls: card.className };
      card.click(); out.v = pState && pState.dom;
      return out;
    });
    assert.ok(r.n >= 20);
    assert.strictEqual(r.lv, 3, "全問 AC で最近の正答率も高いのに ★★★ にならない");
    assert.match(r.cls, /lv3/);
    assert.strictEqual(r.v, "grammar");
    await p.done();
  });

  T.test("コインの見直し:値段を変える前に買った品・お守りは前の値段で数え,プレゼントの仕組みの前からの記録は開いたときに受け取ったことにする(持っているコインが急に減らない)", async () => {
    const p = await open({ width: 375, gifts: true });
    const r = await p.evaluate(() => {
      const x = ITEM_BY.get("floss");
      S.owned = { floss: PRICE_V2 - 1000 }; S.uses = { [PRICE_V2 - 500]: "charm:2026-12-01" };
      const old = coinsSpent();
      S.owned = { floss: PRICE_V2 + 1000 }; S.uses = { [PRICE_V2 + 500]: "charm:2026-12-20" };
      const now = coinsSpent();
      // 前からの記録:実績 5 個があって,受け取りの記録がない
      S.owned = {}; S.uses = {}; S.badges = { a: 1, b: 1, c: 1, d: 1, e: 1 };
      const pending = coins();
      giftInit();
      return { old, now, want: [x.price0 + CHARM_PRICE0, x.price + CHARM_PRICE], p0: x.price0, p: x.price, pending, coins: coins(), earned: coinsEarned(), list: giftList().length };
    });
    assert.deepStrictEqual([r.old, r.now], r.want);
    assert.strictEqual(r.p, r.p0 * 2);
    assert.strictEqual(r.pending, 0, "受け取りの記録が1つもないのに,受け取る前からコインがある");
    assert.deepStrictEqual([r.coins, r.list], [r.earned, 0], "前からの記録のコインが減った");
    await p.done();
  });
};
