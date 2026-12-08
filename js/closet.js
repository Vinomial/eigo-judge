"use strict";
/* 英語ジャッジ:相棒の部屋(画面 closet)と,ガチャで増える品(称号の上の句・下の句,着せ替え,部屋)
 *   相棒の部屋:持っている品の一覧から,相棒・着せ替え・表情・部屋・称号を選ぶ(買うのはショップ,引くのはガチャ).
 *   称号は,1つの称号(TITLES)か,上の句(tpre:)と下の句(tsuf:)の組み合わせ(例:「ねむれる」+「単語ハンター」).
 *     組み合わせを選ぶと1つの称号は外れ,1つの称号を選ぶと組み合わせは外れる.使う品は S.prefs.title / tpre / tsuf(端末ごと).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言(と,先に読み込んだファイルの値を使う初期化)だけにし,起動の処理は main.js に置く. */

/* ---------------- 称号の上の句・下の句 ---------------- */
const tparts = (kind, list) => list.map(([k, name, r, banner]) => Object.assign({ id: `${kind}:${k}`, name, desc: kind === "tpre" ? "称号の上の句" : "称号の下の句", price: 0 }, r ? { gacha: r } : {}, banner ? { banner } : {}));
const TITLE_PRE = [
  { id: "tpre:none", name: "なし", desc: "上の句を使わない", price: 0 },
  ...tparts("tpre", [
    ["futsu", "ふつうの"], ["ganbaru", "がんばる"],
    ["nemureru", "ねむれる", "N"], ["harapeko", "はらぺこの", "N"], ["asagayowai", "朝が弱い", "N"], ["mikka", "三日坊主の", "N"], ["mayonaka", "真夜中の", "N"],
    ["jisho", "自称", "N"], ["shumatsu", "週末だけの", "N"], ["amenohi", "雨の日の", "N"], ["oshaberi", "おしゃべりな", "N"], ["densha", "電車の中の", "N"], ["cafe", "カフェで学ぶ", "N"], ["bunbougu", "文房具好きの", "R"], ["uwasa", "うわさの", "N"], ["kotatsu", "こたつの", "N"], ["maigo", "迷子の", "N"], ["nekoze", "猫背の", "N"],
    ["neguse", "寝ぐせの", "N"], ["hareonna", "晴れを呼ぶ", "N"], ["toorisugari", "通りすがりの", "N"], ["minarai", "見習い", "N"], ["chotto", "ちょっとだけ", "N"],
    ["kimagure", "気まぐれな", "N"], ["hobo", "ほぼ毎日の", "N"], ["shimekiri", "締め切り前の", "N"], ["nidone", "二度寝の", "N"], ["ocha", "お茶好きの", "N"],
    ["oyatsu", "おやつ好きの", "N"], ["kinnikutsu", "筋肉痛の", "N"], ["asahi", "朝日を浴びる", "N"], ["maemuki", "前向きな", "N"],
    ["honki", "本気の", "R"], ["zenryoku", "全力の", "R"], ["byousoku", "秒速の", "R"], ["nazo", "謎の", "R"], ["kitai", "期待の新人", "R"],
    ["odoru", "踊る", "R"], ["hashiru", "走る", "R"], ["yotei", "伝説になる予定の", "R"], ["shizukana", "静かなる", "R"],
    ["densetsu", "伝説の", "SR"], ["sekaiichi", "世界一の", "SR"], ["muteki", "無敵の", "SR"], ["aisareta", "単語に愛された", "SR"], ["kakusei", "覚醒した", "SR"],
    ["uchuichi", "宇宙一の", "SSR"], ["ougon", "黄金の", "SSR"],
    ["kirakira", "きらきらの", "N"], ["yuuyake", "夕焼けの", "N"], ["fushigi", "ふしぎな", "N"], ["ginga", "銀河の", "SR"], ["eien", "永遠の", "SSR"],
    ["omochi", "おもちを焼く", "R", "newyear"], ["hanami", "花見帰りの", "R", "spring"], ["hiyake", "日焼けした", "R", "summer"], ["kasou", "仮装した", "R", "halloween"], ["kogoeru", "こごえる", "R", "winter"]
  ])
];
const TITLE_SUF = [
  { id: "tsuf:none", name: "なし", desc: "下の句を使わない", price: 0 },
  ...tparts("tsuf", [
    ["gakushu", "学習者"], ["eigozuki", "英語好き"],
    ["jagaimo", "じゃがいも", "N"], ["umeboshi", "梅干し", "N"], ["ikimono", "いきもの", "N"], ["kaishain", "会社員", "N"], ["sasurai", "さすらい人", "N"],
    ["bouken", "冒険者", "N"], ["ryourinin", "料理人", "N"], ["shijin", "詩人", "N"], ["doryoku", "努力家", "N"], ["yumemiru", "夢見る人", "N"],
    ["ouendan", "応援団", "N"], ["kenkyuin", "研究員", "N"], ["neko", "ねこ", "N"], ["panda", "パンダ", "N"], ["daifuku", "大福", "N"],
    ["hamster", "ハムスター", "N"], ["coffee", "コーヒー係", "N"], ["nerochi", "寝落ち名人", "N"], ["hayakuchi", "早口言葉の達人", "R"], ["toshokan", "図書館の主", "R"], ["sanposha", "散歩好き", "N"], ["dokushoka", "読書家", "N"], ["minaraisha", "見習い", "N"],
    ["tango", "単語コレクター", "R"], ["bunpo", "文法オタク", "R"], ["chobun", "長文ランナー", "R"], ["ninja", "忍者", "R"], ["samurai", "侍", "R"],
    ["tetsugaku", "哲学者", "R"], ["mahou", "魔法使い", "R"], ["ace", "エース", "R"], ["kotowaza", "ことわざ博士", "R"],
    ["eiyu", "英雄", "SR"], ["tantei", "名探偵", "SR"], ["tatsujin", "達人", "SR"], ["uchujin", "宇宙人", "SR"], ["shujinko", "主人公", "SR"],
    ["tensai", "天才", "SR"], ["mamorigami", "守り神", "SR"], ["kakurechara", "隠れキャラ", "SR"],
    ["ousama", "王様", "SSR"], ["lasboss", "ラスボス", "SSR"], ["densetsu", "伝説", "SSR"],
    ["tabibito", "旅人", "N"], ["hoshi", "一番星", "N"], ["haiyu", "名俳優", "R"], ["daikenja", "大賢者", "SR"], ["mikado", "帝王", "SSR"],
    ["otoshidama", "お年玉ハンター", "R", "newyear"], ["sakuramochi", "さくらもち", "R", "spring"], ["suika", "すいか割り名人", "R", "summer"], ["obake", "おばけ", "R", "halloween"], ["yukigassen", "雪合戦の名手", "R", "winter"]
  ])
];

