"use strict";
/* 英語ジャッジ:図鑑(単語カードとアイテム)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 単語カード:一度でも AC した単語が1枚のカードになる(att から数えるので保存しない).
 *   珍しさは難易度の色(灰〜赤).最後の解答から続けて CARD_SHINY 回 AC するとカードが光る(WA すると光が消える).
 *   語根ごとのセット(その語根を含む単語)をそろえるとコンプリート.
 * アイテム図鑑:相棒・着せ替え・部屋・テーマなど,持っている品の一覧.まだ来ていないガチャの品は「???」.
 * ごほうび(ガチャチケット.ticketParts の「単語カード図鑑」「アイテム図鑑」):
 *   カードの枚数の節目(CARD_STEPS)・光るカードの節目(SHINY_STEPS)・語根のセットを CARD_SET_PER そろえるごと・持っている品の数の節目(ZK_STEPS).
 *   どれも減らない数で数える(チケットが減らないように).光るカードは WA で消えるので,光っていた枚数の一番多いとき(shinyMax)で数える. */

const CARD_SHINY = 3;
const CARD_STEPS = [10, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500];
const SHINY_STEPS = [10, 50, 100, 300, 1000];
const CARD_SET_PER = 3;
const ZK_STEPS = [5, 10, 20, 30, 50, 75, 100, 150, 200, 300];
const ROOT_SETS = (() => { const m = {}; WORDS.forEach(w => { const r = rootOf(w); if (r) (m[r] = m[r] || []).push(w.id); }); return Object.fromEntries(Object.entries(m).filter(([, ids]) => ids.length >= 2)); })();

// カードの状態:{ own: Set, shiny: Set, shinyMax }(att が変わったときだけ数え直す)
let cardCache = { key: "" };
function cardState() {
  const key = S.att.length + ":" + (S.att.length ? S.att[S.att.length - 1][1] : 0);
  if (cardCache.key === key) return cardCache;
  const own = new Set(), run = new Map(), shiny = new Set();
  let shinyMax = 0;
  for (const [id, , ok] of S.att.slice().sort((a, b) => a[1] - b[1])) {
    if (!WORD_BY.has(id)) continue;
    if (ok) own.add(id);
    const n = ok ? (run.get(id) || 0) + 1 : 0;
    run.set(id, n);
    if (n >= CARD_SHINY) shiny.add(id); else shiny.delete(id);
    shinyMax = Math.max(shinyMax, shiny.size);
  }
  const sets = Object.keys(ROOT_SETS).filter(r => ROOT_SETS[r].every(id => own.has(id)));
  return (cardCache = { key, own, shiny, shinyMax, sets });
}
// アイテム図鑑に載せる品(無料で最初から持っている品と,使い切りの品はのぞく)
const ZK_KINDS = ["pet", "wear", "room", "furn", "face", "theme", "bg", "motion", "card", "grass", "font", "icon", "fx", "stamp", "appicon", "title", "tpre", "tsuf", "sticker"];
const zkFree = x => !x.price && !x.gacha && !x.reward && !x.ev && !x.love && !x.own;
const zkItems = k => (ITEMS[k] || []).filter(x => !zkFree(x) && x.id !== "auto");
// 持っている品の数(全部の品を調べるので重い.記録が変わったときだけ数え直す)
let zkOwnCache = { key: "", n: 0 };
function zkOwned() {
  const key = [S.att.length, S.att.length ? S.att[S.att.length - 1][1] : 0, Object.keys(S.uses || {}).length, Object.keys(S.owned || {}).length, Object.keys(S.stamps || {}).length, Object.keys(S.badges || {}).length, dateKey(shopNow())].join(":");
  if (zkOwnCache.key !== key) zkOwnCache = { key, n: ZK_KINDS.reduce((a, k) => a + zkItems(k).filter(x => ownsItem(x.id)).length, 0) };
  return zkOwnCache.n;
}
// チケット(ticketParts から)
function zukanTickets() {
  const c = cardState(), n = c.own.size;
  return {
    cards: CARD_STEPS.filter(s => n >= s).length + SHINY_STEPS.filter(s => c.shinyMax >= s).length + Math.floor(c.sets.length / CARD_SET_PER),
    items: ZK_STEPS.filter(s => zkOwned() >= s).length
  };
}
// ホームのバナー用の短い文
function zukanLineText() { const c = cardState(); return `単語カード ${c.own.size}/${WORDS.length} 枚 · 光る ${c.shiny.size} 枚 · 語根セット ${c.sets.length}`; }

