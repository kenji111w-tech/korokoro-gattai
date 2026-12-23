/* ころころ合体：調整用の自動プレイ（node tools/bot.js [endless|stages|all] [たねの数] [から] [まで]）
   random：でたらめな位置・向き・強さ / greedy：候補（位置9×打ち方4＝36）を1.4秒先読みして いちばん良いもの。
   どちらも 1.3秒に1発（PACE で変えられる）。LIMIT=0 で 打てる数なし（打てる数を決めるとき）。
   NOISE=1（既定）：greedy の 手のぶれ（位置 ±8・向き ±0.06・強さ ±0.06）。NOISE=0 で ぶれなし。
   JSON=1：1ステージ1行の JSON（★の分布 stars・のこり left つき）。 */
'use strict';
global.window = global;
var path = require('path'), root = path.join(__dirname, '..');
require(path.join(root, 'js/balls.js')); require(path.join(root, 'js/sim.js')); require(path.join(root, 'js/stages.js'));
var S = window.KoroSim, ST = window.KoroStages, PACE = +(process.env.PACE || 1.3), DT = 1 / 240;
var NOISE = process.env.NOISE == null ? 1 : +process.env.NOISE;

function clone(s) {
  var c = Object.create(S.Sim.prototype);
  for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) c[k] = s[k];
  c.balls = s.balls.map(function (o) { return Object.assign({}, o); });
  c.fx = []; c.popups = []; c.ev = {}; c.rand = S.rng(99);
  c.queue = s.queue.slice(); c.colorMerges = s.colorMerges.slice(); c.pocketed = Object.assign({}, s.pocketed);
  c.aim = Object.assign({}, s.aim);
  c.bag = s.bag.slice();
  if (s.moving) { c.pegs = s.pegs.map(function (o) { return o.mv ? Object.assign({}, o) : o; }); c.pockets = s.pockets.map(function (o) { return Object.assign({}, o); }); }
  return c;
}
function evalState(s, s0, goal) {
  var v = 0;
  if (s.over === 'clear') v += 1e6;
  if (s.over === 'line') v -= 1e6;
  v += (s.merges - s0.merges) * 60 + (s.score - s0.score) * 0.3;
  if (goal) {
    var g0 = s0.goalValue(), g1 = s.goalValue();
    v += (g1 - g0) * (goal.k === 'score' ? 1 : 500);
  }
  var top = 1e9, md = 0, big = 0;
  for (var i = 0; i < s.balls.length; i++) {
    var a = s.balls[i]; if (a.c === 9) continue;
    big += a.n * a.n * (goal && goal.k === 'color' && a.c === goal.c ? 4 : 2);
    if (goal && goal.k === 'pocket') { // ポケットのお題：入れる大きさの玉を ポケットの そばへ
      var pd = 1e9; for (var p = 0; p < s.pockets.length; p++) pd = Math.min(pd, Math.abs(a.x - s.pockets[p].x));
      if (a.n >= goal.s) v += Math.max(0, 150 - pd) * 4; else if (a.n >= 2) v += Math.max(0, 80 - pd) * a.n * 0.2;
    }
  }
  for (i = 0; i < s.balls.length; i++) { a = s.balls[i]; if (s.t - a.born < 0.8) continue; top = Math.min(top, a.y - a.r); md = Math.max(md, a.danger); }
  v += big;
  v -= Math.max(0, s.line + 70 - top) * 4 + md * 400;
  return v;
}
var CANDS = [];
/* 候補：位置9 ×（真下へ弱く・真下へ強く・左ななめ・右ななめ）＝36 */
for (var xi = 0; xi < 9; xi++) [[0, 0.12], [0, 0.55], [-0.6, 0.55], [0.6, 0.55]].forEach(function (q) { CANDS.push([S.WL + 22 + (S.WR - S.WL - 44) * xi / 8, q[0], q[1]]); });
/* ポケットのお題は ななめに弱く も入れる（位置9×向き3×強さ2＝54）。そっと ころがして 入れる手が ないと クリアできない */
var CANDS_P = [];
for (xi = 0; xi < 9; xi++) [-0.6, 0, 0.6].forEach(function (an) { [0.12, 0.55].forEach(function (pw) { CANDS_P.push([S.WL + 22 + (S.WR - S.WL - 44) * xi / 8, an, pw]); }); });
function greedy(s) {
  var best = -1e18, goal = s.rules.goal, CA = goal && goal.k === 'pocket' ? CANDS_P : CANDS, bc = CA[0];
  for (var i = 0; i < CA.length; i++) {
    var cd = CA[i], c = clone(s);
    c.cool = 0; if (!c.shoot(cd[0], cd[1], cd[2])) continue;
    for (var k = 0; k < 168; k++) { c.step(1 / 120); if (c.over || (k > 70 && !c.moving && c.allAsleep())) break; }
    var v = evalState(c, s, goal);
    if (v > best) { best = v; bc = cd; }
  }
  return bc;
}
function play(rules, seed, kind, maxShots) {
  var s = new S.Sim({ seed: seed, rules: rules }), r = S.rng(seed ^ 0x5bd1e995), next = 0.4;
  maxShots = maxShots || 400;
  while (!s.over && s.shots < maxShots) {
    if (s.t >= next && s.canShoot()) {
      var c = kind === 'greedy' ? greedy(s) : [S.WL + 15 + r() * (S.WR - S.WL - 30), (r() * 2 - 1) * 1.0, r()];
      if (kind === 'greedy' && NOISE) c = [c[0] + (r() * 2 - 1) * 8 * NOISE, c[1] + (r() * 2 - 1) * 0.06 * NOISE, c[2] + (r() * 2 - 1) * 0.06 * NOISE];
      s.shoot(c[0], c[1], c[2]);
      next = s.t + PACE;
    }
    s.step(DT);
    if (s.t > 3000) break;
  }
  var t0 = s.t; while (!s.over && s.t - t0 < 10) s.step(DT);
  return { over: s.over || 'time', t: s.t, left: s.rules.limit ? s.left() : 0, balls: s.balls.length, shots: s.shots, score: s.score, merges: s.merges, maxSize: s.maxSize, bursts: s.bursts, pocket: s.pocketN };
}
module.exports = { play: play, greedy: greedy };

