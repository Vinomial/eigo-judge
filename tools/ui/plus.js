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

  T.test("聞き取り:🔊 の音だけで単語を4つから選び,ls_ の id で記録する(意味の問題とは別).判定後は選択肢の意味と解説.いろいろな練習に AC / WA と選ぶモード", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      window.__said = []; const real = say; say = (t, rate) => { window.__said.push([t, rate || 0.9]); return real; }; // 読み上げた語を見る
      go("modes"); const sec = !!document.querySelector("#md-listen .spstat"), btns = [...document.querySelectorAll("#md-listen [data-listen]")].map(b => b.dataset.listen);
      document.querySelector('#md-listen [data-listen="auto"]').click();
      const out = { sec, btns, dom: pState.dom, n: pState.queue.length };
      const q = pState.item.q, st = pState.st;
      out.word = !!document.querySelector(".lsbig"); out.choices = [...document.querySelectorAll(".choice:not(.idk) .ct")].map(e => e.textContent);
      out.hasRight = out.choices.includes(q.w);
      document.getElementById("ls-slow").click();
      const k = st.choices.indexOf(q.id);
      document.querySelector(`.choice[data-i="${k}"]`).click();
      out.res = (S.res["ls_" + q.id] || {}).last; out.wordRes = !!S.res[q.id];
      out.ed = (document.querySelector("#result .editorial") || {}).textContent || "";
      out.cw = document.querySelectorAll(".choice .cw").length;
      out.q = q.w; out.unit = JSON.stringify(unitOfId("ls_" + q.id));
      return out;
    });
    await p.waitForTimeout(400);
    const said = await p.evaluate(() => window.__said);
    assert.ok(r.sec, "いろいろな練習に聞き取りの記録が出ない");
    assert.deepStrictEqual(r.btns, ["auto", "due", "wa", "ac", "new"]);
    assert.deepStrictEqual([r.dom, r.n, r.word], ["listen", 10, true]);
    assert.ok(r.hasRight && r.choices.length === 4, JSON.stringify(r.choices));
    assert.ok(said.some(([t, rate]) => t === r.q && rate === 0.6), "「ゆっくり」で読まない");
    assert.ok(said.some(([t, rate]) => t === r.q && rate === 0.9), "問題を出したときに読まない");
    assert.deepStrictEqual([r.res, r.wordRes], ["AC", false], "ls_ で記録していない(意味の問題と混ざった)");
    assert.match(r.ed, /聞こえた単語/);
    assert.strictEqual(r.cw, 4, "判定のあとに選択肢の意味が出ない");
    assert.strictEqual(r.unit, JSON.stringify({ dom: "listen", id: r.unit && JSON.parse(r.unit).id }));
    await p.done();
  });

  T.test("覚えた単語の見通し:復習の段から,定着した単語の今・1週間後・1か月後と,試験日の見込みを出す(ホームの試験日の帯にも)", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const now = Date.now();
      WORDS.slice(0, 30).forEach((w, i) => { S.srs[w.id] = { box: 5, due: now + 30 * DAY, t: now }; record(w.id, true, now - 20 * DAY + i); });
      WORDS.slice(30, 50).forEach((w, i) => { S.srs[w.id] = { box: 4, due: now + 2 * DAY, t: now }; record(w.id, true, now - 3 * DAY + i); });
      S.goal = { v: 600, t: now - DAY, d: dateKey(now + 60 * DAY) }; save();
      const f = wordForecast();
      recTab = "study"; go("record");
      const el = document.getElementById("wfc");
      go("home");
      return { cur: f.cur, rows: f.rows.map(x => x[1]), exam: f.exam, shown: !!el && /定着/.test(el.textContent), home: (document.querySelector(".plwf") || {}).textContent || "" };
    });
    assert.strictEqual(r.cur, 30);
    assert.ok(r.rows[1] > 30 && r.rows[1] <= 50, `1週間後の見込み(${r.rows})`);
    assert.ok(r.rows[2] >= r.rows[1] && r.rows[3] >= r.rows[2], `見込みが減っている(${r.rows})`);
    assert.ok(r.exam && r.exam.ac >= 50, JSON.stringify(r.exam));
    assert.ok(r.shown, "記録の学習に見通しが出ない");
    assert.match(r.home, /試験日には約 \d+ 語/);
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("家庭菜園:種を植えて,時間と学習した日数で実り,収穫したおやつを相棒にただであげられる(なかよしが上がり,コインは減らない).畑はコインで広げられる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      S.badges = Object.fromEntries(BADGES.slice(0, 60).map(b => [b.id, 1])); // コインを用意する
      S.prefs.pet = "pet:cat"; save();
      go("play"); const launch = !!document.querySelector('.lbtn[data-go="garden"]');
      go("garden");
      const out = { launch, plots: document.querySelectorAll(".gdplot").length, price: GD_SEEDS.orange.price };
      const c0 = coinsSpent();
      document.querySelector('[data-gdo="1"]').click();
      document.querySelector('[data-gds="orange"]').click();
      out.spent = coinsSpent() - c0;
      out.growing = gdGrowing().length; out.ready0 = gdReadyN();
      // 植えた時刻を13時間前にずらし,今日学習したことにする
      const [k, v] = Object.entries(S.uses).find(([, x]) => x === "seed:orange:1");
      const u = Object.assign({}, S.uses); delete u[k]; u[+k - 13 * HOUR] = v; S.uses = u;
      record(WORDS[0].id, true, Date.now()); save(); renderGarden();
      out.ready = gdReadyN();
      document.querySelector("[data-gdh]").click();
      out.stock = gdStock()["treat:juice"];
      const l0 = petLove().p, s1 = coinsSpent();
      document.querySelector('[data-gdf="treat:juice"]').click();
      out.love = petLove().p - l0; out.spent2 = coinsSpent() - s1; out.stock2 = gdStock()["treat:juice"];
      out.eaten = treatsEaten("pet:cat").length;
      document.getElementById("gd-plot").click(); out.plots2 = gdPlots();
      return out;
    });
    assert.ok(r.launch, "ランチャーに家庭菜園がない");
    assert.strictEqual(r.plots, 2);
    assert.deepStrictEqual([r.spent, r.growing, r.ready0], [r.price, 1, 0]);
    assert.strictEqual(r.ready, 1, "時間と学習がそろっても実らない");
    assert.strictEqual(r.stock, 2);
    assert.ok(r.love > 0, "畑のおやつでなかよしが上がらない");
    assert.deepStrictEqual([r.spent2, r.stock2, r.eaten], [0, 1, 1]);
    assert.strictEqual(r.plots2, 3, "畑を広げられない");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });

  T.test("月のビンゴ:5×5 に月で決まる課題が並び(まん中はフリー),その月の記録で達成し,列がそろうとコイン.マスを押すと「やる」で始められる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      go("play"); const launch = !!document.querySelector('.lbtn[data-go="bingo"]');
      const s0 = bgState(), same = JSON.stringify(bgCard(s0.ym).map(x => x.id)) === JSON.stringify(bgCard(s0.ym).map(x => x.id));
      // 1行目の課題を全部達成させる(数を直接入れる)
      const row = s0.cells.slice(0, 5);
      const c = bgCounts(s0.ym); row.forEach(x => { c[x.k] = Math.max(c[x.k] || 0, x.n); });
      const s1 = bgState();
      go("bingo");
      const cells = document.querySelectorAll(".bgc").length, free = !!document.querySelector(".bgc.free");
      const open = s1.cells.findIndex((x, i) => !x.free && !x.done && i > 4);
      document.querySelector(`.bgc[data-bgc="${open}"]`).click();
      const act = (document.querySelector(".bgsel [data-act]") || {}).dataset;
      // ほかの所を押してもビンゴの画面にならない(data-bg は <html> の背景の柄にも使っている)
      go("play"); document.querySelector("#main").click(); const stay = view === "play" && !document.querySelector(".bgcard");
      const part = coinParts().find(x => x.name === "月のビンゴ");
      return { stay, launch, same, ids: s0.cells.filter(x => !x.free).length, lines: s1.lines.length, c: s1.c, cells, free, act: act && act.act, part: !!part };
    });
    assert.ok(r.launch, "ランチャーにビンゴがない");
    assert.ok(r.same);
    assert.strictEqual(r.ids, 24);
    assert.ok(r.lines >= 1 && r.c >= 50, `列がそろってもコインが出ない(${r.lines} · ${r.c})`);
    assert.deepStrictEqual([r.cells, r.free, r.part], [25, true, true]);
    assert.ok(r.act, "マスを押しても「やる」が出ない");
    assert.ok(r.stay, "あそぶの画面を押すとビンゴが出る");
    assert.ok(!(await overflowX(p)));
    await p.done();
  });
};
