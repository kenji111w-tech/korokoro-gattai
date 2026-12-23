/* ころころ合体：ボットの記録 docs/bot-results.json を作る・確かめる
   node tools/verify.js build tune結果ファイル…  … 記録を作る。
       greedy（先読み＋手のぶれ）：tools/tune.js が 打てる数 60 で走らせた「クリアまでの発数」need（8たね）から。
         発数が 打てる数 以下なら クリア（打てる数は ボットの 打ち方を 変えないので 同じこと。replay で 走らせ直して 確かめる）。
       random（でたらめ打ち）：今の 打てる数で 8たね 走らせる。
       replay：ステージ REPLAY を 本当の 打てる数で 3たね 走らせ直した結果（テストが もう一度 走らせて くらべる）。
   node tools/verify.js one n [たねの数]  … 1ステージを 本当の 打てる数で 走らせる → [[クリアか, 発数], …]
   node tools/verify.js sig               … ステージの中身＋物理＋ボットの しるし（記録が 古くないか） */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var bot = require('./bot.js'), S = window.KoroSim, ST = window.KoroStages;
var REPLAY = [1, 22, 43, 61, 77, 100];
function sig() {
  // 絵（sim.js の「描画」の 章＝render）は 結果に 関係しないので しるしに 入れない（2026-12-24 の 磨きで 変えた）
  var src = ['js/sim.js', 'tools/bot.js'].map(function (f) {
    var t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), a = t.indexOf('/* ---------- 描画 ---------- */'), b = t.indexOf('  window.KoroSim = {');
    return f === 'js/sim.js' && a > 0 && b > a ? t.slice(0, a) + t.slice(b) : t;
  }).join('\n');
  return crypto.createHash('sha1').update(JSON.stringify(ST.list.map(function (s) { return [s.goal, s.limit, s.par, s.ru]; })) + src).digest('hex').slice(0, 12);
}
function seed(n, j) { return 9001 + j * 15485863 + n * 7; } // tools/tune.js と同じ
function one(n, N) {
  var out = [];
  for (var j = 0; j < N; j++) { var g = bot.play(ST.rules(n - 1), seed(n, j), 'greedy', 400); out.push([g.over === 'clear' ? 1 : 0, g.shots]); }
  return out;
}
var cmd = process.argv[2];
if (cmd === 'sig') console.log(sig());
else if (cmd === 'one') console.log(JSON.stringify(one(+process.argv[3], +(process.argv[4] || 3))));
else if (cmd === 'build') {
  var data = {};
  process.argv.slice(3).forEach(function (f) { fs.readFileSync(f, 'utf8').split('\n').forEach(function (l) { if (l.trim()[0] === '{') { var o = JSON.parse(l); data[o.n] = o; } }); });
  var list = [], replay = {};
  for (var n = 1; n <= ST.COUNT; n++) {
    var d = data[n], st = ST.list[n - 1]; if (!d) { console.error('tune の結果が ない: ' + n); process.exit(1); }
    var N = d.need.length, o = { n: n, goal: ST.goalText(st.goal), limit: st.limit, par: st.par, greedy: 0, random: 0, stars: [0, 0, 0], need: d.need, min: d.need[0], line: d.why.line || 0 };
    d.need.forEach(function (x) { if (x <= st.limit) { o.greedy++; o.stars[ST.starsOf(n, st.limit - x) - 1]++; } });
    for (var j = 0; j < N; j++) if (bot.play(ST.rules(n - 1), seed(n, j), 'random', 400).over === 'clear') o.random++;
    o.star3 = ST.starsOf(n, st.limit - st.par) === 3 && st.par <= o.min;
    list.push(o);
  }
  REPLAY.forEach(function (n) { replay[n] = one(n, 3); });
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'bot-results.json'), JSON.stringify({ sig: sig(), N: list[0].need.length, note: 'tools/verify.js build が書く。greedy＝先読み＋手のぶれ（need＝クリアまでの発数・999＝クリアできず）・random＝でたらめ打ち・replay＝本当の打てる数で走らせ直した [クリアか, 発数]', replay: replay, stages: list }).replace(/\{"n"/g, '\n{"n"') + '\n');
  for (var c = 0; c < 10; c++) { var sl = list.slice(c * 10, c * 10 + 10), N2 = list[0].need.length; console.log((c * 10 + 1) + '-' + (c * 10 + 10) + ': greedy ' + Math.round(100 * sl.reduce(function (x, y) { return x + y.greedy; }, 0) / (10 * N2)) + '%  random ' + Math.round(100 * sl.reduce(function (x, y) { return x + y.random; }, 0) / (10 * N2)) + '%  [' + sl.map(function (y) { return y.greedy; }).join(',') + ']  ★ ' + [0, 1, 2].map(function (k) { return sl.reduce(function (x, y) { return x + y.stars[k]; }, 0); }).join('/')); }
}