if (require.main === module) {
  var what = process.argv[2] || 'all', N = +(process.argv[3] || 6), from = +(process.argv[4] || 1), to = +(process.argv[5] || ST.COUNT);
  var kinds = (process.env.KINDS || 'greedy,random').split(',');
  if (what === 'endless' || what === 'all') {
    kinds.forEach(function (kind) {
      var res = [];
      for (var i = 0; i < N; i++) res.push(play(null, 1000 + i * 7919, kind, 400));
      var avg = function (f) { return res.reduce(function (a, b) { return a + b[f]; }, 0) / res.length; };
      console.log('endless ' + kind + ': shots ' + avg('shots').toFixed(1) + ', score ' + avg('score').toFixed(0) + ', merges ' + avg('merges').toFixed(0) +
        ', bursts ' + avg('bursts').toFixed(1) + ', pocket ' + avg('pocket').toFixed(1) + ', time ' + avg('t').toFixed(0) + 's  [' + res.map(function (x) { return x.shots + '/' + x.score + '/' + x.over; }).join(' ') + ']');
    });
  }
  if (what === 'stages' || what === 'all') {
    var noLimit = process.env.LIMIT === '0', bands = {};
    ST.list.forEach(function (st, i) {
      if (i + 1 < from || i + 1 > to) return;
      var out = {}, reasons = {}, need = [], stars = [0, 0, 0, 0];
      kinds.forEach(function (kind) {
        out[kind] = 0;
        for (var j = 0; j < N; j++) {
          var ru = ST.rules(i); if (noLimit) ru.limit = 0;
          var r = play(ru, 9001 + j * 15485863 + i * 7 + (+process.env.SEEDOFF || 0), kind, noLimit ? 80 : 400);
          if (r.over === 'clear') { out[kind]++; need.push(r.shots); if (kind === 'greedy') stars[ST.starsOf(i + 1, r.left)]++; }
          if (kind === 'greedy') reasons[r.over] = (reasons[r.over] || 0) + 1;
        }
      });
      var b = Math.floor(i / 10); bands[b] = bands[b] || { g: 0, n: 0 }; bands[b].g += out.greedy || 0; bands[b].n += N;
      need.sort(function (a, b) { return a - b; });
      if (process.env.JSON === '1') { console.log(JSON.stringify({ n: i + 1, goal: ST.goalText(st.goal), limit: st.limit, N: N, greedy: out.greedy, random: out.random, reasons: reasons, stars: stars.slice(1), need: need })); return; }
      console.log(('  ' + (i + 1)).slice(-2) + ' ' + ST.goalText(st.goal) + ' / ' + st.limit + '発  ' + kinds.map(function (k) { return k + ' ' + out[k] + '/' + N; }).join('  ') + '  ' + JSON.stringify(reasons) + ' ★' + stars.slice(1).join('/') + (noLimit ? '  need ' + need.join(',') : ''));
    });
    Object.keys(bands).forEach(function (b) { console.log('band ' + (b * 10 + 1) + '-' + (b * 10 + 10) + ': greedy ' + Math.round(100 * bands[b].g / bands[b].n) + '%'); });
  }
}
