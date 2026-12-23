# ころころ合体：つづきの メモ（2026-12-23 100ステージ化・とちゅう）

## いまの状態（大事）
- **main（公開中）は 30ステージのまま（657dbb5）。100ステージ化は ブランチ `wip-stages100` に ある。まだ main に 入れては いけない**
  （31〜100 の 打てる数が 46ステージ ぶん 仮の 40 のまま・ボットの記録 docs/bot-results.json は 仮・画面テストは 最後の形で 走らせていない）。
- 終わっていること：しかけの実装（sim.js）・100ステージの中身（stages.js）・ステージえらびの ページ・記録の引っこし・★の新しい きまり・
  道具（tools/check.js・tune.js・apply.js・verify.js・contact.py）・テスト（tests/test_stages100.py）・計画（docs/stages-plan.md）。
- `node tools/check.js` は ぜんぶ OK（すき間・ふくろの色・動くピン・動くポケット・かぜ・床・同じ結果）。
- tests/test_korokoro.py は とちゅうの形で ぜんぶ OK だった（★のきまりを 変える前）。そのあと 走らせ直していない。

## のこりの 手順（この順で）
1. のこり 46ステージの tune（CPU 2コアが 空いていれば 20〜30分。3つに 分けて 走らせる）：
   ```
   STAGES=8,13,16,19,20,22,23,24,25,26,27,28,29,30,31,32 node tools/tune.js 1 100 8 >> docs/tune/tune.jsonl
   STAGES=33,34,38,43,48,53,58,60,64,65,67,68,70,73,74,78 node tools/tune.js 1 100 8 >> docs/tune/tune.jsonl
   STAGES=83,88,89,90,91,92,93,94,95,96,97,98,99,100 node tools/tune.js 1 100 8 >> docs/tune/tune.jsonl
   ```
   （同時に 同じファイルへ 書くと 行が まざるので、別々の ファイルに 出して あとで cat で つなぐ。あとの行が 勝つ）
2. `node tools/apply.js docs/tune/tune.jsonl` で 表を見る。「気になる」（クリアが足りない・打てる数が多い）ステージは
   盤を ゆるめて（赤い線を 上げる＝line の数を 小さく・色を 3つに・お題の数を 1つ へらす・いしを なくす）その ステージだけ tune し直す。
   なんかん（40・50…100）が 8/8 に なるときは 逆に きつくする（60 は 色4つに 直して まだ tune していない）。
3. `node tools/apply.js docs/tune/tune.jsonl --write`（LIM・PAR・REMADE を js/stages.js に 書く）→ `node tools/check.js`
4. `node tools/verify.js build docs/tune/tune.jsonl`（docs/bot-results.json。random も ここで 走る）
5. テスト ぜんぶ：`python3 tests/test_korokoro.py`・`tests/test_feel.py`・`tests/test_stages100.py`。
   test_stages100 の 坂の しきい（1〜10 が 88%以上・91〜100 が 35〜60%・random 31から先 12%以下・★が かたよらない）は 仮決め。
   数字が 少し 外れるだけなら ステージを 直すか、理由を 書いて しきいを 直す。
6. `python3 tools/contact.py 1 10` で 盤の一覧（shots/stages/・コミットしない）を 目で見る。
7. docs/spec.md の 7.3 ステージ表・8. ボットの結果を 100ステージに 書き直す（まだ 30 のまま）。docs/stages-plan.md に ボットの数字を 足す。
8. main に 入れる（wip-stages100 を main へ）→ push `git -c push.negotiate=true push origin main`
9. 入口：kenji111w-tech.github.io/catalog.json の ころころ合体 desc「30ステージ」→「100ステージ」→ tools/build_catalog.py → tests/test_kit.py・test_portal.py → commit・push。

## いまの形
- ステージ 100（10章×10）。31〜100：おき玉と 新しい ならび／山と谷の床／うごくピン／うごくポケット／かぜ／つぼと へや／ぜんぶ まぜ（docs/stages-plan.md）。
- js/sim.js：layout に vee・ring・stairs・roof・slideL/R・gate・jar・rooms・cols、rules に pegs・segs・mv（うごくピン）・floor（床の形）・wind（かぜ）・bag（ふくろの色）・pockets の ax/T（うごくポケット）。
  エンドレス・今日の1回は どれも 使わない（`KINDS=random node tools/bot.js endless 6` が 前と 同じ数字なのを 確かめた）。
- js/stages.js：1〜30 は st( ) の 並び、31〜100 は L2。打てる数 LIM・par（PAR）・REMADE は tools/apply.js が 書く（今は 空＝st( ) の数・31〜は 40）。
- ルールの変更（ステージだけ・理由は docs/stages-plan.md）：
  1. 色は「ふくろ」（各色2個ずつ）。前は でたらめで、引きだけで クリアできない回が あった（24＝29%・26＝25%・16＝16%・17と21＝11%）。
     かわりに 大きさ・まんまるのお題は かかる発数が ふえる → 1〜30 も 半分くらい 打てる数を 直す（REMADE＝★を もどす）。
  2. ★＝ゆとり（打てる数 − par）の 6わり以上 のこして ★3・2.5わり以上 ★2。前の きまり（打てる数の 30%）は 合体の回数のお題などで ★3 に とどかなかった（例：25）。
  3. diamond・bumpers の ピンを 少し動かした（すき間 64・62 → 68 以上。大きさ7が はさまらない）。
- 1〜30 で 盤・お題を 直したもの：5（色2・広いポケット）・8（あか3回・線400）・14（きいろ4回・線420）・16（いし2つ）・20（みどり5回・いしなし・線430）・
  21・24・26（色3つ）・22（700点・置きいしなし・線435）。tools/apply.js の BOARD と 合わせること。
- 記録の引っこし：korokoro.stagesVer＝2。REMADE の ★だけ 0・もとは korokoro.stars_v1・reach で つづきは 遊べる・お知らせ 1回（korokoro.notice）。

## ボットのこと
- greedy：位置9×打ち方4＝36（ポケットのお題だけ 位置9×向き3×強さ2＝54。ななめに弱く が ないと ポケットに 入れられない）。手のぶれ つき。先読みは 玉が ねむったら 早く切る。
- tune と verify は 同じ たね。打てる数は ボットの 打ち方を 変えないので「発数が 打てる数 以下＝クリア」（verify の replay で 走らせ直して 確かめる）。
- おそい：1ゲーム 5〜15秒。ほかの作業が CPU を 使っていると 何倍も かかる。

## 気づいたこと（直していない）
- 既定の ポケットの床（エンドレスも）：ゆるい坂なので 玉が とちゅうで ねむる。物理を 変えると エンドレス・今日の1回が 変わるので さわっていない。
- 9・13 など 前半の ポケットのお題は ボットが 苦手（小さい玉が あみの上に たまる）。前の 打てる数の ままに している。
