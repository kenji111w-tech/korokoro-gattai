/* ころころ合体：効果音（WebAudio で その場で作る。音のファイルなし）
   設定書 v1 の 4つの 家族（master 0.45）：①UI＝短い サイン 1〜2音（tap・peg）②よい＝上がる 2〜3音（merge・combo・pocket・burst）
   ③こまる＝低い 1音＋ノイズ（warn・over・stone）④大きな ほめ＝ファンファーレ 1〜2秒（best。鳴る 間 BGM は 小さく）
   合体の 音は 前と 同じ 考え（大きい玉ほど 低く・層が ふえる・れんさで 少し 上がる） */
(function () {
  'use strict';
  var ctx = null, master = null, muted = false;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // iOS：消音スイッチでも 鳴る
        ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.45; master.connect(ctx.destination);
      } catch (e) { ctx = null; return null; }
    }
    return ctx;
  }
  // iOS：電話・アラーム・ほかのアプリの音で止まったら（suspended / interrupted）、次のタップで戻す
  function unlock() {
    var c = ensure(); if (!c) return;
    if (c.state !== 'running' && !document.hidden) { try { c.resume(); } catch (e) {} }
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { window.addEventListener(ev, unlock, { capture: true, passive: true }); });

  function tone(freq, freq2, dur, type, vol, delay) {
    var c = ctx; if (!c || muted || c.state !== 'running') return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, hp, delay) {
    var c = ctx; if (!c || muted || c.state !== 'running') return;
    var t0 = c.currentTime + (delay || 0), n = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(); s.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hp || 1200; f.Q.value = 0.8;
    var g = c.createGain(); g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }

  window.KoroSound = {
    unlock: unlock,
    ctx: function () { return ensure(); },   // 音楽（kyu-music.js）も 同じ AudioContext を使う
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    state: function () { return ctx ? ctx.state : 'none'; },
    shoot: function (p) { p = p == null ? 0.5 : p; tone(380 + 260 * p, 760 + 300 * p, 0.09, 'triangle', 0.14); noise(0.05, 0.06, 2400); },
    peg: function () { tone(1250, 1100, 0.04, 'sine', 0.05); },
    bump: function () { tone(520, 980, 0.1, 'triangle', 0.1); },
    /* 合体：大きい玉ほど 低く・音の層が ふえる（れんさで 少しずつ 上がる） */
    merge: function (n, chain) {
      var k = Math.min(6, Math.max(0, n - 2)), base = 560 * Math.pow(0.85, k) * Math.pow(1.06, Math.min(5, (chain || 1) - 1));
      tone(base, base * 1.5, 0.12 + 0.02 * k, 'sine', 0.24);
      tone(base * 1.5, base * 2, 0.1, 'triangle', 0.1, 0.04);
      if (n >= 3) tone(base / 2, base / 2.6, 0.18 + 0.04 * k, 'sine', Math.min(0.24, 0.1 + 0.025 * k));
      if (n >= 5) noise(0.12, 0.08 + 0.02 * (k - 3), 320);
      if (n >= 6) tone(base * 4, base * 4.5, 0.14, 'triangle', 0.05, 0.08);
    },
    /* 3れんさ以上（まとめて合体・つづけて合体） */
    combo: function (chain) {
      var f = 660 * Math.pow(1.06, Math.min(6, chain - 3));
      [1, 1.26, 1.5, 2].slice(0, Math.min(4, chain)).forEach(function (m, i) { tone(f * m, f * m * 1.02, 0.12, 'triangle', 0.12, 0.06 + i * 0.06); });
    },
    burst: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, f * 1.2, 0.16, 'triangle', 0.18, i * 0.05); }); noise(0.25, 0.2, 2600); },
    pocket: function () { tone(880, 330, 0.25, 'sine', 0.22); tone(1320, null, 0.12, 'triangle', 0.1, 0.18); },
    stone: function () { noise(0.18, 0.16, 500); tone(160, 90, 0.18, 'square', 0.06); },
    warn: function () { tone(311, 277, 0.16, 'triangle', 0.12); noise(0.08, 0.05, 700); },
    over: function () { tone(392, 175, 0.55, 'triangle', 0.22); noise(0.35, 0.1, 600); },
    best: function () {   // ファンファーレ 1.4 秒
      [[784, 0], [988, 0.1], [1175, 0.2], [1568, 0.32]].forEach(function (a) { tone(a[0], null, 0.22, 'triangle', 0.16, a[1]); });
      [784, 988, 1175].forEach(function (f) { tone(f, null, 0.9, 'sine', 0.06, 0.5); tone(f * 2, null, 0.7, 'triangle', 0.03, 0.5); });
    },
    tap: function () { tone(880, null, 0.05, 'sine', 0.09); tone(1319, null, 0.06, 'sine', 0.06, 0.045); }
  };
})();
