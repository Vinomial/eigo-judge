"use strict";
/* 英語ジャッジ:ショップ(テーマ・フォント・タブのアイコン・正解の演出)
 * 品物はすべて S.owned { id: 買った時刻 } に入る(テーマは "floss" のような id,それ以外は "font:maru" のように種類を前に付ける).
 * 使っている品物は端末ごとの設定:S.prefs.theme / font / icons / fx.
 * コインの数え方は js/theme.js(coinParts).使った分は買った品物の値段の合計.
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

/* ---------------- フォント(画面の日本語の文字) ----------------
 * 標準以外は Google Fonts から読み込む(選んだときと,ショップのフォントのタブを開いたときだけ). */
const FONTS = [
  { id: "font:std", name: "標準", desc: "読みやすい角ゴシック", family: "Zen Kaku Gothic New", price: 0 },
  { id: "font:maru", name: "丸ゴシック", desc: "角の丸いやわらかい文字", family: "Zen Maru Gothic", q: "Zen+Maru+Gothic:wght@400;500;700", price: 80 },
  { id: "font:rounded", name: "まるもじ", desc: "ころんとした明るい文字", family: "M PLUS Rounded 1c", q: "M+PLUS+Rounded+1c:wght@400;500;700", price: 100 },
  { id: "font:mincho", name: "明朝", desc: "本のような落ち着いた文字", family: "Zen Old Mincho", q: "Zen+Old+Mincho:wght@400;700", price: 120 },
  { id: "font:hand", name: "手書き風", desc: "ペンで書いたような文字", family: "Klee One", q: "Klee+One:wght@400;600", price: 150 },
  { id: "font:dot", name: "ドット", desc: "昔のゲームのような文字", family: "DotGothic16", q: "DotGothic16", price: 200 }
];
/* ---------------- タブのアイコン ----------------
 * line / bold / duo は線の太さと塗りを CSS で変える.emoji は絵文字,pixel は 8×8 のドット絵に描きかえる. */
