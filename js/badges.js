"use strict";
/* 英語ジャッジ:実績
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- 実績 ---------------- */
// 実績の判定に使う数.checkBadges のたびに作る(記録から数えるだけで,保存はしない)
const GRAM_BY_THM = (() => { const m = new Map(); GRAM.forEach(q => (m.get(q.t) || m.set(q.t, []).get(q.t)).push(q)); return m; })();
function badgeCtx() {
  const rq = READING.flatMap(p => p.qs), ac = id => statusOf(id) === "AC";
  const roots = Object.keys(ROOT).map(r => WORDS.filter(w => rootOf(w) === r));
  const passAC = READING.filter(p => p.qs.every(q => ac(q.id)));
  const hours = new Set(S.att.map(x => new Date(x[1]).getHours()));
  const dayVals = Object.values(S.days);
  const domRate = Object.keys(DOMAINS).map(k => maxRating(k));
  const owned = Object.keys(S.owned || {}), usesV = Object.values(S.uses || {}).map(String);
  const mocks = S.contests.filter(c => c.kind === "mock");
  const acD = d => [...WORDS, ...GRAM, ...rq].filter(q => q.d0 >= d && ac(q.id)).length;
  const usageQ = typeof USAGE_Q !== "undefined" ? USAGE_Q : [];
  const draws = typeof omikujiDraws === "function" ? omikujiDraws() : [];
  return {
    contests: S.contests.length,
    kinds: new Set(S.contests.map(c => c.kind || "all")).size,
    perfect: S.contests.some(c => c.items.length && c.items.every(x => x.ok)),
    near: S.contests.some(c => (c.kind || "all") === "all" && c.items.filter(x => x.ok).length >= c.items.length - 1),
    maxPerf: Math.max(0, ...S.contests.map(c => c.perf.all || 0)),
    maxDomPerf: Math.max(0, ...S.contests.flatMap(c => Object.keys(DOMAINS).map(k => c.perf[k] || 0))),
    maxAll: maxRating("all"),
    minDomRate: Math.min(...domRate),
    streak: streaks().max,
    days: Object.keys(S.days).length,
    goalDays: dayVals.filter(n => n >= GOAL).length,
    maxDay: Math.max(0, ...dayVals),
    solved: Math.max(S.att.length, dayVals.reduce((a, n) => a + n, 0)),
    learned: WORDS.filter(isLearned).length,
    wordAC: WORDS.filter(w => ac(w.id)).length,
    acTotal: [...WORDS, ...GRAM, ...rq].filter(q => ac(q.id)).length,
    gramAC: GRAM.filter(q => ac(q.id)).length,
    gramAll: GRAM.every(q => ac(q.id)),
    thmDone: [...GRAM_BY_THM.values()].filter(qs => qs.every(q => ac(q.id))).length,
    passDone: passAC.length,
    readAll: rq.every(q => ac(q.id)),
    p6Done: passAC.filter(p => p.part6).length,
    figDone: passAC.filter(p => p.s.some(b => typeof b !== "string" && b.t !== "doc")).length,
    hardAC: [...WORDS, ...GRAM, ...rq].filter(q => q.d0 >= 1600 && ac(q.id)).length,
    rootDone: roots.filter(ws => ws.length && ws.every(isLearned)).length,
    owned: Object.keys(S.owned || {}).length,
    earned: typeof coinsEarned === "function" ? coinsEarned() : 0,
    scores: (S.scores || []).length,
    dailyDays: Object.keys(S.daily || {}).length,
    dailyStreak: typeof dailyMaxStreak === "function" ? dailyMaxStreak() : 0,
    speedRuns: (S.speed || []).length,
    speedWord: Math.max(0, ...(S.speed || []).filter(x => x.dom === "word").map(x => x.ac - x.wa)),
    rootAC: typeof ROOTQ !== "undefined" ? ROOTQ.filter(x => ac(x.id)).length : 0,
    rootAll: typeof ROOTQ !== "undefined" && ROOTQ.every(x => ac(x.id)),
    spellAC: WORDS.filter(w => ac("sp_" + w.id)).length,
    acD2000: acD(2000),
    acD2400: acD(2400),
    acD2800: acD(2800),
    maxDomRate: Math.max(...domRate),
    // 2026-12-01 に追加(週間コンテスト・イベント・ブックマーク・おやつ)
    weekly: S.contests.filter(c => c.kind === "weekly").length,
    weeklyPerfect: S.contests.some(c => c.kind === "weekly" && c.items.length && c.items.every(x => x.ok)),
    evMax: typeof evPoints === "function" ? Math.max(0, ...evPoints().values()) : 0,
    evKinds: typeof evPoints === "function" ? new Set([...evPoints()].filter(([, p]) => p >= 50).map(([wk]) => eventOf(wk).id)).size : 0,
    marks: Object.values(S.marks || {}).filter(m => m && m.on).length,
    memos: Object.values(S.marks || {}).filter(m => m && m.memo).length,
    ranked: !!(S.profile && S.profile.on),
    hungryFeeds: typeof petBelly === "function" ? petBelly().hungryFeeds : 0,
    mocks: mocks.length,
    mockPerf: Math.max(0, ...mocks.map(c => c.perf.mock || 0)),
    kyoyoDone: passAC.filter(p => /教養/.test(p.kind)).length,
    multiDone: passAC.filter(p => p.s.some(b => typeof b !== "string" && b.t === "doc")).length,
    usageAC: usageQ.filter(x => ac(x.id)).length,
    usageAll: usageQ.length > 0 && usageQ.every(x => ac(x.id)),
    usageKinds: new Set(usageQ.filter(x => ac(x.id)).map(x => x.k)).size,
    stamps: Object.keys(S.stamps || {}).length,
    draws: draws.length,
    daikichi: typeof omikujiResult === "function" ? draws.filter(t => omikujiResult(t).f.name === "大吉").length : 0,
    msDays: typeof dailyState === "function" ? Object.keys(msDays()).filter(k => dailyState(k).every(x => x.done)).length : 0,
    msWeeks: typeof weeklyState === "function" ? [...new Set(Object.keys(msDays()).map(k => weekKey(new Date(k + "T12:00:00").getTime())))].filter(wk => weeklyState(wk).every(x => x.done)).length : 0,
    loveLv: typeof loveMax === "function" ? loveMax() : 1, // どれかの相棒のなかよし Lv.(js/love.js)
    treats: typeof treatsEaten === "function" ? treatsEaten().length : 0,
    charms: usesV.filter(v => v.startsWith("charm")).length,
    pets: owned.filter(id => id.startsWith("pet:")).length,
    wears: owned.filter(id => id.startsWith("wear:")).length,
    stickers: owned.filter(id => id.startsWith("stk:")).length,
    themes: owned.filter(id => !id.includes(":")).length,
    lux: typeof ITEM_BY !== "undefined" ? owned.filter(id => (ITEM_BY.get(id) || {}).lux).length : 0,
    weekend: Object.keys(S.days).filter(k => [0, 6].includes(new Date(k + "T12:00:00").getDay())).length,
    named: S.prefs && S.prefs.petName ? 1 : 0,
    night: [0, 1, 2, 3].some(h => hours.has(h)),
    morning: [5, 6].some(h => hours.has(h))
  };
}
/* 実績.id は保存に使うので変えない(解除した時刻は S.badges[id]).
 * p: c => [今の数, 目標](進み具合の表示と判定に使う).分類 cat ごとに記録の画面に並べる. */
