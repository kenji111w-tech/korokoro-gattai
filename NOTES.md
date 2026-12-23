# ころころ合体：つづきの メモ（2026-12-23 100ステージ化）

## いまの形
- ステージ 100（10章×10）。31〜100 の しかけ：おき玉・新しい ならび／山と谷の床／うごくピン／うごくポケット／かぜ／つぼ・へや／まぜ。計画は docs/stages-plan.md。
- js/sim.js：layout に vee・ring・stairs・roof・slideL/R・gate・jar・rooms・cols、rules に pegs・segs・mv（うごくピン）・floor（床の形）・wind（かぜ）・bag（ふくろの色）・pockets の ax/T（うごくポケット）。
  エンドレス・今日の1回は どれも 使わない（物理も色も これまでどおり。`KINDS=random node tools/bot.js endless 6` が 前と同じ数字）。
- js/stages.js：1〜30 は st( ) の 並び、31〜100 は L2。打てる数 LIM・par（PAR）・REMADE は tools/apply.js が 書く（/*LIM*/ の間）。
- ★の きまり：ゆとり＝打てる数 − par。のこりが ゆとりの 6わり以上 ★3・2.5わり以上 ★2。
- 記録の引っこし：korokoro.stagesVer＝2。REMADE の ★だけ 0・もとは korokoro.stars_v1・reach で つづきは 遊べる・お知らせ 1回（korokoro.notice）。

## 道具
- `node tools/check.js`：すき間・しかけ・同じ結果（数秒）。
- `STAGES=5,9 node tools/tune.js 1 100 8`：打てる数 60 で greedy を 8たね → 1行1ステージ（need）。ねらい＝95%→45%（なんかん −8%）。
- `node tools/apply.js 結果… [--write]`：LIM・PAR・REMADE を stages.js へ。「気になる」が 出たら 盤を ゆるめて そのステージだけ tune し直す。
- `node tools/verify.js build 結果…`：docs/bot-results.json（テストが 読む。ステージを 変えたら 作り直す。sig が 合わないと テスト NG）。
- `python3 tools/contact.py 1 10`：盤の一覧 → shots/stages/chNN.png（コミットしない）。
- ボットは おそい（1ゲーム 5〜15秒）。ほかの作業と CPU を 分けていると 100ステージ×8たねで 1時間くらい。
  tune の結果ファイルは docs/tune/ に 置いてある（1行1ステージ。あとの行が 勝つ）。

## テスト
- `python3 tests/test_korokoro.py`・`tests/test_feel.py`・`tests/test_stages100.py`（check.js・記録・ページ・引っこし・しかけ・3サイズ）。

## 気づいたこと（直していない）
- 既定の ポケットの床（エンドレスも）：ゆるい坂なので 玉が とちゅうで ねむる（ポケットまで ころがりきらない）。物理を 変えると エンドレス・今日の1回が 変わるので さわっていない。形のある床（31〜）は すべりを よくした。
- greedy ボットは ポケットのお題が 苦手（小さい玉が あみの上に たまって ふさぐ）。ポケットのお題だけ 候補を 54 に している。
