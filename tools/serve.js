// 手元で確かめるためのサーバー(npm run serve).同じ Wi-Fi の iPhone・iPad からも開ける.
//   npm run serve            … http://(この PC の IP):8080/ で待ち受ける
//   npm run serve -- 3000    … 番号を変える
// 終わるときは Ctrl+C.ファイルを書きかえたら,ブラウザで再読み込みするだけで反映される(ビルドはない).
"use strict";
const os = require("os");
const { serve } = require("./browser");
const port = +process.argv[2] || 8080;
serve("0.0.0.0", port).then(s => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(x => x && x.family === "IPv4" && !x.internal).map(x => x.address);
  console.log(`英語ジャッジを配っています(止めるときは Ctrl+C)`);
  console.log(`  この PC:      http://127.0.0.1:${s.port}/`);
  ips.forEach(ip => console.log(`  同じ Wi-Fi:   http://${ip}:${s.port}/`));
  console.log("※ ここで解いた記録は,公開中のアプリ(GitHub Pages)とは別に保存されます.");
  if (/microsoft/i.test(os.release())) console.log("※ WSL で動かしています.iPhone から開くには,Windows の %UserProfile%\\.wslconfig に [wsl2] networkingMode=mirrored を書いて WSL を再起動し,Windows の IP アドレスで開いてください(ファイアウォールで 8080 番を許可する必要があることもあります).");
});
