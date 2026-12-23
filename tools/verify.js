/* ころころ合体：100ステージを ボットで確かめて docs/bot-results.json に書く
   node tools/verify.js run [から] [まで] [たねの数=8]  … 1ステージ1行の JSON を 標準出力へ（分けて走らせて あとで merge）
   node tools/verify.js merge ファイル…              … docs/bot-results.json を作る
   node tools/verify.js one n [たねの数]              … 1ステージだけ（テストが 記録と くらべる）
   node tools/verify.js sig                           … ステージの中身の しるし（記録が 古くないか）
   greedy＝先読み＋手のぶれ（tools/bot.js）。たねは ステージごとに決まった数。 */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var bot = require('./bot.js'), S = window.KoroSim, ST = window.KoroStages;
function sig() {
  var src = ['js/sim.js', 'tools/bot.js'].map(function (f) { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); }).join('\n');
  return crypto.createHash('sha1').update(JSON.stringify(ST.list.map(function (s) { return [s.goal, s.limit, s.ru]; })) + src).digest('hex').slice(0, 12);
}
function seed(n, j) { return 9001 + j * 15485863 + n * 7; }
function one(n, N) {
  var st = ST.list[n - 1], o = { n: n, goal: ST.goalText(st.goal), limit: st.limit, greedy: 0, random: 0, runs: [], stars: [0, 0, 0], why: {}, min: 999 };
  for (var j = 0; j < N; j++) {
    var g = bot.play(ST.rules(n - 1), seed(n, j), 'greedy', 400), r = bot.play(ST.rules(n - 1), seed(n, j), 'random', 400);
    o.runs.push([g.over, g.shots, r.over === 'clear' ? 1 : 0]);
    o.why[g.over] = (o.why[g.over] || 0) + 1;
    if (g.over === 'clear') { o.greedy++; o.stars[ST.stars(g.left, st.limit) - 1]++; o.min = Math.min(o.min, g.shots); }
    if (r.over === 'clear') { o.random++; o.min = Math.min(o.min, r.shots); }
  }
  o.star3 = o.min < 999 && ST.stars(st.limit - o.min, st.limit) === 3;
  return o;
}
var cmd = process.argv[2];
if (cmd === 'sig') console.log(sig());
else if (cmd === 'one') console.log(JSON.stringify(one(+process.argv[3], +(process.argv[4] || 3))));
else if (cmd === 'run') {
  var a = +(process.argv[3] || 1), b = +(process.argv[4] || ST.COUNT), N = +(process.argv[5] || 8);
  for (var n = a; n <= b; n++) console.log(JSON.stringify(one(n, N)));
} else if (cmd === 'merge') {
  var all = {};
  process.argv.slice(3).forEach(function (f) { fs.readFileSync(f, 'utf8').split('\n').forEach(function (l) { if (l.trim()[0] === '{') { var o = JSON.parse(l); all[o.n] = o; } }); });
  var list = []; for (var k = 1; k <= ST.COUNT; k++) { if (!all[k]) { console.error('ない: ' + k); process.exit(1); } list.push(all[k]); }
  var N2 = list[0].runs.length;
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'bot-results.json'), JSON.stringify({ sig: sig(), N: N2, note: 'tools/verify.js が書く。greedy＝先読み＋手のぶれ・random＝でたらめ。runs＝[greedy の結果, 発数, random がクリアしたか]', stages: list }).replace(/\{"n"/g, '\n{"n"') + '\n');
  for (var c = 0; c < 10; c++) { var sl = list.slice(c * 10, c * 10 + 10); console.log((c * 10 + 1) + '-' + (c * 10 + 10) + ': greedy ' + Math.round(100 * sl.reduce(function (x, y) { return x + y.greedy; }, 0) / (10 * N2)) + '%  random ' + Math.round(100 * sl.reduce(function (x, y) { return x + y.random; }, 0) / (10 * N2)) + '%  [' + sl.map(function (y) { return y.greedy; }).join(',') + ']'); }
}
