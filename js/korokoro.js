/* ころころ合体：画面・操作・記録 */
(function () {
  'use strict';
  var S = window.KoroSim, BL = window.KoroBalls, SND = window.KoroSound, STG = window.KoroStages;
  var $ = function (id) { return document.getElementById(id); };
  var K = window.KyuppoBrand = window.KyuppoBrand || {};
  function kyuSay(t, o) { try { var k = window.KyuppoBrand; if (k && k.say) k.say(t, o); } catch (e) {} }

  /* ---------- 記録（korokoro. で始まるキーだけ） ---------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('korokoro.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('korokoro.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var settings = Object.assign({ mute: false, bgm: true, tutDone: false }, store.get('settings', {}));
  function saveSettings() { store.set('settings', settings); }
  function best() { return +store.get('best', 0) || 0; }
  function starsMap() { var m = store.get('stars', {}); return m && typeof m === 'object' ? m : {}; }
  function starsOf(n) { return +starsMap()[n] || 0; }
  function totalStars() { var m = starsMap(), t = 0; for (var k in m) t += +m[k] || 0; return t; }
  function unlocked(n) { return n === 1 || starsOf(n - 1) > 0 || starsOf(n) > 0 || n <= (+store.get('reach', 0) || 0); }

  /* 記録の引っこし（1回だけ）：ステージを 30 → 100 に ふやしたとき、中身を 作り直したステージ（STG.REMADE）の ★だけ 0 にもどす。
     もとの ★は korokoro.stars_v1 に とっておく。前に 遊べた所（reach）までは そのまま 遊べる。ほかの記録（ベスト・今日の1回・設定）は さわらない */
  var STAGES_VER = 2;
  (function migrate() {
    if ((+store.get('stagesVer', 1) || 1) >= STAGES_VER) return;
    var m = starsMap(), keys = Object.keys(m).filter(function (k) { return +m[k] > 0; });
    if (keys.length) {
      if (store.get('stars_v1', null) == null) store.set('stars_v1', m);
      var reach = Math.max.apply(null, keys.map(Number)) + 1, reset = [];
      (STG.REMADE || []).forEach(function (n) { if (+m[n] > 0) { delete m[n]; reset.push(n); } });
      store.set('reach', Math.min(STG.COUNT, reach));
      store.set('stars', m);
      store.set('notice', { ver: STAGES_VER, reset: reset });
    }
    store.set('stagesVer', STAGES_VER);
  })();
  function nextStage() { for (var n = 1; n <= STG.COUNT; n++) if (!starsOf(n)) return n; return STG.COUNT; }

  function jstDate(now) { return new Date((now == null ? Date.now() : now) + 9 * 3600e3).toISOString().slice(0, 10); }
  function dailySeed(date) { return S.hashStr('korokoro-gattai-daily-' + date); }
  function dailyRec() { var r = store.get('daily', null); return r && r.date === jstDate() ? r : null; }

  /* ---------- 画面 ---------- */
  var scr = { title: $('scr-title'), select: $('scr-select'), play: $('scr-play'), result: $('scr-result') };
  var cur = 'title';
  function show(name) {
    for (var k in scr) scr[k].hidden = k !== name;
    cur = name;
    try { if (K.setPlaying) K.setPlaying(name === 'play'); } catch (e) {}
    if (name === 'play') fit();
    if (name === 'title') { fitHero(); refreshTitle(); }
    if (name === 'select') renderSelect();
    bgmSync();
  }

  /* ---------- 音 ---------- */
  function applyMute() {
    SND.setMuted(settings.mute);
    $('btn-sound').textContent = settings.mute ? '音 オフ' : '音 オン';
    $('btn-sound').setAttribute('aria-pressed', String(!settings.mute));
    $('btn-sound2').textContent = settings.mute ? '消音' : '音';
    $('btn-sound2').classList.toggle('off', settings.mute);
    bgmSync();
  }
  function toggleMute() { settings.mute = !settings.mute; saveSettings(); applyMute(); if (!settings.mute) SND.tap(); }
  $('btn-sound').onclick = toggleMute;
  $('btn-sound2').onclick = toggleMute;

  /* ---------- 音楽（BGM）：「ころころ ぽよん」（audio/play.m4a・オリジナル・60 秒の ループ） ----------
     タイトル・ステージえらび・ゲーム中・結果で 同じ曲。「音 オフ」（ぜんぶ 消す）でも「BGM オフ」でも 鳴らない。
     遊び方を 開いている 間・クリアと 自己ベストの ファンファーレ（2.3 秒）・たまった とき は 小さく。曲が 読めない ときは 音楽なしで 遊べる */
  var MUS = window.KyuMusic ? window.KyuMusic.create({ tracks: { play: { url: 'audio/play.m4a', len: 60.0 } }, vol: 0.17, ctx: SND.ctx }) : null;
  var fanfareT = 0;
  function bgmSync() {
    if (!MUS) return;
    MUS.setEnabled(!settings.mute && settings.bgm !== false);
    MUS.setTrack('play');
    MUS.duck(!!(!$('tut').hidden || performance.now() < fanfareT || (cur === 'play' && sim && sim.over && sim.over !== 'clear')));
  }
  function fanfare() { fanfareT = performance.now() + 2300; bgmSync(); setTimeout(bgmSync, 2350); }
  function applyBgm() {
    var on = settings.bgm !== false;
    $('btn-bgm').textContent = on ? 'BGM オン' : 'BGM オフ';
    $('btn-bgm').setAttribute('aria-pressed', String(on));
    bgmSync();
  }
  $('btn-bgm').onclick = function () { settings.bgm = settings.bgm === false; saveSettings(); applyBgm(); SND.tap(); };
  /* キュッポ（設定書 v1 の 共通リグ）：SVG を <img> で（番号の「1」が 文字に まざらない） */
  function kyuImgTag(name, size, cls) {
    var R = window.KyuppoRig; if (!R) return '';
    return '<img class="' + (cls || '') + '" alt="" width="' + size + '" height="' + Math.round(size * 124 / 132) + '" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(R.svg(name, { size: size })) + '">';
  }
  if ($('kw-mark')) $('kw-mark').innerHTML = kyuImgTag('normal', 21);
  window.__koroMusic = function () { return MUS ? MUS.info() : {}; };
  applyMute(); applyBgm();

  /* ---------- タイトル ---------- */
  function refreshTitle() {
    $('best-num').textContent = best();
    var r = dailyRec(), b = $('btn-daily');
    if (r && r.done) { b.classList.add('done'); $('daily-sub').textContent = '今日の記録 ' + r.score + '点・あしたまた'; }
    else if (r && r.started) { b.classList.add('done'); $('daily-sub').textContent = '今日はもう遊んだよ・あしたまた'; }
    else { b.classList.remove('done'); $('daily-sub').textContent = '日替わり・1日1回'; }
    $('stage-sub').textContent = '★ ' + totalStars() + ' / ' + STG.COUNT * 3 + '　つぎは ' + nextStage();
  }

  /* ---------- ステージえらび（10ステージ＝1ページ・章ごと） ---------- */
  var PER = STG.PER || 10, PAGES = Math.ceil(STG.COUNT / PER), selPage = -1;
  function pageOf(n) { return Math.floor((n - 1) / PER); }
  function chapterStars(pg) { var t = 0; for (var n = pg * PER + 1; n <= Math.min(STG.COUNT, pg * PER + PER); n++) t += starsOf(n); return t; }
  function setPage(pg) { selPage = Math.max(0, Math.min(PAGES - 1, pg)); renderSelect(); }
  function renderSelect() {
    var html = '', nx = nextStage();
    if (selPage < 0) selPage = pageOf(nx);
    var from = selPage * PER + 1, to = Math.min(STG.COUNT, from + PER - 1), tabs = '';
    for (var pg = 0; pg < PAGES; pg++) {
      var cs = chapterStars(pg), full = cs >= PER * 3, any = cs > 0, open = unlocked(pg * PER + 1);
      tabs += '<button class="' + (pg === selPage ? 'on ' : '') + (full ? 'full' : any ? 'any' : open ? '' : 'lock') + '" data-pg="' + pg + '" aria-label="' + (pg * PER + 1) + 'から' + (pg * PER + PER) + '"' + (pg === selPage ? ' aria-current="true"' : '') + '>' + (pg + 1) + '</button>';
    }
    $('sel-tabs').innerHTML = tabs;
    var TH = BL.theme(selPage);   // 章の 色（盤と おなじ）
    $('sel-chap-name').style.background = 'linear-gradient(' + TH.top + ',' + TH.bot + ')';
    $('scr-select').setAttribute('data-ch', selPage);
    $('sel-chap-name').innerHTML = '<b>' + from + '〜' + to + '</b><span>' + (STG.CHAPTERS[selPage] || '') + '</span><i>★ ' + chapterStars(selPage) + ' / ' + (to - from + 1) * 3 + '</i>';
    $('sel-prev').disabled = selPage <= 0; $('sel-next').disabled = selPage >= PAGES - 1;
    var nt = store.get('notice', null), ne = $('sel-notice');
    if (nt && !nt.seen) {
      ne.hidden = false;
      $('sel-notice-text').textContent = 'ステージが ' + STG.COUNT + 'に ふえたよ！' + (nt.reset && nt.reset.length ? ' 作り直した ' + nt.reset.join('・') + ' は ★を もどしました（つづきは そのまま 遊べます）' : '');
    } else ne.hidden = true;
    for (var n = from; n <= to; n++) {
      var st = starsOf(n), lk = !unlocked(n), cls = lk ? 'lock' : st ? 'clear' : n === nx ? 'next' : '';
      var star = st ? '★★★'.slice(0, st) + '<span class="no">' + '★★★'.slice(st) + '</span>' : '';
      html += '<button class="' + cls + '" data-n="' + n + '"' + (lk ? ' aria-disabled="true"' : '') + ' aria-label="ステージ' + n + (st ? ' ★' + st : lk ? ' まだ' : '') + '">' + n + '<i>' + star + '</i>' + (n === nx && !lk ? '<span class="sel-kyu" aria-hidden="true">' + kyuImgTag('normal', 34) + '</span>' : '') + '</button>';
    }
    $('sel-grid').innerHTML = html;
    $('sel-stars').textContent = '★ ' + totalStars();
  }
  $('sel-tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { SND.tap(); setPage(+b.getAttribute('data-pg')); } });
  $('sel-prev').onclick = function () { SND.tap(); setPage(selPage - 1); };
  $('sel-next').onclick = function () { SND.tap(); setPage(selPage + 1); };
  $('sel-notice-ok').onclick = function () { var nt = store.get('notice', null); if (nt) { nt.seen = true; store.set('notice', nt); } $('sel-notice').hidden = true; };
  $('sel-grid').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var n = +b.getAttribute('data-n');
    if (!unlocked(n)) { kyuSay('まえのステージを クリアしてね'); return; }
    SND.tap(); start('stage', n);
  });

  /* ---------- ゲーム ---------- */
  var sim = null, mode = 'normal', stageNo = 0, held = false, warned = 0, endTimer = 0, lastResult = null;
  var press = null;
  var cv = $('cv'), cx = cv.getContext('2d'), view = { s: 1, dpr: 1 };
  var events = {
    shoot: function (p) { SND.shoot(p); },
    bump: function () { SND.bump(); },
    merge: function (n, chain) {
      SND.merge(n, chain); buzz(Math.min(30, 8 + 3 * Math.min(n, S.MAXN)));
      if (chain >= 3) comboFx(chain);
      if (chain === 3) kyuSay('3れんさ！ ころころ〜', { pos: 'top', ms: 1600 });
    },
    burst: function () { SND.burst(); kyuSay('まんまる！', { pos: 'top', ms: 1300 }); },
    pocket: function () { SND.pocket(); },
    stone: function () { SND.stone(); },
    over: function (why) {
      if (why === 'clear') { SND.best(); fanfare(); showWarn('クリア！', 0, 'good'); kyuSay('クリア！ ころころ上手〜', { pos: 'top', ms: 1500 }); }
      else { SND.over(); bgmSync(); }
      endTimer = setTimeout(function () { finish(why); }, why === 'clear' ? 1100 : 900);
    }
  };

  /* 手ざわり：合体で 短く ふるえる（対応端末だけ・音オフのときは ふるえない）。
     3れんさ以上は「れんさ ボーナス ×N」を出す（点の ×N は もとからある れんさの かけ算。新しい点は 足さない） */
  function buzz(ms) {
    if (settings.mute || !navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(ms); } catch (e) {}
  }
  var comboT = 0;
  function comboFx(chain) {
    var el = $('combo');
    el.innerHTML = '<b>' + chain + 'れんさ！</b><span>ボーナス ×' + chain + '</span>';
    el.className = 'combo'; void el.offsetWidth; el.className = 'combo on' + (chain >= 5 ? ' big' : '');
    clearTimeout(comboT); comboT = setTimeout(function () { el.className = 'combo'; }, 1100);
    SND.combo(chain);
  }

  function start(m, n) {
    clearTimeout(endTimer);
    mode = m || 'normal';
    stageNo = mode === 'stage' ? Math.max(1, Math.min(STG.COUNT, n || nextStage())) : 0;
    var seed;
    if (mode === 'daily') {
      var date = jstDate();
      seed = dailySeed(date);
      store.set('daily', { date: date, started: true, done: false, score: 0 });
    } else seed = ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0) || 7;
    if (window.__koroSeed) seed = window.__koroSeed >>> 0;
    sim = new S.Sim({ seed: seed, events: events, rules: mode === 'stage' ? STG.rules(stageNo - 1) : null });
    held = false; press = null; warned = 0;
    clearTimeout(comboT); $('combo').className = 'combo';
    $('mode-tag').textContent = mode === 'daily' ? '今日の1回 ' + jstDate().slice(5).replace('-', '/') : mode === 'stage' ? '' : 'エンドレス';
    $('warn').className = 'warn';
    $('goalbar').hidden = mode !== 'stage';
    show('play');
    hudGoal = '';
    updateHud(true);
    if (mode === 'stage') {
      var sd = STG.list[stageNo - 1];
      showWarn('お題：' + STG.goalText(sd.goal), 1800, 'info');
      if (sd.tip) kyuSay(sd.tip, { ms: 2600 });
    }
    window.__koroStartedAt = performance.now();
  }

  function finish(why) {
    if (!sim) return;
    var sc = sim.score, prev = best(), nb = mode !== 'stage' && sc > prev && sc > 0, stars = 0, prevStars = 0;
    if (nb) store.set('best', sc);
    if (mode === 'daily') store.set('daily', { date: jstDate(), started: true, done: true, score: sc });
    if (mode === 'stage') {
      prevStars = starsOf(stageNo);
      if (why === 'clear') {
        stars = STG.starsOf(stageNo, sim.left());
        if (stars > prevStars) { var m = starsMap(); m[stageNo] = stars; store.set('stars', m); }
      }
    }
    lastResult = { score: sc, why: why, mode: mode, stage: stageNo, stars: stars, prevStars: prevStars, newBest: nb, shots: sim.shots, left: sim.rules.limit ? sim.left() : 0, merges: sim.merges, maxSize: sim.maxSize, maxChain: sim.maxChain, bursts: sim.bursts, date: jstDate(), best: Math.max(prev, sc) };
    try { lastResult.snap = snapshot(); } catch (e) { lastResult.snap = null; }
    renderResult();
    show('result');
    if (nb) setTimeout(function () { if (cur === 'result') { SND.best(); fanfare(); } }, 450);
    if (why !== 'clear') kyuSay(nb ? '自己ベスト更新！ ころころ名人〜' : why === 'line' ? 'たまっちゃった！ もう一回？' : why === 'quit' ? 'また ころがしにきてね' : why === 'shots' ? '玉が なくなっちゃった！ もう一回？' : 'もう一回？');
  }

  /* ランク【仮決め：greedy ボットの平均が A と S のあいだ】 */
  function rankOf(s) {
    if (s >= 7000) return ['S', 'ころころ名人'];
    if (s >= 4000) return ['A', 'がったい上手'];
    if (s >= 1800) return ['B', 'まんまる'];
    if (s >= 600) return ['C', 'ころころ'];
    return ['D', 'よちよち'];
  }

  function renderResult() {
    var r = lastResult, rk = rankOf(r.score), stg = r.mode === 'stage';
    $('res-mode').textContent = r.mode === 'daily' ? '今日の1回（' + r.date.slice(5).replace('-', '/') + '）' : stg ? 'ステージ ' + r.stage + '：' + STG.goalText(STG.list[r.stage - 1].goal) : 'エンドレス';
    $('res-reason').textContent = reasonText(r.why);
    $('res-reason').classList.toggle('good', r.why === 'clear');
    var n = $('res-num'); n.textContent = r.score;
    n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '';
    if (stg) $('res-grade').innerHTML = '<span class="stars">' + starText(r.stars) + '</span>';
    else $('res-grade').innerHTML = '<b>' + rk[0] + '</b><span>' + rk[1] + '</span>';
    $('res-grade').hidden = stg && r.why !== 'clear';
    $('res-newbest').hidden = !(r.newBest || (stg && r.stars > r.prevStars && r.prevStars > 0));
    $('res-newbest').textContent = stg ? '記録更新' : '自己ベスト更新';
    $('res-stats').innerHTML = stg
      ? '<div><b>' + r.shots + '</b><span>打った</span></div><div><b>' + r.left + '</b><span>のこり</span></div><div><b>' + r.merges + '</b><span>合体</span></div><div><b>' + r.maxSize + '</b><span>最大の大きさ</span></div>'
      : '<div><b>' + r.shots + '</b><span>打った</span></div><div><b>' + r.merges + '</b><span>合体</span></div><div><b>' + r.bursts + '</b><span>まんまる</span></div><div><b>' + r.best + '</b><span>自己ベスト</span></div>';
    $('btn-retry').textContent = stg ? (r.why === 'clear' && r.stage < STG.COUNT ? 'つぎのステージ' : 'もう一回') : r.mode === 'daily' ? 'エンドレスで もう一回' : 'もう一回';
    $('btn-select').hidden = !stg; $('btn-title').hidden = stg;
    // 結果の キュッポ：★3／自己ベスト＝えっへん・クリア／A 以上＝うれしい・たまった ほか＝ウインク（つぎは いける）・中断＝ふつう
    var kf = (stg && r.why === 'clear' && r.stars >= 3) || r.newBest ? 'proud' : (stg && r.why === 'clear') || (!stg && r.score >= 4000) ? 'happy' : r.why === 'quit' ? 'normal' : 'wink';
    var rk2 = $('res-kyu'); rk2.innerHTML = kyuImgTag(kf, 92); rk2.setAttribute('data-face', kf);
    rk2.className = 'res-kyu' + (kf === 'proud' || kf === 'happy' ? ' cheer' : '');
  }
  function starText(k) { return '★★★'.slice(0, k) + '<s>' + '★★★'.slice(k) + '</s>'; }
  function reasonText(w) { return w === 'clear' ? 'クリア！' : w === 'line' ? '赤い線まで たまった' : w === 'shots' ? '打てる玉が なくなった' : 'ここまで'; }

  /* ---------- 画面の大きさ ---------- */
  function fit() {
    var st = $('stage'), w = st.clientWidth, h = st.clientHeight - (parseFloat(getComputedStyle(st).paddingBottom) || 0);
    if (!w || !h) return;
    var s = Math.min(w / S.W, h / S.H), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = Math.round(S.W * s) + 'px'; cv.style.height = Math.round(S.H * s) + 'px';
    cv.width = Math.round(S.W * s * dpr); cv.height = Math.round(S.H * s * dpr);
    view.s = s; view.dpr = dpr;
  }
  window.addEventListener('resize', function () { if (cur === 'play') fit(); if (cur === 'title') fitHero(); });

  /* ---------- 操作（押す＝打ち出す位置・なぞる＝向きと強さ・はなす＝発射） ---------- */
  function world(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / view.s, y: (e.clientY - r.top) / view.s }; }
  function aimTo(p) {
    var a = sim.aim, dx = p.x - a.x, dy = Math.max(24, p.y - S.RAIL_Y), d = Math.hypot(dx, p.y - S.RAIL_Y);
    a.ang = Math.max(-S.ANG_MAX, Math.min(S.ANG_MAX, Math.atan2(dx, dy)));
    a.pow = Math.max(0, Math.min(1, (d - 40) / 320));
  }
  var stage = $('stage');
  stage.addEventListener('pointerdown', function (e) {
    if (!sim || sim.over) return;
    e.preventDefault();
    var p = world(e);
    held = true; press = { x: p.x, y: p.y, moved: 0 };
    sim.aim.on = true; sim.aim.x = Math.max(S.WL, Math.min(S.WR, p.x)); aimTo(p);
    try { stage.setPointerCapture(e.pointerId); } catch (er) {}
  });
  stage.addEventListener('pointermove', function (e) {
    if (!sim || sim.over) return;
    var p = world(e);
    if (held) { press.moved = Math.max(press.moved, Math.hypot(p.x - press.x, p.y - press.y)); aimTo(p); }
    else if (e.pointerType === 'mouse') { sim.aim.x = Math.max(S.WL, Math.min(S.WR, p.x)); }
  });
  function release(e) {
    if (!held || !sim) return;
    held = false; sim.aim.on = false;
    if (e && e.type === 'pointercancel') return;
    if (press && press.moved < 8) { sim.aim.ang = 0; sim.aim.pow = 0.08; } // タップだけ＝真下へ弱く
    else aimTo(world(e));
    sim.shoot(sim.aim.x, sim.aim.ang, sim.aim.pow);
    updateHud();
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('keydown', function (e) {
    if (cur !== 'play' || !sim) return;
    var a = sim.aim;
    if (e.key === 'ArrowLeft') a.x = Math.max(S.WL, a.x - 12);
    else if (e.key === 'ArrowRight') a.x = Math.min(S.WR, a.x + 12);
    else if (e.key === 'ArrowUp') a.pow = Math.min(1, a.pow + 0.1);
    else if (e.key === 'ArrowDown') a.pow = Math.max(0, a.pow - 0.1);
    else if (e.key === 'q') a.ang = Math.max(-S.ANG_MAX, a.ang - 0.1);
    else if (e.key === 'e') a.ang = Math.min(S.ANG_MAX, a.ang + 0.1);
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); sim.shoot(a.x, a.ang, a.pow); return; }
    else return;
    a.on = true; clearTimeout(keyAim); keyAim = setTimeout(function () { a.on = false; }, 1500);
  });
  var keyAim = 0;

  /* ---------- HUD ---------- */
  var nextCv = $('next-cv'), nx = nextCv.getContext('2d'), hudScore = -1, hudNext = -1, hudChain = -1, hudGoal = '';
  function updateHud(force) {
    if (!sim) return;
    if (force || hudScore !== sim.score) { hudScore = sim.score; $('score').textContent = sim.score; }
    if (force || hudChain !== sim.chain) { hudChain = sim.chain; $('chain').textContent = sim.chain > 1 && sim.t - sim.lastScoreT < 1.2 ? sim.chain + 'れんさ' : ''; }
    var n = sim.next();
    if (force || hudNext !== n) { hudNext = n; nx.clearRect(0, 0, 88, 88); BL.draw(nx, n, 44, 50, 26, 0, 0, 0); }
    if (mode === 'stage') {
      var g = sim.rules.goal, v = Math.min(g.n, sim.goalValue()), left = sim.left();
      var prog = g.k === 'score' ? String(sim.score) : g.k === 'size' ? Math.min(sim.maxSize, g.s) + '/' + g.s : v + '/' + g.n;
      var key = prog + '/' + left;
      if (force || hudGoal !== key) {
        hudGoal = key;
        $('goal-no').textContent = stageNo;
        $('goal-text').textContent = STG.goalText(g);
        $('goal-prog').textContent = prog;
        $('goal-prog').classList.toggle('done', v >= g.n);
        $('goal-left').textContent = left;
        $('goal-left').parentNode.classList.toggle('low', left <= 3);
      }
    }
  }
  var warnTimer = 0;
  function showWarn(text, ms, kind) {
    var w = $('warn'); w.textContent = text; w.className = 'warn on' + (kind ? ' ' + kind : '');
    clearTimeout(warnTimer); if (ms) warnTimer = setTimeout(function () { w.className = 'warn'; }, ms);
  }

  /* ---------- ループ ---------- */
  var last = 0, acc = 0, STEP = 1 / 240;
  var hero = { cv: $('hero-cv'), sim: null, s: 1, dpr: 1, timer: 0 };
  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    if (document.hidden) return;
    if (cur === 'play' && sim) {
      acc += dt;
      var n = 0;
      while (acc >= STEP && n < 14) { sim.step(STEP); acc -= STEP; n++; }
      if (n >= 14) acc = 0;
      drawPlay();
      updateHud();
      if (!sim.over) {
        if ($('warn').classList.contains('info') && sim.t < 1.8) { /* お題の表示中 */ }
        else if (sim.warnLine > 0.2) { showWarn('あふれそう！ ' + Math.max(0, S.DANGER_T - sim.warnLine).toFixed(1)); if (!warned) { warned = 1; SND.warn(); } }
        else if (warned) { warned = 0; $('warn').className = 'warn'; }
      } else if (sim.over !== 'clear') showWarn(sim.over === 'line' ? 'たまった！' : '玉が なくなった');
    } else if (cur === 'title' && hero.sim) stepHero(dt);
  }
  function drawPlay() {
    var k = view.s * view.dpr;
    cx.setTransform(k, 0, 0, k, 0, 0);
    sim.render(cx, { held: sim.over || (sim.rules.limit && sim.shots >= sim.rules.limit) ? null : sim.current(), guide: sim.aim.on, still: reduceMotion(), theme: mode === 'stage' ? pageOf(stageNo) : -1 });
  }
  function reduceMotion() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function snapshot() {
    drawPlay();
    var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    c.getContext('2d').drawImage(cv, 0, 0);
    return c;
  }

  /* タイトルのお手本（勝手に打って 合体する） */
  function fitHero() {
    var c = hero.cv, box = c.parentNode, w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    hero.s = Math.min(w / S.W, h / 330); hero.dpr = dpr; hero.w = w; hero.h = h;
    if (!hero.sim) {
      hero.sim = new S.Sim({ seed: 20261214, demo: true, rules: { colors: 3, layout: 'rows1', line: 470, pockets: [{ x: 180, w: 64, d: 30, min: 4 }] } });
      [[0, 2, 70], [1, 1, 130], [2, 3, 200], [1, 2, 290]].forEach(function (p) { hero.sim.add(p[0], p[1], p[2], 560); });
    }
  }
  function stepHero(dt) {
    var h = hero.sim; if (!h || !hero.w) return;
    for (var i = 0; i < 4; i++) h.step(dt / 4);
    hero.timer -= dt;
    if (hero.timer <= 0) {
      hero.timer = 1.6;
      if (h.balls.length > 12) { h.balls.splice(0, 1); h.wake(180, 500, 400); }
      h.cool = 0; h.shoot(60 + h.rand() * 240, (h.rand() - 0.5) * 1.2, h.rand() * 0.5);
      h.shots = 0;
    }
    var c = hero.cv.getContext('2d'), k = hero.s * hero.dpr, ox = (hero.w / hero.s - S.W) / 2, oy = hero.h / hero.s - (S.FLOOR + 40);
    c.setTransform(k, 0, 0, k, ox * k, oy * k);
    c.clearRect(-ox, -oy, S.W + ox * 2, S.H + oy + 40);
    h.render(c, { bg: true });
  }

  /* ---------- 遊び方（3ステップ） ---------- */
  var TUT = [
    { t: '押して、なぞって、はなす', p: '盤の上を押した所から 玉が出ます。なぞった方向へ、遠いほど強く。点線が 通り道のガイドです。タップだけなら 真下へ そっと。' },
    { t: '同じ色で 合体', p: '同じ色の玉が ふれると 1つに合体して 大きく・重くなります。大きさ8で「まんまる」になって ぱちんと消えます。いし（灰色）は 合体しません。' },
    { t: '赤い線まで たまる前に', p: '玉が 赤い線より上まで たまると おしまい。ポケットは 大きい玉だけ すいこみます（小さい玉は あみの上を通る）。ステージは お題をクリアで つぎへ。' }
  ];
  var tutStep = 0, tutThen = null, tutT0 = 0, tutRaf = 0;
  function openTutorial(then) {
    tutStep = 0; tutThen = then || null;
    $('tut').hidden = false; bgmSync();
    renderTut();
    cancelAnimationFrame(tutRaf); tutT0 = performance.now(); tutRaf = requestAnimationFrame(drawTut);
  }
  function closeTutorial(go) {
    $('tut').hidden = true; cancelAnimationFrame(tutRaf); bgmSync();
    settings.tutDone = true; saveSettings();
    var f = tutThen; tutThen = null;
    if (go) { if (f === 'select') show('select'); else start(f || 'normal'); }
  }
  function renderTut() {
    var s = TUT[tutStep];
    $('tut-title').textContent = s.t; $('tut-text').textContent = s.p;
    $('tut-dots').innerHTML = TUT.map(function (_, i) { return '<i class="' + (i === tutStep ? 'on' : '') + '">' + (i + 1) + '</i>'; }).join('');
    $('tut-next').textContent = tutStep === TUT.length - 1 ? 'はじめる' : 'つぎへ';
  }
  function drawTut(ts) {
    tutRaf = requestAnimationFrame(drawTut);
    var c = $('tut-cv').getContext('2d'), t = (ts - tutT0) / 1000, INK = BL.INK;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 560, 300);
    var tg = c.createLinearGradient(0, 0, 0, 300); tg.addColorStop(0, '#FFF6DE'); tg.addColorStop(1, '#F4E2B8'); c.fillStyle = tg; c.fillRect(0, 0, 560, 300);
    c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(20, 10); c.lineTo(20, 280); c.lineTo(540, 280); c.lineTo(540, 10); c.stroke();
    if (tutStep === 0) {
      var ph = (t % 2.8) / 2.8, sx = 170, fx = 170 + 150 * Math.min(1, ph / 0.5), fy = 60 + 150 * Math.min(1, ph / 0.5);
      c.fillStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect ? c.roundRect(30, 30, 500, 16, 8) : c.rect(30, 30, 500, 16); c.fill(); c.stroke();
      [[200, 150], [300, 150], [400, 150], [250, 210], [350, 210]].forEach(function (p) { c.fillStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.fill(); c.stroke(); });
      if (ph < 0.62) {
        var ang = Math.atan2(fx - sx, fy - 38);
        c.fillStyle = 'rgba(90,62,43,.45)';
        for (var i = 1; i < 12; i++) { c.beginPath(); c.arc(sx + Math.sin(ang) * i * 18, 38 + Math.cos(ang) * i * 18 + i * i * 0.6, 3, 0, 7); c.fill(); }
        BL.draw(c, 1, sx, 38, 20, 0, 0, 0, 'focused');
        c.fillStyle = 'rgba(255,255,255,.9)'; c.strokeStyle = INK; c.lineWidth = 3;
        c.beginPath(); c.ellipse(fx + 12, fy + 14, 13, 17, -0.3, 0, 7); c.fill(); c.stroke();
      } else {
        var q = (ph - 0.62) / 0.38;
        BL.draw(c, 1, sx + 230 * q, 38 + 220 * q * q + 60 * q, 20, q * 8, 0, 0, 'excited');
        c.fillStyle = '#E0471F'; c.font = '900 26px sans-serif'; c.textAlign = 'center'; c.fillText('ころころ〜', 400, 110);
      }
    } else if (tutStep === 1) {
      var p2 = (t % 2.6) / 2.6;
      BL.draw(c, 3, 90, 256, 22, 0, 0, 0); BL.draw(c, 9, 460, 254, 24, 0.3, 0, 0);
      if (p2 < 0.5) {
        var x1 = 200 + p2 * 120, x2 = 380 - p2 * 120;
        BL.draw(c, 0, x1, 252, 26, p2 * 3, 2, 0); BL.draw(c, 0, x2, 252, 26, -p2 * 3, 2, 0);
      } else {
        var k2 = Math.max(0, 1 - (p2 - 0.5) * 6);
        BL.draw(c, 0, 290, 240, 36, 0, 4, k2, 'excited');
        c.fillStyle = '#E0471F'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.fillText('合体！ +40', 290, 150);
      }
    } else {
      var lv = 250 - ((t % 3) / 3) * 150;
      for (var r = 0; r < 4; r++) for (var j = 0; j < 9; j++) { var y = 262 - r * 34; if (y > lv) BL.draw(c, (j * 7 + r * 3) % 4, 50 + j * 57 + (r % 2) * 20, y, 16, 0, 0, 0, lv < 140 ? 'worried' : 'normal'); }
      c.strokeStyle = '#F0604F'; c.lineWidth = 5; c.setLineDash([14, 10]); c.beginPath(); c.moveTo(20, 110); c.lineTo(540, 110); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#F0604F'; c.font = '900 22px sans-serif'; c.textAlign = 'left'; c.fillText('ここまで たまったら おしまい', 34, 96);
    }
  }
  $('tut-next').onclick = function () { if (tutStep < TUT.length - 1) { tutStep++; renderTut(); } else closeTutorial(true); };
  $('tut-skip').onclick = function () { closeTutorial(!!tutThen); };

  /* ---------- 結果を画像で保存 ---------- */
  var kyuImg = new Image(); kyuImg.src = 'img/kyuppo.svg';
  var JP = '"Hiragino Sans","Noto Sans JP",sans-serif';
  function makeCard() {
    var r = lastResult, W = 720, H = 960, c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = '#FFF3D6'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#F1DFAE'; g.lineWidth = 3; g.beginPath();
    for (var y = 0; y < H; y += 60) { g.moveTo(0, y); g.lineTo(W, y); }
    for (var x = 0; x < W; x += 60) { g.moveTo(x, 0); g.lineTo(x, H); }
    g.stroke();
    if (r.snap) { try { var sw = 320, sh = sw * r.snap.height / r.snap.width; g.drawImage(r.snap, W - sw - 30, H - sh - 80, sw, sh); } catch (e) {} }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#2A2A3A';
    g.font = '900 64px ' + JP; g.fillText('ころころ合体', 48, 118);
    g.font = '700 30px ' + JP; g.fillStyle = '#4A5672';
    g.fillText((r.mode === 'daily' ? '今日の1回 ' : r.mode === 'stage' ? 'ステージ ' + r.stage + (r.why === 'clear' ? ' クリア ' : ' ') : 'エンドレス ') + r.date.replace(/-/g, '/'), 50, 172);
    g.fillStyle = '#2A2A3A'; g.font = '800 170px "DIN Alternate","Bahnschrift","Roboto Condensed",sans-serif';
    g.fillText(String(r.score), 42, 350);
    var sw2 = g.measureText(String(r.score)).width;
    g.font = '800 40px ' + JP; g.fillText('点', 52 + sw2, 350);
    var rk = rankOf(r.score);
    g.fillStyle = '#FFFFFF'; g.strokeStyle = '#2A2A3A'; g.lineWidth = 4;
    g.beginPath(); if (g.roundRect) g.roundRect(48, 430, 300, 96, 20); else g.rect(48, 430, 300, 96); g.fill(); g.stroke();
    if (r.mode === 'stage') {
      g.font = '900 60px sans-serif'; g.fillStyle = '#E8B400'; g.fillText('★★★'.slice(0, r.stars), 70, 500);
      g.fillStyle = '#C8D3DA'; g.fillText('★★★'.slice(r.stars), 70 + g.measureText('★★★'.slice(0, r.stars)).width, 500);
    } else {
      g.fillStyle = '#2A2A3A'; g.font = '900 64px sans-serif'; g.fillText(rk[0], 70, 501);
      g.font = '800 30px ' + JP; g.fillText(rk[1], 136, 492);
    }
    if (r.newBest) {
      g.fillStyle = '#F5C21B'; g.beginPath(); if (g.roundRect) g.roundRect(48, 552, 300, 60, 30); else g.rect(48, 552, 300, 60); g.fill();
      g.fillStyle = '#17151F'; g.font = '900 30px ' + JP; g.fillText('★ 自己ベスト更新', 74, 593);
    }
    g.fillStyle = '#4A5672'; g.font = '700 26px ' + JP;
    g.fillText('合体 ' + r.merges + '回 ・ 最大の大きさ ' + r.maxSize, 50, 668);
    // ころ玉
    [[0, 3, 90, 735, 30], [1, 1, 150, 748, 18], [2, 5, 222, 728, 37]].forEach(function (q) { BL.draw(g, q[0], q[2], q[3], q[4], 0, q[1], 0); });
    try { if (kyuImg.complete && kyuImg.naturalWidth) g.drawImage(kyuImg, 44, H - 170, 120, 120); } catch (e) {}
    g.fillStyle = '#2A2A3A'; g.font = '900 34px ' + JP; g.fillText('キュッポ工房', 176, H - 100);
    g.fillStyle = '#4A5672'; g.font = '700 22px sans-serif'; g.fillText('KYUPPO WORKS', 178, H - 66);
    return c;
  }
  function saveImage() {
    if (!lastResult) return;
    var c = makeCard(), name = 'korokoro-gattai-' + lastResult.date + '-' + lastResult.score + '.png';
    window.__koroCard = c;
    c.toBlob(function (blob) {
      if (!blob) return;
      var file = null;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'ころころ合体', text: 'ころころ合体 ' + lastResult.score + '点' }).catch(function (e) {
          if (e && e.name !== 'AbortError') download(blob, name);
        });
      } else download(blob, name);
    }, 'image/png');
  }
  function download(blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }

  /* ---------- ボタン ---------- */
  $('btn-start').onclick = function () { if (!settings.tutDone) openTutorial('normal'); else start('normal'); };
  $('btn-stage').onclick = function () { selPage = -1; if (!settings.tutDone) openTutorial('select'); else show('select'); };
  $('btn-sel-back').onclick = function () { show('title'); };
  $('btn-select').onclick = function () { selPage = lastResult && lastResult.stage ? pageOf(Math.min(STG.COUNT, lastResult.stage + (lastResult.why === 'clear' ? 1 : 0))) : -1; show('select'); };
  $('btn-daily').onclick = function () {
    var r = dailyRec();
    if (r && r.started) { kyuSay(r.done ? '今日の1回は ' + r.score + '点！ またあした' : '今日の1回は もう遊んだよ。またあした'); return; }
    if (!settings.tutDone) openTutorial('daily'); else start('daily');
  };
  $('btn-howto').onclick = function () { openTutorial(null); };
  $('btn-retry').onclick = function () {
    var r = lastResult;
    if (r && r.mode === 'stage') start('stage', r.why === 'clear' ? Math.min(STG.COUNT, r.stage + 1) : r.stage);
    else start('normal');
  };
  $('btn-title').onclick = function () { show('title'); };
  $('btn-save').onclick = saveImage;
  $('btn-quit').onclick = function () {
    if (!sim || sim.over) return;
    sim.over = 'quit'; clearTimeout(endTimer); finish('quit');
  };
  document.addEventListener('visibilitychange', function () { last = 0; });

  /* ---------- キット（?tutorial=1） ---------- */
  function tutorialFromKit() {
    if (cur !== 'title') show('title');
    openTutorial('normal');
    kyuSay('まずは遊び方だよ。3つだけ！', { pos: 'top' });
  }
  K.onTutorial = tutorialFromKit;
  if (/[?&]tutorial=1(&|$)/.test(location.search)) {
    addEventListener('load', function () { setTimeout(function () { if (!K.ready && $('tut').hidden) tutorialFromKit(); }, 0); });
  }

  /* ---------- テスト用の入口 ---------- */
  window.__koro = {
    sim: function () { return sim; }, screen: function () { return cur; }, start: start, finish: finish,
    stars: starsMap, totalStars: totalStars, unlocked: unlocked, page: function () { return selPage; }, setPage: setPage, result: function () { return lastResult; },
    jstDate: jstDate, dailySeed: dailySeed, best: best, makeCard: function () { return makeCard(); },
    place: function (c, n, x, y) { return sim.add(c, n, x, y); },
    seq: function (n) { var s = new S.Sim({ seed: sim ? sim.seed : 1 }); var out = []; for (var i = 0; i < n; i++) { out.push(s.current()); s.cool = 0; s.shoot(180, 0, 0); } return out; }
  };

  show('title');
  requestAnimationFrame(frame);
})();
