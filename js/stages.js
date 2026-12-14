/* ころころ合体：ステージ（30）。お題・打てる数・盤の形。DOM にはさわらない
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
    st(PK(2, 1), 12, { colors: 3, layout: 'rows2', line: 410, pockets: [P(180, 2)] }, 'ポケットは 大きい玉だけ すいこむ。小さい玉は あみの上を通る'),
    st(SZ(4), 12, { colors: 3, layout: 'diamond', line: 410, pockets: [] }),
    st(SC(300), 15, { colors: 3, layout: 'bumpers', line: 410, pockets: [P(180, 3)] }, 'ピンクの バンパーは はじく'),
    st(CO(0, 4), 24, { colors: 4, layout: 'rows2', line: 415, pockets: [] }, '色が 4つに ふえたよ'),
    st(PK(3, 2), 20, { colors: 3, layout: 'funnel', line: 410, pockets: [P(110, 3), P(250, 3)] }),
    st(BU(1), 18, { colors: 2, layout: 'rows1', line: 410, pockets: [] }, '大きさ8で まんまる！ ぱちんと消える'),
    /* 11〜20：いし・せまい */
    st(MG(8), 16, { colors: 4, layout: 'zigzag', line: 420, pockets: [], pre: stones([60, 300]) }, 'いしは 合体しない じゃま玉'),
    st(SZ(5), 20, { colors: 4, layout: 'rows3', line: 420, pockets: [] }),
    st(PK(3, 2), 36, { colors: 4, layout: 'split', line: 420, pockets: [P(90, 3), P(270, 3)] }),
    st(CO(2, 5), 27, { colors: 4, layout: 'diamond', line: 430, pockets: [], pre: stones([180]) }),
    st(SC(600), 20, { colors: 4, layout: 'bumpers', line: 430, pockets: [P(180, 4)] }),
    st(SZ(6), 14, { colors: 3, layout: 'rows2', line: 430, pockets: [], pre: stones([50, 140, 220, 310]) }, 'まんまるの となりの いしは くだける'),
    st(BU(1), 20, { colors: 3, layout: 'funnel', line: 430, pockets: [] }),
    st(MG(10), 19, { colors: 4, layout: 'rows3', line: 440, pockets: [], stoneK: 6 }, 'いしが ときどき 落ちてくる'),
    st(PK(4, 2), 28, { colors: 4, layout: 'rows2', line: 440, pockets: [P(180, 4)] }),
    st(CO(3, 6), 33, { colors: 4, layout: 'zigzag', line: 440, pockets: [], pre: stones([90, 270]) }),
    /* 21〜30：しあげ */
    st(SZ(6), 18, { colors: 4, layout: 'split', line: 445, pockets: [] }),
    st(SC(900), 25, { colors: 4, layout: 'bumpers', line: 445, pockets: [P(180, 4)], pre: stones([60, 300]), stoneK: 6 }),
    st(PK(4, 2), 30, { colors: 4, layout: 'diamond', line: 450, pockets: [P(90, 4), P(270, 4)] }),
    st(BU(1), 23, { colors: 4, layout: 'rows2', line: 450, pockets: [], pre: stones([180]) }),
    st(MG(12), 21, { colors: 5, layout: 'rows3', line: 450, pockets: [] }, '色が 5つ！'),
    st(SZ(7), 20, { colors: 4, layout: 'funnel', line: 455, pockets: [], pre: stones([60, 300]) }),
    st(CO(1, 6), 30, { colors: 4, layout: 'bumpers', line: 455, pockets: [P(180, 4)] }),
    st(PK(5, 2), 30, { colors: 4, layout: 'rows2', line: 460, pockets: [P(180, 5)], stoneK: 5 }),
    st(BU(2), 28, { colors: 3, layout: 'rows3', line: 455, pockets: [] }),
    st(SC(1200), 24, { colors: 4, layout: 'diamond', line: 445, pockets: [P(180, 4)], pre: stones([50, 310]) }, 'さいごの ころころ！')
  ];
  function rules(i) { var s = list[i]; return S.mix(s.ru, { limit: s.limit, goal: s.goal, stone: false }); }
  function goalText(g) {
    if (g.k === 'size') return '大きさ' + g.s + 'の玉を 作る';
    if (g.k === 'color') return NAMES[g.c] + 'を ' + g.n + '回 合体';
    if (g.k === 'merges') return '合体を ' + g.n + '回';
    if (g.k === 'pocket') return 'ポケットに 大きさ' + g.s + '以上を ' + g.n + '個';
    if (g.k === 'burst') return 'まんまる（大きさ8）を ' + g.n + '個';
    return g.n + '点';
  }
  function stars(left, limit) { return left >= Math.ceil(limit * 0.3) ? 3 : left >= Math.ceil(limit * 0.12) ? 2 : 1; }
  window.KoroStages = { list: list, rules: rules, goalText: goalText, stars: stars, NAMES: NAMES, COUNT: list.length };
})();
