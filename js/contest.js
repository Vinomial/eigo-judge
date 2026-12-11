"use strict";
/* 英語ジャッジ:本番モード
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 本番モード ---------------- */
function startContest(kind = "all") {
  if (kind === "weekly") { startWeekly(); return; } // 週間コンテスト(js/weekly.js)
  const K = CONTESTS[kind];
  // 最近3回の本番に出た問題と,今 AC の問題を避ける
  const recent = new Set(S.contests.slice(-3).flatMap(c => c.items.map(x => x.id)));
  const pen = id => (recent.has(id) ? 400 : 0) + (statusOf(id) === "AC" ? 150 : 0);
  const passages = READING.filter(toeicOK).map(p => ({ id: p.id, d: passageD(p) }));
  const pps = K.reading ? pickNear(passages, estimate("reading"), K.reading, u => (p => (p.qs.some(q => recent.has(q.id)) ? 400 : 0) + (passageStatus(p) === "AC" ? 150 : 0))(PASS_BY.get(u.id))) : [];
  if (kind === "mock") { startMock(K, recent, pen); return; }
  const items = [
    ...(K.word ? pickNear(WORDS.filter(toeicOK), estimate("word"), K.word, q => pen(q.id)).map(q => ({ dom: "word", q })) : []),
    ...(K.grammar ? pickNear(GRAM, estimate("grammar"), K.grammar, q => pen(q.id)).map(q => ({ dom: "grammar", q })) : []),
    ...pps.flatMap(u => { const p = PASS_BY.get(u.id); return p.qs.map(q => ({ dom: "reading", q, p })); })
  ];
  cState = { kind, items, sts: items.map(it => newSt(it, true)), i: 0, end: Date.now() + K.sec * 1000, done: false, confirming: false };
  stopTimer(); timerId = setInterval(contestTick, 1000);
  persistContest();
  renderContest();
}
// ミニ模試:Part 5(文法)→ Part 6(長文の穴埋め)→ Part 7(長文)の順に並べる.Part 7 は設問の数が p7 に届くまで長文を足す
function startMock(K, recent, pen) {
  const pPen = p => (p.qs.some(q => recent.has(q.id)) ? 400 : 0) + (passageStatus(p) === "AC" ? 150 : 0);
  const near = (list, k) => pickNear(list.map(p => ({ id: p.id, d: passageD(p) })), estimate("reading"), k, u => pPen(PASS_BY.get(u.id))).map(u => PASS_BY.get(u.id));
  const p6 = near(READING.filter(p => p.part6), K.p6);
  const p7 = [];
  for (const p of near(READING.filter(p => !p.part6), READING.length)) {
    if (p7.reduce((a, x) => a + x.qs.length, 0) >= K.p7) break;
    p7.push(p);
  }
  const items = [
    ...pickNear(GRAM, estimate("grammar"), K.p5, q => pen(q.id)).map(q => ({ dom: "grammar", q })),
    ...[...p6, ...p7].flatMap(p => p.qs.map(q => ({ dom: "reading", q, p })))
  ];
  cState = { kind: "mock", items, sts: items.map(it => newSt(it, true)), i: 0, end: Date.now() + K.sec * 1000, done: false, confirming: false };
  stopTimer(); timerId = setInterval(contestTick, 1000);
  persistContest();
  renderContest();
}
function persistContest() {
  S.live = contestRunning() ? {
    items: cState.items.map(it => ({ dom: it.dom, id: it.q.id })),
    sts: cState.sts.map(s => ({ sel: s.sel, choices: s.choices, rev: s.rev, order: s.order })),
    i: cState.i, end: cState.end, kind: cState.kind, wk: cState.wk
  } : null;
  save();
}
// 起動時:途中の本番があれば再開する.時間切れなら採点する
function restoreContest() {
  const L = S.live;
  if (!L) return;
  try {
    const items = L.items.map(({ dom, id }) => {
      if (dom === "word") return { dom, q: WORD_BY.get(id) };
      if (dom === "grammar") return { dom, q: GRAM_BY.get(id) };
      const p = Q_PASSAGE.get(id);
      return { dom, q: p.qs.find(q => q.id === id), p };
    });
    if (items.some(it => !it.q)) throw new Error("missing");
    cState = { kind: L.kind || "all", items, sts: L.sts.map(s => ({ sel: s.sel, choices: s.choices, rev: s.rev, order: s.order })), i: L.i || 0, end: L.end, done: false, confirming: false, wk: L.wk };
    view = "contest";
    if (Date.now() >= L.end) { finishContest(); setTimeout(() => toast("前回の本番は時間切れだったので採点しました."), 300); }
    else timerId = setInterval(contestTick, 1000);
  } catch (e) { cState = null; S.live = null; save(); }
}
function contestTick() {
  if (!contestRunning()) { stopTimer(); return; }
  const left = (cState.end - Date.now()) / 1000;
  const el = $("#timer");
  if (el) { el.textContent = `残り ${fmtSec(left)}`; el.classList.toggle("low", left <= 60); }
  if (left <= 0) { finishContest(); if (view === "contest") renderContest(); }
}
function finishContest() {
  if (!contestRunning()) return;
  stopTimer();
  cState.done = true;
  const t = Date.now();
  // s:選んだ答え(あとで「過去の本番」で見るため).単語は選んだ単語の id,文法・長文は元の並びの添字.-1 は「わからない」,null は未解答
  const items = cState.items.map((it, i) => ({ id: it.q.id, dom: it.dom, d: it.q.d, ok: isCorrect(it, cState.sts[i]) ? 1 : 0, s: answerOf(it, cState.sts[i]) }));
  const before = {};
  Object.keys(SERIES).forEach(k => before[k] = ratingOf(k));
  // 総合の本番だけが総合レートを動かす.分野別の本番はその分野のパフォーマンスだけを持つ
  const perf = { all: cState.kind === "all" ? Rating.performance(items) : null };
  Object.keys(DOMAINS).forEach(k => perf[k] = Rating.performance(items.filter(x => x.dom === k)));
  if (cState.kind === "mock") perf.mock = Rating.performance(items); // ミニ模試全体の出来(総合レートは動かさない)
  if (cState.kind === "weekly") { Object.keys(perf).forEach(k => perf[k] = null); perf.weekly = Rating.performance(items); } // 週間コンテストはレートを動かさない
  items.forEach(x => { record(x.id, !!x.ok, t); if (x.dom !== "reading") updateSrs(x.id, !!x.ok); if (!x.ok) { const u = Q_BY.get(x.id); if (u) noteMiss(x.dom, u.q, x.s, t); } }); // 選んだ誤答の型(js/miss.js)
  const rec = { t, kind: cState.kind, items, perf };
  if (cState.kind === "weekly") weeklyFinish(rec);
  S.contests.push(rec);
  cState.rec = rec;
  skillTick("contest");
  const after = {};
  Object.keys(SERIES).forEach(k => after[k] = ratingOf(k));
  cState.res = items.map(x => !!x.ok);
  cState.sum = { before, after, perf };
  // 色が上がったら,結果の画面に重ねて昇格の演出を出す
  const ups = Object.keys(SERIES).filter(k => after[k] != null && tierOf(after[k]).min > tierOf(before[k] || 0).min);
  if (ups.length) setTimeout(() => promoFx(ups.map(k => ({ k, r: after[k] }))), 300);
  S.live = null;
  save();
  renderHeader();
  checkBadges();
}
const unanswered = () => cState.sts.filter(s => s.sel == null).length;

