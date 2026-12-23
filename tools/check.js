/* ころころ合体：ステージと しかけの 点検（node tools/check.js）。ブラウザなし・数秒。NG があれば 終了コード 1
   - 盤の すき間（ピン・板・かべ。動くものは 1往復ぶん）：玉が はさまらない 68 以上
   - ふくろの色・動くピン・動くポケット・かぜ・床の形・つぼ・同じたねなら同じ結果・先読みの写しが 本体を こわさない */
'use strict';
global.window = global;
var path = require('path'), root = path.join(__dirname, '..');
require(path.join(root, 'js/balls.js')); require(path.join(root, 'js/sim.js')); require(path.join(root, 'js/stages.js'));
var S = window.KoroSim, ST = window.KoroStages, fails = 0, DT = 1 / 240;
function ok(c, msg, info) { console.log((c ? '  ok  ' : '  NG  ') + msg + (c || info == null ? '' : '  ' + JSON.stringify(info))); if (!c) fails++; }
function run(sim, sec) { for (var i = 0; i < sec * 240; i++) sim.step(DT); return sim; }
function mk(ru, seed) { return new S.Sim({ seed: seed || 3, rules: S.mix({ colors: 3, layout: 'none', line: 430, pockets: [], limit: 99, stone: false, goal: { k: 'merges', n: 99 }, bag: true }, ru) }); }

function dPS(px, py, s) { var dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = dx * dx + dy * dy, t = L ? ((px - s.x1) * dx + (py - s.y1) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - s.x1 - dx * t, py - s.y1 - dy * t); }
function dSS(a, b) { return Math.min(dPS(a.x1, a.y1, b), dPS(a.x2, a.y2, b), dPS(b.x1, b.y1, a), dPS(b.x2, b.y2, a)); }
function gaps(sim) {
  var worst = 1e9, why = '', a, b, d, k;
  var walls = sim.segs.filter(function (s) { return sim.lsegs.indexOf(s) < 0 && !s.lid && s.x1 === s.x2 && s.y1 < S.FLOOR; }); // 左右の かべ
  for (k = 0; k < 240; k++) {
    sim.t = k * 0.05; if (sim.moving) sim.move();
    var P = sim.pegs, G = walls.concat(sim.lsegs);
    for (a = 0; a < P.length; a++) {
      for (b = a + 1; b < P.length; b++) { d = Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y) - P[a].r - P[b].r; if (d < worst) { worst = d; why = 'ピン' + a + '-ピン' + b; } }
      for (b = 0; b < G.length; b++) { d = dPS(P[a].x, P[a].y, G[b]) - P[a].r; if (d < 4) continue; /* 板の はしを ふさぐ ピン */ if (d < worst) { worst = d; why = 'ピン' + a + '-板' + b; } }
    }
    if (!k) for (a = 0; a < sim.lsegs.length; a++) for (b = 0; b < G.length; b++) {
      if (G[b] === sim.lsegs[a]) continue; d = dSS(sim.lsegs[a], G[b]); if (d < 0.5) continue; /* つながっている */
      if (sim.rules.layout === 'jar' && G[b].x1 === G[b].x2 && Math.abs(sim.lsegs[a].x1 - G[b].x1) < 60 && sim.lsegs[a].x1 === sim.lsegs[a].x2) continue; /* つぼの外（ふさがっている） */
      if (d < worst) { worst = d; why = '板' + a + '-板' + b; }
    }
    if (!sim.moving) break;
  }
  return { d: worst, why: why };
}

console.log('[盤の すき間：100ステージ]');
var bad = [], lowLine = [];
for (var i = 0; i < ST.COUNT; i++) {
  var sim = new S.Sim({ seed: 1, rules: ST.rules(i) }), g = gaps(sim);
  if (g.d < 67.9) bad.push([i + 1, ST.list[i].ru.layout, +g.d.toFixed(1), g.why]);
  sim.pegs.forEach(function (p) { if (p.mv && Math.max(p.y0 + Math.abs(p.ay), p.y0) + p.r > sim.line - 30) lowLine.push(i + 1); });
  sim.pockets.forEach(function (p) { if (p.ax && (p.x0 - p.ax - p.w / 2 < S.WL - 0.01 || p.x0 + p.ax + p.w / 2 > S.WR + 0.01)) lowLine.push('pocket' + (i + 1)); });
}
ok(!bad.length, 'ピン・板・かべの すき間は 68 以上（大きさ7の玉が はさまらない）', bad);
ok(!lowLine.length, '動くピンは 赤い線より 30 以上 上・動くポケットは 盤の中', lowLine);
ok(ST.COUNT === 100 && ST.CHAPTERS.length === 10, 'ステージ 100・章 10');
var kinds = {}; ST.list.forEach(function (s) { kinds[s.ru.layout + '|' + (s.ru.floor ? 'f' + s.ru.floor.length + s.ru.floor[0][1] : '') + (s.ru.mv ? 'm' + s.ru.mv.length : '') + (s.ru.wind ? 'w' : '') + ((s.ru.pockets || []).some(function (p) { return p.ax; }) ? 'p' : '')] = 1; });
ok(Object.keys(kinds).length >= 40, '盤の形（ならび×床×しかけ）が 40 しゅるい以上', Object.keys(kinds).length);

