"use strict";
/* 英語ジャッジ:相棒の家庭菜園(画面 garden.あそぶのランチャーから)
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く.
 *
 * 畑(最初は GD_PLOTS0 つ.GD_PLOT_PRICE で増やせる)に種(GD_SEEDS)を植えると,時間(h 時間)と,植えた日から学習した日数(days 日)の両方がそろうと実る.
 * 収穫するとおやつ(crop)が n 個たまり,相棒にただであげられる(なかよし度・おなかは買ったおやつと同じ).
 * 記録はすべて S.uses(同期する.鍵は時刻):
 *   "plot:番号"(畑を買った.番号は 3〜),"seed:種:畑の番号"(植えた.時刻が鍵),"harvest:植えた時刻"(収穫した),
 *   畑のおやつをあげたら "treat:id#g@相棒"(#g は畑のおやつ.usePrice は 0.treatOf が #g を外すので,なかよし度・おなかは同じに数える).
 * 種と畑の値段は usePrice が数える(コインの使い道).どれも記録から計算するので,ほかに保存しない. */
const GD_PLOTS0 = 2, GD_PLOT_PRICE = [300, 600, 1000, 1500]; // 3〜6つ目の畑
const GD_SEEDS = {
  orange: { name: "オレンジ", e: "🍊", crop: "treat:juice", n: 2, price: 10, h: 12, days: 1 },
  strawberry: { name: "いちご", e: "🍓", crop: "treat:strawberry", n: 3, price: 20, h: 24, days: 2 },
  rice: { name: "お米", e: "🌾", crop: "treat:onigiri", n: 4, price: 35, h: 48, days: 3 },
  melon: { name: "メロン", e: "🍈", crop: "treat:melon", n: 4, price: 150, h: 96, days: 5 }
};
// 育つ時間の表し方(24 時間以上は日で)
const gdDur = h => h >= 24 && h % 24 === 0 ? `${h / 24} 日` : `${h} 時間`;
const gdLeft = ms => ms >= DAY ? `${Math.floor(ms / DAY)} 日 ${Math.floor((ms % DAY) / HOUR)} 時間` : fmtLeft(ms);
const gdUses = pre => Object.entries(S.uses || {}).filter(([, v]) => String(v).startsWith(pre)).map(([t, v]) => [+t, String(v)]).sort((a, b) => a[0] - b[0]);
const gdPlots = () => GD_PLOTS0 + new Set(gdUses("plot:").map(([, v]) => v)).size;
const gdPlotPrice = n => GD_PLOT_PRICE[n - GD_PLOTS0 - 1] || 0; // n つ目の畑の値段
// usePrice から:種と畑の値段
function gdPrice(v) {
  if (v.startsWith("plot:")) return gdPlotPrice(+v.slice(5));
  if (v.startsWith("seed:")) return (GD_SEEDS[v.split(":")[1]] || {}).price || 0;
  return 0;
}
// 植えたもの [{ t, kind, slot, harvested, ready, p, left, dleft }]
function gdPlants(now = Date.now()) {
  const done = new Set(gdUses("harvest:").map(([, v]) => +v.slice(8)));
  return gdUses("seed:").map(([t, v]) => {
    const [, kind, slot] = v.split(":"), s = GD_SEEDS[kind];
    if (!s) return null;
    const d0 = dateKey(t), studied = Object.keys(S.days || {}).filter(k => k >= d0 && S.days[k] > 0).length;
    const ph = Math.min(1, (now - t) / (s.h * HOUR)), pd = Math.min(1, studied / s.days);
    return { t, kind, slot: +slot, s, harvested: done.has(t), ready: ph >= 1 && pd >= 1, p: Math.min(ph, pd), left: Math.max(0, t + s.h * HOUR - now), dleft: Math.max(0, s.days - studied) };
  }).filter(Boolean);
}
const gdGrowing = () => gdPlants().filter(x => !x.harvested);
const gdReadyN = () => gdGrowing().filter(x => x.ready).length;
// 畑のおやつの残り { おやつの id: 数 }
function gdStock() {
  const st = {};
  gdPlants().filter(x => x.harvested).forEach(x => { st[x.s.crop] = (st[x.s.crop] || 0) + x.s.n; });
  Object.values(S.uses || {}).forEach(v => { const m = /^(treat:[a-z]+)#g@/.exec(String(v)); if (m && st[m[1]]) st[m[1]]--; });
  return st;
}
function gdPlant(slot, kind) {
  const s = GD_SEEDS[kind];
  if (!s || slot > gdPlots() || gdGrowing().some(x => x.slot === slot)) return;
  if (coins() < s.price) { toast(`コインが ${s.price - Math.max(0, coins())} 枚足りません.`); return; }
  S.uses = Object.assign({}, S.uses, { [usesKey()]: `seed:${kind}:${slot}` }); save();
  gdOpen = 0;
  toast(`${s.e} ${s.name}を植えました.${gdDur(s.h)}たって,${s.days} 日学習すると実ります.`);
  renderGarden();
}
function gdHarvest(t) {
  const x = gdGrowing().find(y => y.t === t); if (!x || !x.ready) return;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: "harvest:" + t }); save();
  const c = TREAT_BY.get(x.s.crop);
  toast(`<b>${c.e} ${esc(c.name)}を ${x.s.n} つ収穫しました!</b><br><span class="small">下の「収穫したおやつ」から${esc(petName())}にあげられます.</span>`);
  if (!reduceMotion()) playFx("fx:confetti");
  renderGarden();
}
function gdBuyPlot() {
  const n = gdPlots() + 1, price = gdPlotPrice(n);
  if (!price) return;
  if (coins() < price) { toast(`コインが ${price - Math.max(0, coins())} 枚足りません.`); return; }
  if (!confirm(`${n} つ目の畑を ${price} コインで広げますか?`)) return;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: "plot:" + n }); save();
  toast(`畑が ${n} つになりました.`);
  renderGarden();
}
// 畑のおやつをあげる(コインは使わない.なかよし度・おなかは買ったおやつと同じ)
function gdFeed(id) {
  const x = TREAT_BY.get(id);
  if (!x || !(gdStock()[id] > 0)) return;
  if (!petOn()) { toast("先にマスコットを迎えてください."); return; }
  if (!treatOk(x)) { toast(`<b>${esc(x.name)}はまだあげられません</b><br><span class="small">なかよし Lv.${x.lv} になるとあげられます(今 Lv.${petLove().lv}).</span>`); return; }
  const belly = petBelly().now;
  if (belly >= BELLY_FULL) { toast(`<b>${esc(petName())}はおなかいっぱいです</b>`); return; }
  const pet = currentPet(), before = petLove().lv, hungry = belly < BELLY_HUNGRY;
  S.uses = Object.assign({}, S.uses, { [usesKey()]: `${id}#g@${pet}` }); save();
  const after = petLove().lv, up = loveUpText(pet, before, after);
  petPop(x.e);
  toast(`<b>${esc(petName())}が畑の${esc(x.name)}を食べました</b><br><span class="small">${after > before ? `なかよし Lv.${after} になりました!${up ? `<br>${esc(up)}` : ""}` : `なかよし +${hungry ? x.pt * 2 : x.pt}`}</span>`);
  checkBadges(); renderGarden();
}
let gdOpen = 0; // 種を選んでいる畑の番号
const gdStage = p => (p >= 1 ? "" : p < 0.34 ? "🌱" : p < 0.67 ? "🌿" : "🌼");
function gdLeftText(x) {
  const parts = [];
  if (x.left) parts.push(`あと ${gdLeft(x.left)}`);
  if (x.dleft) parts.push(`学習 あと ${x.dleft} 日`);
  return parts.join(" · ");
}
function renderGarden() {
  const n = gdPlots(), grow = gdGrowing(), stock = gdStock(), next = gdPlotPrice(n + 1), have = Math.max(0, coins());
  const plot = i => {
    const x = grow.find(y => y.slot === i);
    if (x) return `<div class="gdplot${x.ready ? " ready" : ""}"><span class="gdpl" aria-hidden="true">${x.ready ? TREAT_BY.get(x.s.crop).e : gdStage(x.p)}</span><b>${x.s.name}</b>
      ${x.ready ? `<button class="btn sm" data-gdh="${x.t}">収穫する</button>` : `<span class="pbar"><span style="width:${(100 * x.p).toFixed(0)}%"></span></span><span class="small muted">${gdLeftText(x)}</span>`}</div>`;
    return `<div class="gdplot empty"><span class="gdpl" aria-hidden="true">🟫</span><b>あき</b><button class="btn ghost sm" data-gdo="${i}">植える</button></div>`;
  };
  const seeds = gdOpen ? `<section class="rsec gdseeds" id="gd-seeds"><h3>${gdOpen} つ目の畑に植える種</h3><div class="gdsl">${Object.entries(GD_SEEDS).map(([k, s]) => { const c = TREAT_BY.get(s.crop); return `<button class="gdseed" data-gds="${k}"${have < s.price ? " disabled" : ""}><span aria-hidden="true">${s.e}</span><b>${s.name}</b><span class="small">${COIN_SVG}${s.price} · 育つまで ${gdDur(s.h)} · 学習 ${s.days} 日</span><span class="small muted">→ ${c.e}${esc(c.name)} × ${s.n}</span></button>`; }).join("")}</div><button class="btn ghost sm" id="gd-cancel">やめる</button></section>` : "";
  const st = Object.entries(stock).filter(([, v]) => v > 0);
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">あそぶ</div><b class="dtitle">🌱 相棒の家庭菜園</b></div><button class="btn ghost sm" data-go="play">← あそぶ</button></div>
    <p class="small muted">種を植えると,時間がたって,植えた日から決まった日数を学習すると実ります.収穫したおやつは${esc(petOn() ? petName() : "相棒")}にただであげられます.</p>
    <div class="gdplots">${Array.from({ length: n }, (_, i) => plot(i + 1)).join("")}</div>
    ${seeds}
    ${next ? `<button class="btn ghost" id="gd-plot">＋ 畑を広げる(${COIN_SVG}${next})</button>` : `<p class="small muted">畑はいちばん広くなりました.</p>`}
    <section class="rsec"><h3>収穫したおやつ</h3>${st.length ? `<div class="treats">${st.map(([id, v]) => { const x = TREAT_BY.get(id); return `<button class="treat" data-gdf="${id}"${petOn() && treatOk(x) ? "" : " disabled"}><span class="te" aria-hidden="true">${x.e}</span><b>${esc(x.name)} × ${v}</b><span class="small">ただ · +${x.pt}</span>${treatOk(x) ? "" : `<span class="small muted">Lv.${x.lv} から</span>`}</button>`; }).join("")}</div>` : `<p class="small muted">まだありません.実ったら収穫しましょう.</p>`}</section>`;
  $$("[data-gdo]").forEach(b => b.onclick = () => { gdOpen = +b.dataset.gdo; renderGarden(); const s = $("#gd-seeds"); if (s) s.scrollIntoView({ block: "nearest" }); });
  $$("[data-gds]").forEach(b => b.onclick = () => gdPlant(gdOpen, b.dataset.gds));
  $$("[data-gdh]").forEach(b => b.onclick = () => gdHarvest(+b.dataset.gdh));
  $$("[data-gdf]").forEach(b => b.onclick = () => gdFeed(b.dataset.gdf));
  const c = $("#gd-cancel"); if (c) c.onclick = () => { gdOpen = 0; renderGarden(); };
  const pb = $("#gd-plot"); if (pb) pb.onclick = gdBuyPlot;
  bindGo();
}
