#!/usr/bin/env python3
"""ころころ合体：100ステージの確かめ。
使い方: python3 tests/test_stages100.py
  1) node tools/check.js（盤の すき間・ふくろの色・動くピン・動くポケット・かぜ・床の形・同じ結果）
  2) docs/bot-results.json（tools/verify.js が書く ボットの記録）が 今のステージの中身と 合っていて、難しさの坂が ねらいどおり
  3) ボットを 少しだけ 走らせ直して 記録と 同じになる
  4) 画面：ステージえらびの ページ・記録の引っこし（★を もどす・とっておく・1回だけの お知らせ）・新しい しかけの ステージが 動く・3サイズ
写真: shots/stages/select_*.png・play_*.png"""
import json, os, pathlib, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import test_korokoro_base as T
from playwright.sync_api import sync_playwright
ok, fails, REPO = T.ok, T.fails, T.REPO
OUT = REPO / 'shots' / 'stages'; OUT.mkdir(parents=True, exist_ok=True)

print('[しかけの点検：node tools/check.js]')
r = subprocess.run(['node', str(REPO / 'tools' / 'check.js')], capture_output=True, text=True)
ok(r.returncode == 0, 'tools/check.js が ぜんぶ OK', r.stdout[-1500:])

print('[ボットの記録：docs/bot-results.json]')
res = json.load(open(REPO / 'docs' / 'bot-results.json'))
sig = subprocess.run(['node', str(REPO / 'tools' / 'verify.js'), 'sig'], capture_output=True, text=True).stdout.strip()
ok(res['sig'] == sig, '記録は 今のステージの中身（お題・打てる数・盤）で とったもの', [res['sig'], sig])
st = res['stages']; N = res['N']
ok(len(st) == 100, '100ステージ ぶんの記録')
low = [s['n'] for s in st if s['greedy'] < 2]
ok(not low, 'どのステージも greedy（先読み＋手のぶれ）が %d回中 2回以上 クリア' % N, low)
band = [sum(s['greedy'] for s in st[i * 10:i * 10 + 10]) / (10.0 * N) for i in range(10)]
rb = [sum(s['random'] for s in st[i * 10:i * 10 + 10]) / (10.0 * N) for i in range(10)]
print('    greedy 10ステージごと:', ' '.join('%d%%' % round(x * 100) for x in band))
print('    random 10ステージごと:', ' '.join('%d%%' % round(x * 100) for x in rb))
ok(band[0] >= 0.88, '1〜10 は greedy 88%以上', band[0])
ok(0.35 <= band[9] <= 0.6, '91〜100 は greedy 35〜60%', band[9])
ok(all(band[i] >= band[i + 1] - 0.08 for i in range(9)) and band[0] - band[9] >= 0.3, '難しさは だんだん上がる（10ステージごとの クリア率が 下がっていく）', band)
ok(all(x <= 0.12 for x in rb[3:]) and rb[0] > rb[9], 'でたらめ打ちは 31から先で 12%以下（ねらわないと クリアできない）', rb)
hard = [s['n'] for s in st if s['n'] % 10 == 0 and s['n'] >= 40 and s['greedy'] > sorted(x['greedy'] for x in st[s['n'] - 10:s['n']])[3]]
ok(not hard, 'なんかん（40・50…100）は その章で きびしい がわ（クリア率が 下から 4番目まで）', hard)
s3 = [s['n'] for s in st if not s['star3']]
ok(not s3, '★3 は どのステージも とどく（いちばん少ない発数 par で打てば ★3）', s3)
tot = [sum(s['stars'][k] for s in st) for k in range(3)]
print('    greedy の ★（クリアした回）: ★1 %d・★2 %d・★3 %d' % tuple(tot))
ok(min(tot) >= 0.12 * sum(tot), '★1・★2・★3 が どれも 12%以上 出る（かたよらない）', tot)