const ICONSETS = [
  { id: "icon:line", name: "標準", desc: "細い線のアイコン", price: 0 },
  { id: "icon:bold", name: "太線", desc: "くっきり太い線", price: 60 },
  { id: "icon:duo", name: "2色", desc: "うすく色を塗ったアイコン", price: 80 },
  { id: "icon:emoji", name: "絵文字", desc: "にぎやかな絵文字", price: 100 },
  { id: "icon:pixel", name: "ドット絵", desc: "8×8 のドット絵", price: 150 }
];
const NAV_EMOJI = { home: "🏠", list: "📝", contest: "⏱️", record: "📈", closet: "👕" };
// ドット絵:8行の文字列(# が塗る点)
const NAV_PIXEL = {
  home: ["...##...", "..####..", ".######.", "########", ".##..##.", ".##..##.", ".##..##.", ".######."],
  list: ["##.#####", "##......", "........", "##.#####", "##......", "........", "##.#####", "##......"],
  contest: ["..####..", "...##...", ".######.", "##..#.##", "##..#.##", "##.###.#", ".#.....#", "..#####."],
  record: ["#.......", "#.....##", "#....##.", "#.#.##..", "#.###...", "#..#....", "#.......", "########"],
  closet: ["..#..#..", ".##..##.", "########", "#.####.#", "..####..", "..####..", "..####..", "..####.."]
};
const pixelSVG = rows => `<svg viewBox="0 0 8 8" aria-hidden="true" class="pix"><path d="${rows.flatMap((r, y) => [...r].map((c, x) => (c === "#" ? `M${x} ${y}h1v1h-1z` : ""))).join("")}"/></svg>`;
/* ---------------- 正解したときの演出(練習モードの AC) ---------------- */
const FXS = [
  { id: "fx:none", name: "なし", desc: "演出なし", price: 0 },
  { id: "fx:sound", name: "正解の音", desc: "「ピンポン」と鳴る", price: 60 },
  { id: "fx:maru", name: "花丸", desc: "大きな花丸が出る", price: 80 },
  { id: "fx:stars", name: "星", desc: "星がはじける", price: 100 },
  { id: "fx:confetti", name: "紙吹雪", desc: "紙吹雪が舞う", price: 120 },
  // ゴージャス(lux.圧倒的に高い)
  { id: "fx:goldshower", name: "黄金のシャワー", desc: "金色のきらめきが降りそそぐ", price: 5000, lux: true },
  { id: "fx:fireworks", name: "大花火", desc: "画面いっぱいに花火が3連発", price: 8000, lux: true }
];
/* ---------------- 背景の柄(テーマの強調色をうすく敷く.形は style.css の --pat) ---------------- */
const BGS = [
  { id: "bg:none", name: "なし", desc: "柄のない背景", price: 0 },
  { id: "bg:dots", name: "水玉", desc: "ころころした水玉", price: 40 },
  { id: "bg:stripe", name: "ストライプ", desc: "ななめのしま模様", price: 40 },
  { id: "bg:grid", name: "方眼ノート", desc: "ノートのような方眼", price: 50 },
  { id: "bg:check", name: "ギンガム", desc: "やさしいチェック柄", price: 60 },
  { id: "bg:heart", name: "ハート", desc: "小さなハートがいっぱい", price: 80 },
  { id: "bg:paw", name: "肉球", desc: "ねこの足あと", price: 80 },
  { id: "bg:cloud", name: "雲", desc: "ふわふわの雲", price: 80 },
  { id: "bg:star", name: "星", desc: "きらきらの星", price: 80 },
  { id: "bg:goldleaf", name: "金箔", desc: "本物のように輝く金箔を散らす", price: 3000, lux: true },
  { id: "bg:damask", name: "ロイヤルダマスク", desc: "宮殿の壁紙のような金の紋様", price: 3500, lux: true },
  { id: "bg:diamond", name: "ダイヤモンド", desc: "きらめくダイヤを敷きつめる", price: 4000, lux: true },
  { id: "bg:ume", name: "梅", desc: "お正月の梅の花", price: 100, season: "newyear" },
  { id: "bg:petal", name: "花びら", desc: "春の桜の花びら", price: 100, season: "spring" },
  { id: "bg:wave", name: "波", desc: "夏の青い波", price: 100, season: "summer" },
  { id: "bg:bat", name: "こうもり", desc: "ハロウィンの夜", price: 100, season: "halloween" },
  { id: "bg:snow", name: "雪の結晶", desc: "冬の結晶", price: 100, season: "winter" }
];
/* ---------------- 動く背景(カードの後ろでゆっくり動く.動きを減らす設定の端末では止める) ---------------- */
const MOTIONS = [
  { id: "motion:none", name: "なし", desc: "動かない背景", price: 0 },
  { id: "motion:sakura", name: "桜吹雪", desc: "桜の花びらが舞う", price: 200, n: 16, dir: "fall", g: "" },
  { id: "motion:snow", name: "雪", desc: "雪がしんしんと降る", price: 200, n: 22, dir: "fall", g: "" },
  { id: "motion:bubble", name: "シャボン玉", desc: "シャボン玉がのぼっていく", price: 220, n: 12, dir: "rise", g: "" },
  { id: "motion:twinkle", name: "星のまたたき", desc: "星がちかちか光る", price: 220, n: 18, dir: "stay", g: "✦" },
  { id: "motion:heart", name: "ふわふわハート", desc: "ハートがふわりと浮かぶ", price: 250, n: 12, dir: "rise", g: "♥" },
  { id: "motion:goldrain", name: "黄金の雨", desc: "金色の光がきらきらと降る", price: 5000, n: 28, dir: "fall", g: "", lux: true },
  { id: "motion:aurora", name: "オーロラ", desc: "夜空にゆらめく光のカーテン", price: 6000, n: 5, dir: "stay", g: "", lux: true },
  { id: "motion:fireworks", name: "打ち上げ花火", desc: "いつでも花火大会", price: 8000, n: 7, dir: "stay", g: "", lux: true },
  { id: "motion:gold", name: "金の紙吹雪", desc: "新年を祝う金色", price: 250, n: 20, dir: "fall", g: "", season: "newyear" },
  { id: "motion:firefly", name: "ほたる", desc: "夏の夜のほたる", price: 250, n: 14, dir: "stay", g: "", season: "summer" },
  { id: "motion:ghost", name: "おばけ", desc: "ハロウィンのおばけがふわり", price: 250, n: 8, dir: "rise", g: "👻", season: "halloween" }
];
/* ---------------- カードの形(--radius・--shadow と枠を変える) ---------------- */
const CARDS = [
  { id: "card:std", name: "標準", desc: "角の丸い,薄い影のカード", price: 0 },
  { id: "card:puffy", name: "ぷっくり", desc: "大きく丸めた,ふんわり浮くカード", price: 80 },
  { id: "card:note", name: "手帳", desc: "点線のステッチ", price: 100 },
  { id: "card:sticky", name: "付せん", desc: "上に色の帯,紙の影", price: 100 },
  { id: "card:pop", name: "ポップ", desc: "太い線とくっきりした影", price: 120 },
  { id: "card:gold", name: "金縁", desc: "すべてのカードを金で縁取る", price: 4000, lux: true }
];
/* ---------------- 草のマスの形(記録の草) ---------------- */
const GRASSES = [
  { id: "grass:square", name: "四角", desc: "いつもの草", price: 0 },
  { id: "grass:round", name: "まる", desc: "丸いマス", price: 40 },
  { id: "grass:heart", name: "ハート", desc: "ハートで育てる", price: 80 },
  { id: "grass:star", name: "星", desc: "星で育てる", price: 80 },
  { id: "grass:flower", name: "花", desc: "花で育てる", price: 80 }
];
/* ---------------- 正解スタンプ(練習で AC したとき,判定の横に押す) ---------------- */
const STAMPS = [
  { id: "stamp:none", name: "なし", desc: "スタンプなし", price: 0 },
  { id: "stamp:good", name: "よくできました", desc: "先生のはんこ", price: 60, txt: "よくできました" },
  { id: "stamp:excellent", name: "Excellent!", desc: "英語のごほうびスタンプ", price: 60, txt: "Excellent!" },
  { id: "stamp:hanamaru", name: "たいへんよくできました", desc: "花丸つき", price: 100, txt: "たいへんよく<br>できました" },
  { id: "stamp:paw", name: "肉球", desc: "ぺたっと肉球", price: 80, txt: "🐾" },
  { id: "stamp:gold", name: "金賞", desc: "金色に輝く最高のはんこ", price: 2500, txt: "金賞", lux: true },
  { id: "stamp:perfect", name: "PERFECT", desc: "週替わりの限定スタンプ", price: 120, txt: "PERFECT!", weekly: true },
  { id: "stamp:daikichi", name: "大吉", desc: "お正月だけのおみくじ", price: 100, txt: "大吉", season: "newyear" },
  { id: "stamp:sakura", name: "サクラサク", desc: "春だけの合格スタンプ", price: 100, txt: "サクラサク", season: "spring" },
  { id: "stamp:great", name: "Great!", desc: "元気の出る英語のスタンプ", price: 60, txt: "Great!" },
  { id: "stamp:bravo", name: "Bravo!", desc: "拍手のかわりに", price: 70, txt: "Bravo!" },
  { id: "stamp:omigoto", name: "お見事", desc: "筆で書いたようなほめ言葉", price: 80, txt: "お見事" }
];

