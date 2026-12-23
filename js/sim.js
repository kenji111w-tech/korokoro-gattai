/* ころころ合体：物理（円・坂・ピン・合体）とルール・盤の描画。DOM にはさわらない
   自前の決まった物理（1/240秒きざみ・同じたね＋同じ操作なら同じ結果）。ゆれないように ブレーキと「眠り」を強めに。 */
(function () {
  'use strict';
  var B = window.KoroBalls;
  var W = 360, H = 650, WL = 14, WR = 346, RAIL_Y = 62, CEIL = 34, FLOOR = 606;
  var G = 520, R0 = 15, REXP = 0.42, MAXN = 8, STONE_N = 2, STONE_M = 3;
  var VMIN = 90, VMAX = 560, ANG_MAX = 1.25, SHOT_COOL = 0.5;
  var ITER = 4, SLOP = 0.08, E_BALL = 0.08, E_WALL = 0.25, E_PEG = 0.35, E_BUMP = 0.85, MU = 0.35, MERGE_GAP = 1.0;
  var DAMP_FREE = 0.22, DAMP_TOUCH = 2.2, DAMP_SLOW = 7, SLOW_V = 60, SLEEP_V = 12, SLEEP_T = 0.25, WAKE_V = 35, WAKE_R = 110;
  var CHAIN_WIN = 1.2, DANGER_T = 1.5, DANGER_AGE = 1.0, DANGER_V = 15;

  /* エンドレス（＝今日の1回）のルール。ステージは stages.js が上書きする */
  var ENDLESS = {
    colors: null, line: 420, layout: 'rows2', pockets: [{ x: 180, w: 64, d: 30, min: 4 }], pre: null,
    stone: true, limit: 0, goal: null
  };
  function colorsFor(shots) { return shots >= 35 ? 5 : shots >= 12 ? 4 : 3; }
  function stoneEvery(shots) { return Math.max(4, 10 - Math.floor(shots / 12)); }
  function radius(n) { return R0 * Math.pow(n, REXP); }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mix(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; if (b) for (k in b) o[k] = b[k]; return o; }

  /* ---------- 盤の形 ---------- */
  /* 板：ななめの板は すべりにくさ 小さめ（玉は ころがって 下りる。止まって ひっかからない） */
  function seg(x1, y1, x2, y2) { var sl = x1 !== x2 && y1 !== y2; return { x1: x1, y1: y1, x2: x2, y2: y2, mu: sl ? 0.08 : x1 === x2 ? 0.2 : MU }; }
  function peg(x, y, bump) { return { x: x, y: y, r: bump ? 13 : 6, bump: !!bump }; }
  function layout(kind, line, ru) {
    var pegs = [], segs = [], fills = [], i, top = 150, bot = line - 40;
    /* かべとピンの すき間は 80 以上（大きい玉や いしが はさまって 止まらないように） */
    function row(y, off, step) { for (var x = WL + off; x <= WR - 80; x += step) if (x >= WL + 80) pegs.push(peg(x, y)); }
    var rows = kind === 'rows3' ? 3 : kind === 'rows2' ? 2 : kind === 'rows1' ? 1 : 0;
    for (i = 0; i < rows; i++) {
      var y = rows === 1 ? (top + bot) / 2 : top + (bot - top) * i / (rows - 1);
      row(y, i % 2 ? 46 : 86, 80);
    }
    if (kind === 'diamond') {
      var cy = (top + bot) / 2;
      [[180, cy - 70], [130, cy], [230, cy], [180, cy + 70], [90, cy - 70], [270, cy - 70], [90, cy + 70], [270, cy + 70]].forEach(function (p) { pegs.push(peg(p[0], p[1])); });
    }
    if (kind === 'bumpers') {
      pegs.push(peg(110, top + 40, true)); pegs.push(peg(250, top + 40, true));
      pegs.push(peg(180, bot - 20, true));
      row((top + bot) / 2 + 12, 46, 80); // バンパーとの すき間 68 以上（大きさ7が はさまらない）
    }
    if (kind === 'funnel') {
      var fy = Math.min(bot, 300);
      segs.push(seg(WL, fy - 90, 128, fy)); segs.push(seg(WR, fy - 90, 232, fy));
      pegs.push(peg(180, fy - 110));
    }
    if (kind === 'zigzag') {
      segs.push(seg(WL, top, 150, top + 50)); segs.push(seg(WR, top + 80, 210, top + 130));
      if (bot - top > 150) segs.push(seg(WL, top + 165, 120, top + 205));
    }
    if (kind === 'split') {
      row((top + bot) / 2, 86, 80);
      segs.push(seg(180, FLOOR, 180, FLOOR - 70));
    }
    /* ---- ここから 31〜100 で ふえた形（すき間は 玉の はば 68 以上。板の 上の はしは かべか ピンで ふさぐ） ---- */
    var mid = (top + bot) / 2;
    if (kind === 'vee') [[100, top], [260, top], [140, top + 70], [220, top + 70], [180, top + 140]].forEach(function (p) { pegs.push(peg(p[0], p[1])); });
    if (kind === 'ring') {
      for (i = 0; i < 6; i++) pegs.push(peg(180 + 88 * Math.cos(Math.PI / 3 * i + Math.PI / 6), mid + 88 * Math.sin(Math.PI / 3 * i + Math.PI / 6)));
      pegs.push(peg(180, mid, true));
    }
    if (kind === 'stairs') [[95, top], [170, top + 50], [245, top + 100], [265, top], [95, top + 120]].forEach(function (p) { pegs.push(peg(p[0], p[1])); });
    if (kind === 'roof') { // 山がたの やね：左右に ふり分ける
      segs.push(seg(180, top + 30, 104, top + 80)); segs.push(seg(180, top + 30, 256, top + 80)); pegs.push(peg(180, top + 28));
    }
    if (kind === 'slideL' || kind === 'slideR') { // 長い すべり台：玉は 反対がわへ
      if (kind === 'slideL') segs.push(seg(WL, top + 20, 250, top + 110)); else segs.push(seg(WR, top + 20, 110, top + 110));
    }
    if (kind === 'gate') { // たがいちがいの 板
      segs.push(seg(WL, top + 10, 150, top + 60)); segs.push(seg(WR, top + 110, 232, top + 160));
    }
    if (kind === 'jar') { // つぼ：たまり場が せまい
      var jy = line - 60;
      segs.push(seg(WL, jy, 66, jy + 44)); segs.push(seg(66, jy + 44, 66, FLOOR)); segs.push(seg(WR, jy, 294, jy + 44)); segs.push(seg(294, jy + 44, 294, FLOOR));
      fills.push([WL, jy, 66, jy + 44, 66, FLOOR, WL, FLOOR]); fills.push([WR, jy, 294, jy + 44, 294, FLOOR, WR, FLOOR]);
      pegs.push(peg(180, top + 40));
    }
    if (kind === 'rooms') { // 2つの へや
      segs.push(seg(180, FLOOR, 180, line + 34)); pegs.push(peg(180, line + 30));
      pegs.push(peg(100, mid)); pegs.push(peg(260, mid));
    }
    if (kind === 'cols') { // 3つの たて穴
      segs.push(seg(125, FLOOR, 125, line + 50)); pegs.push(peg(125, line + 46));
      segs.push(seg(235, FLOOR, 235, line + 50)); pegs.push(peg(235, line + 46));
      pegs.push(peg(180, mid));
    }
    if (ru) {
      (ru.pegs || []).forEach(function (p) { pegs.push(peg(p[0], p[1], p[2])); });
      (ru.segs || []).forEach(function (q) { segs.push(seg(q[0], q[1], q[2], q[3])); });
      /* うごくピン：[x, y, 横のふれ, たてのふれ, 1往復の秒, バンパーか, はじめの位置(0〜1)] */
      (ru.mv || []).forEach(function (m) { var q = peg(m[0], m[1], m[5]); q.mv = true; q.x0 = m[0]; q.y0 = m[1]; q.ax = m[2] || 0; q.ay = m[3] || 0; q.T = m[4] || 4; q.ph = m[6] || 0; q.vx = q.vy = 0; pegs.push(q); });
    }
    return { pegs: pegs, segs: segs, fills: fills };
  }
  /* 床：ポケットがあるときは ポケットに向かって 下り坂（SLOPE_H だけ高い所から）。玉が ポケットに 集まる */
  var SLOPE_H = 28;
  /* 床の形（ステージだけ）：floor＝[[x, 高さ], …]（左から右へ。高さは 床から 上へ）。ポケットの所は 平らに くりぬく。
     うごくポケットが あるときは 平らな床 */
  function floorPts(pockets, floor) {
    var ps = (pockets || []).slice().sort(function (a, b) { return a.x - b.x; });
    var moving = ps.some(function (p) { return p.ax; });
    if (floor || moving) {
      var items = [];
      (floor || [[WL, 0], [WR, 0]]).forEach(function (q, k) {
        if (ps.some(function (p) { return q[0] >= p.x - p.w / 2 - 0.01 && q[0] <= p.x + p.w / 2 + 0.01; })) return;
        items.push({ x: q[0], k: k, pts: [[q[0], FLOOR - q[1]]] });
      });
      ps.forEach(function (p, k) { items.push({ x: p.x - p.w / 2, k: 1000 + k, pts: [[p.x - p.w / 2, FLOOR, 'L', p], [p.x + p.w / 2, FLOOR]] }); });
      items.sort(function (a, b) { return a.x - b.x || a.k - b.k; });
      var out = [];
      items.forEach(function (it) { it.pts.forEach(function (q) { out.push(q); }); });
      return out;
    }
    if (!ps.length) return [[WL, FLOOR], [WR, FLOOR]];
    var pts = [[WL, FLOOR - SLOPE_H]];
    ps.forEach(function (p, i) {
      var a = p.x - p.w / 2, b = p.x + p.w / 2;
      if (i) { var pb = ps[i - 1].x + ps[i - 1].w / 2; pts.push([(pb + a) / 2, FLOOR - SLOPE_H]); }
      pts.push([a, FLOOR, 'L', p]); pts.push([b, FLOOR]);
    });
    pts.push([WR, FLOOR - SLOPE_H]);
    return pts;
  }
  function floorAt(pts, x) {
    for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i], t = (x - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; }
    return FLOOR;
  }
  function floorSegs(pockets, floor) {
    var segs = [seg(WL, CEIL, WL, FLOOR), seg(WR, CEIL, WR, FLOOR), seg(WL, CEIL, WR, CEIL)], pts = floorPts(pockets, floor);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      if (a[2] === 'L') { // ポケット
        var p = a[3], l = seg(a[0], FLOOR, b[0], FLOOR); l.lid = p.min; segs.push(l); // あみの ふた：小さい玉は 上を ころがる
        segs.push(seg(a[0], FLOOR, a[0], FLOOR + p.d)); segs.push(seg(a[0], FLOOR + p.d, b[0], FLOOR + p.d)); segs.push(seg(b[0], FLOOR + p.d, b[0], FLOOR));
      } else { var fs = seg(a[0], a[1], b[0], b[1]); if (floor && a[1] !== b[1] && a[0] !== b[0]) fs.mu = 0.02; /* 山や谷の床は よく すべる（とちゅうで 止まらない） */ segs.push(fs); }
    }
    return segs;
  }

  /* ---------- Sim ---------- */
  function Sim(opts) {
    opts = opts || {};
    this.seed = (opts.seed >>> 0) || 1;
    this.rand = rng(this.seed);
    this.ev = opts.events || {};
    this.demo = !!opts.demo;
    this.rules = mix(ENDLESS, opts.rules);
    var L = layout(this.rules.layout, this.rules.line, this.rules);
    this.pegs = L.pegs; this.lsegs = L.segs; this.fills = L.fills;
    this.pockets = (this.rules.pockets || []).map(function (p) { var q = mix(p, {}); if (q.ax) q.x0 = q.x; return q; });
    this.segs = floorSegs(this.pockets, this.rules.floor).concat(L.segs);
    this.line = this.rules.line;
    this.wind = this.rules.wind || 0;
    this.moving = this.pegs.some(function (p) { return p.mv; }) || this.pockets.some(function (p) { return p.ax; });
    this.bag = [];
    this.balls = []; this.fx = []; this.popups = [];
    this.nextId = 1; this.t = 0; this.shots = 0; this.lastShotT = -99; this.cool = 0;
    this.score = 0; this.chain = 0; this.maxChain = 0; this.lastScoreT = -99;
    this.merges = 0; this.colorMerges = [0, 0, 0, 0, 0]; this.maxSize = 1; this.pocketed = {}; this.pocketN = 0; this.bursts = 0;
    this.over = null; this.quiet = 0; this.warnLine = 0;
    this.stoneWait = 0; this.stoneTimer = -1;
    this.aim = { x: W / 2, ang: 0, pow: 0.35, on: false };
    this.queue = [this.pick(), this.pick()];
    var self = this;
    var fp = floorPts(this.pockets, this.rules.floor);
    if (this.moving) this.move();
    (this.rules.pre || []).forEach(function (p) {
      var r = radius(p[0] === 9 ? STONE_N : p[1]), b = self.add(p[0], p[1], p[2], Math.min(p[3], floorAt(fp, p[2]) - r - 0.5)); b.born = -9; b.sleep = false;
    });
  }
  Sim.prototype.ncolors = function () { return this.rules.colors || colorsFor(this.shots); };
  /* ステージ（rules.bag）：色は「ふくろ」から（各色2個ずつ入れて まぜる）。色の かたよりが 小さい。エンドレス・今日の1回は これまでどおり */
  Sim.prototype.pick = function () {
    if (!this.rules.bag) return Math.floor(this.rand() * this.ncolors());
    if (!this.bag.length) {
      var n = this.ncolors(), i, j, t;
      for (i = 0; i < n * 2; i++) this.bag.push(i % n);
      for (i = this.bag.length - 1; i > 0; i--) { j = Math.floor(this.rand() * (i + 1)); t = this.bag[i]; this.bag[i] = this.bag[j]; this.bag[j] = t; }
    }
    return this.bag.pop();
  };
  /* うごくピン・うごくポケット：時間だけで 位置が決まる（同じたね＋同じ操作なら 同じ結果） */
  Sim.prototype.move = function () {
    var t = this.t, i, j, p, b, w, moved = false;
    for (i = 0; i < this.pegs.length; i++) {
      p = this.pegs[i]; if (!p.mv) continue;
      w = 2 * Math.PI / p.T; var a = w * t + 2 * Math.PI * p.ph, sn = Math.sin(a), cs = Math.cos(a);
      p.x = p.x0 + p.ax * sn; p.y = p.y0 + p.ay * sn; p.vx = p.ax * w * cs; p.vy = p.ay * w * cs;
      for (j = 0; j < this.balls.length; j++) { // ねむっている玉に 当たったら 起こす
        b = this.balls[j]; if (!b.sleep) continue;
        var dx = b.x - p.x, dy = b.y - p.y, rr = b.r + p.r + 1;
        if (dx * dx + dy * dy < rr * rr) { b.sleep = false; b.still = 0; }
      }
    }
    for (i = 0; i < this.pockets.length; i++) {
      p = this.pockets[i]; if (!p.ax) continue;
      p.x = p.x0 + p.ax * Math.sin(2 * Math.PI * (t / p.T + (p.ph || 0))); moved = true;
      for (j = 0; j < this.balls.length; j++) { // ポケットが 下に来たら 起こす（入れる玉だけ）
        b = this.balls[j]; if (!b.sleep || (b.c !== 9 && b.n < p.min)) continue;
        if (Math.abs(b.x - p.x) < p.w / 2 + 2 && b.y + b.r > FLOOR - 3) { b.sleep = false; b.still = 0; }
      }
    }
    if (moved) this.segs = floorSegs(this.pockets, this.rules.floor).concat(this.lsegs);
  };
  Sim.prototype.current = function () { return this.queue[0]; };
  Sim.prototype.next = function () { return this.queue[1]; };
  Sim.prototype.left = function () { return this.rules.limit ? Math.max(0, this.rules.limit - this.shots) : Infinity; };
  Sim.prototype.canShoot = function () { return !this.over && this.cool <= 0 && (!this.rules.limit || this.shots < this.rules.limit); };

  Sim.prototype.add = function (c, n, x, y) {
    n = n || 1;
    var stone = c === 9, b = {
      id: this.nextId++, c: c, n: stone ? STONE_N : n, m: stone ? STONE_M : n, r: radius(stone ? STONE_N : n), tr: radius(stone ? STONE_N : n),
      x: x, y: y, vx: 0, vy: 0, a: 0, born: this.t, sleep: false, still: 0, danger: 0, k: 0, ct: 0, cp: 0, cf: 0, peg: null, gone: false
    };
    this.balls.push(b);
    return b;
  };

  /* 打つ：x＝レールの位置、ang＝真下からの角度（右が＋）、pow＝0〜1 */
  function launchV(ang, pow) {
    ang = Math.max(-ANG_MAX, Math.min(ANG_MAX, ang)); pow = Math.max(0, Math.min(1, pow));
    var v = VMIN + (VMAX - VMIN) * pow;
    return { vx: Math.sin(ang) * v, vy: Math.cos(ang) * v };
  }
  function clampX(x, r) { return Math.max(WL + r + 1, Math.min(WR - r - 1, x)); }
  Sim.prototype.shoot = function (x, ang, pow) {
    if (!this.canShoot()) return null;
    var c = this.queue.shift();
    this.shots++;
    this.queue.push(this.pick());
    var b = this.add(c, 1, clampX(x, R0), RAIL_Y), v = launchV(ang, pow);
    b.vx = v.vx; b.vy = v.vy; b.shot = true;
    this.cool = SHOT_COOL; this.lastShotT = this.t; this.quiet = 0;
    if ((this.rules.stone || this.rules.stoneK) && !this.demo) {
      this.stoneWait++;
      if (this.stoneWait >= (this.rules.stoneK || stoneEvery(this.shots))) { this.stoneWait = 0; this.stoneTimer = 0.7; }
    }
    if (this.ev.shoot) this.ev.shoot(pow);
    return b;
  };

  /* ---------- ぶつかり ---------- */
  function hitStatic(b, nx, ny, pen, e, out, mu) {
    b.x += nx * pen; b.y += ny * pen;
    var vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      var tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty;
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      var f = Math.min(Math.abs(vt), (mu == null ? MU : mu) * (1 + e) * -vn) * (vt > 0 ? 1 : -1);
      b.vx -= f * tx; b.vy -= f * ty;
      if (out) out.v = -vn;
    }
  }
  /* 動かないもの（かべ・ピン）とのぶつかり。予測の点線でも同じものを使う */
  function collideStatic(sim, b, info) {
    var i, s, hit = 0;
    for (i = 0; i < sim.segs.length; i++) {
      s = sim.segs[i];
      if (s.lid && b.n >= s.lid) continue;
      var dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy;
      var t = L2 ? ((b.x - s.x1) * dx + (b.y - s.y1) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var px = s.x1 + dx * t, py = s.y1 + dy * t, ex = b.x - px, ey = b.y - py, d2 = ex * ex + ey * ey;
      if (d2 < b.r * b.r) {
        var d = Math.sqrt(d2) || 1e-6;
        hitStatic(b, ex / d, ey / d, b.r - d, E_WALL, null, s.mu);
        b.cf++; hit++;
      }
    }
    for (i = 0; i < sim.pegs.length; i++) {
      var p = sim.pegs[i], qx = b.x - p.x, qy = b.y - p.y, rr = b.r + p.r, q2 = qx * qx + qy * qy;
      if (q2 < rr * rr) {
        var q = Math.sqrt(q2) || 1e-6, o = { v: 0 };
        if (p.mv) { b.vx -= p.vx; b.vy -= p.vy; }
        hitStatic(b, qx / q, qy / q, rr - q, p.bump ? E_BUMP : E_PEG, o, 0); // ピンは つるつる（てっぺんで止まらない）
        if (p.mv) { b.vx += p.vx; b.vy += p.vy; }
        if (p.bump) { // バンパー：はじく
          var sp = Math.hypot(b.vx, b.vy); if (sp < 240) { var k = 240 / (sp || 1); b.vx = (sp ? b.vx * k : qx / q * 240); b.vy = (sp ? b.vy * k : qy / q * 240); }
          if (info && o.v > 30) info.bump = p;
        }
        b.cp++; b.peg = p; hit++;
      }
    }
    return hit;
  }

  Sim.prototype.wake = function (x, y, R) {
    for (var i = 0; i < this.balls.length; i++) {
      var b = this.balls[i]; if (!b.sleep) continue;
      if (Math.abs(b.x - x) < R && Math.abs(b.y - y) < R) { b.sleep = false; b.still = 0; }
    }
  };

  Sim.prototype.addScore = function (pts, x, y, label) {
    if (this.t - this.lastScoreT <= CHAIN_WIN) this.chain++; else this.chain = 1;
    this.lastScoreT = this.t;
    this.maxChain = Math.max(this.maxChain, this.chain);
    var p = pts * this.chain;
    this.score += p;
    this.popups.push({ x: x, y: y, t: 0, s: (label ? label + ' ' : '') + '+' + p });
    return p;
  };

  Sim.prototype.merge = function (a, b) {
    var keep = a.m > b.m || (a.m === b.m && a.id < b.id) ? a : b, other = keep === a ? b : a;
    var M = a.m + b.m;
    keep.x = (a.x * a.m + b.x * b.m) / M; keep.y = (a.y * a.m + b.y * b.m) / M;
    keep.vx = (a.vx * a.m + b.vx * b.m) / M; keep.vy = (a.vy * a.m + b.vy * b.m) / M;
    keep.n = a.n + b.n; keep.m = M; keep.tr = radius(Math.min(keep.n, MAXN)); keep.r = Math.max(a.r, b.r);
    keep.k = 1; keep.sleep = false; keep.still = 0; keep.born = Math.min(keep.born, this.t - DANGER_AGE * 0.5);
    other.gone = true;
    this.merges++; this.colorMerges[keep.c]++;
    this.maxSize = Math.max(this.maxSize, Math.min(keep.n, MAXN));
    var pts = this.addScore(10 * Math.min(keep.n, MAXN), keep.x, keep.y - keep.tr);
    this.fx.push({ k: 'ring', x: keep.x, y: keep.y, r: keep.tr, c: keep.c, t: 0 });
    this.wake(keep.x, keep.y, WAKE_R);
    if (this.ev.merge) this.ev.merge(keep.n, this.chain, pts);
    if (keep.n >= MAXN) keep.burst = 0.22;
  };
  Sim.prototype.burst = function (b) {
    b.gone = true; this.bursts++;
    var stones = 0;
    for (var i = 0; i < this.balls.length; i++) {
      var o = this.balls[i]; if (o.gone || o.c !== 9) continue;
      if (Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r + 22) { o.gone = true; stones++; this.fx.push({ k: 'dust', x: o.x, y: o.y, r: o.r, c: 9, t: 0 }); }
    }
    this.addScore(200 + 30 * stones, b.x, b.y - b.r, 'まんまる！');
    this.fx.push({ k: 'burst', x: b.x, y: b.y, r: b.r, c: b.c, t: 0 });
    this.wake(b.x, b.y, WAKE_R + 40);
    if (this.ev.burst) this.ev.burst(stones);
  };
  Sim.prototype.inPocket = function (b) {
    for (var i = 0; i < this.pockets.length; i++) {
      var p = this.pockets[i];
      var hw = p.w / 2, rest = b.r > hw ? b.r - Math.sqrt(b.r * b.r - hw * hw) : b.r; // 大きい玉は ふちに のった深さで
      if (Math.abs(b.x - p.x) < hw && b.y + b.r > FLOOR + Math.min(p.d * 0.5, rest - 1)) return p;
    }
    return null;
  };

  Sim.prototype.step = function (dt) {
    if (this.over && this.over !== 'clear' && this.overT > 1.2) return;
    this.t += dt; this.cool -= dt;
    if (this.over) this.overT += dt;
    var bs = this.balls, i, j, a, b, n = bs.length;
    if (this.moving) this.move();
    // じゃまの いし
    if (this.stoneTimer > 0) {
      this.stoneTimer -= dt;
      if (this.stoneTimer <= 0) {
        this.stoneTimer = -1;
        var st = this.add(9, 2, WL + 30 + this.rand() * (WR - WL - 60), RAIL_Y);
        st.vy = 60; if (this.ev.stone) this.ev.stone();
      }
    }
    // 動かす
    for (i = 0; i < n; i++) {
      b = bs[i];
      if (b.k > 0) b.k = Math.max(0, b.k - dt * 5);
      if (b.r !== b.tr) { b.r += (b.tr - b.r) * Math.min(1, dt * 28); if (Math.abs(b.r - b.tr) < 0.05) b.r = b.tr; }
      if (b.sleep) { b.ct = b.cp = b.cf = 0; continue; }
      b.vy += G * dt;
      if (this.wind && b.y < this.line) b.vx += this.wind * dt; // かぜ：赤い線より 上だけ
      var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy), touch = b.ct + b.cf > 0; // ピンだけに ふれているときは ブレーキを弱く（すぐ ころげ落ちる）
      var k = touch ? DAMP_TOUCH + (sp < SLOW_V ? DAMP_SLOW * (1 - sp / SLOW_V) : 0) : DAMP_FREE;
      var f = Math.max(0, 1 - k * dt);
      b.vx *= f; b.vy *= f;
      // ピンの てっぺんで止まらないように 少し横へ
      if (b.cp && !b.ct && !b.cf && b.peg && sp < 25) { var dx = b.x - b.peg.x; b.vx += (Math.abs(dx) < 0.5 ? (b.id % 2 ? 1 : -1) : dx > 0 ? 1 : -1) * 200 * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.a += b.vx * dt / b.r;
      b.ct = b.cp = b.cf = 0; b.peg = null;
    }
    // 合体（同じ色が ふれたら）
    for (i = 0; i < n; i++) {
      a = bs[i]; if (a.gone || a.c === 9 || a.burst != null) continue;
      for (j = i + 1; j < n; j++) {
        b = bs[j]; if (b.gone || b.c !== a.c || b.burst != null) continue;
        var mx = b.x - a.x, my = b.y - a.y, rr = a.r + b.r + MERGE_GAP;
        if (mx * mx + my * my < rr * rr) { this.merge(a, b); if (a.gone) break; }
      }
    }
    // ぶつかり（何回かくり返す）
    for (var it = 0; it < ITER; it++) {
      for (i = 0; i < n; i++) {
        a = bs[i]; if (a.gone) continue;
        for (j = i + 1; j < n; j++) {
          b = bs[j]; if (b.gone) continue;
          var x = b.x - a.x, y = b.y - a.y, R = a.r + b.r;
          if (x > R || x < -R || y > R || y < -R) continue;
          var d2 = x * x + y * y; if (d2 >= R * R) continue;
          var d = Math.sqrt(d2) || 1e-6, nx = x / d, ny = y / d, pen = R - d;
          a.ct++; b.ct++;
          var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (a.sleep && b.sleep) { if (pen > 1.5) { a.sleep = b.sleep = false; } else continue; }
          if (a.sleep && (rv < -WAKE_V || pen > 1.5)) { a.sleep = false; a.still = 0; }
          if (b.sleep && (rv < -WAKE_V || pen > 1.5)) { b.sleep = false; b.still = 0; }
          var wa = a.sleep ? 0 : 1 / a.m, wb = b.sleep ? 0 : 1 / b.m, ws = wa + wb;
          if (!ws) continue;
          var c = Math.max(0, pen - SLOP) * 0.8 / ws;
          a.x -= nx * c * wa; a.y -= ny * c * wa; b.x += nx * c * wb; b.y += ny * c * wb;
          if (rv < 0) {
            var jn = -(1 + E_BALL) * rv / ws;
            a.vx -= nx * jn * wa; a.vy -= ny * jn * wa; b.vx += nx * jn * wb; b.vy += ny * jn * wb;
            var tx = -ny, ty = nx, vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
            var jt = Math.min(Math.abs(vt) / ws, MU * jn) * (vt > 0 ? 1 : -1);
            a.vx += tx * jt * wa; a.vy += ty * jt * wa; b.vx -= tx * jt * wb; b.vy -= ty * jt * wb;
          }
        }
      }
      for (i = 0; i < n; i++) {
        b = bs[i]; if (b.gone || b.sleep) continue;
        var info = it === 0 ? {} : null;
        collideStatic(this, b, info);
        if (info && info.bump && this.ev.bump) this.ev.bump();
      }
    }
    for (i = 0; i < n; i++) { b = bs[i]; if (it && !b.gone) { b.ct = Math.ceil(b.ct / ITER); b.cp = Math.ceil(b.cp / ITER); b.cf = Math.ceil(b.cf / ITER); } }
    // ねむり・ポケット・まんまる・あふれ
    var danger = 0, busy = false;
    for (i = 0; i < n; i++) {
      b = bs[i]; if (b.gone) continue;
      if (b.burst != null) { b.burst -= dt; if (b.burst <= 0) { this.burst(b); continue; } }
      var s2 = b.vx * b.vx + b.vy * b.vy, spd = Math.sqrt(s2);
      if (!b.sleep) {
        if ((b.ct || b.cf) && spd < SLEEP_V) { b.still += dt; if (b.still >= SLEEP_T) { b.sleep = true; b.vx = b.vy = 0; } }
        else b.still = 0;
        if (spd > 12) busy = true;
      }
      var p = this.inPocket(b);
      if (p && (b.c === 9 || b.n >= p.min) && !b.sink) {
        b.gone = true;
        this.pocketN++; this.pocketed[b.n] = (this.pocketed[b.n] || 0) + 1;
        this.addScore(b.c === 9 ? 20 : 30 * Math.min(b.n, MAXN), p.x, FLOOR - 20, 'ポケット');
        this.fx.push({ k: 'sink', x: b.x, y: b.y, r: b.r, c: b.c, n: b.n, t: 0, py: FLOOR + p.d });
        this.wake(p.x, FLOOR, WAKE_R);
        if (this.ev.pocket) this.ev.pocket(b.n, b.c === 9);
        continue;
      }
      if (this.t - b.born > DANGER_AGE && spd < DANGER_V && b.y - b.r < this.line && (b.sleep || b.ct || b.cf)) b.danger += dt;
      else b.danger = Math.max(0, b.danger - dt * 2);
      danger = Math.max(danger, b.danger);
    }
    for (i = n - 1; i >= 0; i--) if (bs[i].gone) bs.splice(i, 1);
    this.warnLine = danger;
    for (i = this.fx.length - 1; i >= 0; i--) { this.fx[i].t += dt; if (this.fx[i].t > 0.6) this.fx.splice(i, 1); }
    for (i = this.popups.length - 1; i >= 0; i--) { this.popups[i].t += dt; if (this.popups[i].t > 1.1) this.popups.splice(i, 1); }
    if (this.demo || this.over) return;
    // おわり
    if (danger >= DANGER_T) return this.end('line');
    var g = this.rules.goal;
    if (g && this.goalValue() >= g.n) return this.end('clear');
    this.quiet = busy || this.stoneTimer > 0 ? 0 : this.quiet + dt;
    if (this.rules.limit && this.shots >= this.rules.limit && this.t - this.lastShotT > 1 && (this.quiet > 0.6 || this.t - this.lastShotT > 8)) return this.end('shots');
  };
  Sim.prototype.end = function (why) { this.over = why; this.overT = 0; if (this.ev.over) this.ev.over(why); };

  Sim.prototype.goalValue = function () {
    var g = this.rules.goal; if (!g) return 0;
    if (g.k === 'size') return this.maxSize >= g.s ? 1 : 0;
    if (g.k === 'color') return this.colorMerges[g.c];
    if (g.k === 'merges') return this.merges;
    if (g.k === 'pocket') { var v = 0; for (var k in this.pocketed) if (+k >= g.s) v += this.pocketed[k]; return v; }
    if (g.k === 'burst') return this.bursts;
    return this.score;
  };
  Sim.prototype.allAsleep = function () {
    for (var i = 0; i < this.balls.length; i++) if (!this.balls[i].sleep) return false;
    return this.stoneTimer < 0;
  };
  Sim.prototype.maxDanger = function () { return this.warnLine; };

  /* ガイドの点線：今の玉を 動かないもの だけと ぶつけて 0.7秒ぶん（本物と同じ計算） */
  Sim.prototype.predict = function (x, ang, pow, T) {
    var v = launchV(ang, pow), b = { x: clampX(x, R0), y: RAIL_Y, vx: v.vx, vy: v.vy, r: R0, n: 1, ct: 0, cp: 0, cf: 0 }, pts = [], dt = 1 / 240;
    T = T || 0.7;
    for (var i = 0; i < T * 240; i++) {
      b.vy += G * dt;
      if (this.wind && b.y < this.line) b.vx += this.wind * dt;
      var touch = b.cf > 0, sp = Math.hypot(b.vx, b.vy);
      var k = touch ? DAMP_TOUCH + (sp < SLOW_V ? DAMP_SLOW * (1 - sp / SLOW_V) : 0) : DAMP_FREE, f = Math.max(0, 1 - k * dt);
      b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
      b.cp = b.cf = 0;
      for (var it = 0; it < ITER; it++) collideStatic(this, b, null);
      b.cp = Math.ceil(b.cp / ITER); b.cf = Math.ceil(b.cf / ITER);
      if (i % 8 === 7) pts.push(b.x, b.y);
    }
    return pts;
  };

  /* ---------- 描画 ---------- */
  var INK = B.INK;
  /* 顔（見た目だけ。設定書 v1）：合体した すぐ＝うれしい（大きさ5〜＝わくわく）・赤い線の 上で あふれそう＝こまった・
     ふだん＝ふつう（3.8 秒ごとに まばたき）。おしまい（たまった）＝びっくり */
  function ballMood(b, i, t, over) {
    if (over && over !== 'clear') return 'surprised';
    if (b.k > 0.5) b.joyT = t;                       // 合体の しるし（絵の ための メモ。物理は 見ない）
    if (b.joyT != null && t - b.joyT < 0.9) return b.n >= 5 ? 'excited' : 'happy';
    if (over === 'clear') return 'happy';
    if (b.danger > 0.05) return 'worried';
    return ((t + i * 0.91) % 3.8) < 0.14 ? 'blink' : 'normal';
  }
  Sim.prototype.render = function (g, o) {
    o = o || {};
    var t = this.t, TH = B.theme(o.theme);   // o.theme：章（0〜9。ステージの とき）。見た目だけ
    if (o.bg !== false) {
      // 坂の盤（上が明るい）・章ごとの 色と もよう（balls.js）
      B.board(g, o.theme, W, H, this.line);
      // たまり場
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(WL, this.line, WR - WL, FLOOR - this.line);
      // かぜの しるし（流れる やじるし）
      if (this.wind) {
        var wd = this.wind > 0 ? 1 : -1, wk = Math.min(1, Math.abs(this.wind) / 200);
        g.strokeStyle = 'rgba(46,134,193,' + (0.28 + 0.3 * wk) + ')'; g.lineWidth = 3; g.lineCap = 'round';
        for (var wy = 108; wy < this.line - 14; wy += 58) {
          for (var wi = 0; wi < 3; wi++) {
            var wx = WL + 30 + ((wi * 110 + wy * 0.7 + wd * (o.still ? 0 : t) * 40) % 300 + 300) % 300, wl = 16 + 14 * wk;
            g.beginPath(); g.moveTo(wx - wd * wl, wy); g.lineTo(wx, wy); g.moveTo(wx - wd * 7, wy - 6); g.lineTo(wx, wy); g.lineTo(wx - wd * 7, wy + 6); g.stroke();
          }
        }
      }
    }
    // ふさがった所（つぼの外）・山や段の床の 下
    g.fillStyle = TH.fill;
    (this.fills || []).forEach(function (q) { g.beginPath(); g.moveTo(q[0], q[1]); for (var k = 2; k < q.length; k += 2) g.lineTo(q[k], q[k + 1]); g.closePath(); g.fill(); });
    if (this.rules.floor) {
      var fq = floorPts(this.pockets, this.rules.floor);
      g.beginPath(); g.moveTo(WL, FLOOR);
      fq.forEach(function (q) { g.lineTo(q[0], q[1]); });
      g.lineTo(WR, FLOOR); g.closePath(); g.fill();
    }
    // うごくピン・うごくポケットの 通り道
    g.strokeStyle = 'rgba(42,42,58,.22)'; g.lineWidth = 3; g.lineCap = 'round'; g.setLineDash([2, 7]);
    this.pegs.forEach(function (p) { if (p.mv) { g.beginPath(); g.moveTo(p.x0 - p.ax, p.y0 - p.ay); g.lineTo(p.x0 + p.ax, p.y0 + p.ay); g.stroke(); } });
    this.pockets.forEach(function (p) { if (p.ax) { g.beginPath(); g.moveTo(p.x0 - p.ax - p.w / 2, FLOOR + p.d + 6); g.lineTo(p.x0 + p.ax + p.w / 2, FLOOR + p.d + 6); g.stroke(); } });
    g.setLineDash([]);
    // ポケット
    var self = this;
    this.pockets.forEach(function (p) {
      g.fillStyle = '#3B3350'; g.fillRect(p.x - p.w / 2, FLOOR, p.w, p.d);
      g.fillStyle = '#F5C21B'; g.font = '900 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(p.min + '〜', p.x, FLOOR + p.d / 2 + 2);
      // あみの ふた（大きさ min より小さい玉は 上を通る）
      g.strokeStyle = 'rgba(42,42,58,.55)'; g.lineWidth = 2; g.beginPath();
      for (var gx = p.x - p.w / 2 + 6; gx < p.x + p.w / 2; gx += 8) { g.moveTo(gx, FLOOR - 2); g.lineTo(gx - 4, FLOOR + 3); }
      g.stroke();
    });
    // 赤い線
    var hot = this.warnLine > 0.2;
    g.strokeStyle = hot && Math.floor(t * 6) % 2 ? '#FF3B2A' : '#F0604F'; g.lineWidth = hot ? 4 : 3; g.setLineDash([12, 8]);
    g.beginPath(); g.moveTo(WL, this.line); g.lineTo(WR, this.line); g.stroke(); g.setLineDash([]);
    // かべ・床
    g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
    this.segs.forEach(function (s) { if ((s.y1 === CEIL && s.y2 === CEIL) || s.lid) return; g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke(); });
    // ピン・バンパー
    this.pegs.forEach(function (p) {
      g.fillStyle = p.bump ? '#FF8FB1' : '#FFFBF2'; g.strokeStyle = INK; g.lineWidth = p.bump ? 3 : 2.5;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); g.stroke();
      if (p.bump) { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(p.x - p.r * 0.38, p.y - p.r * 0.4, p.r * 0.3, p.r * 0.17, -0.63, 0, Math.PI * 2); g.fill(); }
    });
    // レール
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); if (g.roundRect) g.roundRect(WL + 2, RAIL_Y - 8, WR - WL - 4, 16, 8); else g.rect(WL + 2, RAIL_Y - 8, WR - WL - 4, 16); g.fill(); g.stroke();
    // ガイド
    if (o.guide && o.held != null) {
      var pts = this.predict(this.aim.x, this.aim.ang, this.aim.pow);
      g.fillStyle = 'rgba(42,42,58,.45)';
      for (var i = 0; i < pts.length; i += 2) { g.beginPath(); g.arc(pts[i], pts[i + 1], 3 - i / pts.length * 1.6, 0, Math.PI * 2); g.fill(); }
    }
    // 玉
    for (i = 0; i < this.balls.length; i++) {
      var b = this.balls[i];
      if (b.danger > 0.05) { // あふれそうな輪
        g.strokeStyle = '#FF3B2A'; g.lineWidth = 3; g.beginPath();
        g.arc(b.x, b.y, b.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, b.danger / DANGER_T)); g.stroke();
      }
      B.draw(g, b.c, b.x, b.y, b.r, b.a, b.c === 9 ? 0 : Math.min(b.n, MAXN), b.k, ballMood(b, i, t, this.over));
    }
    // 打ち出し口の玉
    if (o.held != null) {
      var hx = clampX(this.aim.x, R0);
      g.globalAlpha = this.cool > 0 ? 0.4 : 1;
      B.draw(g, o.held, hx, RAIL_Y, R0, 0, 0, 0, o.guide ? 'focused' : ((t + 0.5) % 3.8) < 0.14 ? 'blink' : 'normal');
      g.globalAlpha = 1;
      if (o.guide) { // 強さのメーター
        g.fillStyle = 'rgba(42,42,58,.18)'; g.fillRect(hx - 22, RAIL_Y - 30, 44, 6);
        g.fillStyle = '#F0604F'; g.fillRect(hx - 22, RAIL_Y - 30, 44 * this.aim.pow, 6);
      }
    }
    // 効果
    this.fx.forEach(function (f) {
      var p = f.t / 0.6, C = B.col(f.c);
      if (f.k === 'ring') { g.strokeStyle = C.hi; g.lineWidth = 4 * (1 - p); g.beginPath(); g.arc(f.x, f.y, f.r + 4 + p * 26, 0, Math.PI * 2); g.stroke(); }
      else if (f.k === 'burst' || f.k === 'dust') {
        for (var q = 0; q < 10; q++) {
          var an = q / 10 * Math.PI * 2, d = f.r * (0.5 + p * 1.6);
          g.fillStyle = f.k === 'dust' ? '#8E98A3' : q % 2 ? C.hi : '#FFE27A';
          g.globalAlpha = 1 - p; g.beginPath(); g.arc(f.x + Math.cos(an) * d, f.y + Math.sin(an) * d, (f.k === 'dust' ? 4 : 7) * (1 - p * 0.5), 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      } else if (f.k === 'sink') {
        g.save(); g.beginPath(); g.rect(0, 0, W, f.py); g.clip(); g.globalAlpha = 1 - p;
        B.draw(g, f.c, f.x, f.y + p * 40, f.r * (1 - p * 0.5), 0, f.c === 9 ? 0 : f.n, 0, 'happy'); g.restore(); g.globalAlpha = 1;
      }
    });
    this.popups.forEach(function (p) {
      var a = 1 - Math.max(0, p.t - 0.6) / 0.5;
      g.globalAlpha = Math.max(0, a); g.fillStyle = '#E0471F'; g.strokeStyle = '#fff'; g.lineWidth = 4;
      g.font = '900 17px "Hiragino Sans","Noto Sans JP",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var py = p.y - p.t * 30; g.strokeText(p.s, Math.max(50, Math.min(W - 50, p.x)), py); g.fillText(p.s, Math.max(50, Math.min(W - 50, p.x)), py);
      g.globalAlpha = 1;
    });
  };

  window.KoroSim = {
    Sim: Sim, rng: rng, hashStr: hashStr, mix: mix, radius: radius, layout: layout, launchV: launchV, floorPts: floorPts,
    ENDLESS: ENDLESS, floorAt: function (pockets, x) { return floorAt(floorPts(pockets), x); }, colorsFor: colorsFor, stoneEvery: stoneEvery,
    W: W, H: H, WL: WL, WR: WR, RAIL_Y: RAIL_Y, FLOOR: FLOOR, R0: R0, MAXN: MAXN, DANGER_T: DANGER_T, ANG_MAX: ANG_MAX, SHOT_COOL: SHOT_COOL
  };
})();
