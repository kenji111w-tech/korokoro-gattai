# ころころ合体：つづきの メモ（2026-12-23 100ステージ化・とちゅう）

## いまの状態
- 100ステージ化は 終わって main に 入れた（2026-12-23）。打てる数・par・REMADE は tools/apply.js が js/stages.js に 書いたもの。
- ボットの記録 docs/bot-results.json は 本番の 打てる数で とったもの（tools/verify.js build docs/tune/tune.jsonl）。
- テスト：tests/test_korokoro.py・test_feel.py・test_stages100.py・`node tools/check.js` ぜんぶ OK。
- ステージを 直すときの 手順：盤を 直す → `STAGES=n node tools/tune.js 1 100 8 >> docs/tune/tune.jsonl`（同時に 2つ 走らせるなら 別ファイル → あとで つなぐ）→
  `node tools/apply.js docs/tune/tune.jsonl --write`（1〜30 で 盤を 直したら apply.js の BOARD に 足す）→ check.js → verify.js build → テスト。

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