const BADGE_CATS = ["本番", "レート", "継続", "問題数", "単語", "文法", "長文", "いろいろな練習", "ボス・パス・図鑑", "マスコット・ショップ", "その他"];
const mkBadge = (id, cat, name, desc, p) => ({ id, cat, name, desc, p, ok: c => { const [x, n] = p(c); return x >= n; } });
const badgeN = (k, goal) => c => [c[k], goal];
const badgeYes = k => c => [c[k] ? 1 : 0, 1];
const BADGES = [
  mkBadge("c1", "本番", "初参加", "本番を1回解く", badgeN("contests", 1)),
  mkBadge("c3", "本番", "腕試し", "本番を3回解く", badgeN("contests", 3)),
  mkBadge("c10", "本番", "常連", "本番を10回解く", badgeN("contests", 10)),
  mkBadge("c30", "本番", "皆勤", "本番を30回解く", badgeN("contests", 30)),
  mkBadge("c50", "本番", "歴戦", "本番を50回解く", badgeN("contests", 50)),
  mkBadge("c100", "本番", "百戦錬磨", "本番を100回解く", badgeN("contests", 100)),
  mkBadge("kinds", "本番", "オールラウンダー", "4種類の本番(総合・単語・文法・長文)をすべて解く", badgeN("kinds", 4)),
  mkBadge("near", "本番", "あと一歩", "総合の本番で,間違いを1問以内にする", badgeYes("near")),
  mkBadge("perfect", "本番", "全完", "本番で全問正解する", badgeYes("perfect")),
  mkBadge("perf1000", "本番", "好パフォーマンス", "総合のパフォーマンス1000以上を出す", badgeN("maxPerf", 1000)),
  mkBadge("perf1500", "本番", "快進撃", "総合のパフォーマンス1500以上を出す", badgeN("maxPerf", 1500)),
  mkBadge("perf2000", "本番", "会心の出来", "総合のパフォーマンス2000以上を出す", badgeN("maxPerf", 2000)),
  mkBadge("dperf1600", "本番", "得意分野", "どれかの分野でパフォーマンス1600以上を出す", badgeN("maxDomPerf", 1600)),

  mkBadge("brown", "レート", "茶色", "総合レート400に到達する", badgeN("maxAll", 400)),
  mkBadge("green", "レート", "緑色", "総合レート800に到達する", badgeN("maxAll", 800)),
  mkBadge("cyan", "レート", "水色", "総合レート1200に到達する", badgeN("maxAll", 1200)),
  mkBadge("blue", "レート", "青色", "総合レート1600に到達する", badgeN("maxAll", 1600)),
  mkBadge("yellow", "レート", "黄色", "総合レート2000に到達する", badgeN("maxAll", 2000)),
  mkBadge("orange", "レート", "橙色", "総合レート2400に到達する", badgeN("maxAll", 2400)),
  mkBadge("allbrown", "レート", "まんべんなく", "単語・文法・長文のレートをすべて400以上にする", badgeN("minDomRate", 400)),
  mkBadge("allgreen", "レート", "穴のない実力", "単語・文法・長文のレートをすべて800以上にする", badgeN("minDomRate", 800)),

  mkBadge("s3", "継続", "三日坊主卒業", "3日続けて学習する", badgeN("streak", 3)),
  mkBadge("s7", "継続", "1週間", "7日続けて学習する", badgeN("streak", 7)),
  mkBadge("s14", "継続", "2週間", "14日続けて学習する", badgeN("streak", 14)),
  mkBadge("s30", "継続", "習慣化", "30日続けて学習する", badgeN("streak", 30)),
  mkBadge("s60", "継続", "2か月", "60日続けて学習する", badgeN("streak", 60)),
  mkBadge("s100", "継続", "百日修行", "100日続けて学習する", badgeN("streak", 100)),
  mkBadge("d30", "継続", "学習30日", "学習した日が合計30日になる", badgeN("days", 30)),
  mkBadge("d100", "継続", "学習100日", "学習した日が合計100日になる", badgeN("days", 100)),
  mkBadge("goal1", "継続", "今日のノルマ", `1日に ${GOAL} 問以上解く`, badgeN("goalDays", 1)),
  mkBadge("goal10", "継続", "ノルマ10日", `${GOAL} 問以上解いた日が10日になる`, badgeN("goalDays", 10)),
  mkBadge("goal50", "継続", "ノルマ50日", `${GOAL} 問以上解いた日が50日になる`, badgeN("goalDays", 50)),
  mkBadge("day100", "継続", "猛特訓", "1日に100問以上解く", badgeN("maxDay", 100)),

  mkBadge("ac50", "問題数", "AC 50", "50問を AC の状態にする", badgeN("acTotal", 50)),
  mkBadge("ac200", "問題数", "AC 200", "200問を AC の状態にする", badgeN("acTotal", 200)),
  mkBadge("ac500", "問題数", "AC 500", "500問を AC の状態にする", badgeN("acTotal", 500)),
  mkBadge("ac1000", "問題数", "AC 1000", "1000問を AC の状態にする", badgeN("acTotal", 1000)),
  mkBadge("ac2000", "問題数", "AC 2000", "2000問を AC の状態にする", badgeN("acTotal", 2000)),
  mkBadge("n1000", "問題数", "千本ノック", "解いた問題が合計1000問になる(解き直しも数える)", badgeN("solved", 1000)),
  mkBadge("n5000", "問題数", "五千本ノック", "解いた問題が合計5000問になる", badgeN("solved", 5000)),
  mkBadge("hard10", "問題数", "難問に挑む", "難易度1600以上の問題を10問 AC にする", badgeN("hardAC", 10)),

  mkBadge("w100", "単語", "100語", "単語を100語習得する(2回以上続けて正解)", badgeN("learned", 100)),
  mkBadge("w300", "単語", "300語", "単語を300語習得する", badgeN("learned", 300)),
  mkBadge("w1000", "単語", "1000語", "単語を1000語習得する", badgeN("learned", 1000)),
  mkBadge("wac500", "単語", "語彙の土台", "単語を500語 AC の状態にする", badgeN("wordAC", 500)),
  mkBadge("root1", "単語", "語根制覇", "1つの語根の単語をすべて習得する", badgeN("rootDone", 1)),
  mkBadge("root10", "単語", "語根マスター", "10の語根の単語をすべて習得する", badgeN("rootDone", 10)),

  mkBadge("thm1", "文法", "定理を証明", "1つの定理の問題をすべて AC にする", badgeN("thmDone", 1)),
  mkBadge("thm10", "文法", "定理10個", "10の定理で,問題をすべて AC にする", badgeN("thmDone", 10)),
  mkBadge("thm30", "文法", "定理30個", "30の定理で,問題をすべて AC にする", badgeN("thmDone", 30)),
  mkBadge("g300", "文法", "文法300問", "文法を300問 AC の状態にする", badgeN("gramAC", 300)),
  mkBadge("gall", "文法", "文法全 AC", "文法の全問題を AC の状態にする", badgeYes("gramAll")),

  mkBadge("p1", "長文", "読み切った", "長文を1題,全問 AC にする", badgeN("passDone", 1)),
  mkBadge("p10", "長文", "長文10題", "長文を10題,全問 AC にする", badgeN("passDone", 10)),
  mkBadge("p50", "長文", "長文50題", "長文を50題,全問 AC にする", badgeN("passDone", 50)),
  mkBadge("part6", "長文", "穴埋め上手", "Part 6(長文の穴埋め)を1題,全問 AC にする", badgeN("p6Done", 1)),
  mkBadge("fig", "長文", "図表を読む", "表やグラフのある長文を3題,全問 AC にする", badgeN("figDone", 3)),
  mkBadge("rall", "長文", "長文全 AC", "長文の全設問を AC の状態にする", badgeYes("readAll")),

  mkBadge("daily1", "いろいろな練習", "今日の一題", "今日の問題を解き終える", badgeN("dailyDays", 1)),
  mkBadge("daily7", "いろいろな練習", "毎日の精進", "今日の問題を7日続けて解き終える", badgeN("dailyStreak", 7)),
  mkBadge("daily30", "いろいろな練習", "精進の鬼", "今日の問題を30日続けて解き終える", badgeN("dailyStreak", 30)),
  mkBadge("speed1", "いろいろな練習", "よーいドン", "早解きに挑戦する", badgeN("speedRuns", 1)),
  mkBadge("speedw20", "いろいろな練習", "反射神経", "単語の早解きで20点以上を取る", badgeN("speedWord", 20)),
  mkBadge("speedw35", "いろいろな練習", "目にも止まらぬ", "単語の早解きで35点以上を取る", badgeN("speedWord", 35)),
  mkBadge("rootq30", "いろいろな練習", "定義を知る", "語根の問題を30問 AC の状態にする", badgeN("rootAC", 30)),
  mkBadge("rootqall", "いろいろな練習", "定義集の主", "語根・接辞の問題をすべて AC の状態にする", badgeYes("rootAll")),
  mkBadge("spell50", "いろいろな練習", "書ける50語", "つづり入力で50語を AC の状態にする", badgeN("spellAC", 50)),
  mkBadge("spell300", "いろいろな練習", "書ける300語", "つづり入力で300語を AC の状態にする", badgeN("spellAC", 300)),

  mkBadge("shop1", "その他", "おしゃれ", "ショップで品物を1つ買う(テーマ・フォント・アイコン・演出)", badgeN("owned", 1)),
  mkBadge("shop5", "その他", "コレクター", "ショップで品物を5つ買う", badgeN("owned", 5)),
  mkBadge("shop10", "その他", "大コレクター", "ショップで品物を10個買う", badgeN("owned", 10)),
  mkBadge("coin500", "その他", "コイン長者", "コインを合計500枚ためる(使った分も数える)", badgeN("earned", 500)),
  mkBadge("score1", "その他", "答え合わせ", "実際の TOEIC の点数を記録する", badgeN("scores", 1)),
  mkBadge("night", "その他", "夜ふかし", "夜中(0時〜4時)に問題を解く", badgeYes("night")),
  mkBadge("morning", "その他", "早起き", "朝早く(5時〜7時)に問題を解く", badgeYes("morning")),
  // ---- 2026-11-30 に追加 ----
  mkBadge("c200", "本番", "本番の主", "本番を200回解く", badgeN("contests", 200)),
  mkBadge("perf2400", "本番", "神がかり", "総合のパフォーマンス2400以上を出す", badgeN("maxPerf", 2400)),
  mkBadge("perf2800", "本番", "伝説の一戦", "総合のパフォーマンス2800以上を出す", badgeN("maxPerf", 2800)),
  mkBadge("dperf2000", "本番", "専門家", "どれかの分野でパフォーマンス2000以上を出す", badgeN("maxDomPerf", 2000)),
  mkBadge("dperf2400", "本番", "第一人者", "どれかの分野でパフォーマンス2400以上を出す", badgeN("maxDomPerf", 2400)),
  mkBadge("mock1", "本番", "模試デビュー", "ミニ模試を1回解く", badgeN("mocks", 1)),
  mkBadge("mock5", "本番", "模試の常連", "ミニ模試を5回解く", badgeN("mocks", 5)),
  mkBadge("mock20", "本番", "模試マニア", "ミニ模試を20回解く", badgeN("mocks", 20)),
  mkBadge("mockp1200", "本番", "模試で手応え", "ミニ模試のパフォーマンス1200以上を出す", badgeN("mockPerf", 1200)),
  mkBadge("mockp1800", "本番", "模試の上位", "ミニ模試のパフォーマンス1800以上を出す", badgeN("mockPerf", 1800)),

  mkBadge("red", "レート", "赤色", "総合レート2800に到達する", badgeN("maxAll", 2800)),
  mkBadge("allcyan", "レート", "三拍子", "単語・文法・長文のレートをすべて1200以上にする", badgeN("minDomRate", 1200)),
  mkBadge("allblue", "レート", "完全無欠", "単語・文法・長文のレートをすべて1600以上にする", badgeN("minDomRate", 1600)),
  mkBadge("dom1200", "レート", "一芸", "どれかの分野のレートを1200以上にする", badgeN("maxDomRate", 1200)),
  mkBadge("dom2000", "レート", "その道の達人", "どれかの分野のレートを2000以上にする", badgeN("maxDomRate", 2000)),

  mkBadge("s200", "継続", "200日連続", "200日続けて学習する", badgeN("streak", 200)),
  mkBadge("s365", "継続", "1年皆勤", "365日続けて学習する", badgeN("streak", 365)),
  mkBadge("d7", "継続", "学習7日", "学習した日が合計7日になる", badgeN("days", 7)),
  mkBadge("d200", "継続", "学習200日", "学習した日が合計200日になる", badgeN("days", 200)),
  mkBadge("d365", "継続", "学習365日", "学習した日が合計365日になる", badgeN("days", 365)),
  mkBadge("goal100", "継続", "ノルマ100日", `${GOAL} 問以上解いた日が100日になる`, badgeN("goalDays", 100)),
  mkBadge("goal200", "継続", "ノルマ200日", `${GOAL} 問以上解いた日が200日になる`, badgeN("goalDays", 200)),
  mkBadge("day50", "継続", "集中特訓", "1日に50問以上解く", badgeN("maxDay", 50)),
  // ---- 2026-12-01 に追加(週間コンテスト・イベント・ブックマーク・おやつ) ----
  mkBadge("wk1", "本番", "週間コンテスト初参加", "週間コンテストに参加する", badgeN("weekly", 1)),
  mkBadge("wk4", "本番", "週間コンテストの常連", "週間コンテストに4回参加する", badgeN("weekly", 4)),
  mkBadge("wk12", "本番", "週間コンテストの主", "週間コンテストに12回参加する", badgeN("weekly", 12)),
  mkBadge("wkac", "本番", "週間コンテスト全完", "週間コンテストで全問 AC する", badgeYes("weeklyPerfect")),
  mkBadge("rank1", "その他", "ランキングデビュー", "ニックネームを付けてランキングに出す", badgeYes("ranked")),
  mkBadge("ev20", "その他", "イベント参加", "イベントで 20 pt ためる", badgeN("evMax", 20)),
  mkBadge("ev140", "その他", "イベントの常連", "イベントで 140 pt ためる", badgeN("evMax", 140)),
  mkBadge("ev360", "その他", "イベント完走", "イベントで 360 pt ためて,ごほうびを全部もらう", badgeN("evMax", 360)),
  mkBadge("ev5", "その他", "イベント制覇", "5種類のイベントでそれぞれ 50 pt ためる", badgeN("evKinds", 5)),
  mkBadge("mark10", "その他", "しおり上手", "問題を10問ブックマークする", badgeN("marks", 10)),
  mkBadge("memo5", "その他", "メモ魔", "メモを5つ書く", badgeN("memos", 5)),
  mkBadge("hungry5", "その他", "ごはんの時間", "おなかがぺこぺこの相棒に5回おやつをあげる", badgeN("hungryFeeds", 5)),
  mkBadge("day200", "継続", "限界突破", "1日に200問以上解く", badgeN("maxDay", 200)),
  mkBadge("weekend10", "継続", "週末も勉強", "土日に学習した日が10日になる", badgeN("weekend", 10)),
  mkBadge("weekend50", "継続", "休日返上", "土日に学習した日が50日になる", badgeN("weekend", 50)),

  mkBadge("ac10", "問題数", "AC 10", "10問を AC の状態にする", badgeN("acTotal", 10)),
  mkBadge("ac3000", "問題数", "AC 3000", "3000問を AC の状態にする", badgeN("acTotal", 3000)),
  mkBadge("ac5000", "問題数", "AC 5000", "5000問を AC の状態にする", badgeN("acTotal", 5000)),
  mkBadge("n100", "問題数", "百本ノック", "解いた問題が合計100問になる", badgeN("solved", 100)),
  mkBadge("n10000", "問題数", "一万本ノック", "解いた問題が合計10000問になる", badgeN("solved", 10000)),
  mkBadge("n30000", "問題数", "三万本ノック", "解いた問題が合計30000問になる", badgeN("solved", 30000)),
  mkBadge("hard50", "問題数", "難問ハンター", "難易度1600以上の問題を50問 AC にする", badgeN("hardAC", 50)),
  mkBadge("hard200", "問題数", "難問キラー", "難易度1600以上の問題を200問 AC にする", badgeN("hardAC", 200)),
  mkBadge("yel10", "問題数", "黄色の壁", "難易度2000以上の問題を10問 AC にする", badgeN("acD2000", 10)),
  mkBadge("yel100", "問題数", "黄色の常連", "難易度2000以上の問題を100問 AC にする", badgeN("acD2000", 100)),
  mkBadge("ora10", "問題数", "橙の頂へ", "難易度2400以上の問題を10問 AC にする", badgeN("acD2400", 10)),
  mkBadge("red1", "問題数", "赤い問題", "難易度2800以上の問題を AC にする", badgeN("acD2800", 1)),

  mkBadge("w30", "単語", "30語", "単語を30語習得する", badgeN("learned", 30)),
  mkBadge("w2000", "単語", "2000語", "単語を2000語習得する", badgeN("learned", 2000)),
  mkBadge("w3000", "単語", "3000語", "単語を3000語習得する", badgeN("learned", 3000)),
  mkBadge("wac100", "単語", "語彙の芽", "単語を100語 AC の状態にする", badgeN("wordAC", 100)),
  mkBadge("wac1000", "単語", "語彙の幹", "単語を1000語 AC の状態にする", badgeN("wordAC", 1000)),
  mkBadge("wac2000", "単語", "語彙の森", "単語を2000語 AC の状態にする", badgeN("wordAC", 2000)),
  mkBadge("wac4000", "単語", "生き字引", "単語を4000語 AC の状態にする", badgeN("wordAC", 4000)),
  mkBadge("root3", "単語", "語根3つ", "3つの語根の単語をすべて習得する", badgeN("rootDone", 3)),
  mkBadge("root30", "単語", "語根の体系", "30の語根の単語をすべて習得する", badgeN("rootDone", 30)),

  mkBadge("thm3", "文法", "定理3個", "3つの定理で,問題をすべて AC にする", badgeN("thmDone", 3)),
  mkBadge("thm50", "文法", "定理50個", "50の定理で,問題をすべて AC にする", badgeN("thmDone", 50)),
  mkBadge("g50", "文法", "文法50問", "文法を50問 AC の状態にする", badgeN("gramAC", 50)),
  mkBadge("g1000", "文法", "文法1000問", "文法を1000問 AC の状態にする", badgeN("gramAC", 1000)),
  mkBadge("g2000", "文法", "文法2000問", "文法を2000問 AC の状態にする", badgeN("gramAC", 2000)),

  mkBadge("p3", "長文", "長文3題", "長文を3題,全問 AC にする", badgeN("passDone", 3)),
  mkBadge("p100", "長文", "長文100題", "長文を100題,全問 AC にする", badgeN("passDone", 100)),
  mkBadge("p150", "長文", "長文150題", "長文を150題,全問 AC にする", badgeN("passDone", 150)),
  mkBadge("part6x10", "長文", "穴埋め職人", "Part 6 を10題,全問 AC にする", badgeN("p6Done", 10)),
  mkBadge("part6x30", "長文", "穴埋めの達人", "Part 6 を30題,全問 AC にする", badgeN("p6Done", 30)),
  mkBadge("fig10", "長文", "データを読む", "表やグラフのある長文を10題,全問 AC にする", badgeN("figDone", 10)),
  mkBadge("fig30", "長文", "分析家", "表やグラフのある長文を30題,全問 AC にする", badgeN("figDone", 30)),
  mkBadge("kyoyo1", "長文", "教養の扉", "教養の長文を1題,全問 AC にする", badgeN("kyoyoDone", 1)),
  mkBadge("kyoyo10", "長文", "物知り", "教養の長文を10題,全問 AC にする", badgeN("kyoyoDone", 10)),
  mkBadge("kyoyo25", "長文", "博識", "教養の長文を25題,全問 AC にする", badgeN("kyoyoDone", 25)),
  mkBadge("multi3", "長文", "見比べ上手", "2つ以上の文書を読み比べる長文を3題,全問 AC にする", badgeN("multiDone", 3)),
  mkBadge("multi15", "長文", "照合の名人", "2つ以上の文書を読み比べる長文を15題,全問 AC にする", badgeN("multiDone", 15)),

  mkBadge("daily100", "いろいろな練習", "精進の百日", "今日の問題を100日続けて解き終える", badgeN("dailyStreak", 100)),
  mkBadge("dailyd30", "いろいろな練習", "今日の問題30日", "今日の問題を解き終えた日が合計30日になる", badgeN("dailyDays", 30)),
  mkBadge("dailyd100", "いろいろな練習", "今日の問題100日", "今日の問題を解き終えた日が合計100日になる", badgeN("dailyDays", 100)),
  mkBadge("speed10", "いろいろな練習", "早解きの常連", "早解きを10回する", badgeN("speedRuns", 10)),
  mkBadge("speed50", "いろいろな練習", "早解きの鬼", "早解きを50回する", badgeN("speedRuns", 50)),
  mkBadge("speedw50", "いろいろな練習", "光の速さ", "単語の早解きで50点以上を取る", badgeN("speedWord", 50)),
  mkBadge("rootq100", "いろいろな練習", "部品の目利き", "語根の問題を100問 AC の状態にする", badgeN("rootAC", 100)),
  mkBadge("spell10", "いろいろな練習", "書ける10語", "つづり入力で10語を AC の状態にする", badgeN("spellAC", 10)),
  mkBadge("spell1000", "いろいろな練習", "書ける1000語", "つづり入力で1000語を AC の状態にする", badgeN("spellAC", 1000)),
  mkBadge("usage10", "いろいろな練習", "語法の入口", "語法の問題を10問 AC の状態にする", badgeN("usageAC", 10)),
  mkBadge("usage100", "いろいろな練習", "語法の使い手", "語法の問題を100問 AC の状態にする", badgeN("usageAC", 100)),
  mkBadge("usage4", "いろいろな練習", "語法の四天王", "語法の4つの種類(自動詞と他動詞・名詞・to do と -ing・前置詞)でそれぞれ AC を取る", badgeN("usageKinds", 4)),
  mkBadge("usageall", "いろいろな練習", "語法の主", "語法の問題をすべて AC の状態にする", badgeYes("usageAll")),

  mkBadge("stamp7", "マスコット・ショップ", "スタンプ1枚", "ログインスタンプを7個押す", badgeN("stamps", 7)),
  mkBadge("stamp30", "マスコット・ショップ", "スタンプ30個", "ログインスタンプを30個押す", badgeN("stamps", 30)),
  mkBadge("stamp100", "マスコット・ショップ", "スタンプ100個", "ログインスタンプを100個押す", badgeN("stamps", 100)),
  mkBadge("omi1", "マスコット・ショップ", "運試し", "おみくじを引く", badgeN("draws", 1)),
  mkBadge("omi30", "マスコット・ショップ", "おみくじ好き", "おみくじを30回引く", badgeN("draws", 30)),
  mkBadge("daikichi", "マスコット・ショップ", "大吉", "おみくじで大吉を引く", badgeN("daikichi", 1)),
  mkBadge("daikichi5", "マスコット・ショップ", "強運", "おみくじで大吉を5回引く", badgeN("daikichi", 5)),
  mkBadge("petname", "マスコット・ショップ", "名付け親", "マスコットに名前を付ける", badgeN("named", 1)),
  mkBadge("treat1", "マスコット・ショップ", "はじめてのおやつ", "マスコットにおやつをあげる", badgeN("treats", 1)),
  mkBadge("treat20", "マスコット・ショップ", "おやつ係", "マスコットにおやつを20回あげる", badgeN("treats", 20)),
  mkBadge("love3", "マスコット・ショップ", "なかよし", "マスコットのなかよし度を Lv.3 にする", badgeN("loveLv", 3)),
  mkBadge("love5", "マスコット・ショップ", "親友", "マスコットのなかよし度を Lv.5 にする", badgeN("loveLv", 5)),
  mkBadge("love10", "マスコット・ショップ", "相棒", "マスコットのなかよし度を Lv.10 にする", badgeN("loveLv", 10)),
  mkBadge("pets3", "マスコット・ショップ", "にぎやか", "マスコットを3匹迎える(買う)", badgeN("pets", 3)),
  mkBadge("wear3", "マスコット・ショップ", "おしゃれさん", "着せ替えを3つ買う", badgeN("wears", 3)),
  mkBadge("stk5", "マスコット・ショップ", "ステッカー集め", "ステッカーを5枚買う", badgeN("stickers", 5)),
  mkBadge("theme3", "マスコット・ショップ", "模様替え", "テーマを3つ買う", badgeN("themes", 3)),
  mkBadge("lux1", "マスコット・ショップ", "ゴージャス", "ゴージャスな品物を1つ買う", badgeN("lux", 1)),
  mkBadge("charm1", "マスコット・ショップ", "お守りの力", "連続日数のお守りを使う", badgeN("charms", 1)),
  mkBadge("shop20", "マスコット・ショップ", "コレクション20", "ショップで品物を20個買う", badgeN("owned", 20)),
  mkBadge("shop50", "マスコット・ショップ", "コレクション50", "ショップで品物を50個買う", badgeN("owned", 50)),
  mkBadge("coin1000", "マスコット・ショップ", "コイン1000枚", "コインを合計1000枚ためる(使った分も数える)", badgeN("earned", 1000)),
  mkBadge("coin5000", "マスコット・ショップ", "コイン5000枚", "コインを合計5000枚ためる", badgeN("earned", 5000)),
  mkBadge("ms1", "継続", "ミッション完了", "デイリーミッションを1日で全部達成する", badgeN("msDays", 1)),
  mkBadge("ms7", "継続", "ミッションの達人", "デイリーミッションを全部達成した日が7日", badgeN("msDays", 7)),
  mkBadge("ms30", "継続", "ミッションの鬼", "デイリーミッションを全部達成した日が30日", badgeN("msDays", 30)),
  mkBadge("msw1", "継続", "週の制覇", "ウィークリーミッションを1週で全部達成する", badgeN("msWeeks", 1)),
  mkBadge("msw4", "継続", "4週の制覇", "ウィークリーミッションを全部達成した週が4週", badgeN("msWeeks", 4)),
  mkBadge("coin20000", "マスコット・ショップ", "大富豪", "コインを合計20000枚ためる", badgeN("earned", 20000)),
  // ボス戦・月のパス・図鑑(js/boss.js・js/pass.js・js/zukan.js.読み込みの順で後にあるので,呼ぶときに確かめる)
  mkBadge("boss1", "ボス・パス・図鑑", "初勝利", "ボスに1回勝つ", () => [typeof bossWins === "function" ? bossWins() : 0, 1]),
  mkBadge("boss5", "ボス・パス・図鑑", "ボスの天敵", "ボスに5回勝つ", () => [typeof bossWins === "function" ? bossWins() : 0, 5]),
  mkBadge("pass10", "ボス・パス・図鑑", "パス10段", "月のパスを1か月で10段進める", () => [typeof passExpAll === "function" ? Math.max(0, ...Object.keys(passExpAll()).map(passTier)) : 0, 10]),
  mkBadge("pass30", "ボス・パス・図鑑", "パス完走", "月のパスを1か月で30段すべて進める", () => [typeof passExpAll === "function" ? Math.max(0, ...Object.keys(passExpAll()).map(passTier)) : 0, 30]),
  mkBadge("card100", "ボス・パス・図鑑", "カード収集家", "単語カードを100枚集める", () => [typeof cardState === "function" ? cardState().own.size : 0, 100]),
  mkBadge("card1000", "ボス・パス・図鑑", "カードの山", "単語カードを1000枚集める", () => [typeof cardState === "function" ? cardState().own.size : 0, 1000]),
  mkBadge("shiny10", "ボス・パス・図鑑", "きらきら", "光るカードを10枚にする", () => [typeof cardState === "function" ? cardState().shinyMax : 0, 10]),
  mkBadge("rootset5", "ボス・パス・図鑑", "語根コンプリート", "語根のセットを5つそろえる", () => [typeof cardState === "function" ? cardState().sets.length : 0, 5])
];
// pre:同じ通知の先頭に入れる文(まとめて受け取ったときの知らせ.ミッションの達成と2枚に分かれないように)
function checkBadges(pre = "") {
  if (typeof skillTick === "function") skillTick("progress"); // 相棒の特技(その日の数で決まるもの)
  const ms = [typeof missionCheck === "function" ? missionCheck() : "", typeof unlockCheck === "function" ? unlockCheck() : ""].filter(Boolean).join("<br>"); // ミッションの達成(js/mission.js)と機能の解放(js/unlock.js)
  const c = badgeCtx(), fresh = BADGES.filter(b => !S.badges[b.id] && b.ok(c));
  // ごほうびはプレゼントボックスで受け取る(受け取っている最中は出さない)
  const gh = ms && typeof giftHint === "function" ? giftHint() : "";
  if (!fresh.length) { if (ms || pre) toast([pre, ms + gh].filter(Boolean).join("<br>")); return; }
  fresh.forEach(b => { S.badges[b.id] = Date.now(); });
  // 同時にいくつも解除したときや,ミッションの達成と重なったときは1枚の通知にまとめる(重なって画面を覆わないように)
  toast((pre ? pre + "<br>" : "") + (fresh.length === 1 ? `<b>実績解除</b> ${esc(fresh[0].name)}<br><span class="small">${esc(fresh[0].desc)}</span>`
    : `<b>実績を ${fresh.length} 個解除</b><br><span class="small">${fresh.map(b => esc(b.name)).join(" · ")}</span>`) + (ms ? `<br>${ms}` : "") + (typeof giftHint === "function" ? giftHint() : ""));
  save();
}
