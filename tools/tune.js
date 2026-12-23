/* ころころ合体：打てる数を決める（node tools/tune.js から まで [たねの数]）
   greedy ボット（手のぶれ つき）を 打てる数 CAP（既定 70）で走らせ、クリアまでの発数の分布から
   「ねらいのクリア率」に合う 打てる数を出す。ねらい：ステージ1で 95% → 100で 45%（10の倍数＝なんかん は −8%）。 */
'use strict';
var bot = require('./bot.js'), S = window.KoroSim, ST = window.KoroStages;
var from = +(process.argv[2] || 31), to = +(process.argv[3] || ST.COUNT), N = +(process.argv[4] || 8), CAP = +(process.env.CAP || 60);
function target(n) { return 0.95 - 0.5 * (n - 1) / 99 - (n % 10 === 0 ? 0.08 : 0); }
var only = process.env.STAGES ? process.env.STAGES.split(',').map(Number) : null; // STAGES=5,9,13 で そのステージだけ
for (var n = from; n <= to; n++) {
  if (only && only.indexOf(n) < 0) continue;
  var need = [], why = {};
  for (var j = 0; j < N; j++) {
    var ru = ST.rules(n - 1); ru.limit = CAP;
    var r = bot.play(ru, 9001 + j * 15485863 + n * 7, 'greedy', 400); // たねは tools/verify.js と同じ
    why[r.over] = (why[r.over] || 0) + 1;
    need.push(r.over === 'clear' ? r.shots : 999);
  }
  need.sort(function (a, b) { return a - b; });
  var k = Math.min(N - 1, Math.max(0, Math.ceil(target(n) * N) - 1)), lim = need[k];
  console.log(JSON.stringify({ n: n, goal: ST.goalText(ST.list[n - 1].goal), target: +target(n).toFixed(2), now: ST.list[n - 1].limit, limit: lim, need: need, why: why }));
}
