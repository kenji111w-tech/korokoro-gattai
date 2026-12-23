/* ころころ合体：tools/tune.js の結果（1行1ステージの JSON。あとの行が 勝つ）から 打てる数 LIM・par・REMADE を js/stages.js に書く
   node tools/apply.js 結果ファイル… [--write]
   - 31〜100：ねらいのクリア率（tune.js）に 合う 打てる数。上は 48 まで・下は par＋2 まで。
   - 1〜30：前の 打てる数で ねらい−20% 以上 クリアできていれば そのまま（ポケットのお題は ボットが 苦手なので 8回中5回で そのまま）。
     足りないステージ（＝弱かったステージ）と 盤を 直したステージだけ 作り直し → REMADE（★を もどす）。 */
'use strict';
var fs = require('fs'), path = require('path');
global.window = global;
var root = path.join(__dirname, '..');
require(path.join(root, 'js/balls.js')); require(path.join(root, 'js/sim.js')); require(path.join(root, 'js/stages.js'));
var ST = window.KoroStages;
var OLD = [6, 8, 24, 12, 12, 12, 15, 24, 20, 18, 16, 20, 36, 27, 20, 14, 20, 19, 28, 33, 18, 25, 30, 23, 21, 20, 30, 30, 28, 24];
var BOARD = (process.env.BOARD || '5,8,14,16,19,20,21,22,23,24,26,27,28,29,30').split(',').map(Number); // 盤・お題を 直した 1〜30
var files = process.argv.slice(2).filter(function (a) { return a !== '--write'; }), write = process.argv.indexOf('--write') > 0, data = {};
files.forEach(function (f) { fs.readFileSync(f, 'utf8').split('\n').forEach(function (l) { if (l.trim()[0] === '{') { var o = JSON.parse(l); data[o.n] = o; } }); });
var LIM = [], PAR = [], REMADE = [], bad = [];
for (var n = 1; n <= ST.COUNT; n++) {
  var d = data[n], st = ST.list[n - 1], theory = ST.minShots(st), g = st.goal.k;
  if (!d) { LIM.push(st.limit); PAR.push(0); bad.push(n + ':データなし'); continue; }
  var N = d.need.length, botMin = d.need[0], ok = d.need.filter(function (x) { return x < 999; }).length;
  var par = g === 'score' ? botMin - 1 : Math.min(theory, botMin), lim;
  var k = Math.min(N - 1, Math.max(0, Math.ceil(d.target * N) - 1)), q = d.need[k];
  if (n <= 30) {
    var old = OLD[n - 1], rate = d.need.filter(function (x) { return x <= old; }).length / N;
    var keep = BOARD.indexOf(n) < 0 && (rate >= d.target - 0.2 || (g === 'pocket' && rate >= 5 / 8));
    lim = keep ? old : q;
    if (!keep) REMADE.push(n);
  } else lim = q;
  if (lim >= 999) { bad.push(n + ':クリアが足りない(' + ok + '/' + N + ')'); lim = Math.min(48, d.need[ok - 1] || 40); }
  if (lim > 48) { bad.push(n + ':打てる数が多い(' + lim + ')'); lim = 48; }
  if (lim < par + 2) lim = par + 2;
  // 同じ発数が ならぶと ねらいより ずっと 楽に なる（例：40 が 7/8）→ 31から先は クリアが ねらい＋1 回 以下に なるまで 1つずつ へらす
  function cnt(L) { return d.need.filter(function (x) { return x <= L; }).length; }
  if (n > 30) while (lim - 1 >= par + 2 && cnt(lim) > Math.round(d.target * N) + 1 && cnt(lim - 1) >= Math.ceil(d.target * N) - 1) lim--;
  var clears = d.need.filter(function (x) { return x <= lim; }), stars = [0, 0, 0];
  clears.forEach(function (x) { stars[ST.stars(lim - x, lim, par) - 1]++; });
  LIM.push(lim); PAR.push(par === theory ? 0 : par);
  console.log(('  ' + n).slice(-3) + ' ' + (d.goal + '　　　　　　　　　　　　　　').slice(0, 16) + ' ねらい ' + d.target.toFixed(2) + '  打てる数 ' + (n <= 30 ? OLD[n - 1] + '→' : '') + lim + '  par ' + par + '  クリア ' + clears.length + '/' + N + '  ★ ' + stars.join('/') + '  [' + d.need.join(',') + ']' + (d.why.line ? ' line' + d.why.line : ''));
}
console.log('REMADE ' + JSON.stringify(REMADE));
console.log(bad.length ? '気になる: ' + bad.join(' ／ ') : '気になる ステージなし');
if (write) {
  var p = path.join(root, 'js/stages.js'), s = fs.readFileSync(p, 'utf8');
  s = s.replace(/\/\*LIM\*\/[^]*?\/\*LIM\*\//, '/*LIM*/var LIM = ' + JSON.stringify(LIM) + ';/*LIM*/');
  s = s.replace(/\/\*PAR\*\/[^]*?\/\*PAR\*\//, '/*PAR*/var PAR = ' + JSON.stringify(PAR) + ';/*PAR*/');
  s = s.replace(/var REMADE = \[[^\]]*\];/, 'var REMADE = ' + JSON.stringify(REMADE) + ';');
  fs.writeFileSync(p, s); console.log('js/stages.js に 書いた');
}
