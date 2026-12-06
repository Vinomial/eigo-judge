// 画面のテスト:1週間のふりかえり(週の最初に開いたときのカード・画面・おすすめ),お知らせから対象の場所へ飛ぶ.tools/test-ui.js から読み込む
"use strict";
const assert = require("assert");
const { open, overflowX, textOverlaps } = require("./helpers");

// 先週と前の週に解答を入れる(文法は先週の方が正答率が高い.先週の WA に理由を付ける)
const seed = () => {
  const DAY = 864e5, wk = weekStart().getTime(), lw = wk - 7 * DAY, pw = wk - 14 * DAY;
  const G = GRAM.slice(0, 20).map(q => q.id), W = WORDS.slice(0, 10).map(q => q.id);
  const att = [];
  G.slice(0, 10).forEach((id, i) => att.push([id, pw + i * 60000, i < 4])); // 前の週:文法 4/10
  G.slice(0, 10).forEach((id, i) => att.push([id, lw + DAY + i * 60000, i < 8])); // 先週:文法 8/10
  W.forEach((id, i) => att.push([id, lw + 2 * DAY + i * 60000, i < 5])); // 先週:単語 5/10
  S.att = att;
  S.why = { [G[8]]: { r: "gram", t: lw + DAY }, [G[9]]: { r: "gram", t: lw + DAY }, [W[7]]: { r: "vocab", t: lw + 2 * DAY } };
  S.stamps = { [dateKey(Date.now() - DAY)]: Date.now() - DAY }; // 昨日のスタンプ(「おかえり」を出さない)
  S.prefs.revSeen = null; S.prefs.revOpen = null; save();
  return { G, W };
};

module.exports = T => {
  T.test("ふりかえり:週の最初に開くと先週の AC 数・伸びた分野・間違えた理由・おすすめを1枚で出し,週に1回だけ", async () => {
    const p = await open({ width: 375 });
    await p.evaluate(seed);
    p.keepNews = true;
    await p.reload();
    const r = await p.evaluate(() => {
      const el = document.querySelector(".revfx");
      const z = reviewData();
      return { shown: !!el, text: el ? el.textContent : "", ac: z.cur.ac, n: z.cur.n, days: z.cur.days, grow: z.grow && z.grow.d, why: z.whys.map(x => x.join(":")), recs: [...document.querySelectorAll(".revfx [data-rv]")].map(b => b.dataset.rv) };
    });
    assert.ok(r.shown, "ふりかえりのカードが出ない");
    assert.strictEqual(r.ac, 13); assert.strictEqual(r.n, 20); assert.strictEqual(r.days, 2);
    assert.strictEqual(r.grow, "grammar", "伸びた分野が文法にならない");
    assert.deepStrictEqual(r.why, ["gram:2", "vocab:1"]);
    assert.ok(/AC/.test(r.text) && /伸びた分野/.test(r.text) && /文法の誤解/.test(r.text) && /来週のおすすめ/.test(r.text), "カードの項目が足りない");
    assert.strictEqual(r.recs[0], "why:gram", "いちばん多い理由の解き直しが最初にない");
    assert.ok(!(await overflowX(p)), "カードが横にはみ出す");
    // 閉じたらホームの「やること」とお知らせから消え,開き直しても出ない
    const r2 = await p.evaluate(() => { document.querySelector("#rv-close").click(); return { home: !!document.querySelector(".revhome"), bell: notices().some(n => n.id === "review") }; });
    assert.ok(!r2.home && !r2.bell, "閉じたあとも残る");
    await p.reload();
    assert.ok(!(await p.$(".revfx")), "同じ週に2回出る");
    await p.done();
  });
  T.test("ふりかえり:カードが出せなかったときはホームのやることとお知らせに出し,画面で週を行き来でき,おすすめから解ける", async () => {
    const p = await open({ width: 320 });
    await p.evaluate(seed);
    await p.evaluate(() => { S.prefs.revSeen = weekKey(); save(); go("home"); });
    const h = await p.evaluate(() => ({ home: !!document.querySelector(".revhome"), bell: notices().some(n => n.id === "review") }));
    assert.ok(h.home && h.bell, "ホームのやること・お知らせにふりかえりがない");
    await p.click(".revhome");
    const s = await p.evaluate(() => ({ view, rows: document.querySelectorAll(".revdoms tbody tr").length, grow: (document.querySelector(".revdoms tr.grow") || {}).textContent || "", home: (go("home"), !!document.querySelector(".revhome")) }));
    assert.strictEqual(s.view, "review");
    assert.strictEqual(s.rows, 2, "分野ごとの表が出ない");
    assert.ok(/文法/.test(s.grow), "伸びた分野の行が光らない");
    assert.ok(!s.home, "画面を開いたあともホームに残る");
    await p.evaluate(() => go("review"));
    assert.ok(!(await overflowX(p)), "ふりかえりの画面が横にはみ出す");
    assert.deepStrictEqual(await textOverlaps(p), [], "ふりかえりの画面で文字が重なる");
    const nav = await p.evaluate(() => {
      document.querySelector("#rv-prev").click();
      const prevWk = document.querySelector(".revstats b").textContent; // 前の週:AC 4
      document.querySelector("#rv-next").click();
      const nextDisabled = document.querySelector("#rv-next").disabled;
      document.querySelector('[data-rv^="why:"]').click();
      return { prevWk, nextDisabled, solving: view === "list" && !!pState && /間違えた理由/.test(pState.title || document.body.textContent) };
    });
    assert.strictEqual(nav.prevWk, "4", "前の週に移れない");
    assert.ok(nav.nextDisabled, "今週より先に進める");
    assert.ok(nav.solving, "おすすめから解き直しを始められない");
    await p.done();
  });
  T.test("お知らせ:押すと対象の場所(次のごほうび・まだのミッション・復習)へ飛び,そこを光らせる", async () => {
    const p = await open({ width: 375 });
    const r = await p.evaluate(() => {
      const out = {};
      const list = notices();
      const ev = list.find(n => n.id === "event"), ms = list.find(n => n.id === "mission");
      out.evJump = ev && ev.jump; out.msJump = ms && ms.jump;
      openNotices();
      document.querySelector('.ntrow[data-nt="event"]').click();
      const t = document.querySelector(".evstep:not(.got)");
      out.ev = view === "event" && t.classList.contains("jumpflash") && Math.abs(t.getBoundingClientRect().top - document.querySelector("#scroller").getBoundingClientRect().top) < 120;
      go("home"); openNotices();
      document.querySelector('.ntrow[data-nt="missions"]').click();
      out.ms = view === "missions" && document.querySelector(".msrow:not(.done)").classList.contains("jumpflash");
      return out;
    });
    assert.strictEqual(r.evJump, ".evstep:not(.got)");
    assert.ok(r.ev, "イベントの次のごほうびへ飛ばない");
    assert.ok(r.ms, "まだのミッションへ飛ばない");
    // 復習の時期が来た問題
    const d = await p.evaluate(() => {
      const now = Date.now(); S.srs = {}; WORDS.slice(0, 6).forEach(w => { S.srs[w.id] = { due: now - 1000, t: now - 1e6, iv: 1 }; }); save();
      go("home"); openNotices();
      document.querySelector('.ntrow[data-nt="drill"]').click();
      return view === "drill" && document.querySelector("#dr-due").classList.contains("jumpflash");
    });
    assert.ok(d, "復習の時期の場所へ飛ばない");
    await p.done();
  });
};