/* ショップのタブ.PREF_KEY がある種類は「1つを選んで使う」.wear は部位ごとに1つ,sticker は買うだけ(ステッカー帳に貼る) */
const SHOP_TABS = { omikuji: "おみくじ", theme: "テーマ", bg: "背景の柄", motion: "動く背景", card: "カード", grass: "草", font: "フォント", icon: "アイコン", fx: "演出", stamp: "スタンプ", pet: "マスコット", face: "表情", wear: "着せ替え", room: "部屋", treat: "おやつ", title: "称号", charm: "お守り", sticker: "ステッカー" };
// お守り(使い切り.1日分ずつ買う)
const CHARMS = [{ id: "charm", name: "連続日数のお守り", desc: "1日休んでも,連続日数が切れないように守る(昨日の分)", price: CHARM_PRICE }];
const ITEMS = { omikuji: [], theme: THEMES, bg: BGS, motion: MOTIONS, card: CARDS, grass: GRASSES, font: FONTS, icon: ICONSETS, fx: FXS, stamp: STAMPS, pet: PETS, face: FACES, wear: WEARS, room: ROOMS, treat: TREATS, title: TITLES, charm: CHARMS, sticker: STICKERS };
const ITEM_BY = new Map(Object.values(ITEMS).flat().map(x => [x.id, x]));
const PREF_KEY = { theme: "theme", bg: "bg", motion: "motion", card: "card", grass: "grass", font: "font", icon: "icons", fx: "fx", stamp: "stamp", pet: "pet", face: "face", room: "room", title: "title" };
const DEFAULT_ITEM = { theme: "auto", bg: "bg:none", motion: "motion:none", card: "card:std", grass: "grass:square", font: "font:std", icon: "icon:line", fx: "fx:none", stamp: "stamp:none", pet: "pet:none", face: "face:auto", room: "room:none", title: "title:none" };
const CONSUMABLE = new Set(["treat", "charm"]); // 使い切り(S.uses に残る.S.owned には入らない)
let shopTab = "theme";
// 一覧の絞り込み(すべて / 持っていない / 持っている).端末ごとに覚える
const SHOP_OWNF = { all: "すべて", no: "持っていない", own: "持っている" };
const shopOwnF = () => (SHOP_OWNF[S.prefs.shopF] ? S.prefs.shopF : "all");

// ガチャの品は引いた記録,イベントのごほうび(js/event.js)はイベントポイントから決まる
// own を持つ品(ボス戦・月のパスのごほうび)は,その関数で判断する(買えない)
const ownsItem = id => { const x = ITEM_BY.get(id); if (x && x.own) return x.own(); if (x && x.gacha) return ownsGacha(id); if (x && x.ev) return ownsEv(x); if (x && x.love) return ownsLove(x); return !!x && (x.reward ? stampCards() >= x.reward : x.price === 0) || !!(x && S.owned && S.owned[id]); };
const kindOf = id => Object.keys(ITEMS).find(k => ITEMS[k].some(x => x.id === id));
// 季節の限定品は,その季節か,持っているときだけ並ぶ
// イベントの品:ごほうび(ev)は買えない.イベントのテーマ(evshop)はそのイベントの週だけ
const onSale = x => (!x.reward && !x.ev && !x.love && !x.own && (!x.season || inSeason(x.season)) && (!x.weekly || inWeekly(x)) && (!x.evshop || eventOf().id === x.evshop)) || ownsItem(x.id);
// ショップの一覧に出すもの(スタンプカードのごほうびは,まだ届いていなくても見せる)
// なかよしのごほうびは,その相棒を持っているときだけ並べる
const listed = x => (typeof gachaArrived !== "function" || gachaArrived(x)) && (onSale(x) || !!x.reward || !!x.ev || !!x.own || (!!x.love && (!x.love.pet || ownsItem(x.love.pet))));
const currentItem = kind => (ownsItem(S.prefs[PREF_KEY[kind]]) ? S.prefs[PREF_KEY[kind]] : DEFAULT_ITEM[kind]);

// フォント:Google Fonts の CSS を1度だけ読み込み,画面の文字の変数を変える
const fontLoaded = new Set();
function loadFont(f) {
  if (!f.q || fontLoaded.has(f.id)) return;
  fontLoaded.add(f.id);
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `https://fonts.googleapis.com/css2?family=${f.q}&display=swap`;
  document.head.append(l);
}
function applyFont(id) {
  const f = ITEM_BY.get(id) || FONTS[0], root = document.documentElement;
  if (f.id === "font:std") root.style.removeProperty("--font-ja");
  else { loadFont(f); root.style.setProperty("--font-ja", `"${f.family}"`); }
  root.dataset.font = f.id.slice(5);
}
// タブのアイコン
const NAV_SVG = new Map(); // 標準の SVG(描きかえる前のもの)
function applyIcons(id) {
  const set = (ITEM_BY.get(id) || ICONSETS[0]).id.slice(5), nav = $("#nav");
  if (!nav) return;
  nav.dataset.icons = set;
  nav.querySelectorAll("button").forEach(b => {
    const v = b.dataset.v, old = b.querySelector("svg, .emo");
    if (!NAV_SVG.has(v) && old && old.tagName.toLowerCase() === "svg" && !old.classList.contains("pix")) NAV_SVG.set(v, old.outerHTML);
    const html = set === "emoji" ? `<span class="emo" aria-hidden="true">${NAV_EMOJI[v]}</span>` : set === "pixel" ? pixelSVG(NAV_PIXEL[v]) : NAV_SVG.get(v);
    if (old && html) old.outerHTML = html;
  });
}
// 動く背景:.app の一番後ろに粒を並べる(位置・速さ・大きさはばらばら)
function applyMotion(id) {
  const app = document.querySelector(".app"); if (!app) return;
  const m = ITEM_BY.get(id), old = app.querySelector(".motion");
  if (!m || !m.n) { if (old) old.remove(); return; }
  if (old && old.dataset.m === m.id) return;
  const box = document.createElement("div"); box.className = "motion"; box.dataset.m = m.id; box.dataset.k = m.id.slice(7); box.setAttribute("aria-hidden", "true");
  const R = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
  box.innerHTML = Array.from({ length: m.n }, (_, i) => `<i class="${m.dir}" style="--x:${((i + Math.random()) * 100 / m.n).toFixed(1)}%;--y:${R(4, 92)}%;--d:${R(m.dir === "stay" ? 2.5 : 9, m.dir === "stay" ? 5 : 18)}s;--dl:-${R(0, 18)}s;--s:${R(0.6, 1.25)};--dx:${R(-60, 60)}px;--r:${R(180, 720)}deg">${m.g}</i>`).join("");
  if (old) old.remove();
  app.prepend(box);
}
function applyLook() {
  applyTheme(currentTheme()); applyFont(currentItem("font")); applyIcons(currentItem("icon"));
  const root = document.documentElement;
  root.dataset.bg = currentItem("bg").slice(3);
  root.dataset.card = currentItem("card").slice(5);
  root.dataset.grass = currentItem("grass").slice(6);
  applyMotion(currentItem("motion"));
  if (typeof applyAppIcon === "function") applyAppIcon(currentItem("appicon"));
  root.classList.toggle("has-motion", currentItem("motion") !== "motion:none");
}
function useItem(kind, id) {
  if (!ownsItem(id)) return;
  if (kind === "wear") { // 着せ替えは部位ごとに1つ.着ている物をもう一度選ぶと外す
    const w = Object.assign({}, S.prefs.wear), s = WEAR_BY.get(id).slot;
    if (w[s] === id) delete w[s]; else w[s] = id;
    S.prefs.wear = w; save(); return;
  }
  if (kind === "furn") { // 家具は場所ごとに1つ.置いている物をもう一度選ぶと片付ける(js/closet.js)
    const f = Object.assign({}, S.prefs.furn), s = FURN_BY.get(id).slot;
    if (f[s] === id) delete f[s]; else f[s] = id;
    S.prefs.furn = f; save(); return;
  }
  if (!PREF_KEY[kind]) return; // ステッカーは貼るだけ
  S.prefs[PREF_KEY[kind]] = id; save();
  if (kind === "theme") setTheme(id);
  applyLook();
}

