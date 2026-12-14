/* ころころ合体：ころ玉の絵（オリジナルの図形だけ）。DOM にはさわらない */
(function () {
  'use strict';
  var INK = '#2A2A3A';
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

  /* ころ玉：x,y 中心・r 半径・a 回転・n 大きさ（2以上で数字）・k 合体直後のぷるん（0〜1） */
  function draw(g, c, x, y, r, a, n, k) {
    var C = col(c), s = 1 + (k || 0) * 0.12;
    g.save(); g.translate(x, y); g.scale(s, s);
    var lw = Math.max(1.6, r * 0.11);
    if (c === 9) { // いし：ごつごつ
      g.fillStyle = C.fill; g.strokeStyle = INK; g.lineWidth = lw;
      g.beginPath();
      for (var i = 0; i < 9; i++) { var t = a + i / 9 * Math.PI * 2, rr = r * (i % 2 ? 0.93 : 1); g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); }
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = C.dark; g.lineWidth = lw * 0.7; g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); g.lineTo(Math.cos(a + 0.6) * r * 0.65, Math.sin(a + 0.6) * r * 0.65);
      g.stroke(); g.restore(); return;
    }
    g.rotate(a);
    // 耳（キュッポ風の三角）
    g.fillStyle = C.fill; g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round';
    [-1, 1].forEach(function (sd) {
      g.beginPath();
      g.moveTo(sd * r * 0.42, -r * 0.82); g.lineTo(sd * r * 0.78, -r * 1.18); g.lineTo(sd * r * 0.86, -r * 0.5);
      g.closePath(); g.fill(); g.stroke();
    });
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
    // おなか（明るい丸）
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(0, r * 0.22, r * 0.62, r * 0.5, 0, 0, Math.PI * 2); g.fill();
    // 目・口
    g.fillStyle = INK;
    var e = Math.max(1.4, r * 0.11);
    g.beginPath(); g.arc(-r * 0.3, -r * 0.12, e, 0, Math.PI * 2); g.arc(r * 0.3, -r * 0.12, e, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK; g.lineWidth = Math.max(1.2, r * 0.07); g.beginPath();
    g.arc(-r * 0.08, r * 0.08, r * 0.09, 0.2, Math.PI - 0.2); g.moveTo(r * 0.17, r * 0.08 + 0.01); g.arc(r * 0.08, r * 0.08, r * 0.09, 0.2, Math.PI - 0.2); g.stroke();
    g.restore();
    // つや（回らない）
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * 0.42, -r * 0.45, r * 0.18, r * 0.11, -0.7, 0, Math.PI * 2); g.fill();
    if (n > 1) { // 大きさのバッジ
      var br = Math.max(7, r * 0.34);
      g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.6;
      g.beginPath(); g.arc(r * 0.6, r * 0.6, br, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = INK; g.font = '900 ' + Math.round(br * 1.35) + 'px "DIN Alternate","Bahnschrift",sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), r * 0.6, r * 0.62);
    }
    g.restore();
  }
  window.KoroBalls = { COLORS: COLORS, STONE: STONE, INK: INK, col: col, draw: draw };
})();
