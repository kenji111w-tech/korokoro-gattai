/* ころころ合体：ステージ（100）。お題・打てる数・盤の形。DOM にはさわらない
   goal: size=大きさ s を作る / color=色 c を n回 合体 / merges=合体 n回 / pocket=ポケットに 大きさ s以上を n個 / burst=まんまる n個 / score=n点
   ru: KoroSim.ENDLESS を上書き（colors: 色の数 / layout: ピンの並び / line: 赤い線の高さ（大きいほど たまり場が せまい）/
       pockets: [{x,w,d,min}] / pre: 最初から置く [色,大きさ,x,y]（色9＝いし）/ stoneK: n発ごとに いしが落ちる） */
(function () {
  'use strict';
  var S = window.KoroSim, NAMES = ['あか', 'あお', 'きいろ', 'みどり', 'むらさき'];
  var F = S.FLOOR;
  /* ポケット：大きさ min 以上だけ あみの ふたを ぬけて すいこまれる。はば＝その玉が ゆったり入る */
  function P(x, min, w) { return { x: x, w: w || Math.max(52, Math.round(2 * S.radius(min) + 12)), d: 30, min: min }; }
  function stones(xs, y) { return xs.map(function (x) { return [9, 2, x, y || F - 21]; }); }
  function st(goal, limit, ru, tip) { return { goal: goal, limit: limit, ru: ru, tip: tip || '' }; }
  var SZ = function (s) { return { k: 'size', s: s, n: 1 }; };
  var CO = function (c, n) { return { k: 'color', c: c, n: n }; };
  var MG = function (n) { return { k: 'merges', n: n }; };
  var PK = function (s, n) { return { k: 'pocket', s: s, n: n }; };
  var BU = function (n) { return { k: 'burst', n: n }; };
  var SC = function (n) { return { k: 'score', n: n }; };
  var list = [
    /* 1〜10：おぼえる */
    st(MG(1), 6, { colors: 2, layout: 'rows1', line: 400, pockets: [] }, '同じ色を ぶつけると 合体するよ'),
    st(SZ(3), 8, { colors: 2, layout: 'rows1', line: 400, pockets: [] }, '合体した玉に もう1つ 当てよう'),
    st(CO(1, 3), 24, { colors: 3, layout: 'rows2', line: 405, pockets: [] }, 'あおを ねらって 当てよう'),
    st(MG(5), 12, { colors: 3, layout: 'rows2', line: 405, pockets: [] }, 'なぞって 向きと強さを 決められる'),
    st(PK(2, 1), 12, { colors: 2, layout: 'rows2', line: 410, pockets: [P(180, 2, 84)] }, 'ポケットは 大きい玉だけ すいこむ。小さい玉は あみの上を通る'),
    st(SZ(4), 12, { colors: 3, layout: 'diamond', line: 410, pockets: [] }),
    st(SC(300), 15, { colors: 3, layout: 'bumpers', line: 410, pockets: [P(180, 3)] }, 'ピンクの バンパーは はじく'),
    st(CO(0, 3), 24, { colors: 4, layout: 'rows2', line: 400, pockets: [] }, '色が 4つに ふえたよ'),
    st(PK(3, 2), 20, { colors: 3, layout: 'funnel', line: 410, pockets: [P(110, 3), P(250, 3)] }),
    st(BU(1), 18, { colors: 2, layout: 'rows1', line: 410, pockets: [] }, '大きさ8で まんまる！ ぱちんと消える'),
    /* 11〜20：いし・せまい */
    st(MG(8), 16, { colors: 4, layout: 'zigzag', line: 420, pockets: [], pre: stones([60, 300]) }, 'いしは 合体しない じゃま玉'),
    st(SZ(5), 20, { colors: 4, layout: 'rows3', line: 420, pockets: [] }),
    st(PK(3, 2), 36, { colors: 4, layout: 'split', line: 420, pockets: [P(90, 3), P(270, 3)] }),
    st(CO(2, 4), 27, { colors: 4, layout: 'diamond', line: 420, pockets: [], pre: stones([180]) }),
    st(SC(600), 20, { colors: 4, layout: 'bumpers', line: 430, pockets: [P(180, 4)] }),
    st(SZ(6), 14, { colors: 3, layout: 'rows2', line: 420, pockets: [], pre: stones([90, 270]) }, 'まんまるの となりの いしは くだける'),
    st(BU(1), 20, { colors: 3, layout: 'funnel', line: 430, pockets: [] }),
    st(MG(10), 19, { colors: 4, layout: 'rows3', line: 440, pockets: [], stoneK: 6 }, 'いしが ときどき 落ちてくる'),
    st(PK(4, 2), 28, { colors: 4, layout: 'rows2', line: 435, pockets: [P(110, 4), P(250, 4)] }),
    st(CO(3, 5), 33, { colors: 4, layout: 'zigzag', line: 420, pockets: [] }),
    /* 21〜30：しあげ */
    st(SZ(6), 18, { colors: 3, layout: 'split', line: 445, pockets: [] }),
    st(SC(700), 25, { colors: 4, layout: 'bumpers', line: 425, pockets: [P(180, 4)] }),
    st(PK(4, 2), 30, { colors: 3, layout: 'diamond', line: 425, pockets: [P(90, 4), P(270, 4)] }),
    st(BU(1), 23, { colors: 3, layout: 'rows2', line: 425, pockets: [] }),
    st(MG(12), 21, { colors: 5, layout: 'rows3', line: 450, pockets: [] }, '色が 5つ！'),
    st(SZ(7), 20, { colors: 3, layout: 'funnel', line: 455, pockets: [], pre: stones([60, 300]) }),
    st(CO(1, 5), 30, { colors: 3, layout: 'bumpers', line: 430, pockets: [P(180, 4)] }),
    st(PK(5, 1), 30, { colors: 4, layout: 'rows2', line: 445, pockets: [P(180, 5)] }),
    st(BU(2), 28, { colors: 3, layout: 'rows3', line: 430, pockets: [] }),
    st(SC(1000), 24, { colors: 4, layout: 'diamond', line: 425, pockets: [P(180, 4)], pre: stones([50, 310]) }, 'さいごの ころころ！')
  ];
  /* ---------- 31〜100：章ごとに 新しい しかけ（docs/stages-plan.md） ----------
     ru に ふえたもの：pegs [[x,y,バンパー]] / segs [[x1,y1,x2,y2]] / mv うごくピン [[x,y,横ふれ,たてふれ,秒,バンパー,はじめ]] /
     floor 床の形 [[x,高さ]] / wind かぜ（＋は右へ・赤い線より上だけ）/ pockets の ax・T（うごくポケット）/ pre に 色つきの おき玉 */
  var WL = S.WL, WR = S.WR;
  var HILL = [[WL, 0], [180, 48], [WR, 0]], VALLEY = [[WL, 48], [180, 0], [WR, 48]], WAVE = [[WL, 30], [97, 0], [180, 30], [263, 0], [WR, 30]];
  var STEP = [[WL, 50], [170, 50], [170, 0], [WR, 0]], RAMP = [[WL, 96], [WR, 0]];
  function MP(x, min, ax, T, ph) { var p = P(x, min); p.ax = ax; p.T = T; p.ph = ph || 0; return p; }
  function put(arr) { return arr.map(function (q) { return [q[0], q[1], q[2], F - 40]; }); } // おき玉 [色, 大きさ, x]
  var L2 = [
    /* 31〜40：おき玉と 新しい ならび */
    st(SZ(5), 0, { colors: 3, layout: 'vee', line: 430, pockets: [], pre: put([[0, 2, 110], [1, 2, 250]]) }, 'さいしょから 玉が おいてある。そだてよう'),
    st(MG(8), 0, { colors: 4, layout: 'ring', line: 430, pockets: [] }, 'わっかの ピン。まん中は バンパー'),
    st(PK(4, 1), 0, { colors: 3, layout: 'stairs', line: 430, pockets: [P(180, 4)], pre: put([[0, 2, 80], [1, 2, 290]]) }),
    st(CO(2, 5), 0, { colors: 4, layout: 'roof', line: 435, pockets: [] }, 'やねに 当たると 左右に 分かれる'),
    st(BU(1), 0, { colors: 3, layout: 'vee', line: 440, pockets: [], pre: put([[1, 3, 180]]) }, '大きさ3から スタート。あと5つ！'),
    st(SC(700), 0, { colors: 4, layout: 'ring', line: 435, pockets: [P(180, 4)] }),
    st(SZ(6), 0, { colors: 4, layout: 'gate', line: 440, pockets: [], pre: put([[0, 3, 80], [2, 3, 280]]) }),
    st(PK(3, 3), 0, { colors: 4, layout: 'roof', line: 440, pockets: [P(80, 3), P(280, 3)] }),
    st(MG(11), 0, { colors: 4, layout: 'stairs', line: 445, pockets: [], stoneK: 6 }),
    st(BU(2), 0, { colors: 4, layout: 'ring', line: 445, pockets: [], pre: put([[0, 3, 80], [1, 3, 280]]).concat(stones([180])) }, 'なんかん！ まんまるを 2つ'),
    /* 41〜50：山と谷の床 */
    st(MG(6), 0, { colors: 3, layout: 'rows1', line: 420, pockets: [], floor: VALLEY }, '谷の床：玉が まん中に 集まる'),
    st(SZ(5), 0, { colors: 3, layout: 'rows2', line: 425, pockets: [], floor: HILL }, '山の床：玉が 左右に 分かれる'),
    st(PK(3, 2), 0, { colors: 3, layout: 'diamond', line: 420, pockets: [P(46, 3, 64), P(314, 3, 64)], floor: HILL }),
    st(CO(0, 5), 0, { colors: 4, layout: 'vee', line: 430, pockets: [], floor: WAVE }, 'なみの床：谷が 2つ'),
    st(SZ(6), 0, { colors: 4, layout: 'roof', line: 440, pockets: [], floor: STEP }, 'だんの床：左が 高い'),
    st(SC(800), 0, { colors: 4, layout: 'bumpers', line: 435, pockets: [P(180, 4)], floor: VALLEY }),
    st(BU(1), 0, { colors: 3, layout: 'rows1', line: 435, pockets: [], floor: RAMP }, '坂の床：みんな 右へ ころがる'),
    st(PK(4, 2), 0, { colors: 4, layout: 'stairs', line: 440, pockets: [P(97, 4), P(263, 4)], floor: WAVE }),
    st(MG(12), 0, { colors: 4, layout: 'ring', line: 445, pockets: [], floor: HILL, pre: stones([40, 320]) }),
    st(SZ(7), 0, { colors: 3, layout: 'gate', line: 450, pockets: [], floor: STEP, stoneK: 7 }, 'なんかん！ だんの床で 大きさ7'),
    /* 51〜60：うごくピン */
    st(MG(6), 0, { colors: 3, layout: 'none', line: 420, pockets: [], mv: [[180, 250, 90, 0, 4]] }, 'ピンが 動くよ。タイミングを 見て'),
    st(SZ(5), 0, { colors: 4, layout: 'none', line: 425, pockets: [], mv: [[180, 210, 80, 0, 4], [180, 320, 80, 0, 4, 0, 0.5]] }),
    st(PK(3, 2), 0, { colors: 4, layout: 'rows1', line: 430, pockets: [P(110, 3), P(250, 3)], mv: [[180, 175, 70, 0, 4, 1]] }, 'バンパーも 動く'),
    st(CO(1, 5), 0, { colors: 4, layout: 'none', line: 435, pockets: [], mv: [[110, 260, 0, 70, 3], [250, 260, 0, 70, 3, 0, 0.5]] }, 'たてに 動く ピン'),
    st(SC(900), 0, { colors: 4, layout: 'none', line: 435, pockets: [P(180, 4)], mv: [[120, 230, 0, 50, 3, 1], [240, 230, 0, 50, 3, 1, 0.5]] }),
    st(SZ(6), 0, { colors: 4, layout: 'funnel', line: 450, pockets: [], mv: [[180, 380, 60, 0, 3]] }),
    st(BU(1), 0, { colors: 3, layout: 'none', line: 440, pockets: [], mv: [[180, 240, 90, 0, 5]], pre: put([[0, 3, 180]]) }),
    st(PK(4, 2), 0, { colors: 3, layout: 'none', line: 430, pockets: [P(180, 4)], mv: [[180, 300, 80, 0, 4, 1]] }),
    st(MG(13), 0, { colors: 4, layout: 'vee', line: 450, pockets: [], mv: [[180, 385, 90, 0, 4]], pre: stones([60, 300]) }),
    st(SZ(7), 0, { colors: 4, layout: 'none', line: 455, pockets: [], mv: [[180, 200, 85, 0, 4], [180, 290, 85, 0, 4, 0, 0.33], [180, 380, 85, 0, 4, 0, 0.66]] }, 'なんかん！ 3つの 動くピン'),
    /* 61〜70：うごくポケット */
    st(PK(2, 2), 0, { colors: 3, layout: 'rows1', line: 420, pockets: [MP(180, 2, 100, 8)] }, 'ポケットが 動くよ。下に 来たら 入る'),
    st(PK(3, 2), 0, { colors: 3, layout: 'rows2', line: 425, pockets: [MP(180, 3, 110, 8)] }),
    st(SC(800), 0, { colors: 4, layout: 'bumpers', line: 430, pockets: [MP(180, 3, 100, 6)] }),
    st(PK(3, 2), 0, { colors: 4, layout: 'diamond', line: 425, pockets: [MP(100, 3, 50, 6), MP(260, 3, 50, 6, 0.5)] }, 'ポケットが 2つ'),
    st(PK(4, 2), 0, { colors: 3, layout: 'vee', line: 430, pockets: [MP(180, 4, 110, 7)], pre: stones([70, 290]) }, 'いしも ポケットに 落ちる'),
    st(MG(12), 0, { colors: 4, layout: 'ring', line: 440, pockets: [MP(180, 3, 110, 5)] }),
    st(PK(4, 2), 0, { colors: 4, layout: 'roof', line: 430, pockets: [MP(180, 4, 100, 6)] }),
    st(PK(5, 1), 0, { colors: 3, layout: 'rows2', line: 435, pockets: [MP(180, 5, 100, 6)] }),
    st(SC(1100), 0, { colors: 4, layout: 'bumpers', line: 440, pockets: [MP(100, 4, 50, 6), MP(260, 4, 50, 6, 0.5)] }),
    st(PK(5, 2), 0, { colors: 4, layout: 'stairs', line: 450, pockets: [MP(180, 5, 110, 5)] }, 'なんかん！ 大きさ5を 2つ 入れる'),
    /* 71〜80：かぜ */
    st(MG(6), 0, { colors: 3, layout: 'rows1', line: 420, pockets: [], wind: 80 }, 'かぜで 玉が 流される。点線を 見て'),
    st(SZ(5), 0, { colors: 4, layout: 'rows2', line: 425, pockets: [], wind: -100 }, 'こんどは 左へ ふく'),
    st(PK(3, 2), 0, { colors: 3, layout: 'diamond', line: 430, pockets: [P(70, 3)], wind: 120 }, 'ポケットは 風上。強く ねらおう'),
    st(CO(3, 4), 0, { colors: 4, layout: 'rows2', line: 425, pockets: [], wind: -90 }),
    st(SC(900), 0, { colors: 4, layout: 'bumpers', line: 435, pockets: [P(180, 4)], wind: 140 }),
    st(SZ(6), 0, { colors: 4, layout: 'roof', line: 440, pockets: [], wind: 110, floor: VALLEY }),
    st(BU(1), 0, { colors: 3, layout: 'vee', line: 440, pockets: [], wind: -130 }),
    st(PK(4, 2), 0, { colors: 4, layout: 'rows1', line: 445, pockets: [MP(180, 4, 100, 7)], wind: 150 }),
    st(MG(13), 0, { colors: 4, layout: 'stairs', line: 450, pockets: [], wind: -150, stoneK: 6 }),
    st(SZ(7), 0, { colors: 3, layout: 'none', line: 455, pockets: [], wind: 160, mv: [[180, 220, 80, 0, 4], [180, 330, 80, 0, 4, 0, 0.5]] }, 'なんかん！ 強いかぜと 動くピン'),
    /* 81〜90：つぼと へや */
    st(MG(7), 0, { colors: 3, layout: 'jar', line: 420, pockets: [] }, 'つぼの中は せまい。すぐ たまるよ'),
    st(SZ(5), 0, { colors: 4, layout: 'rooms', line: 425, pockets: [] }, '2つの へや。色を 分けて ためよう'),
    st(PK(3, 1), 0, { colors: 3, layout: 'cols', line: 420, pockets: [P(70, 3), P(290, 3)] }, '3つの たて穴'),
    st(CO(0, 5), 0, { colors: 4, layout: 'jar', line: 430, pockets: [] }),
    st(SZ(6), 0, { colors: 4, layout: 'rooms', line: 440, pockets: [], pre: stones([60, 300]) }),
    st(SC(1000), 0, { colors: 4, layout: 'cols', line: 435, pockets: [P(180, 4)], pegs: [[100, 200, 1], [260, 200, 1]] }),
    st(BU(1), 0, { colors: 3, layout: 'jar', line: 435, pockets: [], pre: put([[0, 3, 180]]) }),
    st(PK(4, 2), 0, { colors: 3, layout: 'jar', line: 430, pockets: [P(180, 4)] }),
    st(MG(14), 0, { colors: 4, layout: 'rooms', line: 445, pockets: [], wind: 100 }),
    st(BU(1), 0, { colors: 3, layout: 'cols', line: 440, pockets: [] }, 'なんかん！ たて穴で まんまる'),
    /* 91〜100：ぜんぶ まぜ */
    st(SZ(6), 0, { colors: 4, layout: 'roof', line: 440, pockets: [], floor: WAVE, wind: 80 }, 'しかけが まざるよ'),
    st(PK(4, 2), 0, { colors: 4, layout: 'jar', line: 440, pockets: [MP(180, 4, 70, 6)] }),
    st(CO(1, 5), 0, { colors: 4, layout: 'ring', line: 435, pockets: [], wind: -100 }),
    st(SC(1200), 0, { colors: 4, layout: 'bumpers', line: 440, pockets: [MP(180, 4, 100, 6)], wind: 90 }),
    st(BU(1), 0, { colors: 4, layout: 'rooms', line: 445, pockets: [], pre: put([[0, 4, 90], [1, 4, 270]]) }),
    st(MG(15), 0, { colors: 4, layout: 'cols', line: 450, pockets: [], mv: [[180, 180, 80, 0, 4]] }),
    st(PK(4, 2), 0, { colors: 4, layout: 'gate', line: 440, pockets: [MP(180, 4, 100, 6)] }),
    st(SZ(7), 0, { colors: 3, layout: 'jar', line: 450, pockets: [], wind: 120, mv: [[180, 290, 70, 0, 4]] }),
    st(BU(2), 0, { colors: 3, layout: 'vee', line: 430, pockets: [], floor: VALLEY, stoneK: 8 }),
    st(BU(3), 0, { colors: 3, layout: 'ring', line: 430, pockets: [], floor: VALLEY, wind: 60 }, 'さいごの 大合体！ まんまるを 3つ')
  ];
  L2.forEach(function (s) { list.push(s); });
  /* 打てる数（1〜100）と「いちばん少ない発数」par：tools/apply.js が tools/tune.js の結果から 書く（上の st( ) の 数字より こちらが 正）。
     par＝色の出方（ふくろ）から 決まる 下限（下の minShots）。点数・ポケットのお題と、ボットの いちばん少ない発数が それより小さいときは 書いてある数 */
  /*LIM*/var LIM = [6,8,24,12,7,22,15,31,20,18,21,26,36,33,34,22,33,26,34,36,22,38,30,29,30,27,23,48,37,35,9,18,36,37,27,23,19,40,22,25,11,19,25,27,21,33,25,32,18,26,11,20,36,31,26,34,18,30,22,27,15,16,34,30,38,21,35,18,27,39,11,21,38,28,29,24,27,21,22,21,12,20,40,27,22,30,17,48,21,23,23,21,30,26,13,24,23,21,37,30];/*LIM*/
  /*PAR*/var PAR = [2,0,0,0,0,0,12,0,0,0,0,0,0,0,22,0,0,0,0,0,0,22,0,0,0,0,0,0,0,26,0,0,0,0,0,13,0,0,0,0,0,0,0,0,0,20,0,0,0,0,0,0,0,0,15,0,0,0,0,0,0,0,16,0,0,0,0,0,21,0,0,0,0,0,24,0,0,0,0,0,0,0,0,0,0,22,0,0,0,0,0,0,0,16,0,0,0,0,0,0];/*PAR*/
  /* ふくろ（各色2個）で 同じ色が m個 そろう いちばん早い発数 */
  function earliest(m, c) { if (m <= 0) return 0; var b = Math.ceil(m / 2) - 1; return b * 2 * c + (m - 2 * b); }
  function minShots(s) {
    var g = s.goal, c = s.ru.colors, pre = (s.ru.pre || []).filter(function (q) { return q[0] !== 9; }), big = 0, mine = 0;
    pre.forEach(function (q) { big = Math.max(big, q[1]); if (g.k === 'color' && q[0] === g.c) mine = 1; });
    if (g.k === 'merges') return Math.max(1, g.n + c - pre.length);
    if (g.k === 'color') return earliest(g.n + 1 - mine, c);
    if (g.k === 'size') return earliest(g.s - big, c);
    if (g.k === 'burst') return earliest(8 - big, c) + g.n - 1;
    if (g.k === 'pocket') return earliest(g.s - big, c) + g.n - 1;
    return Math.ceil(s.limit * 0.5);
  }
  list.forEach(function (s, i) {
    if (LIM[i]) s.limit = LIM[i]; else if (!s.limit) s.limit = 40;
    s.par = Math.min(s.limit, PAR[i] || minShots(s));
  });
  /* 1〜30 のうち 中身（お題・打てる数・盤）を 作り直したステージ。記録の引っこしで ここだけ ★を 0 にもどす */
  var REMADE = [5,6,8,11,12,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30];
  var CHAPTERS = ['おぼえる', 'いしと せまい盤', 'しあげ', 'おき玉と 新しい ならび', '山と谷の床', 'うごくピン', 'うごくポケット', 'かぜ', 'つぼと へや', 'ぜんぶ まぜ'];
  function rules(i) { var s = list[i]; return S.mix(s.ru, { limit: s.limit, goal: s.goal, stone: false, bag: true }); }
  function goalText(g) {
    if (g.k === 'size') return '大きさ' + g.s + 'の玉を 作る';
    if (g.k === 'color') return NAMES[g.c] + 'を ' + g.n + '回 合体';
    if (g.k === 'merges') return '合体を ' + g.n + '回';
    if (g.k === 'pocket') return 'ポケットに 大きさ' + g.s + '以上を ' + g.n + '個';
    if (g.k === 'burst') return 'まんまる（大きさ8）を ' + g.n + '個';
    return g.n + '点';
  }
  /* ★：「ゆとり」＝打てる数 − par（いちばん少ない発数）。のこりが ゆとりの 6わり以上 → ★3、2.5わり以上 → ★2、クリアで ★1。
     （前は 打てる数の 30%・12%。合体の回数や 大きさのお題は どうしても かかる発数が 多く、★3 に とどかない ステージが あった） */
  function stars(left, limit, par) {
    var slack = Math.max(1, limit - (par == null ? Math.ceil(limit * 0.5) : par));
    return left >= Math.max(1, Math.floor(slack * 0.6)) ? 3 : left >= Math.floor(slack * 0.25) ? 2 : 1;
  }
  function starsOf(n, left) { var s = list[n - 1]; return stars(left, s.limit, s.par); }
  window.KoroStages = { list: list, rules: rules, goalText: goalText, stars: stars, starsOf: starsOf, minShots: minShots, NAMES: NAMES, COUNT: list.length, CHAPTERS: CHAPTERS, PER: 10, REMADE: REMADE };
})();