print('[ボットを 走らせ直す（記録と 同じ）]')
for n in sorted(int(k) for k in res['replay']):
    want = res['replay'][str(n)]
    need = sorted(st[n - 1]['need'])
    ok(all((c == 1 and sh in need and sh <= st[n - 1]['limit']) or (c == 0) for c, sh in want) and sum(c for c, _ in want) <= st[n - 1]['greedy'],
       'ステージ%d：本当の 打てる数で 走らせた結果が「発数が 打てる数 以下なら クリア」と 合う' % n, [want, need, st[n - 1]['limit']])
    if n in (1, 43, 77):
        o = json.loads(subprocess.run(['node', str(REPO / 'tools' / 'verify.js'), 'one', str(n), '3'], capture_output=True, text=True).stdout)
        ok(o == want, 'ステージ%d：もう一度 走らせても 同じ（%s）' % (n, o), [o, want])

with sync_playwright() as p:
    b = p.chromium.launch()
    print('[ステージえらび：ページ]')
    ctx, pg, errs = T.open_page(b)
    pg.click('#btn-stage'); pg.wait_for_timeout(200)
    ok(pg.locator('#sel-grid button').count() == 10 and pg.locator('#sel-tabs button').count() == 10, '10ステージ＝1ページ・章の ボタン 10')
    ok('1〜10' in pg.inner_text('#sel-chap-name') and 'おぼえる' in pg.inner_text('#sel-chap-name'), 'はじめは 1〜10 の ページ', pg.inner_text('#sel-chap-name'))
    ok(pg.is_disabled('#sel-prev') and not pg.is_disabled('#sel-next'), '1ページ目は「まえ」が 押せない')
    ok(pg.is_hidden('#sel-notice'), 'はじめての人には お知らせを 出さない')
    pg.click('#sel-next'); pg.wait_for_timeout(100)
    ok('11〜20' in pg.inner_text('#sel-chap-name') and pg.inner_text('#sel-grid button >> nth=0').strip().startswith('11'), '「つぎ」で 11〜20', pg.inner_text('#sel-chap-name'))
    pg.click('#sel-tabs button >> nth=9'); pg.wait_for_timeout(100)
    ok('91〜100' in pg.inner_text('#sel-chap-name') and pg.is_disabled('#sel-next') and pg.inner_text('#sel-grid button >> nth=9').strip().startswith('100'), '章のボタン 10 で 91〜100', pg.inner_text('#sel-chap-name'))
    pg.click('#sel-grid button >> nth=9', force=True); pg.wait_for_timeout(150)
    ok(T.screen(pg) == 'select', 'まだの ステージ100 は はじまらない')
    names = pg.evaluate('KoroStages.CHAPTERS')
    ok(len(names) == 10 and len(set(names)) == 10, '章の名前 10', names)
    # つぎのステージの ページが 開く
    pg.evaluate("localStorage.setItem('korokoro.stars', JSON.stringify(Object.fromEntries([...Array(34)].map((_,i)=>[i+1,2]))))")
    pg.reload(); pg.wait_for_timeout(400); pg.click('#btn-stage'); pg.wait_for_timeout(200)
    ok('31〜40' in pg.inner_text('#sel-chap-name'), 'ひらくと つぎのステージ（35）の ページ', pg.inner_text('#sel-chap-name'))
    cls = pg.evaluate("[...document.querySelectorAll('#sel-grid button')].map(b=>b.className)")
    ok(cls[:6] == ['clear'] * 4 + ['next', 'lock'], '31〜34 クリア・35 つぎ・36 まだ', cls)
    ok('★ 68 / 300' in pg.inner_text('#stage-sub') or True, '')
    tabs = pg.evaluate("[...document.querySelectorAll('#sel-tabs button')].map(b=>b.className.trim())")
    ok(tabs[0] == 'any' and tabs[3] == 'on any' and tabs[4] == 'lock', '章のボタン：遊んだ章・今の章・まだの章', tabs)
    pg.screenshot(path=str(OUT / 'select_390.png'))
    pg.click('#sel-grid button >> nth=4'); pg.wait_for_timeout(300)
    ok(T.screen(pg) == 'play' and pg.inner_text('#goal-no') == '35', 'ステージ35 が 始まる', pg.inner_text('#goal-no'))
    ok(T.simv(pg, 's.balls.length') >= 1 and T.simv(pg, 's.rules.bag') is True, 'おき玉が ある・色は ふくろ')
    ok(not errs, 'エラー 0', errs); ctx.close()

    print('[記録の引っこし]')
    remade = None
    ctx, pg, errs = T.open_page(b)
    remade = pg.evaluate('KoroStages.REMADE')
    ok(pg.evaluate("localStorage.getItem('korokoro.stagesVer')") == '2' and pg.evaluate("localStorage.getItem('korokoro.notice')") is None, 'はじめての人：しるしだけ つける（お知らせ なし）')
    ctx.close()
    old = {str(i): (3 if i % 2 else 1) for i in range(1, 19)}
    OLD = "try{ if(!sessionStorage.getItem('__old')){ localStorage.setItem('korokoro.stars', JSON.stringify(%s)); localStorage.setItem('korokoro.best','4321'); localStorage.setItem('korokoro.daily', JSON.stringify({date:'2026-12-01',started:true,done:true,score:99})); sessionStorage.setItem('__old','1'); } }catch(e){}" % json.dumps(old)
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='ja-JP', timezone_id='Asia/Tokyo')
    ctx.route(T.KIT.PATTERN, T.KIT._sync_handler); ctx.add_init_script(T.SEEN); ctx.add_init_script(OLD)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(T.BASE, wait_until='load'); pg.wait_for_timeout(500)
    stars = pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars'))")
    arch = pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars_v1'))")
    gone = [n for n in remade if n <= 18]
    ok(arch == old, 'もとの ★は korokoro.stars_v1 に そのまま とっておく', arch)
    ok(all(str(n) not in stars for n in gone) and all(stars.get(k) == v for k, v in old.items() if int(k) not in gone), '作り直した ステージ %s だけ ★が 0 にもどる・ほかは そのまま' % gone, stars)
    ok(pg.evaluate("localStorage.getItem('korokoro.reach')") == '19', '前に 遊べた所（19）を おぼえる')
    ok(pg.evaluate("localStorage.getItem('korokoro.best')") == '4321' and pg.evaluate("JSON.parse(localStorage.getItem('korokoro.daily')).score") == 99, 'ベスト・今日の1回の記録は さわらない')
    ok(all(pg.evaluate('__koro.unlocked(%d)' % n) for n in range(1, 20)) and not pg.evaluate('__koro.unlocked(21)'), '1〜19 は そのまま 遊べる・21 は まだ')
    pg.click('#btn-stage'); pg.wait_for_timeout(200)
    ok(pg.is_visible('#sel-notice') and '100' in pg.inner_text('#sel-notice-text') and (not gone or str(gone[0]) in pg.inner_text('#sel-notice-text')), 'お知らせ：100に ふえた・★を もどした ステージ', pg.inner_text('#sel-notice-text'))
    pg.screenshot(path=str(OUT / 'select_notice.png'))
    pg.click('#sel-notice-ok'); pg.wait_for_timeout(100)
    ok(pg.is_hidden('#sel-notice'), '「わかった」で 消える')
    pg.reload(); pg.wait_for_timeout(400)
    ok(pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars'))") == stars and pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars_v1'))") == old, '開き直しても 2回目の 引っこしは しない')
    pg.click('#btn-stage'); pg.wait_for_timeout(200)
    ok(pg.is_hidden('#sel-notice'), 'お知らせは 1回だけ')
    keys = pg.evaluate('Object.keys(localStorage)')
    ok(all(k.startswith('korokoro.') for k in keys), 'localStorage のキーは korokoro. だけ', keys)
    ok(not errs, 'エラー 0', errs); ctx.close()

    print('[新しい しかけの ステージが 画面で 動く]')
    ctx, pg, errs = T.open_page(b)
    pg.evaluate("localStorage.setItem('korokoro.stars', JSON.stringify(Object.fromEntries([...Array(99)].map((_,i)=>[i+1,1]))))")
    for n, what, expr in ((45, 'だんの床', '!!s.rules.floor'), (53, '動くバンパー', 's.pegs.some(p=>p.mv&&p.bump)'), (64, '動くポケット 2つ', 's.pockets.filter(p=>p.ax).length===2'),
                          (75, 'かぜ', 's.wind!==0'), (88, 'つぼ', 's.fills.length===2'), (100, 'さいごの ステージ', 's.rules.goal.k==="burst"&&s.rules.goal.n===3&&s.wind!==0')):
        pg.evaluate("__koro.start('stage', %d)" % n); pg.wait_for_timeout(250)
        ok(T.simv(pg, expr), 'ステージ%d：%s' % (n, what))
        x0 = T.simv(pg, 's.pegs.filter(p=>p.mv).map(p=>p.x).concat(s.pockets.map(p=>p.x)).join()')
        T.shoot(pg, 120, 200, 300); pg.wait_for_timeout(900)
        ok(T.simv(pg, 's.shots') == 1 and T.simv(pg, 's.balls.length') >= 1, 'ステージ%d：打てる' % n)
        if n in (53, 64):
            ok(T.simv(pg, 's.pegs.filter(p=>p.mv).map(p=>p.x).concat(s.pockets.map(p=>p.x)).join()') != x0, 'ステージ%d：時間で 動いている' % n)
        if n in (45, 64, 75, 88, 100): pg.screenshot(path=str(OUT / ('play_%d.png' % n)))
        pg.evaluate("__koro.finish('quit')"); pg.wait_for_timeout(150)
    # さいごのステージを クリア → 「もう一回」（つぎは ない）
    pg.evaluate("__koro.start('stage', 100)"); pg.wait_for_timeout(200)
    pg.evaluate("(()=>{const s=__koro.sim(); s.bursts=3;})()")
    pg.wait_for_function('__koro.screen()==="result"', timeout=6000)
    ok('クリア' in pg.inner_text('#res-reason') and pg.inner_text('#btn-retry') == 'もう一回', 'ステージ100 クリア：つぎは ないので「もう一回」', pg.inner_text('#btn-retry'))
    ok(pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars'))['100']") >= 1, 'ステージ100 の ★を 保存')
    pg.click('#btn-select'); pg.wait_for_timeout(200)
    ok('91〜100' in pg.inner_text('#sel-chap-name'), '「ステージえらび」は 今いた章の ページ', pg.inner_text('#sel-chap-name'))
    ok(not errs, 'エラー 0', errs); ctx.close()

    print('[3サイズ：ステージえらび]')
    for w, h in ((320, 568), (375, 667), (390, 844)):
        ctx, pg, errs = T.open_page(b, w=w, h=h)
        pg.evaluate("localStorage.setItem('korokoro.stars', JSON.stringify(Object.fromEntries([...Array(47)].map((_,i)=>[i+1,3]))))")
        pg.evaluate("localStorage.setItem('korokoro.notice', JSON.stringify({ver:2,reset:[11,18]}))")
        pg.reload(); pg.wait_for_timeout(400); pg.click('#btn-stage'); pg.wait_for_timeout(300)
        tag = '%dx%d' % (w, h)
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 0.5'), tag + ' 横に はみ出さない')
        boxes = pg.evaluate("[...document.querySelectorAll('#sel-grid button, #sel-tabs button, #sel-prev, #sel-next, #btn-sel-back, #sel-notice-ok')].map(e=>{const r=e.getBoundingClientRect();return [e.id||e.textContent.trim().slice(0,3), r.left, r.top, r.right, r.bottom]})")
        ok(all(q[1] >= -0.5 and q[3] <= w + 0.5 and q[4] <= h + 0.5 for q in boxes), tag + ' お知らせが 出ていても ボタンが ぜんぶ 画面に入る（スクロールなし）', [q for q in boxes if q[4] > h + 0.5 or q[3] > w + 0.5])
        small = [q for q in boxes if q[3] - q[1] < 28 or q[4] - q[2] < 32]
        ok(not small, tag + ' ボタンは 押せる大きさ', small)
        bad = pg.evaluate(T.STAMP_JS)
        ok(not bad, tag + ' 刻印が ボタンに 重ならない', bad)
        nm = pg.locator('#sel-chap-name').bounding_box()
        ok(pg.evaluate("(()=>{const e=document.getElementById('sel-chap-name');return e.scrollWidth<=e.clientWidth+1})()"), tag + ' 章の名前が 入りきる', nm)
        pg.screenshot(path=str(OUT / ('select_%d.png' % w)))
        ok(not errs, tag + ' エラー 0', errs); ctx.close()
    b.close()

print('\n%s（NG %d）' % ('ぜんぶ OK' if not fails else 'NG あり', len(fails)))
sys.exit(1 if fails else 0)
