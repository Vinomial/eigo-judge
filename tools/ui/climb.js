// 画面のテスト:自動で次への待ち時間・精進グラフ・定理の木・根拠の文を選ぶ練習・ボスのレベル.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX } = require("./helpers");

// 今の問題(単語・文法)を正解で答える
const answerOk = p => p.evaluate(() => { const q = pState.item.q; document.querySelectorAll("#qcard .choice")[pState.st.order.indexOf(q.a)].click(); });

module.exports = T => {
  T.test("自動で次へ:待ち時間を選べ,短いときは止めるボタンを出さずに進む.最後の問題では自動で終えずに止まる(☆ を付けられる)", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(() => {
      S.prefs.notes = 10; save();
      const ids = GRAM.slice(0, 2).map(q => q.id);
      startSolve("grammar", ids[0], ids, "テスト", "list");
    });
    assert.ok(await p.evaluate(() => document.getElementById("auto-ms").hidden), "自動で次へが切れているのに待ち時間が出ている");
    await p.click(".psets > summary");
    await p.check("#auto-next");
    assert.ok(!(await p.evaluate(() => document.getElementById("auto-ms").hidden)), "待ち時間を選べない");
    await p.selectOption("#auto-ms", "300");
    assert.strictEqual(await p.evaluate(() => S.prefs.autoMs), 300);
    await answerOk(p);
    assert.ok(!(await p.evaluate(() => !!document.getElementById("auto-hold"))), "短い待ち時間で止めるボタンが出た");
    await p.waitForFunction(() => pState && pState.qi === 1, null, { timeout: 2000 });
    assert.ok(await p.isVisible(".prevmark .qmark"), "進んだあとに前の問題の ☆ が出ない");
    // 最後の問題:AC でも止まる
    await answerOk(p);
    await p.waitForTimeout(700);
    const r = await p.evaluate(() => ({ stay: !!pState && pState.qi === 1, note: !!document.querySelector(".autolast"), mark: !!document.querySelector("#qcard .qmark") }));
    assert.deepStrictEqual(r, { stay: true, note: true, mark: true }, "最後の問題で止まらない");
    await p.done();
  });

  T.test("精進グラフ:初めて AC した問題を色ごとに積み上げ,数と難易度の合計を切り替えられる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const now = Date.now(), easy = WORDS.filter(w => w.d < 400).slice(0, 3), hard = GRAM.filter(q => q.d >= 1600).slice(0, 2);
      easy.forEach((w, i) => record(w.id, true, now - 3 * DAY + i));
      hard.forEach((q, i) => record(q.id, true, now - DAY + i));
      record(easy[0].id, true, now - 1000); // 同じ問題の2回目の AC は数えない
      record(GRAM[0].id, false, now - 500); // WA は数えない
      save(); recTab = "study"; go("record");
      const polys = document.querySelectorAll("#climb svg polygon").length, sumN = document.getElementById("climb-sum").textContent;
      document.querySelector('[data-clm="metric:d"]').click();
      const sumD = document.getElementById("climb-sum").textContent, dsum = easy.reduce((a, w) => a + w.d, 0) + hard.reduce((a, q) => a + q.d, 0);
      return { polys, sumN, sumD, dsum, last: climbData().pop().sum };
    });
    assert.ok(r.polys >= 2, "色ごとの面が描かれていない");
    assert.match(r.sumN, /合計 5 問/, r.sumN);
    assert.strictEqual(r.last, r.dsum, "難易度の合計が合わない");
    assert.ok(!(await overflowX(p)), "記録の画面が横にはみ出した");
    await p.done();
  });

  T.test("定理の木:全部の定理を段に並べ,押すと前提とその先が光る.苦手の根本(苦手な前提)と次に固める定理を出す", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const t0 = Date.now() - DAY;
      // T9(前置詞と接続詞)と T5(時・条件の副詞節.前提に T9)を苦手にする
      GRAM.filter(q => q.t === "T9").slice(0, 4).forEach((q, i) => record(q.id, false, t0 + i));
      GRAM.filter(q => q.t === "T5").slice(0, 4).forEach((q, i) => record(q.id, i === 0, t0 + 10 + i));
      save(); go("thmtree");
      const nodes = document.querySelectorAll("[data-tt]").length;
      document.querySelector('[data-tt="T5"]').click();
      const pre = [...document.querySelectorAll(".ttn.ttpre")].map(b => b.dataset.tt).sort(), post = document.querySelectorAll(".ttn.ttpost").length;
      const bar = document.getElementById("ttbar").textContent;
      return { nodes, all: Object.keys(THM).length, pre, post, bar, depth: thmDepth().T52 > thmDepth().T22 };
    });
    assert.strictEqual(r.nodes, r.all, "定理が全部並んでいない");
    assert.deepStrictEqual(r.pre, ["T34", "T9"], "前提が光らない");
    assert.ok(r.post >= 3, "その先の定理が光らない");
    assert.match(r.bar, /前提の「前置詞と接続詞」も苦手/, "苦手の根本が出ない");
    assert.ok(r.depth, "前提より上の段に並んでいない");
    await p.click("#ttbar [data-go='thm']");
    assert.strictEqual(await p.evaluate(() => pState && GRAM_BY.get(pState.id).t), "T5", "その定理の練習が始まらない");
    await p.evaluate(() => { backToList(); });
    assert.strictEqual(await p.evaluate(() => view), "thmtree", "練習のあと定理の木に戻らない");
    assert.ok(!(await overflowX(p)), "定理の木が横にはみ出した");
    await p.done();
  });

  T.test("根拠の文:長文の練習で入れると,答えのほかに根拠の文を選ぶ.選ぶまで提出できず,判定で根拠の正誤を出して記録する.本番には出ない", async () => {
    const p = await open({ width: 375 });
    const id = await p.evaluate(() => READING.find(x => !x.part6 && x.qs.length === 3 && typeof x.s[x.qs[0].ev[0]] === "string").id);
    await p.evaluate(id => { S.prefs.notes = 10; save(); startSolve("reading", id, [id], "テスト", "list"); }, id);
    await p.check("#ev-on");
    assert.ok(await p.evaluate(() => S.prefs.evPick && document.querySelectorAll(".evb").length > 3), "本文の文を押せるようにならない");
    // 答えを全部選ぶ(正解)
    await p.evaluate(() => pState.passage.qs.forEach((q, k) => document.querySelectorAll(".rq")[k].querySelector(`.choice[data-i="${q.a}"]`).click()));
    assert.ok(await p.evaluate(() => document.getElementById("submit-btn").disabled), "根拠を選ぶ前に提出できる");
    // 1問目は正しい根拠,2問目と3問目は根拠でない文を選ぶ
    await p.evaluate(() => {
      const ps = pState.passage, evs = new Set(ps.qs.flatMap(q => q.ev.map(evKey)));
      const wrong = [...document.querySelectorAll(".evb")].find(el => !evs.has(+el.dataset.bi));
      document.querySelector(`.evb[data-bi="${evKey(ps.qs[0].ev[0])}"]`).click();
      wrong.click(); wrong.click();
    });
    assert.ok(!(await p.evaluate(() => document.getElementById("submit-btn").disabled)), "根拠を選んでも提出できない");
    await p.click("#submit-btn");
    const r = await p.evaluate(() => ({ ok: document.querySelectorAll(".evres.ok").length, ng: document.querySelectorAll(".evres.ng").length, rec: Object.values(S.evp).map(v => [v.a, v.e]), sum: document.getElementById("rsum").textContent }));
    assert.deepStrictEqual([r.ok, r.ng], [1, 2], "根拠の正誤が出ない");
    assert.deepStrictEqual(r.rec, [[1, 1], [1, 0], [1, 0]], "根拠の結果が記録されない");
    assert.match(r.sum, /根拠の文 1 \/ 3/);
    // 弱点の地図:根拠が違った AC の解き直し
    await p.evaluate(() => { backToList(); go("weakmap"); });
    assert.match(await p.textContent(".evpsum"), /根拠も合っていた 1 問/);
    await p.click("#evp-go");
    assert.strictEqual(await p.evaluate(() => pState.label), "根拠が違った AC");
    // 本番では出さない
    await p.evaluate(() => { backToList(); startContest("reading"); });
    assert.ok(!(await p.evaluate(() => !!document.getElementById("ev-on") || !!document.querySelector(".evb"))), "本番に根拠の文を選ぶ練習が出た");
    await p.done();
  });

  T.test("ボス戦:勝つたびに次の週のボスのレベルが上がり,HP と特性・弱点が増える.特性・弱点でダメージと回復が変わる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      // 2週前と1週前のボスを倒しておく(ボスの定理の問題を毎日別々に AC)
      for (const back of [14, 7]) {
        const t0 = new Date(weekKey() + "T12:00:00").getTime() - back * DAY, k = bossOf(weekKey(t0));
        GRAM.filter(q => q.t === k).slice(0, 40).forEach((q, i) => record(q.id, true, t0 + Math.floor(i / 8) * DAY + i * 60000));
      }
      save();
      const s = bossState(), w1 = bossAll().weeks[weekKey(new Date(weekKey() + "T12:00:00").getTime() - 7 * DAY)];
      go("boss");
      const shown = document.getElementById("main").textContent;
      // 特性と弱点の働き(同じ日の解答)
      const g = GRAM.filter(q => q.t === "T1"), t = Date.now(), mk = (q, ok, i) => [q.id, t + i, ok, q];
      const tr = id => BOSS_TRAITS.find(x => x.id === id);
      const guard = bossFight("T1", [mk(g[0], true, 0), mk(g[1], true, 1)], 1, [tr("guard")]);
      const regen = bossFight("T1", [mk(g[0], true, 0), mk(g[1], false, 1)], 1, [tr("regen")]);
      const combo = bossFight("T1", [mk(g[0], true, 0), mk(g[1], true, 1), mk(g[2], true, 2)], 1, [tr("combo")]);
      return { lv: s.lv, max: s.max, traits: s.traits.length, prevLv: w1.lv, wins: bossWins(), shown: /Lv\.3/.test(shown) && document.querySelectorAll(".btrait").length >= 2, guard: guard.hp, regen: regen.hp, combo: combo.hp, tk: ticketParts().find(x => /ボス戦/.test(x.name)).n };
    });
    assert.strictEqual(r.wins, 2, "前の週のボスに勝てていない");
    assert.deepStrictEqual([r.prevLv, r.lv, r.max, r.traits], [2, 3, 150, 2], "レベル・HP・特性の数が違う");
    assert.ok(r.shown, "ボスの画面にレベルと特性が出ない");
    assert.strictEqual(r.guard, 90, "朝の守り:その日最初の AC がガードされない");
    assert.strictEqual(r.regen, 100, "再生:WA の回復が2倍にならない");
    assert.strictEqual(r.combo, 60, "連撃に弱い:2回目からの +5 が効かない");
    assert.strictEqual(r.tk, 2, "勝った回数だけチケットが入らない");
    await p.done();
  });

  T.test("家具と部屋:ショップで買って壁・左・右・床に1つずつ置け,相棒の後ろに描かれる.押すと相棒だけが動き,部屋は動かない.ホームの枠は大きい", async () => {
    const p = await open({ width: 390 });
    const r = await p.evaluate(() => {
      S.earn = { 1: "skill:2000-01-01:stamp:cat:5000" }; S.prefs.pet = "pet:cat"; save();
      shopTab = "room"; go("shop"); buyItem("room:night");
      shopTab = "furn"; go("shop");
      const tab = !!document.querySelector('[data-stab="furn"]');
      ["furn:sofa", "furn:lamp", "furn:rug", "furn:clock", "furn:shelf"].forEach(id => buyItem(id));
      // 同じ場所(左)は1つだけ:本棚を買って置くとソファーと入れ替わる.置いている物をもう一度押すと片付ける
      const f1 = currentFurn();
      useItem("furn", "furn:sofa");
      const f2 = currentFurn();
      useItem("furn", "furn:sofa");
      const f3 = currentFurn(); useItem("furn", "furn:sofa");
      go("play");
      const box = document.getElementById("pet-tap"), svg = box.querySelector("svg");
      const html = svg.innerHTML, w = box.getBoundingClientRect().width;
      const inG = !!svg.querySelector(".petg") && !svg.querySelector(".petg rect[fill='#1E2A4A']"); // 部屋の背景は相棒の動く部分に入れない
      closetTab = "room"; go("closet");
      const slots = [...document.querySelectorAll("#main h3")].map(h => h.textContent).filter(t => /家具/.test(t)).length;
      return { tab, f1: Object.keys(f1).sort(), left1: f1.left, left2: f2.left, left3: f3.left || null, lamp: html.includes("#F2C94C"), w, inG, slots };
    });
    assert.ok(r.tab, "ショップに家具のタブがない");
    assert.deepStrictEqual(r.f1, ["floor", "left", "right", "wall"], "買ってすぐ置かれていない");
    assert.deepStrictEqual([r.left1, r.left2, r.left3], ["furn:shelf", "furn:sofa", null], "同じ場所の家具が入れ替わらないか,片付けられない");
    assert.ok(r.lamp, "家具が相棒の絵に描かれない");
    assert.ok(r.w >= 100, `部屋があるときのホームの枠が小さい(${r.w})`);
    assert.ok(r.inG, "相棒だけを包む部分がないか,背景まで一緒に動く");
    assert.strictEqual(r.slots, 4, "相棒の部屋に家具の場所が4つ並ばない");
    // ホームのステージ:今日のおすすめの説明が長くても「本番」ボタンがはみ出さない
    await p.evaluate(() => go("home"));
    const out = await p.evaluate(() => { const st = document.querySelector(".hstage").getBoundingClientRect(), b = document.querySelector(".hgo2").getBoundingClientRect(); return b.right <= st.right + 1; });
    assert.ok(out, "「本番」のボタンがステージの外にはみ出した");
    await p.done();
  });

  T.test("バナー:自動で次へ送り,最後の次は最初に戻る.指で左右に送れ,最初から右へ送ると最後に行く", async () => {
    const p = await open({ width: 390 });
    await p.evaluate(() => go("play"));
    const n = await p.evaluate(() => document.querySelectorAll("#hbanners > *").length);
    assert.ok(n >= 3, "バナーが少ない");
    const sel = () => p.evaluate(() => [...document.querySelectorAll(".hbdot")].findIndex(d => d.getAttribute("aria-selected") === "true"));
    // 最後の1枚から自動で最初へ
    await p.evaluate(n => { hbPos = n - 1; bindBanners(); }, n);
    assert.strictEqual(await sel(), n - 1);
    await p.waitForFunction(() => document.querySelector('.hbdot[data-hb="0"]').getAttribute("aria-selected") === "true", null, { timeout: 7000 });
    // 指で右へ送る(最初の前は最後)
    const v = await p.evaluate(() => { document.querySelector(".hbview").scrollIntoView({ block: "center" }); const r = document.querySelector(".hbview").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.move(v.x, v.y); await p.mouse.down(); await p.mouse.move(v.x + 60, v.y, { steps: 5 }); await p.mouse.move(v.x + 120, v.y, { steps: 5 }); await p.mouse.up();
    assert.strictEqual(await sel(), n - 1, "最初から右へ送っても最後に行かない");
    assert.strictEqual(await p.evaluate(() => view), "play", "指で送ったのにバナーが押された");
    await p.done();
  });

  T.test("プレゼントボックス:前に受け取ってから増えたごほうびをもらい方ごとに並べ,ログインスタンプと一緒にまとめて受け取れる.ヘッダーのプレゼントに数が出る", async () => {
    const p = await open({ width: 375, gifts: true });
    const r = await p.evaluate(() => {
      const c0 = coins(), t0 = tickets();
      const now = Date.now();
      WORDS.slice(0, 55).forEach((w, i) => record(w.id, true, now - 1000 + i)); // 通常ミッション(単語 55 語)で2段 → コインとチケット
      save(); go("play");
      const badge = document.querySelector("#hdr-gift .nbadge"), rail = document.querySelectorAll("#hdr-ms, #hdr-gift, #hdr-bell").length;
      const list = giftList(), names = list.map(x => x.name);
      document.getElementById("hdr-gift").click();
      const shown = view === "gifts" && document.querySelectorAll(".giftlist li").length;
      // 受け取る前は,ごほうびのコイン・チケットを持っている数に入れない(毎日の AC の分だけ増える)
      const ac = partCoins(coinParts().find(x => x.name.startsWith("AC"))) + partCoins(coinParts().find(x => x.name.startsWith("新しい問題")));
      const before = [coins() - c0, tickets() - t0], gc = list.reduce((a, x) => a + x.c, 0), gt = list.reduce((a, x) => a + x.t, 0);
      document.getElementById("gift-all").click();
      const got = [coins() - c0, tickets() - t0];
      return { before, ac, gc, gt, got, rail, badge: badge ? +badge.textContent : 0, names, shown, fx: !!document.querySelector(".rwfx"), stamp: stampedToday(), after: giftList().length, cl: claimables().length };
    });
    assert.strictEqual(r.rail, 3, "ヘッダーにミッション・プレゼント・お知らせが並ばない");
    assert.ok(r.badge >= 2, "プレゼントのアイコンに数が出ない");
    assert.ok(r.names.includes("通常ミッション"), JSON.stringify(r.names));
    assert.deepStrictEqual(r.before, [r.ac, 0], "受け取る前からごほうびのコインやチケットを持っている");
    assert.ok(r.got[0] >= r.ac + r.gc && r.got[1] >= r.gt, "受け取ってもコインやチケットが増えない");
    assert.ok(!r.names.some(n => /^AC/.test(n)), "毎日の AC まで並べている");
    assert.ok(r.shown >= 2, "プレゼントボックスに並ばない");
    assert.deepStrictEqual([r.fx, r.stamp, r.after], [true, true, 0], "まとめて受け取れない");
    assert.ok(!(await overflowX(p)), "プレゼントボックスが横にはみ出した");
    await p.click("#rw-ok");
    await p.evaluate(() => go("play"));
    assert.strictEqual(await p.evaluate(() => document.querySelector("#hdr-gift .nbadge")), null, "受け取ったあとも数が残る");
    await p.done();
  });

  T.test("文が「…」で切れない:ショップの説明(マスコットの特技など)・問題一覧の長い単語・ホームなど主な画面で,省略された文がない", async () => {
    for (const w of [320, 375]) {
      const p = await open({ width: w });
      const cut = await p.evaluate(() => {
        S.earn = { 1: "skill:2000-01-01:stamp:cat:50000" }; S.prefs.pet = "pet:cat"; save();
        const out = [], scan = where => document.querySelectorAll("#main *").forEach(e => {
          const cs = getComputedStyle(e);
          if ((cs.textOverflow === "ellipsis" || cs.webkitLineClamp !== "none") && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) && e.textContent.trim()) out.push(`${where}: ${e.textContent.trim().slice(0, 30)}`);
        });
        go("home"); scan("home");
        for (const k of Object.keys(SHOP_TABS)) { shopTab = k; go("shop"); scan("shop:" + k); }
        gachaView = "lineup"; go("gacha"); scan("gacha"); gachaView = "pull";
        for (const v of ["event", "drill", "modes", "features", "missions", "zukan", "boss", "pass", "weakmap", "thmtree", "gifts"]) { go(v); scan(v); }
        for (const k of Object.keys(CLOSET_TABS)) { closetTab = k; go("closet"); scan("closet:" + k); }
        for (const d of ["word", "grammar", "reading"]) { LIST.dom = d; go("list"); scan("list:" + d); }
        return out;
      });
      assert.deepStrictEqual(cut.slice(0, 5), [], `${w}px で「…」で切れた文がある(${cut.length} 件)`);
      await p.done();
    }
  });
};