console.log('[ふくろの色]');
var s1 = mk({ colors: 4 }), cnt = [0, 0, 0, 0], seq = s1.queue.slice();
for (i = 0; i < 46; i++) seq.push(s1.pick());
seq.slice(0, 48).forEach(function (c) { cnt[c]++; });
ok(cnt.join() === '12,12,12,12', 'ステージ：48個のうち 各色 12個ずつ（ふくろ＝各色2個）', cnt);
var e1 = new S.Sim({ seed: 3 }), e2 = new S.Sim({ seed: 3 });
ok(e1.bag.length === 0 && e1.queue.join() === e2.queue.join() && !e1.rules.bag, 'エンドレスは ふくろを 使わない（これまでどおり）');
var rr = S.rng(3), q0 = [Math.floor(rr() * 3), Math.floor(rr() * 3)];
ok(e1.queue.join() === q0.join(), 'エンドレスの色は たね から そのまま（今日の1回の 並びは 変わらない）', [e1.queue, q0]);

console.log('[動くピン]');
var m = mk({ mv: [[180, 250, 90, 0, 4]] }), xs = [];
for (i = 0; i < 4 * 240; i++) { m.step(DT); xs.push(m.pegs[0].x); }
ok(Math.abs(Math.min.apply(null, xs) - 90) < 0.5 && Math.abs(Math.max.apply(null, xs) - 270) < 0.5, '4秒で 90〜270 を 1往復', [Math.min.apply(null, xs), Math.max.apply(null, xs)]);
var ma = mk({ mv: [[180, 250, 90, 0, 4]] }), mb = mk({});
ma.cool = 0; ma.shoot(250, 0, 0.3); mb.cool = 0; mb.shoot(250, 0, 0.3); run(ma, 3); run(mb, 3);
ok(Math.abs(ma.balls[0].x - mb.balls[0].x) > 5, '動くピンに 当たると 玉の行き先が 変わる', [ma.balls[0].x, mb.balls[0].x]);
var mw = mk({ mv: [[180, 250, 90, 0, 4]] }); var sl = mw.add(0, 1, 268, 250); sl.sleep = true; mw.step(DT); run(mw, 1.2);
ok(!sl.sleep || sl.y > 300, 'ねむっている玉も 動くピンが 来たら 起きる', [sl.sleep, sl.y]);

console.log('[動くポケット]');
var pk = { x: 180, w: 66, d: 30, min: 4, ax: 100, T: 6, ph: 0 };
var mp = mk({ pockets: [pk] }), big = mp.add(0, 4, 100, S.FLOOR - S.radius(4) - 0.5), small = mp.add(1, 1, 300, S.FLOOR - 16);
run(mp, 0.5); ok(big.sleep && !big.gone, 'ポケットが 来るまでは 床で ねむる', [big.sleep, big.gone]);
run(mp, 5.5);
ok(big.gone && mp.pocketN === 1 && mp.pocketed[4] === 1, 'ポケットが 下に来ると 大きい玉は すいこまれる', [big.gone, mp.pocketN]);
ok(!small.gone && Math.abs(small.y - (S.FLOOR - 15)) < 2, '小さい玉は あみの上（床の高さ）に のこる', [small.gone, small.y]);
var px = []; var mp2 = mk({ pockets: [pk] }); for (i = 0; i < 6 * 240; i++) { mp2.step(DT); px.push(mp2.pockets[0].x); }
ok(Math.abs(Math.min.apply(null, px) - 80) < 0.5 && Math.abs(Math.max.apply(null, px) - 280) < 0.5 && pk.x === 180, 'ポケットは 80〜280 を 往復（もとの きまりは 書きかえない）', [Math.min.apply(null, px), Math.max.apply(null, px), pk.x]);