/* ---------------- 正解スタンプ ---------------- */
function stampHTML(id = currentItem("stamp")) {
  const x = ITEM_BY.get(id);
  return x && x.txt ? `<span class="stamp sp-${id.slice(6)}" aria-hidden="true">${x.txt}</span>` : "";
}

/* ---------------- 正解の演出 ---------------- */
let audioCtx = null;
function playFx(id = currentItem("fx")) {
  if (id === "fx:none") return;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (id === "fx:sound") {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [[880, 0], [1320, 0.12]].forEach(([f, t]) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + t;
        o.frequency.value = f; o.type = "sine"; g.gain.setValueAtTime(0.18, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
        o.connect(g).connect(audioCtx.destination); o.start(t0); o.stop(t0 + 0.26);
      });
    } catch (e) { /* 音が出せない環境では何もしない */ }
    return;
  }
  if (reduce) return; // 動きを減らす設定の端末では出さない
  const box = document.createElement("div"); box.className = "fx fx-" + id.slice(3); box.setAttribute("aria-hidden", "true");
  if (id === "fx:fireworks" || id === "fx:goldshower") box.innerHTML = luxFxHTML(id);
  else if (id === "fx:maru") box.innerHTML = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="26"/><path d="M50 4l6 14 15-4-4 15 14 6-14 6 4 15-15-4-6 14-6-14-15 4 4-15-14-6 14-6-4-15 15 4z" class="petal"/></svg>`;
  else {
    const n = id === "fx:confetti" ? 36 : 14, colors = ["#F2545B", "#F7B32B", "#2EC4B6", "#5C7AEA", "#C77DFF", "#43AA8B"];
    box.innerHTML = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, r = 90 + Math.random() * 110;
      const s = `--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r - (id === "fx:confetti" ? 60 : 0))}px;--c:${colors[i % colors.length]};--r:${Math.round(Math.random() * 360)}deg;animation-delay:${(Math.random() * 0.12).toFixed(2)}s`;
      return `<i style="${s}">${id === "fx:stars" ? "★" : ""}</i>`;
    }).join("");
  }
  document.body.append(box);
  setTimeout(() => box.remove(), id === "fx:fireworks" || id === "fx:goldshower" ? 2600 : 1400);
}
// ゴージャスな演出:大花火(3か所で順に開く)と黄金のシャワー(上から降る)
function luxFxHTML(id) {
  if (id === "fx:goldshower") {
    const golds = ["#F7E7A1", "#E8C25A", "#D4AF37", "#FFF3C4", "#C99A1E"];
    return Array.from({ length: 46 }, (_, i) => `<i class="gs" style="--x:${Math.round((Math.random() - 0.5) * 360)}px;--y:${Math.round(160 + Math.random() * 200)}px;--c:${golds[i % golds.length]};--r:${Math.round(Math.random() * 360)}deg;animation-delay:${(Math.random() * 0.6).toFixed(2)}s">✦</i>`).join("");
  }
  const bursts = [[-90, -60, "#FF8A65"], [80, -100, "#FFE07A"], [0, 10, "#81D4FA"], [-40, -150, "#C77DFF"]];
  return bursts.map(([bx, by, c], k) => Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2, r = 70 + Math.random() * 30;
    return `<i class="fw" style="--bx:${bx}px;--by:${by}px;--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;--c:${c};animation-delay:${(k * 0.35).toFixed(2)}s"></i>`;
  }).join("")).join("");
}

/* ---------------- 買う ---------------- */
function buyItem(id) {
  const x = ITEM_BY.get(id);
  if (!x || x.reward || x.gacha || x.ev || x.love) return; // ガチャ限定の品・イベントのごほうびは買えない
  if (kindOf(id) === "treat") { feedPet(id); return; } // おやつは使い切り(あげる)
  if (ownsItem(id) || CONSUMABLE.has(kindOf(id))) return;
  if (x.need && !x.need(badgeCtx())) { toast(`「${esc(x.name)}」の条件:${esc(x.desc)}`); return; }
  if (!onSale(x)) { toast(`「${esc(x.name)}」は${x.evshop ? EV_BY.get(x.evshop).name : SEASONS[x.season].name}だけ買えます.`); return; }
  const price = priceNow(x);
  if (coins() < price) { toast(`コインが ${price - Math.max(0, coins())} 枚足りません.`); return; }
  if (!confirm(`「${x.name}」を ${price} コインで買いますか?${price < x.price ? `(本日限定 ${x.price} → ${price})` : ""}`)) return;
  const t = Date.now();
  S.owned = Object.assign({}, S.owned, { [id]: t });
  if (price < x.price) S.uses = Object.assign({}, S.uses, { [t]: `disc:${id}:${x.price - price}` });
  const kind = kindOf(id);
  // 買ったあと,すぐ使うかを選ぶ(今の見た目のままにしておきたいこともあるため).ステッカーは貼るだけなので聞かない
  const usable = kind === "wear" || kind === "furn" || !!PREF_KEY[kind];
  const useLabel = kind === "wear" ? "着る" : kind === "furn" ? "置く" : kind === "pet" ? "えらぶ" : "使う";
  const now = usable && confirm(`「${x.name}」を買いました.今すぐ${kind === "wear" ? "着せ" : kind === "furn" ? "置き" : "使い"}ますか?\n「キャンセル」なら今のままにします(あとでショップの「${useLabel}」からいつでも使えます).`);
  if (now) {
    if (kind === "wear" && !petOn()) S.prefs.pet = S.prefs.pet && S.prefs.pet !== "pet:none" ? S.prefs.pet : "pet:cat"; // 着せる相手がいなければねこを迎える
    useItem(kind, id);
  } else save();
  toast(`<b>「${esc(x.name)}」を買いました</b><br><span class="small">${kind === "sticker" ? "記録の「実績」のステッカー帳に貼りました." : now ? (kind === "wear" ? "さっそく着ています." : kind === "furn" ? "さっそく部屋に置きました." : "さっそく使っています.") : `ショップの「${useLabel}」からいつでも使えます.`}</span>`);
  checkBadges();
  render();
}
// 互換:前のテーマだけのショップの関数名
const buyTheme = buyItem;

/* ---------------- ショップの画面 ---------------- */
function previewHTML(kind, x) {
  if (kind === "theme") return swatchHTML(x);
  if (kind === "appicon") return `<span class="sw gappsw">${x.svg}</span>`;
  if (kind === "font") return `<span class="sw fontsw" style="font-family:'${x.family}'"><b>英語ジャッジ</b><span>今日も1問</span></span>`;
  if (kind === "icon") {
    const set = x.id.slice(5);
    return `<span class="sw iconsw" data-icons="${set}">${Object.keys(NAV_EMOJI).map(v => set === "emoji" ? `<span class="emo">${NAV_EMOJI[v]}</span>` : set === "pixel" ? pixelSVG(NAV_PIXEL[v]) : (NAV_SVG.get(v) || "")).join("")}</span>`;
  }
  if (kind === "fx") return `<span class="sw fxsw"><span>${{ "fx:none": "—", "fx:sound": "♪", "fx:maru": "◎", "fx:stars": "★", "fx:confetti": "✦", "fx:goldshower": "✨", "fx:fireworks": "🎆" }[x.id]}</span></span>`;
  if (kind === "bg") return `<span class="sw bgsw" data-bgp="${x.id.slice(3)}"></span>`;
  if (kind === "motion") return `<span class="sw mosw" data-k="${x.id.slice(7)}">${x.n ? Array.from({ length: 5 }, (_, i) => `<i class="${x.dir}" style="--x:${8 + i * 19}%;--y:${[20, 62, 34, 75, 45][i]}%;--d:${x.dir === "stay" ? 3 : 5}s;--dl:-${i}s;--s:.8;--dx:10px;--r:200deg">${x.g}</i>`).join("") : "—"}</span>`;
  if (kind === "card") return `<span class="sw cardsw" data-cardp="${x.id.slice(5)}"><span class="cardsw-c"><i></i><i style="width:60%"></i></span></span>`;
  if (kind === "grass") return `<span class="sw grsw" data-grs="${x.id.slice(6)}">${[0, 2, 1, 4, 3, 1, 0, 3, 4, 2, 1, 2, 4, 0, 3].map(l => `<i class="l${l}"></i>`).join("")}</span>`;
  if (kind === "stamp") return `<span class="sw stsw">${x.txt ? stampHTML(x.id) : "—"}</span>`;
  if (kind === "face") return `<span class="sw petsw">${petSVG(petOn() ? currentPet() : "pet:cat", { stage: 2, mood: x.mood || "happy" })}</span>`;
  if (kind === "pet") return `<span class="sw petsw">${x.id === "pet:none" ? "—" : petSVG(x.id, { stage: 2, mood: "happy" })}</span>`;
  if (kind === "wear") return `<span class="sw petsw">${petSVG(petOn() ? currentPet() : "pet:cat", { stage: 2, mood: "happy", wear: { [x.slot]: x.id } })}</span>`;
  if (kind === "sticker" || kind === "treat") return `<span class="sw stksw"><span>${x.e}</span></span>`;
  if (kind === "furn") return `<span class="sw petsw roomsw">${petSVG(petOn() ? currentPet() : "pet:cat", { stage: 2, mood: "happy", room: currentItem("room"), furn: Object.assign({}, currentFurn(), { [x.slot]: x.id }) })}</span>`;
  if (kind === "room") return `<span class="sw petsw roomsw">${x.art ? petSVG(petOn() ? currentPet() : "pet:cat", { stage: 2, mood: "happy", room: x.id }) : "—"}</span>`;
  if (kind === "tpre" || kind === "tsuf") return `<span class="sw titlesw">${/:none$/.test(x.id) ? "—" : `<span class="titlechip">${esc(x.name)}</span>`}</span>`; // 称号の上の句・下の句(見本がないと札が名前に重なった)
  if (kind === "title") return `<span class="sw titlesw">${x.id === "title:none" ? "—" : `<span class="titlechip">🏷 <b>${esc(x.name)}</b></span>`}</span>`;
  if (kind === "charm") return `<span class="sw stksw"><svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true"><path d="M20 2c-4 0-6 3-6 6h12c0-3-2-6-6-6z" fill="none" stroke="#C99A1E" stroke-width="2"/><rect x="6" y="8" width="28" height="40" rx="5" fill="#D62C2C"/><rect x="11" y="14" width="18" height="26" rx="2" fill="#F7D774"/><text x="20" y="31" font-size="11" text-anchor="middle" fill="#8E2A20" font-weight="700">守</text></svg></span>`;
  return "";
}
function shopAction(x, have) {
  const own = ownsItem(x.id), kind = shopTab;
  if (x.gacha && !own) return `<span class="small muted">ガチャで出る(${x.gacha})</span>`;
  if (x.own && !own) return `<span class="small muted">${esc(x.how)}</span>`;
  if (x.ev && !own) return `<span class="small muted">${EV_BY.get(x.ev).name}で ${x.ept} pt</span>`;
  if (x.love && !own) return `<span class="small muted">${x.love.pet ? `${esc(ITEM_BY.get(x.love.pet).name)}と` : "どれかの相棒と"}なかよし Lv.${x.love.lv}</span>`;
  const p = priceNow(x);
  const buy = x.reward ? `<span class="small muted">スタンプカード ${x.reward} 枚目のごほうび(今 ${stampCards()} 枚)</span>`
    : `<button class="btn sm" data-buy="${x.id}" ${have < p ? "disabled" : ""}>${COIN_SVG}${p < x.price ? `<s>${x.price}</s> ` : ""}${p}</button>`;
  if (kind === "treat") return !petOn() ? `<span class="small muted">マスコットを迎えるとあげられます</span>` : !treatOk(x) ? `<span class="small muted">なかよし Lv.${x.lv} から(今 Lv.${petLove().lv})</span>` : `<button class="btn sm" data-feed="${x.id}" ${have < x.price ? "disabled" : ""}>${COIN_SVG}${x.price}</button>`;
  if (kind === "charm") { const c = charmTarget(); return c ? `<button class="btn sm" data-charm="1" ${have < x.price ? "disabled" : ""}>${COIN_SVG}${x.price}</button>` : `<span class="small muted">今は使えません</span>`; }
  if (kind === "title" && !own && !x.need(badgeCtx())) return `<span class="small muted">条件:${esc(x.desc)}</span>`;
  if (kind === "sticker") return own ? `<span class="tag on">帳に貼った</span>` : buy;
  if (kind === "furn") return !own ? buy : currentFurn()[x.slot] === x.id ? `<span class="tag on">置いている</span><button class="btn ghost sm" data-use="${x.id}">片付ける</button>` : `<button class="btn sm" data-use="${x.id}">置く</button>`;
  if (kind === "wear") return !own ? buy : currentWear()[x.slot] === x.id ? `<span class="tag on">着ている</span><button class="btn ghost sm" data-use="${x.id}">外す</button>` : `<button class="btn sm" data-use="${x.id}">着る</button>`;
  const using = x.id === currentItem(kind);
  const tryBtn = kind === "theme" ? `<button class="btn ghost sm" data-try="${x.id}">試す</button>` : (kind === "fx" && x.id !== "fx:none") ? `<button class="btn ghost sm" data-fx="${x.id}">試す</button>` : "";
  if (using) return `<span class="tag on">使用中</span>${kind === "fx" ? tryBtn : ""}`;
  return own ? `${tryBtn}<button class="btn sm" data-use="${x.id}">${kind === "pet" ? "えらぶ" : "使う"}</button>` : tryBtn + buy;
}
// ショップの分類(上の大きなタブ)と,その中の品物の種類(下の小さなタブ)
// 期間限定(季節・今週だけ・本日限定セール・イベントの週だけ)は,ほかの分類にも並ぶが,ここにまとめて残りの期間と一緒に見せる(limitedAllHTML)
const SHOP_GROUPS = [
  { k: "limited", e: "⏰", name: "期間限定", tabs: ["limited"] },
  { k: "look", e: "🎨", name: "見た目", tabs: ["theme", "bg", "motion", "card", "grass", "font", "icon"] },
  { k: "fx", e: "✨", name: "演出", tabs: ["fx", "stamp"] },
  { k: "pet", e: "🐾", name: "マスコット", tabs: ["pet", "face", "wear", "room", "treat"] },
  { k: "etc", e: "🎁", name: "そのほか", tabs: ["title", "charm", "sticker", "omikuji"] }
];
const shopGroupOf = tab => SHOP_GROUPS.find(g => g.tabs.includes(tab)) || SHOP_GROUPS[0];
const hasLimited = k => (k === "limited" ? Object.keys(ITEMS).some(x => x !== "limited" && hasLimited(x)) : ITEMS[k].some(x => ((x.season && inSeason(x.season)) || (x.weekly && inWeekly(x)) || (x.evshop && eventOf().id === x.evshop)) && !ownsItem(x.id)));
const SHOP_NOTE = {
  limited: "期間が過ぎると買えなくなる品をまとめています(買った品はずっと使えます).",
  pet: "相棒はホームにいて,学習した日数で育ちます(ちび → こども 7日 → おとな 30日 → 名人 100日).その日の目標を達成するとにっこりします.",
  wear: "頭・首・顔に1つずつ着られます.着ている物をもう一度押すと外します.",
  sticker: "買ったステッカーは,記録の「実績」のステッカー帳に貼られます.学習の節目でもらえるステッカーもあります.",
  motion: "カードの後ろでゆっくり動きます.端末で「視差効果を減らす(動きを減らす)」を入れていると止まります.",
  grass: "記録の「学習」タブの草のマスの形が変わります.",
  stamp: "練習で AC したとき,判定の横に押されます.",
  room: "ホームの相棒の後ろの景色です.",
  treat: `買うとその場で相棒にあげます.なかよし度が上がり,その日はにっこりします(使い切り).おなかがいっぱい(${BELLY_FULL} 以上)だと食べられません.いっしょに勉強するとおなかがすき,ぺこぺこのときにあげるとなかよしが2倍になります.`,
  title: "ホームの上に出す称号です.条件を満たすと買えます.",
  face: "ホームの相棒の表情です.「自動」なら,その日の学習で変わります.",
  charm: `昨日学習せず,おとといは学習していたときに,昨日の分を守って連続日数をつなげます(1日分 ${CHARM_PRICE} コイン).守った日は連続日数にだけ数え,学習した日数や草には数えません.`
};
// 品物のカード(2列に並べる)
function itemCardHTML(x, have) {
  const own = ownsItem(x.id), cur = currentItem(PREF_KEY[shopTab] ? shopTab : "theme"), shownTheme = previewTheme || currentTheme();
  const sel = shopTab === "theme" ? x.id === shownTheme : shopTab === "wear" ? currentWear()[x.slot] === x.id : shopTab === "furn" ? currentFurn()[x.slot] === x.id : PREF_KEY[shopTab] ? x.id === cur : false;
  const usedN = CONSUMABLE.has(shopTab) ? Object.values(S.uses || {}).filter(v => shopTab === "charm" ? String(v).startsWith("charm:") : treatOf(v) === x.id).length : 0;
  const sub = [shopTab === "wear" ? WEAR_SLOTS[x.slot] : shopTab === "furn" ? `${FURN_SLOTS[x.slot]}に置く` : "", CONSUMABLE.has(shopTab) ? `${shopTab === "charm" ? "使った" : "あげた"}回数 ${usedN}` : x.gacha ? (own ? "ガチャで出た" : "ガチャ限定") : x.ev ? (own ? "イベントでもらった" : "イベントのごほうび") : x.love ? (own ? "なかよしでもらった" : "なかよしのごほうび") : x.reward ? (own ? "受け取り済み" : "スタンプカードのごほうび") : x.price ? (own ? "購入済み" : "") : "無料"].filter(Boolean).join(" · ");
  const ribbon = x.pass ? `<span class="rib event">月のパス</span>` : x.boss ? `<span class="rib event">ボス戦</span>` : x.gacha ? `<span class="rib gacha">ガチャ ${x.gacha}</span>` : x.ev || x.evshop ? `<span class="rib event">${EV_BY.get(x.ev || x.evshop).name}</span>` : x.love ? `<span class="rib love">なかよし Lv.${x.love.lv}</span>` : x.lv ? `<span class="rib love">Lv.${x.lv} から</span>` : x.lux ? `<span class="rib lux">ゴージャス</span>` : !own && saleItem() === x ? `<span class="rib sale">30%OFF</span>` : x.reward ? `<span class="rib">スタンプカード</span>` : x.weekly ? `<span class="rib">今週だけ</span>` : x.season ? `<span class="rib">${SEASONS[x.season].name}限定</span>` : "";
  const state = sel ? `<span class="istate">使用中</span>` : own && x.price ? `<span class="istate own">持っている</span>` : "";
  return `<div class="item${sel ? " sel" : ""}${x.lux ? " lux" : ""}${own ? " owned" : ""}" data-item="${x.id}">
    <div class="ipv">${previewHTML(shopTab, x)}${ribbon}${state}</div>
    <div class="iinfo"><b>${esc(x.name)}</b><span class="idesc">${esc(x.desc)}</span>${x.season ? `<span class="seasontag">${seasonLabel(x.season)}</span>` : x.weekly ? `<span class="seasontag">あと ${weekLeft()} 日</span>` : ""}${sub ? `<span class="isub">${sub}</span>` : ""}</div>
    <div class="iact">${shopAction(x, have)}</div></div>`;
}
function renderShop() {
  const m = $("#main"), have = Math.max(0, coins());
  if (shopTab === "font") FONTS.forEach(loadFont); // 見本を正しい文字で出すため
  const grp = shopGroupOf(shopTab);
  const allItems = ITEMS[shopTab].filter(listed), f = shopOwnF();
  const items = allItems.filter(x => f === "all" || (f === "own") === ownsItem(x.id));
  const plain = shopTab !== "omikuji" && shopTab !== "gacha" && shopTab !== "limited";
  const now = Object.keys(SEASONS).filter(k => inSeason(k)).map(k => SEASONS[k].name);
  const ownedN = Object.keys(S.owned || {}).filter(id => ITEM_BY.has(id)).length;
  const dot = on => (on ? `<span class="sdot" aria-label="限定品あり"></span>` : "");
  m.innerHTML = `
    <div class="shophead">
      <div class="shcoin">${COIN_SVG}<div><div class="lab">コイン</div><b>${have}</b></div></div>
      <div class="shbtns"><button class="btn ghost sm" id="coin-how">もらい方</button><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    </div>
    ${limitedHTML()}
    <div class="sgroups" role="tablist" aria-label="品物の分類">${SHOP_GROUPS.map(g => `<button role="tab" data-sgroup="${g.k}" aria-pressed="${g === grp}" aria-selected="${g === grp}"><span class="ge" aria-hidden="true">${g.e}</span>${g.name}${dot(g.tabs.some(hasLimited))}</button>`).join("")}</div>
    <div class="shoptabs" role="tablist" aria-label="品物の種類">${grp.tabs.map(k => `<button role="tab" data-stab="${k}" aria-pressed="${shopTab === k}" aria-selected="${shopTab === k}">${SHOP_TABS[k]}${dot(hasLimited(k))}</button>`).join("")}</div>
    ${now.length && hasLimited(shopTab) ? `<p class="small seasonnote">今は「${now.join("」「")}」の限定品が並んでいます.季節が過ぎると買えなくなります(買った品はずっと使えます).</p>` : ""}
    ${SHOP_NOTE[shopTab] ? `<p class="small muted shopnote">${SHOP_NOTE[shopTab]}</p>` : ""}
    ${previewTheme ? `<div class="banner">「${esc(THEME_BY.get(previewTheme).name)}」を試しています.ほかの画面に移ると元に戻ります.</div>` : ""}
    ${plain ? `<div class="seg sm ownf" role="group" aria-label="絞り込み">${Object.entries(SHOP_OWNF).map(([k, v]) => `<button data-ownf="${k}" aria-pressed="${f === k}">${v} <span class="small">${allItems.filter(x => k === "all" || (k === "own") === ownsItem(x.id)).length}</span></button>`).join("")}</div>` : ""}
    ${shopTab === "limited" ? limitedAllHTML(have) : shopTab === "omikuji" ? omikujiHTML() : shopTab === "gacha" ? gachaHTML() : items.length ? `<div class="items">${items.map(x => itemCardHTML(x, have)).join("")}</div>` : `<p class="small muted">${f === "own" ? "持っている品はまだありません." : "この種類の品はすべて持っています."}</p>`}
    <details class="rsec coinsec" id="coinsec"><summary>コインのもらい方と内訳 <span class="small muted">買った品物 ${ownedN} 個</span></summary>
    <table class="coint"><tbody>${coinParts().map(x => `<tr><td>${x.name}</td><td>${x.sum != null ? `${x.n} 回` : `${x.each} 枚 × ${x.n}`}</td><td><b>${partCoins(x)}</b></td></tr>`).join("")}
      <tr><td>買い物に使った分</td><td></td><td><b>−${coinsSpent()}</b></td></tr></tbody></table>
    <p class="small muted">コインは記録から数えます.同じ問題で何度 AC しても,もらえるのは1日1枚までです.「問題の結果」を削除すると,その分のコインも減ります(買った品物はそのまま使えます).買った品物はログインした端末どうしで共有され,どれを使うかは端末ごとに選べます.</p></details>`;
  const endTry = () => { if (previewTheme) { previewTheme = null; applyTheme(currentTheme()); } };
  m.querySelectorAll("[data-sgroup]").forEach(b => b.onclick = () => { const g = SHOP_GROUPS.find(x => x.k === b.dataset.sgroup); if (g !== grp) { shopTab = g.tabs[0]; endTry(); renderShop(); } });
  m.querySelectorAll("[data-stab]").forEach(b => b.onclick = () => { shopTab = b.dataset.stab; endTry(); renderShop(); });
  m.querySelectorAll("[data-ownf]").forEach(b => b.onclick = () => { S.prefs.shopF = b.dataset.ownf; save(); renderShop(); });
  m.querySelectorAll("[data-use]").forEach(b => b.onclick = () => { useItem(shopTab === "limited" ? kindOf(b.dataset.use) : shopTab, b.dataset.use); render(); });
  m.querySelectorAll("[data-try]").forEach(b => b.onclick = () => { previewTheme = b.dataset.try; applyTheme(previewTheme); renderShop(); });
  m.querySelectorAll("[data-fx]").forEach(b => b.onclick = () => playFx(b.dataset.fx));
  m.querySelectorAll("[data-buy]").forEach(b => b.onclick = () => buyItem(b.dataset.buy));
  m.querySelectorAll("[data-feed]").forEach(b => b.onclick = () => feedPet(b.dataset.feed));
  m.querySelectorAll("[data-charm]").forEach(b => b.onclick = buyCharm);
  const om = $("#omikuji-go"); if (om) om.onclick = drawOmikuji;
  if (shopTab === "gacha") bindGacha();
  const gl = m.querySelector("[data-golim]"); if (gl) gl.onclick = () => { shopTab = "limited"; renderShop(); };
  $("#coin-how").onclick = () => { const d = $("#coinsec"); d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); };
  bindGo();
}