/* ---------------- 着せ替え(ガチャで出る) ---------------- */
const MORE_WEARS = [
  ["nekomimi", "head", "ねこみみ", "黒いねこみみのカチューシャ", "R", `<path d="M30 30L33 12L44 24Z M70 30L67 12L56 24Z" fill="#2B2622"/><path d="M28 31q22 -16 44 0" fill="none" stroke="#2B2622" stroke-width="3"/>`],
  ["ponpon", "head", "ポンポン", "毛糸のまるい飾り", "N", `<circle cx="64" cy="20" r="6" fill="#F28C9B"/><circle cx="36" cy="20" r="6" fill="#F28C9B"/>`],
  ["hairpin", "head", "ヘアピン", "桃色のヘアピン", "N", `<rect x="58" y="22" width="13" height="3.4" rx="1.7" transform="rotate(-20 64 24)" fill="#F06292"/>`],
  ["leaf", "head", "はっぱ", "頭にのった葉っぱ", "N", `<path d="M50 22q-3 -14 11 -17q-2 13 -11 17Z" fill="#6CC58A"/><path d="M50 22q4 -8 9 -13" stroke="#3E8E5B" stroke-width="1" fill="none"/>`],
  ["chef", "head", "コックぼうし", "白いコックさんのぼうし", "R", `<g fill="#FFFFFF" stroke="#D5D5D5"><rect x="38" y="16" width="24" height="10"/><circle cx="42" cy="12" r="6"/><circle cx="50" cy="9" r="7"/><circle cx="58" cy="12" r="6"/></g>`],
  ["propeller", "head", "プロペラぼうし", "くるくる回りそうなぼうし", "SR", `<path d="M34 26q16 -18 32 0Z" fill="#3D7DC2"/><path d="M34 26q8 -14 16 -14v14Z" fill="#F2C94C"/><rect x="49" y="5" width="2" height="7" fill="#555"/><ellipse cx="50" cy="5" rx="11" ry="2.2" fill="#D63C3C"/>`],
  ["nijiwa", "head", "虹のアーチ", "頭の上にかかる小さな虹", "SSR", ["#E53935", "#FB8C00", "#FDD835", "#43A047", "#1E88E5", "#8E24AA"].map((c, i) => `<path d="M${26 + i * 2.5} 24a${24 - i * 2.5} ${16 - i * 2} 0 0 1 ${48 - i * 5} 0" fill="none" stroke="${c}" stroke-width="2.4"/>`).join("")],
  ["snorkel", "face", "シュノーケル", "夏だけの水中めがね", "R", `<rect x="32" y="38" width="36" height="12" rx="6" fill="#BFE6FF" stroke="#1F7FA8" stroke-width="2.4"/><path d="M70 44v-22" stroke="#F28C28" stroke-width="3.4" stroke-linecap="round"/>`, "summer"],
  ["sakurakazari", "head", "桜のかんざし", "春だけの桜のかんざし", "R", `<g transform="translate(66 22)">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="3" ry="5" transform="rotate(${a}) translate(0 -4)" fill="#F7B8CF"/>`).join("")}<circle r="2" fill="#E86A92"/></g><path d="M62 26l-10 8" stroke="#8A5A44" stroke-width="1.6"/>`, "spring"],
  ["goggle", "face", "ゴーグル", "スキーのような大きなゴーグル", "R", `<rect x="31" y="37" width="38" height="14" rx="7" fill="#7FD3F7" stroke="#33415A" stroke-width="2.4" opacity=".9"/><path d="M28 44h3M69 44h3" stroke="#33415A" stroke-width="3"/>`],
  ["chobihige", "face", "ちょびひげ", "鼻の下の小さなひげ", "N", `<path d="M42 53q8 -5 16 0q-8 3 -16 0Z" fill="#3A2A22"/>`],
  ["bansoko", "face", "ばんそうこう", "ほっぺのばんそうこう", "N", `<rect x="60" y="48" width="11" height="5" rx="2" transform="rotate(-20 65 50)" fill="#F2C9A0"/>`],
  ["monocle", "face", "片めがね", "金ぶちの片めがね", "R", `<circle cx="59" cy="44" r="7" fill="none" stroke="#C99A1E" stroke-width="2"/><path d="M66 46q4 10 0 20" stroke="#C99A1E" stroke-width="1" fill="none"/>`],
  ["starglass", "face", "ほしのめがね", "星の形のパーティーめがね", "SR", [41, 59].map(x => `<path transform="translate(${x} 44)" d="M0 -9L2.6 -2.8L9 -2.8L3.9 1.2L5.8 7.8L0 3.8L-5.8 7.8L-3.9 1.2L-9 -2.8L-2.6 -2.8Z" fill="none" stroke="#E53970" stroke-width="2"/>`).join("")],
  ["necktie", "neck", "ネクタイ", "青いネクタイ", "N", `<path d="M47 64h6l-1 4l3 14l-5 5l-5 -5l3 -14Z" fill="#3D7DC2"/>`],
  ["nafuda", "neck", "名札", "首から下げた名札", "N", `<path d="M42 62L46 70M58 62L54 70" stroke="#3D7DC2" stroke-width="1.6"/><rect x="42" y="70" width="16" height="10" rx="2" fill="#FFFFFF" stroke="#33415A"/><path d="M45 74h10M45 77h7" stroke="#9AA6B5" stroke-width="1.2"/>`],
  ["pearl", "neck", "真珠の首飾り", "白い真珠の首飾り", "R", Array.from({ length: 9 }, (_, i) => `<circle cx="${34 + i * 4}" cy="${66 + Math.round(4 * Math.sin(i / 8 * Math.PI))}" r="2.2" fill="#FFFFFF" stroke="#D8DEE6"/>`).join("")],
  ["lei", "neck", "花のレイ", "夏だけの花の首飾り", "R", Array.from({ length: 7 }, (_, i) => `<circle cx="${36 + i * 4.7}" cy="${66 + Math.round(5 * Math.sin(i / 6 * Math.PI))}" r="3" fill="${["#F06292", "#FFD54F", "#FF8A65"][i % 3]}"/>`).join(""), "summer"],
  ["onimen", "face", "おにのお面", "お正月だけの赤いお面(頭の横に)", "R", `<g transform="translate(70 30)"><circle r="8" fill="#D63C3C"/><path d="M-5 -6l-2 -6l4 4ZM5 -6l2 -6l-4 4Z" fill="#F2D488"/><circle cx="-3" cy="-1" r="1.3" fill="#fff"/><circle cx="3" cy="-1" r="1.3" fill="#fff"/></g>`, "newyear"],
  ["jackhat", "head", "かぼちゃぼうし", "ハロウィンだけのかぼちゃのぼうし", "R", `<ellipse cx="50" cy="20" rx="16" ry="11" fill="#F28C28"/><rect x="48" y="6" width="4" height="5" fill="#4E7A2A"/><path d="M42 18l3 -3l3 3ZM52 18l3 -3l3 3Z" fill="#2B1B3D"/>`, "halloween"],
  ["earmuff", "head", "イヤーマフ", "冬だけのふわふわの耳あて", "R", `<path d="M28 40a22 22 0 0 1 44 0" fill="none" stroke="#A0A8B8" stroke-width="3"/><circle cx="27" cy="44" r="7" fill="#F4F1EA"/><circle cx="73" cy="44" r="7" fill="#F4F1EA"/>`, "winter"],
  // 追加(2026-12 その2)
  ["beanie", "head", "ニット帽", "ぽんぽん付きの赤いニット帽", "R", `<path d="M28 30q22 -28 44 0Z" fill="#E86A5C"/><rect x="27" y="27" width="46" height="6" rx="3" fill="#F4F0EA"/><circle cx="50" cy="8" r="4.5" fill="#F4F0EA"/>`],
  ["antenna", "head", "宇宙人のアンテナ", "頭から出た2本のアンテナ", "SR", `<path d="M42 22L36 6M58 22L64 6" stroke="#6B7280" stroke-width="1.6"/><circle cx="36" cy="6" r="3" fill="#7CF29A"/><circle cx="64" cy="6" r="3" fill="#7CF29A"/>`],
  ["hoppestar", "face", "ほっぺの星", "ほっぺに光る小さな星", "N", [33, 67].map(x => `<path transform="translate(${x} 53) scale(.45)" d="M0 -9L2.6 -2.8L9 -2.8L3.9 1.2L5.8 7.8L0 3.8L-5.8 7.8L-3.9 1.2L-9 -2.8L-2.6 -2.8Z" fill="#F2C94C"/>`).join("")],
  ["ribbontie", "neck", "チェックのリボンタイ", "赤いチェックのリボンタイ", "R", `<path d="M40 64l10 5l10 -5v10l-10 -5l-10 5Z" fill="#C0392B"/><path d="M40 69h20" stroke="#F4F0EA" stroke-width=".8"/><circle cx="50" cy="69" r="2.5" fill="#8E2A20"/>`],
  ["goldchain", "neck", "金のくさり", "金色の太いくさり", "SR", Array.from({ length: 8 }, (_, i) => `<ellipse cx="${35 + i * 4.3}" cy="${66 + Math.round(4 * Math.sin(i / 7 * Math.PI))}" rx="2.6" ry="1.8" fill="none" stroke="#D4AF37" stroke-width="1.4"/>`).join("")]
].map(([k, slot, name, desc, r, art, banner]) => Object.assign({ id: "wear:g" + k, slot, name, desc, price: 0, gacha: r, art }, banner ? { banner } : {}));