console.log('[かぜ]');
var w0 = mk({}), w1 = mk({ wind: 120 }), w2 = mk({ wind: -120 });
[w0, w1, w2].forEach(function (s) { s.cool = 0; s.shoot(180, 0, 0.1); run(s, 0.9); });
ok(w1.balls[0].x > w0.balls[0].x + 25 && w2.balls[0].x < w0.balls[0].x - 25, 'かぜで 右／左へ 流される', [w0.balls[0].x, w1.balls[0].x, w2.balls[0].x]);
var w3 = mk({ wind: 120 }), pts = w3.predict(180, 0, 0.1); w3.cool = 0; var wb = w3.shoot(180, 0, 0.1); run(w3, 0.7);
ok(Math.abs(pts[pts.length - 2] - wb.x) < 1 && Math.abs(pts[pts.length - 1] - wb.y) < 1, 'ガイドの点線は かぜも 入れて 本物と同じ', [pts.slice(-2), wb.x, wb.y]);
var w4 = mk({ wind: 160 }), rest = w4.add(0, 1, 180, S.FLOOR - 15.5); run(w4, 3);
ok(Math.abs(rest.x - 180) < 1, 'かぜは 赤い線より上だけ（床の玉は 動かない）', rest.x);

console.log('[床の形・つぼ・へや]');
var L = ST.list, fl = function (n) { return L[n - 1].ru.floor; };
var v = mk({ floor: fl(41) }), vb = v.add(0, 1, 60, 500); run(v, 8);
ok(Math.abs(vb.x - 180) < 30 && vb.y > S.FLOOR - 25, '谷の床：玉は まん中へ', [vb.x, vb.y]);
var h = mk({ floor: fl(42) }), hb = h.add(0, 1, 150, 500); run(h, 8);
ok(hb.x < 40, '山の床：玉は はしへ', [hb.x, hb.y]);
var stp = mk({ floor: fl(45) }), sb = stp.add(0, 1, 80, 500), sb2 = stp.add(1, 1, 300, 500); run(stp, 4);
var rp = mk({ floor: fl(47) }), rpb = rp.add(0, 1, 40, 400); run(rp, 10);
ok(rpb.x > 320, '坂の床：玉は 右の はしまで ころがる', [rpb.x, rpb.y]);
ok(Math.abs(sb.y - (S.FLOOR - 50 - 15)) < 2 && Math.abs(sb2.y - (S.FLOOR - 15)) < 2, 'だんの床：左は 50 高い', [sb.y, sb2.y]);
var hp = new S.Sim({ seed: 2, rules: ST.rules(42) }), hq = hp.add(0, 3, 300, 520); run(hp, 6);
ok(hq.gone && hp.pocketN === 1, '山の床の はしの ポケットに ころがって 入る（43）', [hq.gone, hq.x, hq.y]);
var jar = mk({ layout: 'jar' }), jb = jar.add(0, 1, 30, 200); run(jar, 5);
ok(jb.x > 66 && jb.x < 294 && jb.y > S.FLOOR - 20, 'つぼ：外に落とした玉も 中へ すべりこむ', [jb.x, jb.y]);
var rm = mk({ layout: 'rooms' }), ra = rm.add(0, 1, 100, 560), rb = rm.add(0, 1, 260, 560); run(rm, 3);
ok(!ra.gone && !rb.gone && rm.merges === 0, 'へや：しきりを はさんだ 同じ色は 合体しない', rm.merges);

console.log('[同じたね＋同じ操作＝同じ結果・先読みの写し]');
function sig(n, seed) { var bot = require('./bot.js'), r = bot.play(ST.rules(n - 1), seed, 'random', 400); return [r.over, r.shots, r.score, r.merges, r.t.toFixed(3)].join('/'); }
[53, 64, 78, 94, 100].forEach(function (n) { var a = sig(n, 77), b = sig(n, 77); ok(a === b, 'ステージ' + n + '：2回走らせて 同じ（' + a + '）', [a, b]); });
var bot = require('./bot.js'), o = new S.Sim({ seed: 9, rules: ST.rules(93) }); run(o, 1.3);
var before = JSON.stringify([o.pegs, o.pockets, o.bag, o.queue, o.balls]); bot.greedy(o);
ok(JSON.stringify([o.pegs, o.pockets, o.bag, o.queue, o.balls]) === before, 'greedy の 先読みは 本体の ピン・ポケット・ふくろを 変えない');

console.log(fails ? '\nNG ' + fails : '\nぜんぶ OK');
process.exit(fails ? 1 : 0);