/* ---------------- 期間限定(ショップの分類「期間限定」) ---------------- */
SHOP_TABS.limited = "期間限定";
ITEMS.limited = [];
// 品物のカードを,その品物の種類のつもりで描く(itemCardHTML は shopTab で種類を見るため)
function cardAs(x, have) { const keep = shopTab; shopTab = kindOf(x.id); const h = itemCardHTML(x, have); shopTab = keep; return h; }
const daysTo = mmddTo => { const now = new Date(shopNow()), [m, d] = mmddTo.split("-").map(Number); let end = new Date(now.getFullYear(), m - 1, d, 23, 59); if (end < now) end = new Date(now.getFullYear() + 1, m - 1, d, 23, 59); return Math.max(1, Math.ceil((end - now) / DAY)); };
function limitedAllHTML(have) {
  const all = [...ITEM_BY.values()].filter(x => !CONSUMABLE.has(kindOf(x.id)) || kindOf(x.id) === "treat");
  const sale = saleItem(), weekly = weeklyItems(), ev = eventOf();
  const seasons = Object.keys(SEASONS).filter(k => inSeason(k));
  const sec = (title, note, items) => items.length ? `<section class="limsec"><h3>${title} <span class="small muted">${note}</span></h3><div class="items">${items.map(x => cardAs(x, have)).join("")}</div></section>` : "";
  const tomorrow = new Date(shopNow()); tomorrow.setHours(24, 0, 0, 0);
  const hrs = Math.max(1, Math.ceil((tomorrow - shopNow()) / 3600000));
  // 次の季節(今の季節の外で,いちばん早く始まるもの)
  const next = Object.entries(SEASONS).filter(([k]) => !inSeason(k)).map(([k, s]) => ({ k, s, d: daysTo(s.from) })).sort((a, b) => a.d - b.d)[0];
  const body = [
    sec("本日限定セール 30%OFF", `あと約 ${hrs} 時間`, sale ? [sale] : []),
    sec("今週だけ", `あと ${weekLeft()} 日(月曜日に入れ替わり)`, weekly),
    ...seasons.map(k => sec(`${SEASONS[k].name}の限定品`, `${SEASONS[k].to.replace("-", "/")} まで(あと ${daysTo(SEASONS[k].to)} 日)`, all.filter(x => x.season === k))),
    sec(`${ev.name}の週だけ`, `あと ${weekLeft()} 日`, all.filter(x => x.evshop === ev.id))
  ].join("");
  return `<div class="limall">${body || `<p class="small muted">今は期間限定の品はありません.</p>`}
    ${next ? `<p class="small limnext">📣 次は「${esc(next.s.name)}の限定品」が ${next.s.from.replace("-", "/")} から並びます(あと ${next.d} 日).季節のガチャも始まります.</p>` : ""}
    <p class="small muted">ガチャの季節限定の品は <button class="linkbtn small" data-go="gacha">ガチャの画面</button> で引けます.</p></div>`;
}