/* ---------------- 画面:図鑑(view "zukan") ---------------- */
let zkTab = "cards", zkTier = 2, zkMode = "tier", zkShow = 60, zkRoot = null, zkKind = "pet";
function cardHTML(w, c) {
  const own = c.own.has(w.id), sh = c.shiny.has(w.id), t = tierOf(w.d);
  return `<button class="wcard${own ? " own" : ""}${sh ? " shiny" : ""}" style="--rc:var(${t.color})" data-card="${w.id}" aria-label="${own ? esc(w.w) : "まだ持っていないカード"}">
    <span class="wcr">${t.name}</span>${own ? `<b class="en">${esc(w.w)}</b><span class="wcm">${esc(stripM(w.m))}</span>` : `<b class="wcq">?</b>`}${sh ? `<span class="wcs" aria-hidden="true">✦</span>` : ""}</button>`;
}
function zukanStepHTML(now, steps, unit) {
  const next = steps.find(s => now < s);
  return next ? `<span class="small muted">次のチケットまで ${next - now} ${unit}</span>` : `<span class="small muted">節目のチケットをすべてもらいました</span>`;
}
function zukanCardsHTML() {
  const c = cardState();
  const head = `<section class="rsec zkhead">
      <div class="zkstat"><b>${c.own.size}</b><span class="small muted">/ ${WORDS.length} 枚</span></div>
      <div class="zkstat"><b>✦ ${c.shiny.size}</b><span class="small muted">光る(${CARD_SHINY} 回続けて AC)</span></div>
      <div class="zkstat"><b>${c.sets.length}</b><span class="small muted">/ ${Object.keys(ROOT_SETS).length} 語根セット</span></div>
      <p class="small muted">AC した単語がカードになります.節目の枚数・語根のセット ${CARD_SET_PER} つごとにガチャチケット.${zukanStepHTML(c.own.size, CARD_STEPS, "枚")}</p>
    </section>
    <div class="seg sm" role="group" aria-label="並べ方">${[["tier", "色別"], ["root", "語根別"]].map(([k, v]) => `<button data-zkmode="${k}" aria-pressed="${zkMode === k}">${v}</button>`).join("")}</div>`;
  if (zkMode === "root") {
    if (zkRoot && ROOT_SETS[zkRoot]) {
      const ids = ROOT_SETS[zkRoot], have = ids.filter(id => c.own.has(id)).length;
      return head + `<section class="rsec"><div class="trow"><b>${esc(zkRoot)}(${esc(ROOT[zkRoot] || "")})</b><button class="linkbtn small" data-zkroot="">← 語根の一覧</button></div>
        <p class="small muted">${have}/${ids.length} 枚${have === ids.length ? " · <b>コンプリート!</b>" : ""}</p><div class="wcards">${ids.map(id => cardHTML(WORD_BY.get(id), c)).join("")}</div></section>`;
    }
    const rows = Object.entries(ROOT_SETS).map(([r, ids]) => ({ r, ids, have: ids.filter(id => c.own.has(id)).length })).sort((a, b) => (b.have === b.ids.length) - (a.have === a.ids.length) || b.have / b.ids.length - a.have / a.ids.length || a.r.localeCompare(b.r));
    return head + `<ul class="zkroots">${rows.map(x => `<li><button data-zkroot="${esc(x.r)}"${x.have === x.ids.length ? ' class="done"' : ""}><b class="en">${esc(x.r)}</b><span class="small muted">${esc(ROOT[x.r] || "")}</span><span class="pbar"><span style="width:${(100 * x.have / x.ids.length).toFixed(0)}%"></span></span><span class="small">${x.have}/${x.ids.length}${x.have === x.ids.length ? " ✓" : ""}</span></button></li>`).join("")}</ul>`;
  }
  const list = WORDS.filter(w => tierOf(w.d) === TIERS[zkTier]).sort((a, b) => a.d - b.d || ID_COLL.compare(a.w, b.w));
  const have = list.filter(w => c.own.has(w.id)).length;
  return head + `<div class="zktiers" role="group" aria-label="色">${TIERS.map((t, i) => `<button data-zktier="${i}" style="--rc:var(${t.color})" aria-pressed="${zkTier === i}">${t.name}</button>`).join("")}</div>
    <p class="small muted">${TIERS[zkTier].name}色のカード ${have}/${list.length} 枚</p>
    <div class="wcards">${list.slice(0, zkShow).map(w => cardHTML(w, c)).join("")}</div>
    ${list.length > zkShow ? `<button class="btn ghost" id="zk-more">もっと見る(あと ${list.length - zkShow} 枚)</button>` : ""}`;
}
function zukanItemsHTML() {
  const owned = zkOwned(), all = ZK_KINDS.reduce((a, k) => a + zkItems(k).length, 0);
  const kinds = ZK_KINDS.filter(k => zkItems(k).length);
  const list = zkItems(zkKind);
  const cell = x => {
    const own = ownsItem(x.id), come = gachaArrived(x);
    if (!come) return `<div class="zkitem unknown"><span class="zkpv">❓</span><b>???</b><span class="small muted">まだ来ていないガチャ</span></div>`;
    return `<div class="zkitem${own ? " own" : ""}"><span class="zkpv">${previewHTML(zkKind, x)}</span><b>${esc(x.name)}</b><span class="small muted">${own ? "✓ 持っている" : x.gacha ? `ガチャ ${x.gacha}` : x.how ? esc(x.how) : x.ev ? "イベント" : x.love ? "なかよし" : x.reward ? "スタンプカード" : "ショップ"}</span></div>`;
  };
  return `<section class="rsec zkhead"><div class="zkstat"><b>${owned}</b><span class="small muted">/ ${all} 個</span></div><p class="small muted">持っている品の数が節目(${ZK_STEPS.slice(0, 4).join("・")}…個)になるとガチャチケット.${zukanStepHTML(owned, ZK_STEPS, "個")}</p></section>
    <div class="zkkinds" role="group" aria-label="種類">${kinds.map(k => { const xs = zkItems(k), h = xs.filter(x => ownsItem(x.id)).length; return `<button data-zkkind="${k}" aria-pressed="${zkKind === k}">${SHOP_TABS[k]}<span class="small">${h}/${xs.length}</span></button>`; }).join("")}</div>
    <div class="zkitems">${list.map(cell).join("")}</div>`;
}
/* 定理カード:定理ごとに,問題の AC の数と最近の正答率で段階が上がる(単語カードの文法版.記録から数えるので保存しない)
 *   ★1 = 問題の 1/3 以上が今 AC,★2 = 全問が今 AC,★3 = ★2 で,その定理の最近 THC_RECENT 回の解答の正答率が THC_RATE 以上 */