function renderContest() {
  const m = $("#main");
  if (!cState) {
    m.innerHTML = `
      <p style="margin-top:0"><b>本番モード</b>:今の実力に近い難易度から出題します.種類を選んでください.</p>
      <div class="kinds">${Object.entries(CONTESTS).map(([k, K]) => {
        const r = SERIES[k] ? ratingOf(k) : null;
        const sub = K.weekly ? (weeklyRec() ? "今週は参加済み · 順位表を見る" : `今週(${weekRange(weekKey())})は未参加 · レートは動かない`) : SERIES[k] ? `${SERIES[k]}レート ${r == null ? "-" : r}` : "文法と長文のレートが動く";
        return `<button class="kind${k === "all" || k === "mock" ? " main" : ""}${k === "mock" ? " mock" : ""}" data-kind="${k}"><b>${K.name}</b><span>${K.desc}</span><span class="small">${sub}</span></button>`;
      }).join("")}</div>
      <p class="small muted">総合の本番は総合レートと各分野のレート,分野別の本番とミニ模試はその分野のレートだけが動きます.推定 TOEIC スコアは,本番と練習の最初の解答から分野ごとの実力を出して計算します.ミニ模試は時間配分の練習にどうぞ(1問あたり約45秒).</p>
      <p class="small muted">解答中は正誤を表示しません.「わからない」を選ぶと WA になりますが,当てずっぽうより正確に実力を測れます.時間切れになるとその時点で採点します.</p>`;
    m.querySelectorAll("[data-kind]").forEach(b => b.onclick = () => startContest(b.dataset.kind));
    return;
  }
  if (cState.done) {
    m.innerHTML = contestResultHTML();
    $("#again-btn").onclick = () => { const k = cState.kind; cState = null; if (k === "weekly") go("rank"); else startContest(k); };
    $("#kinds-btn").onclick = () => { cState = null; renderContest(); };
    $$("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
    return;
  }
  const i = cState.i, item = cState.items[i], st = cState.sts[i], n = cState.items.length;
  const left = unanswered();
  let banner = "";
  if (pendingNav) {
    banner = `<div class="banner"><p style="margin:0 0 10px">本番の途中です.ここで終了すると,未解答の問題は WA として採点されます.</p>
      <div class="row"><button class="btn warn" id="leave-yes">終了して採点する</button><button class="btn ghost" id="leave-no">本番を続ける</button></div></div>`;
  } else if (cState.confirming) {
    banner = `<div class="banner"><p style="margin:0 0 10px">未解答が ${left} 問あります.このまま提出すると,未解答の問題は WA になります.</p>
      <div class="row"><button class="btn warn" id="conf-yes">提出して採点する</button><button class="btn ghost" id="conf-no">解答に戻る</button></div></div>`;
  }
  m.innerHTML = `${banner}
    <div class="ctop">
      <span><span class="small muted">${CONTESTS[cState.kind || "all"].name}${cState.kind === "mock" ? ` · <b class="parttag">Part ${partOf(item)}</b>` : ""} · </span>${i + 1} / ${n}問目 <span class="small muted" id="left-count">(未解答 ${left})</span></span>
      <span class="timer" id="timer"></span>
    </div>
    <div class="dots">${cState.items.map((_, k) => `<button class="qdot${k === i ? " cur" : ""}${cState.sts[k].sel != null ? " done" : ""}" data-j="${k}" aria-label="${k + 1}問目">${k + 1}</button>`).join("")}</div>
    <div class="card" id="qcard">${itemHTML(item, st)}
      <div class="row" style="margin-top:18px">
        <button class="btn ghost" id="prev-btn" ${i === 0 ? "disabled" : ""}>前へ</button>
        ${i < n - 1 ? `<button class="btn" id="next-btn">次へ</button>` : ""}
        <button class="btn${i < n - 1 ? " ghost" : ""}" id="submit-btn" style="margin-left:auto">提出</button>
      </div>
    </div>`;
  contestTick();
  const moveTo = j => { cState.i = j; cState.confirming = false; persistContest(); renderContest(); };
  bindPbox($("#qcard"));
  const top = $(".ctop"); if (top) $("#qcard").style.setProperty("--pintop", top.offsetHeight + "px"); // 本文の枠は残り時間の帯の下に残す
  bindChoices($("#qcard"), st, () => {
    persistContest();
    $("#left-count").textContent = `(未解答 ${unanswered()})`;
    m.querySelector(`.qdot[data-j="${i}"]`).classList.add("done");
  });
  m.querySelectorAll(".qdot").forEach(b => b.onclick = () => moveTo(+b.dataset.j));
  $("#prev-btn").onclick = () => moveTo(i - 1);
  if (i < n - 1) $("#next-btn").onclick = () => moveTo(i + 1);
  $("#submit-btn").onclick = () => {
    if (unanswered() && !cState.confirming) { cState.confirming = true; renderContest(); toTop(); return; }
    finishContest(); renderContest(); toTop();
  };
  if (pendingNav) {
    $("#leave-yes").onclick = () => { const to = pendingNav; finishContest(); go(to); };
    $("#leave-no").onclick = () => { pendingNav = null; render(); };
  }
  if (cState.confirming && !pendingNav) {
    $("#conf-yes").onclick = () => { finishContest(); renderContest(); toTop(); };
    $("#conf-no").onclick = () => { cState.confirming = false; renderContest(); };
  }
}
function contestResultHTML() {
  const c = cState, score = c.res.filter(Boolean).length, { before, after, perf } = c.sum;
  const keys = Object.keys(SERIES).filter(k => perf[k] != null);
  const promos = keys.filter(k => after[k] != null && tierOf(after[k]).min > tierOf(before[k] || 0).min);
  const promoHTML = promos.map(k => { const t = tierOf(after[k]); return `<div class="promo" style="${rc(after[k])}"><b>昇格!</b> ${SERIES[k]}が<b>${t.name}色(${t.title})</b>になりました</div>`; }).join("");
  const rows = keys.map(k => {
    const b = before[k], a = after[k];
    return `<tr${k === "all" ? ' class="strong"' : ""}><td>${SERIES[k]}</td><td>${rateSpan(perf[k])}</td><td>${b == null ? `<span class="muted small">初参加</span>` : rateSpan(b)} → ${rateSpan(a)}</td><td>${b == null ? "" : signed(a - b)}</td></tr>`;
  }).join("");
  const shown = new Set();
  const det = c.items.map((item, i) => {
    const st = c.sts[i], ok = c.res[i], q = item.q;
    let title, yours, ans, extra = "";
    if (item.dom === "word") {
      title = `<span class="en">${q.w}</span>`;
      const pickW = st.sel == null || st.sel < 0 ? null : st.rev ? WORD_BY.get(st.choices[st.sel]) : WORD_BY_M.get(st.choices[st.sel]);
      yours = st.sel == null ? "未解答" : st.sel < 0 ? "わからない" : pickW ? `<span class="en">${esc(pickW.w)}</span>(${esc(pickW.m)})` : "";
      ans = `<span class="en">${esc(q.w)}</span>(${esc(q.m)})`;
      extra = `<p class="small muted" style="margin:8px 0 0">選択肢の単語</p>` + choiceWordsHTML(item, st);
    } else {
      title = item.dom === "reading" && item.p.part6 ? `<span class="en">${esc(item.p.title)}</span> の空所 (${item.p.qs.indexOf(q) + 1})` : `<span class="en">${esc(q.q)}</span>`;
      const cj = i => (q.cj && q.cj[i] ? `<span class="muted">(${esc(q.cj[i])})</span>` : "");
      yours = st.sel == null ? "未解答" : st.sel < 0 ? "わからない" : `<span class="en">${esc(q.c[st.sel])}</span>${cj(st.sel)}`;
      ans = `<span class="en">${esc(q.c[q.a])}</span>${cj(q.a)}`;
      if (item.dom === "reading" && !shown.has(item.p.id)) {
        shown.add(item.p.id);
        extra = passageHTML(item.p, item.p.qs.flatMap(x => x.ev), { fill: true }) + `<p class="small muted">本文の訳:${item.p.ja}</p>` + passageVocabHTML(item.p);
      }
    }
    if (item.dom === "reading" && q.qj) extra += `<p class="small muted" style="margin:8px 0 0">設問の訳:${esc(q.qj)}</p>`;
    return `<details><summary><span class="verdict ${ok ? "ac" : "wa"}">${ok ? "AC" : "WA"}</span> ${i + 1}. ${DOMAINS[item.dom]}:${title}${marked(q.id) ? ` <span class="mkstar" title="ブックマーク中">★</span>` : ""}</summary>
      ${extra}<p class="small">あなたの解答:${yours}<br>正解:${ans}</p>${ok ? "" : whyBarHTML(q.id, item.dom)}${editorialHTML(item)}</details>`;
  }).join("");
  return `${promoHTML}
    <p style="margin-top:0"><b>結果:${score} / ${c.items.length} 問正解</b></p>
    ${c.kind === "weekly" && c.rec ? weeklyResultHTML(c.rec) : ""}
    <div style="overflow-x:auto${rows ? "" : ";display:none"}"><table class="rtable"><thead><tr><th></th><th>パフォーマンス</th><th>レート</th><th>変動</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${perf.mock != null ? mockSummaryHTML(c, perf.mock) : ""}
    ${c.kind === "weekly" ? "" : perf.all != null ? `<p class="small">今回のパフォーマンス ${perf.all} は,TOEIC に換算すると <b>約 ${toeicOfPerf(perf.all)} 点</b>の出来です(目安).</p>` : c.kind === "mock" ? "" : `<p class="small muted">分野別の本番なので,${SERIES[c.kind]}レートだけが変動しました.</p>`}
    <p class="small muted">パフォーマンスは「今回の出来をレートに換算した値」です.レートはパフォーマンスの平均に近づいていきます(参加回数が少ないうちは低めに出ます).</p>
    <h2>各問題の解説</h2>${det}
    <div class="row" style="margin-top:20px"><button class="btn" id="again-btn">${c.kind === "weekly" ? "順位表を見る" : "同じ種類でもう一度"}</button><button class="btn ghost" id="kinds-btn">種類を選ぶ</button><button class="btn ghost" data-go="record">記録を見る</button></div>`;
}

// ミニ模試の結果:Part ごとの正解数と,全体の出来の換算
function mockSummaryHTML(c, perf) {
  const parts = [5, 6, 7].map(n => { const ix = c.items.map((it, i) => (partOf(it) === n ? i : -1)).filter(i => i >= 0); return { n, all: ix.length, ok: ix.filter(i => c.res[i]).length }; });
  return `<div class="mocksum">${parts.map(x => `<div><span class="small muted">Part ${x.n}</span><b>${x.ok}<span class="small muted">/${x.all}</span></b><span class="small muted">${x.all ? Math.round(100 * x.ok / x.all) : 0}%</span></div>`).join("")}</div>
    <p class="small">ミニ模試全体のパフォーマンスは ${rateSpan(perf)}.TOEIC(合計点)に換算すると <b>約 ${toeicOfPerf(perf)} 点</b>の出来です(目安.リスニングは含まず,リーディングの出来から推定).</p>`;
}

/* ---------------- 過去の本番 ----------------
 * 記録の「本番の履歴」から開く.問題・正解・解説を見直せる.選んだ答え(items の s)は,記録してある回だけ出す(以前の回には残っていない). */
function answerOf(it, st) {
  if (!st || st.sel == null) return null;
  if (st.sel < 0) return -1;
  if (it.dom !== "word") return st.sel;
  const w = st.rev ? WORD_BY.get(st.choices[st.sel]) : WORD_BY_M.get(st.choices[st.sel]);
  return w ? w.id : null;
}
let pastT = null;
function openPastContest(t) { pastT = t; go("pastc"); }
function pastItem(x) {
  if (x.dom === "word") { const q = WORD_BY.get(x.id); return q ? { dom: "word", q } : null; }
  if (x.dom === "grammar") { const q = GRAM_BY.get(x.id); return q ? { dom: "grammar", q } : null; }
  const p = Q_PASSAGE.get(x.id);
  return p ? { dom: "reading", p, q: p.qs.find(q => q.id === x.id) } : null;
}
// 解き直す単位(長文は1題にまとめる)
function pastUnits(c) {
  const units = [], seen = new Set();
  c.items.forEach(x => {
    const item = pastItem(x); if (!item) return;
    const u = item.dom === "reading" ? { dom: "reading", id: item.p.id } : { dom: item.dom, id: x.id };
    if (!seen.has(u.dom + u.id)) { seen.add(u.dom + u.id); units.push(u); }
  });
  return units;
}
function renderPastContest() {
  const c = S.contests.find(x => x.t === pastT), m = $("#main");
  if (!c) { go("record"); return; }
  const k = c.kind || "all", ok = c.items.filter(x => x.ok).length, shown = new Set(), hasAns = c.items.some(x => "s" in x);
  const det = c.items.map((x, i) => {
    const item = pastItem(x); if (!item) return "";
    const q = item.q, has = "s" in x;
    let title, ans, yours = "", extra = "";
    if (item.dom === "word") {
      title = `<span class="en">${esc(q.w)}</span>`;
      ans = `<span class="en">${esc(q.w)}</span>(${esc(q.m)})`;
      const w = typeof x.s === "string" ? WORD_BY.get(x.s) : null;
      if (has) yours = x.s == null ? "未解答" : x.s === -1 ? "わからない" : w ? `<span class="en">${esc(w.w)}</span>(${esc(w.m)})` : "";
    } else {
      title = item.dom === "reading" && item.p.part6 ? `<span class="en">${esc(item.p.title)}</span> の空所 (${item.p.qs.indexOf(q) + 1})` : `<span class="en">${esc(q.q)}</span>`;
      ans = `<span class="en">${esc(q.c[q.a])}</span>`;
      if (has) yours = x.s == null ? "未解答" : x.s === -1 ? "わからない" : `<span class="en">${esc(q.c[x.s] || "")}</span>`;
    }
    if (item.dom === "reading" && !shown.has(item.p.id)) {
      shown.add(item.p.id);
      extra = passageHTML(item.p, item.p.qs.flatMap(z => z.ev), { fill: true }) + `<p class="small muted">本文の訳:${item.p.ja}</p>`;
    }
    return `<details class="pastq"><summary><span class="verdict ${x.ok ? "ac" : "wa"}">${x.ok ? "AC" : "WA"}</span> ${i + 1}. ${DOMAINS[item.dom]}:${title}${marked(q.id) ? ` <span class="mkstar" title="ブックマーク中">★</span>` : ""}</summary>
      ${extra}<p class="small">${has ? `あなたの解答:${yours}<br>` : ""}正解:${ans}</p>${editorialHTML(item)}</details>`;
  }).join("");
  const perf = c.perf[k] != null ? c.perf[k] : c.perf.all;
  m.innerHTML = `<div class="shophead"><div><div class="lab">過去の本番 · ${new Date(c.t).toLocaleString("ja-JP")}</div><b class="dtitle">${CONTESTS[k].name} ${ok} / ${c.items.length} 問</b></div><button class="btn ghost sm" data-go="record">← 記録</button></div>
    <p class="small muted">パフォーマンス ${rateSpan(perf)}.${hasAns ? "" : "この回は選んだ答えを記録していないので,正誤と正解・解説だけを出します."}問題の難易度は今の値です.</p>
    <div class="row"><button class="btn" id="pastc-redo">この回の問題を練習で解き直す</button></div>
    <h2>各問題</h2>${det}`;
  $("#pastc-redo").onclick = () => { const u = pastUnits(c); if (u.length) startQueue(u, u[0].dom, u[0].id, `過去の本番(${fmtDate(c.t)})の解き直し`, "record"); };
  weeklyPastRates(c); // 週間コンテストなら,参加者の正答率を書き足す(js/weekly.js)
}


/* ---------------- 昇格の演出 ----------------
 * 本番でレートの色が上がったとき,新しい色の輪と称号を大きく出す(総合を先に).押すと閉じる. */
function promoFx(list) {
  const old = document.getElementById("pfx"); if (old) old.remove();
  const ord = ["all", "word", "grammar", "reading"];
  list = list.slice().sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k));
  const main = list[0], t = tierOf(main.r);
  const el = document.createElement("div");
  el.id = "pfx"; el.className = "pfx"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "昇格");
  el.innerHTML = `<div class="pfxbox" style="${rc(main.r)}">
      <div class="pfxring"><span>${main.r}</span></div>
      <div class="pfxtitle">昇格!</div>
      <p><b>${SERIES[main.k]}レート</b>が <b class="pfxname">${t.name}色</b> になりました</p>
      <p class="small">称号:${esc(t.title)}</p>
      ${list.slice(1).map(x => `<p class="small" style="${rc(x.r)}">${SERIES[x.k]}も <b style="color:var(--rc)">${tierOf(x.r).name}色</b> に昇格</p>`).join("")}
      <button class="btn" id="pfxok">やった!</button></div>`;
  document.body.append(el);
  const close = () => el.remove();
  el.onclick = e => { if (e.target === el || e.target.id === "pfxok") close(); };
  if (typeof playFx === "function") playFx("fx:fireworks");
}
