/* ころころ合体：ころ玉の絵（オリジナルの図形だけ）。DOM にはさわらない
   設定書 v1（KYUPPO WORKS）：ころ玉は キュッポ系（とがった耳・白い顔・共通リグの 目と口・ピンクの ほっぺ）。
   輪郭 こげ茶 #5A3E2B・左上の ツヤ（白 50%・-36°）。黒（#000）は 使わない。
   盤の 絵も ここ（章ごとの 色と 小さな もよう）。形・当たり・物理は sim.js の まま */
(function () {
  'use strict';
  var INK = '#5A3E2B', FACE = '#FFFBF2', CHEEK = '#F7A9B5';
  // 0:あか 1:あお 2:きいろ 3:みどり 4:むらさき 9:いし
  var COLORS = [
    { name: 'あか', fill: '#F0604F', hi: '#FF9B8C', dark: '#B8392C' },
    { name: 'あお', fill: '#3E8EDE', hi: '#8CC2F5', dark: '#2464A8' },
    { name: 'きいろ', fill: '#F5C21B', hi: '#FFE27A', dark: '#B88F0C' },
    { name: 'みどり', fill: '#43B86A', hi: '#8EE0A8', dark: '#2B8049' },
    { name: 'むらさき', fill: '#9A6AD8', hi: '#C9A8F2', dark: '#6A43A3' }
  ];
  var STONE = { name: 'いし', fill: '#8E98A3', hi: '#B9C1CA', dark: '#5E6873' };
  function col(c) { return c === 9 ? STONE : COLORS[c]; }

  var RIG = window.KyuppoRig, P2 = {};
  function rigFace(g, mood, k, extra) {
    var X = RIG && (RIG.X[mood] || RIG.X.normal); if (!X) return false;
    var list = [['M-3,12L3,12L0,15Z', '#FF8AA0']].concat(X.eyes, X.mouth, extra ? (X.extra || []) : []);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (var i = 0; i < list.length; i++) {
      var it = list[i], p = P2[it[0]] || (P2[it[0]] = new Path2D(it[0]));
      if (it[1]) { g.fillStyle = it[1]; g.fill(p); }
      if (it[2]) { g.strokeStyle = it[2]; g.lineWidth = Math.max(it[3] || 3, 1.1 / k); g.stroke(p); }
    }
    return true;
  }

  /* ころ玉：x,y 中心・r 半径・a 回転・n 大きさ（2以上で数字）・k 合体直後のぷるん（0〜1）
     mood：顔（リグの 表情の 名前。normal・blink・focused・happy・excited・worried・surprised …） */
  function draw(g, c, x, y, r, a, n, k, mood) {
    var C = col(c), s = 1 + (k || 0) * 0.12;
    g.save(); g.translate(x, y); g.scale(s, s);
    var lw = Math.max(1.6, r * 0.1);
    if (c === 9) { // いし：ごつごつ（顔なし・ツヤは ほかと 同じ 向き）
      g.fillStyle = C.fill; g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round';
      g.beginPath();
      for (var i = 0; i < 9; i++) { var t = a + i / 9 * Math.PI * 2, rr = r * (i % 2 ? 0.93 : 1); g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); }
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = C.dark; g.lineWidth = lw * 0.7; g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); g.lineTo(Math.cos(a + 0.6) * r * 0.65, Math.sin(a + 0.6) * r * 0.65);
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-r * 0.4, -r * 0.42, r * 0.2, r * 0.11, -0.63, 0, Math.PI * 2); g.fill();
      g.restore(); return;
    }
    g.rotate(a);
    var up = mood === 'excited' || mood === 'surprised' ? r * 0.08 : 0;
    // 耳（とがった 三角・内側は 明るい色）
    g.fillStyle = C.fill; g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round';
    [-1, 1].forEach(function (sd) {
      g.beginPath();
      g.moveTo(sd * r * 0.4, -r * 0.84); g.lineTo(sd * r * 0.8, -r * 1.2 - up); g.lineTo(sd * r * 0.88, -r * 0.48);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C.hi; g.beginPath(); g.moveTo(sd * r * 0.5, -r * 0.8); g.lineTo(sd * r * 0.76, -r * 1.06 - up); g.lineTo(sd * r * 0.8, -r * 0.6); g.closePath(); g.fill();
      g.fillStyle = C.fill;
    });
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
    // 下の 影（ぽってり）
    g.save(); g.beginPath(); g.arc(0, 0, r - lw / 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = C.dark; g.globalAlpha = 0.25; g.beginPath(); g.arc(0, r * 0.3, r, 0.15 * Math.PI, 0.85 * Math.PI); g.fill(); g.globalAlpha = 1;
    // 白い 顔（大きめ）
    g.fillStyle = FACE; g.beginPath(); g.ellipse(0, r * 0.2, r * 0.7, r * 0.56, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    // ほっぺ
    g.fillStyle = CHEEK; g.globalAlpha = mood === 'worried' || mood === 'surprised' ? 0.55 : 0.9;
    g.beginPath(); g.ellipse(-r * 0.47, r * 0.36, r * 0.13, r * 0.08, 0, 0, Math.PI * 2); g.ellipse(r * 0.47, r * 0.36, r * 0.13, r * 0.08, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    // 目・はな・口（リグ。目は x=±20 → ±0.3r）
    var fk = r * 0.015;
    g.save(); g.translate(0, r * 0.12); g.scale(fk, fk);
    var ok = rigFace(g, mood || 'normal', fk, r >= 26);
    g.restore();
    if (!ok) {
      g.fillStyle = '#3A2630'; var e = Math.max(1.4, r * 0.11);
      g.beginPath(); g.arc(-r * 0.3, r * 0.1, e, 0, Math.PI * 2); g.arc(r * 0.3, r * 0.1, e, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // つや（回らない・左上）
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * 0.46, -r * 0.46, r * 0.2, r * 0.11, -0.63, 0, Math.PI * 2); g.fill();
    if (n > 1) { // 大きさのバッジ
      var br = Math.max(7, r * 0.34);
      g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.6;
      g.beginPath(); g.arc(r * 0.64, r * 0.64, br, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#3A2630'; g.font = '900 ' + Math.round(br * 1.35) + 'px "DIN Alternate","Bahnschrift",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), r * 0.64, r * 0.66);
    }
    g.restore();
  }

  /* ---------- 盤の 絵（章ごと） ----------
     top/bot：坂の 色・chev：坂の しるし・fill：ふさがった所／床の 下・motif：うすい もよう（上の ほう だけ） */
  var THEMES = [
    { name: 'おぼえる', top: '#FFF6DE', bot: '#F4E2B8', chev: 'rgba(184,143,12,.13)', fill: '#E3C98F', motif: 'sun' },
    { name: 'いしと せまい盤', top: '#F5F1EA', bot: '#DFD6C6', chev: 'rgba(110,100,90,.14)', fill: '#CBBDA6', motif: 'pebbles' },
    { name: 'しあげ', top: '#FFF0E8', bot: '#F7D5C4', chev: 'rgba(200,90,60,.12)', fill: '#E9BBA2', motif: 'hearts' },
    { name: 'おき玉と 新しい ならび', top: '#EEF9F1', bot: '#CDEBD7', chev: 'rgba(43,128,73,.13)', fill: '#A9D8B7', motif: 'dots' },
    { name: '山と谷の床', top: '#E9F5FF', bot: '#D6EDC8', chev: 'rgba(43,128,73,.13)', fill: '#A3CC89', motif: 'hills' },
    { name: 'うごくピン', top: '#F3EEFF', bot: '#DED2F6', chev: 'rgba(106,67,163,.13)', fill: '#C1ABE7', motif: 'stars' },
    { name: 'うごくポケット', top: '#E9F6FF', bot: '#C8E4F7', chev: 'rgba(36,100,168,.13)', fill: '#98C8E7', motif: 'bubbles' },
    { name: 'かぜ', top: '#F0F8FF', bot: '#D8EAF8', chev: 'rgba(36,100,168,.1)', fill: '#B1CCE3', motif: 'clouds' },
    { name: 'つぼと へや', top: '#FFF2E2', bot: '#F1D4B1', chev: 'rgba(160,90,30,.13)', fill: '#DAAA79', motif: 'tiles' },
    { name: 'ぜんぶ まぜ', top: '#FFF5D9', bot: '#FBE1A8', chev: 'rgba(184,143,12,.15)', fill: '#EAC06C', motif: 'confetti' }
  ];
  function theme(i) { return THEMES[i] || THEMES[0]; }
  function star(g, x, y, r) { g.beginPath(); for (var i = 0; i < 10; i++) { var t = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); } g.closePath(); g.fill(); }
  function cloud(g, x, y, k) { g.beginPath(); g.arc(x, y, 14 * k, 0, 7); g.arc(x + 17 * k, y - 7 * k, 17 * k, 0, 7); g.arc(x + 36 * k, y, 13 * k, 0, 7); g.rect(x, y, 36 * k, 13 * k); g.fill(); }
  function heart(g, x, y, r) { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.4, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.2, x, y + r * 0.9); g.fill(); }
  // 盤の 背景（W×H・line＝赤い線の 高さ）。動かない（静かな もよう）
  function board(g, ti, W, H, line) {
    var T = theme(ti);
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, T.top); gr.addColorStop(1, T.bot);
    g.fillStyle = gr; g.fillRect(0, 0, W, H + 40);
    // もよう（白っぽく うすく）
    g.save(); g.fillStyle = 'rgba(255,255,255,.55)'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3;
    var m = T.motif, i;
    if (m === 'sun') { g.globalAlpha = 0.8; g.beginPath(); g.arc(W - 60, 120, 34, 0, 7); g.fill(); for (i = 0; i < 8; i++) { var an = i * Math.PI / 4; g.beginPath(); g.moveTo(W - 60 + Math.cos(an) * 44, 120 + Math.sin(an) * 44); g.lineTo(W - 60 + Math.cos(an) * 56, 120 + Math.sin(an) * 56); g.stroke(); } }
    else if (m === 'pebbles') { for (i = 0; i < 12; i++) { g.beginPath(); g.ellipse(30 + (i * 97) % (W - 50), 100 + (i * 61) % (line - 140), 9 + i % 3 * 3, 6 + i % 2 * 2, i, 0, 7); g.fill(); } }
    else if (m === 'hearts') { for (i = 0; i < 9; i++) heart(g, 36 + (i * 113) % (W - 60), 110 + (i * 71) % (line - 150), 8 + (i % 3) * 3); }
    else if (m === 'dots') { for (var yy = 100; yy < line - 20; yy += 36) for (var xx = 30 + (yy / 36 % 2) * 18; xx < W - 20; xx += 36) { g.beginPath(); g.arc(xx, yy, 3.2, 0, 7); g.fill(); } }
    else if (m === 'hills') { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(0, line - 10); g.quadraticCurveTo(80, line - 120, 170, line - 30); g.quadraticCurveTo(250, line - 150, W, line - 20); g.lineTo(W, line); g.lineTo(0, line); g.fill(); cloud(g, 60, 120, 1); }
    else if (m === 'stars') { for (i = 0; i < 11; i++) star(g, 30 + (i * 89) % (W - 50), 100 + (i * 53) % (line - 140), 6 + (i % 3) * 3); }
    else if (m === 'bubbles') { for (i = 0; i < 12; i++) { var br = 6 + (i % 4) * 4; g.beginPath(); g.arc(30 + (i * 79) % (W - 50), 100 + (i * 67) % (line - 140), br, 0, 7); g.stroke(); } }
    else if (m === 'clouds') { cloud(g, 40, 110, 1.1); cloud(g, 220, 170, 0.9); cloud(g, 110, 280, 0.8); }
    else if (m === 'tiles') { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; for (var ty = 90; ty < line; ty += 40) { g.beginPath(); g.moveTo(0, ty); g.lineTo(W, ty); g.stroke(); for (var tx = (ty / 40 % 2) * 30; tx < W; tx += 60) { g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx, ty + 40); g.stroke(); } } }
    else if (m === 'confetti') { var cs = ['rgba(240,96,79,.35)', 'rgba(62,142,222,.35)', 'rgba(67,184,106,.35)', 'rgba(154,106,216,.35)', 'rgba(245,194,27,.5)']; for (i = 0; i < 18; i++) { g.fillStyle = cs[i % 5]; g.save(); g.translate(26 + (i * 73) % (W - 40), 96 + (i * 47) % (line - 130)); g.rotate(i); g.fillRect(-5, -2.5, 10, 5); g.restore(); } }
    g.restore();
    // 坂の しま（下向きの 印）
    g.strokeStyle = T.chev; g.lineWidth = 2;
    for (var cy = 90; cy < line - 10; cy += 44) {
      for (var cx = 40; cx < W; cx += 70) { g.beginPath(); g.moveTo(cx - 7, cy); g.lineTo(cx, cy + 6); g.lineTo(cx + 7, cy); g.stroke(); }
    }
    return T;
  }
  window.KoroBalls = { COLORS: COLORS, STONE: STONE, INK: INK, col: col, draw: draw, THEMES: THEMES, theme: theme, board: board };
})();
