"use strict";
/* 英語ジャッジ:すべての機能(画面 features.ホームの一番下から)
 *   機能を目的ごとにまとめ,それぞれ「何ができるか」と「どこにあるか」を書く.押すとその画面へ移る.検索できる.
 *   機能を足したら FEATURES にも1行足す(テストが,押して移れるか・画面の名前が正しいかを調べる).
 * js/ のファイルは index.html の順に読み込み,同じ大域の名前を共有する(ビルドなし).
 * 読み込んだ時点で動くのは宣言だけにし,起動の処理は main.js に置く. */

// [アイコン, 名前, 何ができるか, どこにあるか, data-go などの属性]
const FEATURES = [
  { name: "毎日やること", desc: "すき間時間にまずこれ", items: [
    ["⏳", "今日のおすすめ(15分)", "復習の時期の問題 → 苦手な定理 → 未挑戦を1つの流れで", "ホーム › 学ぶ", 'data-go="menu"'],
    ["📅", "今日の問題", "日付で決まる5題.全員同じ問題で,草に印が付く", "ホーム › 学ぶ", 'data-go="daily"'],
    ["🗓️", "試験日からの計画", "TOEIC を受ける日を入れると,今日のノルマ(AC の数)と予定どおりかをホームに出す", "記録 › 成績 › 目標の点数", 'data-go="record" data-rtab="score" data-jump="goal"'],
    ["🎯", "ミッション(デイリー・ウィークリー・通常)", "毎日3つ・毎週4つ・合計で進む通常ミッション.コインとガチャチケット", "あそぶ › 今日のごほうび", 'data-go="missions"'],
    ["💮", "ログインスタンプ・おみくじ", "1日1回コインがもらえる", "あそぶ › 今日のごほうび", 'data-go="play" data-jump="hs-today"'],
    ["🔔", "お知らせ", "今日やることの一覧.毎日のリマインダー(カレンダー)もここ", "画面の右上のベル", 'data-go="bell"']
  ] },
  { name: "解いて学ぶ(練習モード)", desc: "レートは動きません", items: [
    ["🔤", "単語(おまかせ)", "復習の時期の単語と新しい単語.語根から意味を導く", "ホーム › 学ぶ", 'data-go="auto" data-dom="word"'],
    ["📐", "文法(おまかせ)", "定理を当てはめて解く", "ホーム › 学ぶ", 'data-go="auto" data-dom="grammar"'],
    ["📰", "長文(おまかせ)", "時間を計って全問提出.根拠の文が分かる", "ホーム › 学ぶ", 'data-go="auto" data-dom="reading"'],
    ["📍", "根拠の文を選ぶ練習", "長文の練習で「根拠の文も選ぶ」を入れると,答えの理由の文も判定する(本番には出ない)", "長文の練習の本文の上", 'data-go="auto" data-dom="reading"'],
    ["📋", "問題一覧", "難易度の色帯・定理別・種類別から選んで解く.単語の検索も", "下のタブ「問題」", 'data-go="list"'],
    ["🎲", "難易度を選んでランダム", "色(難易度の幅)と対象を選んでランダムに", "苦手をなくす › 今やる", 'data-go="drill" data-jump="rnd"'],
    ["⚡", "いろいろな練習", "早解き・語根の問題・語法(自動詞と他動詞など)・語順の並べかえ・つづり入力(AC / WA の記録と,WA・AC 済み・未挑戦だけを解くモード)", "ホーム › 学ぶ", 'data-go="modes"'],
    ["🧱", "語順の並べかえ", "訳を見て例文の語句を正しい順に並べる", "いろいろな練習", 'data-go="modes" data-jump="md-order"'],
    ["📐", "文法の「なぜ」", "文法を AC したあとに使った定理を選び,当てずっぽうの AC を見分ける.選び違えた問題を解き直せる", "文法の練習 / 苦手をなくす › 傾向", 'data-go="trend" data-jump="tpkmap"'],
    ["📖", "長文の読む速さ", "長文ごとに1分あたりに読んだ語数.最近の推移", "長文の結果 / 苦手をなくす › 傾向", 'data-go="trend" data-jump="wpm"']
  ] },
  { name: "苦手をなくす", desc: "間違えた所を集中して", items: [
    ["🎯", "弱点の地図・特訓", "定理・品詞と難易度・長文の種類ごとの正答率を色で.マスを選んで特訓", "苦手をなくす › 地図", 'data-go="weakmap"'],
    ["🧩", "選んだ誤答の傾向", "WA で選んだ選択肢から,品詞の取り違え・つづりの似た語・時制などの型を自動で数える.型ごとに解き直せる", "苦手をなくす › 傾向", 'data-go="trend" data-jump="missmap"'],
    ["🔊", "単語の発音", "単語・例文の横の 🔊 で読み上げ.練習の上の「判定のあとに発音」で毎回聞ける", "単語の問題・解説・つづり入力", 'data-go="list" data-ldom="word"'],
    ["🌳", "定理の木", "文法の定理を前提のつながりで並べ,苦手の根本と次に固める定理を出す", "定義集 / 苦手をなくす › 地図", 'data-go="thmtree"'],
    ["🔁", "苦手をなくす(解き直し・復習・特訓)", "今やる(間違えた問題・復習の時期・おまかせ特訓・未挑戦)・地図・傾向の3つのタブ", "ホーム › 苦手をなくす", 'data-go="drill"'],
    ["🧩", "苦手な単語", "何度も間違えた単語を,取り違えやすい語と並べて", "ホーム › 苦手をなくす", 'data-go="weak"'],
    ["🎁", "プレゼントボックス", "ミッション・パス・ボス・図鑑などで届いたごほうびと,ログインスタンプなどをまとめて受け取る", "あそぶ › 相棒の右のアイコン", 'data-go="gifts"'],
    ["★", "ブックマークとメモ", "解説の下で付けた問題を全部続けて解く", "ホーム › 苦手をなくす", 'data-go="marks"']
  ] },
  { name: "力を試す(本番モード)", desc: "レートが動きます", items: [
    ["🏆", "本番(総合・分野別)", "時間を計ってまとめて判定.パフォーマンスとレートが出る", "下のタブ「本番」", 'data-go="contest"'],
    ["📝", "ミニ模試", "TOEIC と同じ配分で50問・38分", "下のタブ「本番」", 'data-go="contest"'],
    ["🏁", "週間コンテスト・ランキング", "毎週全員同じ問題.ニックネームで順位に載る", "ホーム › 力を試す", 'data-go="rank"'],
    ["🗂️", "過去の本番の見直し", "本番の問題・正解・解説をもう一度見る", "記録 › 成績 › 本番の履歴", 'data-go="record" data-rtab="score"']
  ] },
  { name: "成績を見る", desc: "成長を数字で", items: [
    ["📈", "レート・推定 TOEIC スコア", "レートの推移,目標の点数,実際の点数の記録", "下のタブ「記録」› 成績", 'data-go="record" data-rtab="score"'],
    ["📊", "1週間のふりかえり", "先週の AC 数・伸びた分野・間違えた理由・来週のおすすめ.週の最初に開くと出る", "ホーム › 成績 / 記録 › 学習", 'data-go="review"'],
    ["🌱", "草・日ごとの記録", "毎日の解いた数と AC 数.連続日数", "記録 › 学習", 'data-go="record" data-rtab="study"'],
    ["📈", "精進グラフ", "初めて AC した問題を難易度の色ごとに積み上げる(数・難易度の合計)", "記録 › 学習", 'data-go="record" data-rtab="study" data-jump="climb"'],
    ["🏅", "実績・ステッカー帳", "節目で解除される実績(コイン20枚)", "記録 › 実績", 'data-go="record" data-rtab="badge"'],
    ["⏱", "解く速さ", "即答できたか・考えたか・時間がかかったかを分野ごとに.時間がかかった AC を解き直せる", "苦手をなくす › 傾向", 'data-go="trend" data-jump="rt"'],
    ["🔬", "難易度の推定", "あなたの解答から問題の難易度を推定し直す", "記録 › 分析", 'data-go="record" data-rtab="est"']
  ] },
  { name: "調べる", desc: "定義と定理", items: [
    ["📖", "定義集", "語根・接辞(定義)と文法の定理.定理ごとに練習もできる", "ホームの「学ぶ」・問題一覧の上", 'data-go="defs"'],
    ["🔍", "単語の検索", "つづりや意味で単語を探す", "問題 › 単語", 'data-go="list" data-ldom="word"']
  ] },
  { name: "楽しむ", desc: "コインで集める", items: [
    ["🎮", "あそぶ", "相棒・イベント・ミッション・ログインスタンプなど,ゲームの部分をまとめた画面", "下のタブ「あそぶ」", 'data-go="play"'],
    ["🧺", "相棒のおつかい", "行き先(1時間・3時間・8時間)を選んでおつかいに出すと,時間がたって相棒がおみやげとコインを持って帰る.遠いほど多い", "あそぶ › 今日のごほうび", 'data-go="play" data-jump="hs-today"'],
    ["👻", "先週の自分と対戦", "先週の同じ曜日の AC 数を超えると勝ち.勝った日はコイン", "あそぶ › 今日のごほうび", 'data-go="play" data-jump="hs-today"'],
    ["🌱", "相棒の家庭菜園", "種を植えると,時間と学習した日数で実り,収穫したおやつを相棒にただであげられる.畑はコインで広げられる", "あそぶ › ランチャー", 'data-go="garden"'],
    ["🅱️", "月のビンゴ", "5×5 の課題から好きな順に進め,縦・横・斜めがそろうとコインやチケット.毎月カードが変わる", "あそぶ › ランチャー", 'data-go="bingo"'],
    ["🔊", "聞き取り", "🔊 の音だけを聞いて単語を4つから選ぶ.見れば分かるのに音で分からない語を減らす", "ホーム › 学ぶ › いろいろな練習", 'data-go="modes" data-jump="md-listen"'],
    ["🔮", "覚えた単語の見通し", "復習の記録から,定着した単語が来週・来月・試験日にいくつになりそうかを出す", "記録 › 学習", 'data-go="record" data-rtab="study" data-jump="wfc"'],
    ["🎲", "すごろく", "今日の問題でサイコロ1つ,週間コンテストで3つ.振って進み,止まったマスでコインやチケット,1周でチケット", "あそぶ › ランチャー", 'data-go="sugoroku"'],
    ["📐", "定理カード", "定理の問題を AC して集めるカード(★〜★★★)", "あそぶ › 図鑑", 'data-go="zukan"'],
    ["🎪", "イベント", "週替わりのウィーク(9種類).ポイントでごほうび.ログインボーナスも", "あそぶ › 上のアイコン", 'data-go="event"'],
    ["📆", "イベントカレンダー", "これからのイベント・季節のガチャの期間", "あそぶ › イベント", 'data-go="evcal"'],
    ["🪙", "ショップ", "テーマ・背景・相棒・着せ替えなどをコインで買う", "画面の右上のコイン", 'data-go="shop"'],
    ["🎰", "ガチャ", "限定ガチャと恒常ガチャ.天井と交換もある.ガチャチケットでも引ける", "あそぶ › 上のアイコン", 'data-go="gacha"'],
    ["🐱", "相棒の部屋(着せ替え)", "相棒・着せ替え・部屋・称号・テーマを選ぶ", "下のタブ「あそぶ」 › 相棒の部屋", 'data-go="closet"'],
    ["🍪", "相棒のお世話", "おやつをあげる・話しかける・単語クイズ・おなかとなかよし度", "あそぶ › 相棒の部屋 › お世話", 'data-go="closet" data-ctab="care"'],
    ["🎨", "テーマの切り替え", "持っているテーマ・背景・カード・フォントなどを選ぶ", "あそぶ › 相棒の部屋 › テーマ", 'data-go="closet" data-ctab="look"'],
    ["💕", "なかよし度とごほうび", "相棒ごとのなかよし Lv.とごほうび.おやつでたまる", "相棒の部屋 › 相棒", 'data-go="closet" data-ctab="pet"'],
    ["⚔️", "ボス戦", "週ごとに苦手な定理がボスに.AC でダメージ,勝つとガチャチケット", "あそぶ › 上のアイコン", 'data-go="boss"'],
    ["🎟️", "月のパス", "その月の AC で EXP.30段のごほうびと,その月だけの相棒", "あそぶ › 上のアイコン", 'data-go="pass"'],
    ["📚", "図鑑(単語カード・アイテム)", "AC した単語がカードに.語根のセット・光るカード.持っている品の一覧", "あそぶ › 上のアイコン", 'data-go="zukan"'],
    ["🎋", "おみくじ", "1日1回.大吉・中吉はコインが戻る", "あそぶ › 今日のごほうび / ショップ", 'data-go="shop" data-stab="omikuji"']
  ] },
  { name: "設定・データ", desc: "", items: [
    ["☁️", "端末間の同期(ログイン)", "ログインするとスマホと PC で記録がそろう", "記録 › データ", 'data-go="record" data-rtab="data"'],
    ["💾", "書き出し・読み込み・削除", "記録を JSON で移す.消す", "記録 › データ", 'data-go="record" data-rtab="data"'],
    ["📰", "更新履歴", "アプリの新しい機能", "ホーム › 一番下", 'data-go="log"']
  ] }
];
let featQ = "";
const featHit = (it, q) => !q || `${it[1]} ${it[2]} ${it[3]}`.toLowerCase().includes(q.toLowerCase());
function featListHTML() {
  const groups = FEATURES.map(g => ({ g, items: g.items.filter(it => featHit(it, featQ.trim())) })).filter(x => x.items.length);
  if (!groups.length) return `<p class="small muted">「${esc(featQ)}」に当てはまる機能はありません.</p>`;
  return groups.map(({ g, items }) => `<section class="rsec ftsec"><h2>${esc(g.name)}${g.desc ? ` <span class="small muted">${esc(g.desc)}</span>` : ""}</h2>
    <div class="ftlist">${items.map(([ic, name, desc, where, attrs]) => `<button class="ftrow" ${attrs}><span class="fti" aria-hidden="true">${ic}</span><span class="ftb"><b>${esc(name)}</b><span class="small">${esc(desc)}</span><span class="ftw">${esc(where)}</span></span><span class="ftgo" aria-hidden="true">›</span></button>`).join("")}</div></section>`).join("");
}
function renderFeatures() {
  $("#main").innerHTML = `<div class="shophead"><div><div class="lab">どこに何があるか</div><b class="dtitle">すべての機能</b></div><button class="btn ghost sm" data-go="home">← ホーム</button></div>
    <input type="search" id="ft-q" class="ftq" placeholder="機能を探す(例:復習,ガチャ,同期)" value="${esc(featQ)}" aria-label="機能を探す">
    <div id="ft-list">${featListHTML()}</div>
    <p class="small muted credits">絵文字の画像:<a href="https://github.com/jdecked/twemoji" target="_blank" rel="noopener">Twemoji</a>(Copyright Twitter, Inc and other contributors.<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC-BY 4.0</a>)</p>`;
  const q = $("#ft-q");
  q.oninput = () => { featQ = q.value; $("#ft-list").innerHTML = featListHTML(); bindGo(); };
}