/* ---------------- 部屋(ガチャで出る) ---------------- */
const stars = (n, seed) => Array.from({ length: n }, (_, i) => `<circle cx="${(seed * 37 + i * 53) % 100}" cy="${(seed * 11 + i * 29) % 60}" r="${i % 3 ? 0.8 : 1.4}" fill="#FFFFFF"/>`).join("");
const MORE_ROOMS = [
  ["island", "南の島", "ヤシの木のある小さな島", "R", `<rect width="100" height="100" fill="#BFE6FF"/><rect y="60" width="100" height="40" fill="#3BA3D6"/><ellipse cx="22" cy="66" rx="20" ry="6" fill="#F4E1B0"/><path d="M22 64q2 -20 6 -30" stroke="#8A5A44" stroke-width="2.4" fill="none"/><path d="M28 34q-10 -2 -16 4M28 34q8 -6 16 -2M28 34q-2 -8 -10 -10M28 34q6 2 10 10" stroke="#3E8E5B" stroke-width="3" fill="none" stroke-linecap="round"/>`],
  ["cafe", "カフェ", "木のぬくもりのあるカフェ", "R", `<rect width="100" height="100" fill="#EAD7BF"/><rect x="58" y="10" width="32" height="28" rx="2" fill="#BFE6FF" stroke="#8A6A43" stroke-width="2"/><path d="M74 10v28M58 24h32" stroke="#8A6A43" stroke-width="1.5"/><rect y="84" width="100" height="16" fill="#A97C50"/><rect x="8" y="16" width="26" height="4" fill="#8A6A43"/><circle cx="14" cy="13" r="3" fill="#6CC58A"/><circle cx="26" cy="13" r="3" fill="#F06292"/>`],
  ["camp", "キャンプ場", "夕方のテントとたき火", "R", `<defs><linearGradient id="rsun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6B4FBB"/><stop offset=".6" stop-color="#F28C6B"/><stop offset="1" stop-color="#FFD27A"/></linearGradient></defs><rect width="100" height="100" fill="url(#rsun)"/><rect y="78" width="100" height="22" fill="#4E6B3A"/><path d="M14 84L26 62L38 84Z" fill="#F28C28"/><path d="M26 62v22" stroke="#B5532A" stroke-width="1"/><path d="M76 84q4 -10 8 0Z" fill="#F2542D"/>`],
  ["aquarium", "水族館", "魚が泳ぐ大きな水槽", "SR", `<rect width="100" height="100" fill="#1F7FA8"/>${[[20, 30], [70, 20], [80, 60]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M0 0q6 -5 12 0q-6 5 -12 0ZM12 0l5 -4v8Z" fill="#FFB74D"/>`).join("")}${[[10, 70], [16, 55], [88, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="none" stroke="#BFE6FF"/>`).join("")}<rect y="90" width="100" height="10" fill="#F4E1B0"/>`],
  ["nanohana", "菜の花畑", "春だけの黄色い花畑", "SR", `<rect width="100" height="100" fill="#DDF0FF"/><rect y="62" width="100" height="38" fill="#9BD48A"/>${Array.from({ length: 24 }, (_, i) => `<circle cx="${(i * 41) % 100}" cy="${66 + (i * 17) % 30}" r="2.4" fill="#FFD93B"/>`).join("")}`, "spring"],
  ["matsuri", "夏祭り", "夏だけのちょうちんの並ぶ夜", "SR", `<rect width="100" height="100" fill="#1E2547"/><path d="M0 18q50 14 100 0" stroke="#5A4A42" stroke-width="1" fill="none"/>${[10, 30, 50, 70, 90].map((x, i) => `<ellipse cx="${x}" cy="${22 + (i % 2) * 2}" rx="5" ry="7" fill="#E0533A"/><rect x="${x - 3}" y="${14 + (i % 2) * 2}" width="6" height="2" fill="#2B2622"/>`).join("")}<rect y="84" width="100" height="16" fill="#3A3A50"/>`, "summer"],
  ["obakeyashiki", "おばけ屋敷", "ハロウィンだけの古い洋館", "SR", `<rect width="100" height="100" fill="#2B1B3D"/><circle cx="80" cy="18" r="9" fill="#F7E7A1"/>${stars(8, 3)}<path d="M28 90V50l22 -16l22 16v40Z" fill="#1A1024"/>${[[38, 58], [56, 58], [46, 74]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="9" fill="#F7E7A1"/>`).join("")}`, "halloween"],
  ["danro", "暖炉の部屋", "冬だけの暖炉のある部屋", "SR", `<rect width="100" height="100" fill="#E7D2C0"/><rect x="58" y="34" width="36" height="50" fill="#9E5A3C"/><rect x="64" y="52" width="24" height="32" rx="3" fill="#2B1B14"/><path d="M70 84q6 -16 12 0Z" fill="#F28C28"/><path d="M73 84q3 -8 6 0Z" fill="#FFD54F"/><rect y="84" width="100" height="16" fill="#8A5A44"/>`, "winter"],
  ["kotatsu", "こたつ部屋", "お正月だけのこたつのある和室", "SR", `<rect width="100" height="100" fill="#F3E9D2"/><path d="M0 74h100V100H0Z" fill="#C9B27A"/><path d="M0 80h100M0 90h100" stroke="#A89060" stroke-width="1"/><rect x="62" y="64" width="34" height="20" fill="#C0392B"/><rect x="58" y="60" width="42" height="5" fill="#8A6A43"/><circle cx="80" cy="57" r="3.4" fill="#F28C28"/>`, "newyear"],
  ["aurora", "オーロラ", "夜空にゆれる光のカーテン", "SSR", `<rect width="100" height="100" fill="#0B1A2E"/>${stars(14, 5)}<path d="M0 40q25 -20 50 0t50 -6V60q-25 10 -50 -4t-50 4Z" fill="#5AE6A8" opacity=".55"/><path d="M0 52q30 -16 60 0t40 -4V66q-30 8 -60 -4t-40 4Z" fill="#B69CFF" opacity=".45"/><path d="M0 86q50 -10 100 0V100H0Z" fill="#E8F1FA"/>`],
  ["kumo", "雲の上", "ふわふわの雲の上の世界", "SSR", `<defs><linearGradient id="rkumo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8EC5FF"/><stop offset="1" stop-color="#FCE4F0"/></linearGradient></defs><rect width="100" height="100" fill="url(#rkumo)"/>${[[10, 84, 18], [40, 88, 22], [78, 84, 20], [60, 30, 10], [20, 24, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" opacity=".95"/>`).join("")}<circle cx="82" cy="18" r="7" fill="#FFE07A"/>`],
  // 追加(2026-12 その2)
  ["forest", "森の小道", "木もれ日の小道", "R", `<rect width="100" height="100" fill="#DFF2D8"/><path d="M40 100L48 60h4l8 40Z" fill="#C9B27A"/>${[[14, 40], [30, 30], [72, 34], [88, 44]].map(([x, y]) => `<rect x="${x - 2}" y="${y}" width="4" height="${100 - y}" fill="#7A5A3C"/><circle cx="${x}" cy="${y}" r="12" fill="#5DAA5F"/>`).join("")}`],
  ["onsen", "温泉", "湯けむりの露天風呂", "SR", `<rect width="100" height="100" fill="#3A4A5C"/><ellipse cx="50" cy="80" rx="46" ry="16" fill="#7FC8E8"/>${[[16, 74], [30, 90], [70, 90], [86, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#8A8F98"/>`).join("")}${[34, 50, 66].map(x => `<path d="M${x} 66q-4 -8 0 -16t0 -16" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`).join("")}`],
  ["galaxy", "銀河の果て", "渦を巻く銀河", "SSR", `<rect width="100" height="100" fill="#0A0620"/>${stars(16, 9)}<g transform="translate(50 40)">${["#B388FF", "#82B1FF", "#FFF3C4"].map((c, i) => `<ellipse rx="${30 - i * 8}" ry="${10 - i * 2.5}" transform="rotate(-20)" fill="none" stroke="${c}" stroke-width="2" opacity=".8"/>`).join("")}<circle r="4" fill="#FFF3C4"/></g>`]
].map(([k, name, desc, r, art, banner]) => Object.assign({ id: "room:g" + k, name, desc, price: 0, gacha: r, art }, banner ? { banner } : {}));

// 品の一覧とガチャに足す
ITEMS.tpre = TITLE_PRE;
ITEMS.tsuf = TITLE_SUF;
ITEMS.wear.push(...MORE_WEARS);
MORE_WEARS.forEach(w => WEAR_BY.set(w.id, w));
ITEMS.room.push(...MORE_ROOMS);
MORE_ROOMS.forEach(r => ROOM_BY.set(r.id, r));
[...TITLE_PRE, ...TITLE_SUF, ...MORE_WEARS, ...MORE_ROOMS].forEach(x => { ITEM_BY.set(x.id, x); if (x.gacha) GACHA_POOL.push(x); });
SHOP_TABS.tpre = "称号(上の句)";
SHOP_TABS.tsuf = "称号(下の句)";
PREF_KEY.tpre = "tpre"; PREF_KEY.tsuf = "tsuf";
DEFAULT_ITEM.tpre = "tpre:none"; DEFAULT_ITEM.tsuf = "tsuf:none";
SHOP_GROUPS.find(g => g.k === "etc").tabs.splice(1, 0, "tpre", "tsuf");
SHOP_NOTE.tpre = SHOP_NOTE.tsuf = "称号は上の句と下の句を組み合わせられます(例:「ねむれる」+「単語ハンター」).ほとんどはガチャで出ます.組み合わせは「相棒の部屋」の称号で選べます.";

// 今の称号の文字(組み合わせがあればそれ,なければ1つの称号)
function titleText() {
  const pre = currentItem("tpre"), suf = currentItem("tsuf");
  if (pre !== "tpre:none" || suf !== "tsuf:none") return [pre, suf].filter(id => !/:none$/.test(id)).map(id => ITEM_BY.get(id).name).join(" ");
  const t = currentItem("title");
  return t === "title:none" ? "" : ITEM_BY.get(t).name;
}

/* ---------------- 画面:相棒の部屋 ---------------- */
// 相棒の部屋の画面(「あそぶ」から).世話(おなか・おやつ・なかよし・話す)と,相棒・着せ替え・見た目(テーマなど)を持っている品から選ぶ
const CLOSET_TABS = { care: "お世話", pet: "相棒", wear: "着せ替え", face: "表情", room: "部屋・家具", title: "称号", look: "テーマ" };
// 「テーマ」のタブで選ぶ見た目の種類(ショップの種類と同じ)
const LOOK_KINDS = ["theme", "bg", "motion", "card", "grass", "font", "icon", "fx", "stamp", "appicon"];
let closetTab = "care";
function closetTile(kind, x, sel) {
  const pv = previewHTML(kind, x);
  return `<button class="ctile${sel ? " sel" : ""}" data-cuse="${kind}|${x.id}" aria-pressed="${sel}">${pv}<b>${esc(x.name)}</b>${x.gacha ? `<span class="crar ${RARITY[x.gacha].cls}">${x.gacha}</span>` : ""}${kind === "pet" && x.id !== "pet:none" ? `<span class="clove">♥ Lv.${loveOf(x.id).lv}</span>` : ""}</button>`;
}
const ownedOf = kind => ITEMS[kind].filter(x => ownsItem(x.id) && (kind !== "title" || !x.need || x.need(badgeCtx()) || x.gacha || (S.owned || {})[x.id]));
function closetMore(kind) {
  const all = ITEMS[kind].filter(x => (x.price || x.gacha || x.reward || x.ev || x.love) && gachaArrived(x)), have = all.filter(x => ownsItem(x.id)).length;
  return `<p class="small muted cmore">持っている ${have} / ${all.length} 個(無料の品をのぞく). <button class="linkbtn small" data-go="shop" data-stab="${kind}">ショップで探す →</button> <button class="linkbtn small" data-go="gacha">ガチャを引く →</button></p>`;
}
// お世話:話しかける・おなかとおやつ・なかよし度・お守り
function closetCareHTML() {
  if (!petOn()) return `<p>まだ相棒がいません.「相棒」のタブから選ぶと,おやつをあげたり話しかけたりできます(ねこ・ペンギン・ふくろうは無料).</p><button class="btn" data-ctab="pet">相棒をえらぶ</button>`;
  const sk = streaks(), f = petBelly().now, have = Math.max(0, coins());
  const treats = TREATS.filter(x => onSale(x)).sort((a, b) => (a.lv || 0) - (b.lv || 0) || a.price - b.price);
  return `<div class="ccare">
    <p class="bubble" id="pet-say">${esc(petLine(sk, petMood(sk)))}</p>
    <div class="row"><button class="btn ghost sm" id="care-talk">💬 話しかける</button><button class="btn ghost sm" id="care-quiz">🔤 単語クイズ</button></div>
    <h3>おなか</h3><span class="belly small"><span class="nw">おなか</span><span class="pbar b-${f < BELLY_HUNGRY ? "low" : f >= BELLY_FULL ? "full" : "mid"}"><span style="width:${f}%"></span></span><span class="nw">${bellyLabel(f)}</span></span>
    <p class="small muted">いっしょに勉強するとおなかがすきます(AC 1問で −1,1時間で −${BELLY_DECAY}).ぺこぺこのときにあげると,なかよしが2倍.</p>
    <h3>おやつをあげる <span class="small muted">コイン ${have} 枚</span></h3>
    <div class="treats">${treats.map(x => { const ok = treatOk(x), full = f >= BELLY_FULL; return `<button class="treat" data-feed="${x.id}"${!ok || full || have < x.price ? " disabled" : ""}><span class="te" aria-hidden="true">${x.e}</span><b>${esc(x.name)}</b><span class="small">${COIN_SVG}${x.price} · +${x.pt}</span>${!ok ? `<span class="small muted">Lv.${x.lv} から</span>` : ""}</button>`; }).join("")}</div>
    <h3>なかよし度</h3>${loveHTML()}
    ${charmBarHTML()}
  </div>`;
}
// テーマ:テーマ・背景・カード・フォントなど,持っている見た目を種類ごとに選ぶ
function closetLookHTML() {
  return `<p class="small muted">持っている品から選ぶとすぐに変わります.新しい品はショップとガチャで.</p>` + LOOK_KINDS.filter(k => ITEMS[k]).map(k => {
    const cur = k === "theme" ? currentTheme() : currentItem(k), list = ITEMS[k].filter(x => ownsItem(x.id));
    return `<h3>${SHOP_TABS[k]}</h3><div class="ctiles">${list.map(x => closetTile(k, x, cur === x.id)).join("")}</div>${closetMore(k)}`;
  }).join("");
}
function closetBodyHTML() {
  if (closetTab === "care") return closetCareHTML();
  if (closetTab === "look") return closetLookHTML();
  if (closetTab === "wear") {
    const w = currentWear();
    return Object.entries(WEAR_SLOTS).map(([slot, name]) => {
      const list = ITEMS.wear.filter(x => x.slot === slot && ownsItem(x.id));
      return `<h3>${name} ${w[slot] ? `<button class="btn ghost sm" data-cuse="wear|${w[slot]}">外す</button>` : ""}</h3>
        ${list.length ? `<div class="ctiles">${list.map(x => closetTile("wear", x, w[slot] === x.id)).join("")}</div>` : `<p class="small muted">まだありません.</p>`}`;
    }).join("") + closetMore("wear");
  }
  if (closetTab === "title") {
    const pre = currentItem("tpre"), suf = currentItem("tsuf"), t = currentItem("title");
    return `<p class="small">今の称号:<span class="titlechip">🏷 <b>${esc(titleText() || "なし")}</b></span></p>
      <h3>上の句</h3><div class="ctiles">${ownedOf("tpre").map(x => closetTile("tpre", x, pre === x.id)).join("")}</div>${closetMore("tpre")}
      <h3>下の句</h3><div class="ctiles">${ownedOf("tsuf").map(x => closetTile("tsuf", x, suf === x.id)).join("")}</div>${closetMore("tsuf")}
      <h3>1つの称号</h3><p class="small muted">選ぶと上の句・下の句の組み合わせは外れます.</p><div class="ctiles">${ownedOf("title").map(x => closetTile("title", x, pre === "tpre:none" && suf === "tsuf:none" && t === x.id)).join("")}</div>${closetMore("title")}`;
  }
  if (closetTab === "room") { // 部屋(背景)と家具(場所ごとに1つ)
    const cur = currentItem("room"), f = currentFurn();
    return `<h3>背景</h3><div class="ctiles">${ownedOf("room").map(x => closetTile("room", x, cur === x.id)).join("")}</div>${closetMore("room")}` +
      Object.entries(FURN_SLOTS).map(([slot, name]) => {
        const list = FURNS.filter(x => x.slot === slot && ownsItem(x.id));
        return `<h3>家具(${name}) ${f[slot] ? `<button class="btn ghost sm" data-cuse="furn|${f[slot]}">片付ける</button>` : ""}</h3>
          ${list.length ? `<div class="ctiles">${list.map(x => closetTile("furn", x, f[slot] === x.id)).join("")}</div>` : `<p class="small muted">まだありません.</p>`}`;
      }).join("") + closetMore("furn");
  }
  const cur = currentItem(closetTab);
  return `<div class="ctiles">${ownedOf(closetTab).map(x => closetTile(closetTab, x, cur === x.id)).join("")}</div>${closetMore(closetTab)}${closetTab === "pet" ? loveTableHTML() : ""}`;
}
function renderCloset() {
  const m = $("#main"), sk = streaks(), on = petOn();
  const pet = on ? currentPet() : "pet:cat";
  m.innerHTML = `<div class="shophead"><div><div class="lab">着せ替え</div><b class="dtitle">相棒の部屋</b></div><span class="chead"><button class="btn ghost sm" data-go="shop">ショップ</button><button class="btn ghost sm" data-go="gacha">ガチャ</button></span></div>
    <section class="rsec closethead">
      <div class="cbig">${petSVG(pet, { stage: petStage(sk.total), mood: petFace() || "happy", wear: currentWear(), room: currentItem("room"), furn: currentFurn() })}</div>
      <div class="cinfo">${on ? `<b class="cname">${esc(petName())}</b> <button class="linkbtn small" id="closet-rename">名前を変える</button>${skillLineHTML()}` : `<b>相棒をえらぼう</b><span class="small muted">ねこ・ペンギン・ふくろうは無料です.</span>`}
        ${titleText() ? `<span class="titlechip">🏷 <b>${esc(titleText())}</b></span>` : ""}</div>
    </section>
    <div class="seg rtabs ctabs" role="tablist" aria-label="選ぶもの">${Object.entries(CLOSET_TABS).map(([k, v]) => `<button role="tab" data-ctab="${k}" aria-pressed="${closetTab === k}" aria-selected="${closetTab === k}">${v}</button>`).join("")}</div>
    <section class="rsec">${closetBodyHTML()}</section>`;
  m.querySelectorAll("[data-ctab]").forEach(b => b.onclick = () => { closetTab = b.dataset.ctab; renderCloset(); });
  m.querySelectorAll("[data-cuse]").forEach(b => b.onclick = () => { const [kind, id] = b.dataset.cuse.split("|"); closetUse(kind, id); renderCloset(); });
  const rn = $("#closet-rename"); if (rn) rn.onclick = renamePet;
  const tk = $("#care-talk"), qz = $("#care-quiz");
  if (tk) tk.onclick = petChat;
  if (qz) qz.onclick = petTalk;
  m.querySelectorAll("[data-feed]").forEach(b => b.onclick = () => feedPet(b.dataset.feed));
  bindGo();
}
// 選ぶ.称号は1つの称号と上の句・下の句のどちらか一方を使う.着せ替えは同じ品をもう一度選ぶと外す
function closetUse(kind, id) {
  if (!ownsItem(id)) return;
  if (kind === "title") { S.prefs.tpre = "tpre:none"; S.prefs.tsuf = "tsuf:none"; }
  if ((kind === "tpre" || kind === "tsuf") && !/:none$/.test(id)) S.prefs.title = "title:none";
  if (kind === "wear" && !petOn()) S.prefs.pet = "pet:cat";
  useItem(kind, id);
  renderHeader();
}

/* ---------------- 家具(部屋に置く.ショップで買う) ----------------
 * 着せ替えと同じく場所ごとに1つ(壁・左・右・床).置いている物は S.prefs.furn { wall, left, right, floor }(端末ごと).
 * 絵は相棒の絵と同じ 100×100 の座標で,部屋(背景)の上・相棒の後ろに描く(petSVG の furn).相棒は真ん中(x 20〜80)にいるので,家具は端と床に置く. */
const FURN_SLOTS = { wall: "壁", left: "左", right: "右", floor: "床" };
const FURNS = [
  // 壁(左上)
  ["frame", "wall", "風景画", "額に入った山の絵", 60, `<rect x="5" y="7" width="24" height="18" rx="1.5" fill="#C9962E"/><rect x="7.5" y="9.5" width="19" height="13" fill="#BFE6FF"/><path d="M7.5 22.5l6 -8l4 5l3 -3l6 6z" fill="#5C9E5A"/><circle cx="22" cy="13" r="2" fill="#FFE07A"/>`],
  ["clock", "wall", "かけ時計", "コチコチ鳴る丸い時計", 50, `<circle cx="16" cy="16" r="10" fill="#8A6A43"/><circle cx="16" cy="16" r="8" fill="#FFFDF5"/><path d="M16 16V10.5M16 16l4 2" stroke="#2B2622" stroke-width="1.4" stroke-linecap="round"/>${[0, 90, 180, 270].map(a => `<rect x="15.5" y="9" width="1" height="1.6" fill="#2B2622" transform="rotate(${a} 16 16)"/>`).join("")}`],
  ["window", "wall", "出窓", "空が見える白い窓", 80, `<rect x="4" y="5" width="26" height="22" rx="2" fill="#FFFFFF"/><rect x="6" y="7" width="22" height="18" fill="#9FD6FF"/><path d="M17 7v18M6 16h22" stroke="#FFFFFF" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="3.5" ry="1.6" fill="#FFFFFF" opacity=".9"/><rect x="3" y="26" width="28" height="2.4" rx="1" fill="#E4D4BC"/>`],
  ["garland", "wall", "ガーランド", "三角の旗のかざり", 40, `<path d="M2 8q48 12 96 0" stroke="#8A6A43" stroke-width=".8" fill="none"/>${[8, 22, 36, 50, 64, 78, 92].map((x, i) => `<path d="M${x - 4} ${8 + 3 * Math.sin(Math.PI * x / 100) * 1.6}l4 8l4 -8z" fill="${["#F28C8C", "#FFD36B", "#8ED1A5", "#8CB8F2"][i % 4]}"/>`).join("")}`],
  // 左
  ["sofa", "left", "ソファー", "ふかふかの2人がけ", 120, `<rect x="-6" y="66" width="30" height="16" rx="5" fill="#D9705F"/><rect x="-6" y="76" width="32" height="14" rx="4" fill="#E88C7A"/><rect x="20" y="72" width="7" height="18" rx="3.5" fill="#D9705F"/><rect x="0" y="89" width="3" height="6" fill="#7A4E2D"/><rect x="21" y="89" width="3" height="6" fill="#7A4E2D"/>`],
  ["shelf", "left", "本棚", "本がならぶ小さな棚", 90, `<rect x="0" y="46" width="22" height="50" rx="1.5" fill="#9A6B43"/>${[50, 66, 82].map(y => `<rect x="2" y="${y}" width="18" height="13" fill="#6E4A2C"/>` + [["#C0392B", 2], ["#2C4895", 5.5], ["#E8A33D", 9], ["#3E7A4B", 12.5], ["#8E44AD", 16]].map(([c, x]) => `<rect x="${x + 0.3}" y="${y + 2}" width="3" height="11" fill="${c}"/>`).join("")).join("")}`],
  ["plant", "left", "観葉植物", "大きな葉のモンステラ", 70, `<path d="M6 96h14l-2 -14h-10z" fill="#C46A3C"/><path d="M13 82c-10 -6 -12 -18 -6 -26c4 8 8 14 6 26zM13 82c8 -8 16 -12 22 -10c-6 6 -14 10 -22 10zM13 82c0 -12 4 -22 10 -28c2 10 -2 20 -10 28z" fill="#3E9A5B"/>`],
  ["piano", "left", "グランドピアノ", "つやつやの黒いピアノ", 3000, `<path d="M-4 60h22c8 0 10 8 6 12l-6 6h-22z" fill="#1E1E24"/><rect x="-4" y="76" width="28" height="5" fill="#FFFFFF"/>${[0, 4, 8, 12, 16].map(x => `<rect x="${x + 1}" y="76" width="1.6" height="3" fill="#1E1E24"/>`).join("")}<rect x="2" y="81" width="2.5" height="15" fill="#1E1E24"/><rect x="18" y="81" width="2.5" height="15" fill="#1E1E24"/>`],
  // 右
  ["lamp", "right", "フロアランプ", "あたたかい光のランプ", 70, `<ellipse cx="88" cy="56" rx="12" ry="12" fill="#FFE8A3" opacity=".35"/><path d="M80 48h16l-4 -12h-8z" fill="#F2C94C"/><rect x="87" y="48" width="2" height="44" fill="#7A6A5A"/><ellipse cx="88" cy="94" rx="7" ry="2.4" fill="#7A6A5A"/>`],
  ["tv", "right", "テレビ", "台にのった薄型テレビ", 150, `<rect x="76" y="58" width="26" height="17" rx="1.5" fill="#22262E"/><rect x="78" y="60" width="22" height="13" fill="#5AA9E6"/><path d="M80 70l5 -5l4 3l6 -6l5 5v4h-20z" fill="#8FD18B"/><rect x="74" y="80" width="30" height="16" rx="2" fill="#B08463"/><rect x="88" y="75" width="2" height="5" fill="#22262E"/>`],
  ["fishbowl", "right", "金魚鉢", "金魚がいる丸い鉢", 100, `<rect x="76" y="80" width="24" height="16" rx="2" fill="#B08463"/><circle cx="88" cy="70" r="10" fill="#BFE6FF" opacity=".85" stroke="#8CC8E8" stroke-width="1"/><path d="M84 71q4 -4 8 0q-4 4 -8 0zM92 71l3 -2v4z" fill="#F07A3E"/><rect x="81" y="60" width="14" height="2" rx="1" fill="#8CC8E8"/>`],
  ["chest", "right", "宝箱", "金のふちどりの宝箱", 300, `<rect x="76" y="78" width="24" height="17" rx="2" fill="#9A5B2E"/><path d="M76 80q12 -10 24 0z" fill="#B06A35"/><path d="M76 80h24M88 72v23" stroke="#F2C94C" stroke-width="2"/><rect x="86" y="80" width="4" height="5" rx="1" fill="#F2C94C"/>`],
  // 床(相棒の足もと)
  ["rug", "floor", "まるいラグ", "相棒の足もとのふんわりラグ", 60, `<ellipse cx="50" cy="96" rx="36" ry="5" fill="#E9A8C0"/><ellipse cx="50" cy="96" rx="28" ry="3.4" fill="none" stroke="#FFFFFF" stroke-width=".8" stroke-dasharray="2 2"/>`],
  ["cushion", "floor", "ざぶとん", "相棒がすわる赤いざぶとん", 50, `<rect x="30" y="91" width="40" height="8" rx="3" fill="#C7443A"/><circle cx="50" cy="95" r="1.2" fill="#F2C94C"/>`],
  ["tatami", "floor", "たたみ", "い草のかおりの床", 80, `<path d="M0 90h100v10H0z" fill="#C9B97A"/><path d="M0 90h100" stroke="#5C7A3A" stroke-width="1.2"/><path d="M33 90v10M66 90v10" stroke="#A89A60" stroke-width=".6"/>`],
  ["redcarpet", "floor", "赤じゅうたん", "金のふさがついた豪華なじゅうたん", 2600, `<path d="M10 99l8 -9h64l8 9z" fill="#B3222E"/><path d="M18 90h64" stroke="#F2C94C" stroke-width="1.4"/>${[14, 26, 38, 50, 62, 74, 86].map(x => `<path d="M${x} 99v1" stroke="#F2C94C" stroke-width="1.2"/>`).join("")}`]
].map(([k, slot, name, desc, price, art]) => Object.assign({ id: "furn:" + k, slot, name, desc, price, art }, price >= 2500 ? { lux: true } : {}));
const FURN_BY = new Map(FURNS.map(f => [f.id, f]));
ITEMS.furn = FURNS;
FURNS.forEach(x => ITEM_BY.set(x.id, x));
SHOP_TABS.furn = "家具";
SHOP_GROUPS.find(g => g.k === "pet").tabs.splice(SHOP_GROUPS.find(g => g.k === "pet").tabs.indexOf("room") + 1, 0, "furn");
SHOP_NOTE.furn = "相棒の部屋に置く家具です.壁・左・右・床に1つずつ置けます.置いている物をもう一度押すと片付けます.";
// 今置いている家具(持っている物だけ)
function currentFurn() {
  const f = S.prefs.furn || {}, out = {};
  for (const s of Object.keys(FURN_SLOTS)) if (f[s] && FURN_BY.has(f[s]) && ownsItem(f[s])) out[s] = f[s];
  return out;
}
// 家具の絵(壁 → 左 → 右 → 床の順に重ねる)
const furnArt = furn => Object.keys(FURN_SLOTS).map(s => (FURN_BY.get((furn || {})[s]) || {}).art || "").join("");