const THC_RECENT = 10, THC_RATE = 0.9;
function thmCard(k) {
  const qs = GRAM_BY_THM.get(k) || [], ids = new Set(qs.map(q => q.id)), ac = qs.filter(q => statusOf(q.id) === "AC").length;
  const recent = S.att.filter(a => ids.has(a[0])).slice(-THC_RECENT), rate = recent.length ? recent.filter(a => a[2]).length / recent.length : 0;
  const lv = !ac ? 0 : ac < qs.length / 3 ? 0.5 : ac < qs.length ? 1 : recent.length >= THC_RECENT && rate >= THC_RATE ? 3 : 2;
  return { k, n: qs.length, ac, rate, lv: lv === 0.5 ? 0 : lv, tried: ac > 0 };
}
function zukanThmHTML() {
  const cs = Object.keys(THM).filter(k => GRAM_BY_THM.has(k)).map(thmCard), cnt = l => cs.filter(c => c.lv >= l).length;
  return `<section class="rsec zkhead"><div class="zkstat"><b>${cnt(1)}</b><span class="small muted">/ ${cs.length} 枚</span></div>
    <p class="small muted">定理の問題の 1/3 を AC で ★,全問 AC で ★★,さらに最近 ${THC_RECENT} 回の正答率が ${THC_RATE * 100}% 以上で ★★★(金).★★★ ${cnt(3)} 枚 · ★★ 以上 ${cnt(2)} 枚.押すとその定理を練習できます.</p></section>
    <div class="thcards">${cs.map(c => `<button class="thcard lv${c.lv}" data-thc="${c.k}"><span class="thst" aria-label="★${c.lv}">${c.lv ? "★".repeat(c.lv) : "☆"}</span><b>${esc(THM[c.k].name)}</b><span class="small">AC ${c.ac} / ${c.n}</span></button>`).join("")}</div>`;
}
function renderZukan() {
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">集めたものの一覧</div><b class="dtitle">📚 図鑑</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <div class="seg rtabs" role="tablist" aria-label="図鑑の種類">${[["cards", "🃏 単語カード"], ["thm", "📐 定理カード"], ["items", "🎁 アイテム"]].map(([k, v]) => `<button role="tab" data-zktab="${k}" aria-pressed="${zkTab === k}" aria-selected="${zkTab === k}">${v}</button>`).join("")}</div>
    ${zkTab === "items" ? zukanItemsHTML() : zkTab === "thm" ? zukanThmHTML() : zukanCardsHTML()}`;
  const m = $("#main");
  m.querySelectorAll("[data-zktab]").forEach(b => b.onclick = () => { zkTab = b.dataset.zktab; renderZukan(); });
  m.querySelectorAll("[data-zkmode]").forEach(b => b.onclick = () => { zkMode = b.dataset.zkmode; zkRoot = null; renderZukan(); });
  m.querySelectorAll("[data-zktier]").forEach(b => b.onclick = () => { zkTier = +b.dataset.zktier; zkShow = 60; renderZukan(); });
  m.querySelectorAll("[data-zkroot]").forEach(b => b.onclick = () => { zkRoot = b.dataset.zkroot || null; renderZukan(); toTop(); });
  m.querySelectorAll("[data-zkkind]").forEach(b => b.onclick = () => { zkKind = b.dataset.zkkind; renderZukan(); });
  m.querySelectorAll("[data-card]").forEach(b => b.onclick = () => showCard(b.dataset.card));
  m.querySelectorAll("[data-thc]").forEach(b => b.onclick = () => startTheorem(b.dataset.thc, "zukan"));
  const more = $("#zk-more"); if (more) more.onclick = () => { zkShow += 120; renderZukan(); };
  bindGo();
}
// カードを押したときの詳しい表示(画面の上に重ねる)
function showCard(id) {
  const w = WORD_BY.get(id), c = cardState(), own = c.own.has(id), t = tierOf(w.d);
  document.querySelectorAll(".cardpop").forEach(e => e.remove());
  const el = document.createElement("div");
  el.className = "cardpop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "単語カード");
  el.innerHTML = `<div class="cpbox wcard big${own ? " own" : ""}${c.shiny.has(id) ? " shiny" : ""}" style="--rc:var(${t.color})">
    <span class="wcr">${t.name} · 難易度 ${w.d}</span>
    ${own ? `<b class="en cpw">${esc(w.w)}</b><span class="cpm">${esc(stripM(w.m))}</span>
      ${(w.p || []).length ? `<span class="small cpp">${w.p.map(p => `<span class="${p[1] === "r" ? "root" : "affix"}">${esc(p[0])}</span>`).join(" + ")}</span>` : ""}
      ${w.ex ? `<span class="small en cpex">${esc(w.ex)}</span>` : ""}
      ${c.shiny.has(id) ? `<span class="small">✦ 光っています(${CARD_SHINY} 回続けて AC)</span>` : `<span class="small muted">あと ${CARD_SHINY - Math.min(CARD_SHINY, streakOf(id))} 回続けて AC すると光ります</span>`}`
    : `<b class="wcq">?</b><span class="small">まだ持っていないカード.この単語を AC すると手に入ります.</span>`}
    <div class="row"><button class="btn sm" id="cp-solve">${own ? "もう一度解く" : "解いて手に入れる"}</button><button class="btn ghost sm" id="cp-close">閉じる</button></div></div>`;
  document.body.append(el);
  el.onclick = e => { if (e.target === el) el.remove(); };
  el.querySelector("#cp-close").onclick = () => el.remove();
  el.querySelector("#cp-solve").onclick = () => { el.remove(); startSolve("word", id, null, "図鑑から", "zukan"); };
}
// 最後から続けて AC した回数
function streakOf(id) { let n = 0; for (const [i, , ok] of S.att.slice().sort((a, b) => b[1] - a[1])) { if (i !== id) continue; if (!ok) break; n++; } return n; }
