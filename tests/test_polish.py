#!/usr/bin/env python3
"""磨き（KYUPPO WORKS 設定書 v1・カジュアル）の テスト：ころ玉の 顔（リグ）と できごとの 表情・章ごとの 盤の 絵・曲（BGM の スイッチ）・効果音・iOS の 音の もどし。
物理・点数・ルール・ステージ・今日の1回・記録は 変えていない（それは test_korokoro / test_feel / test_stages100 / tools/check.js が 見る）。
使い方: python3 tests/test_polish.py"""
import functools, http.server, os, pathlib, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kyuppo_kit_pw as KIT
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
BRAND_RIG = '/home/claude/brand/bible/kyuppo-rig.js'
fails = []
def ok(cond, msg, info=''):
    print(('  OK  ' if cond else '  NG  ') + msg + (('  … ' + str(info)) if info and not cond else ''), flush=True)
    if not cond: fails.append(msg)

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(REPO))); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]

print('[1] ファイル')
rig = REPO / 'js' / 'kyuppo-rig.js'
if os.path.exists(BRAND_RIG):
    ok(rig.read_bytes() == open(BRAND_RIG, 'rb').read(), 'js/kyuppo-rig.js は 設定書の リグと 同じ')
sz = os.path.getsize(REPO / 'audio' / 'play.m4a')
ok(300000 < sz < 520000, 'audio/play.m4a は 小さい（%d KB）' % (sz // 1024), sz)
ok((REPO / 'tools' / 'music' / 'casual_tracks.py').exists(), '曲の 作り方（tools/music/casual_tracks.py）が ある')
src = (REPO / 'js' / 'balls.js').read_text()
ok("'#000" not in src and '#2A2A3A' not in src, '黒（#000）を 使わない（輪郭は こげ茶 #5A3E2B）')

def open_page(b, settings, reduced=False):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='ja-JP', timezone_id='Asia/Tokyo',
                        reduced_motion='reduce' if reduced else 'no-preference')
    ctx.route(KIT.PATTERN, KIT._sync_handler)
    ctx.add_init_script("try{ if(!sessionStorage.getItem('__seed')){ localStorage.setItem('korokoro.settings', JSON.stringify(%s)); localStorage.setItem('korokoro.stagesVer','2'); sessionStorage.setItem('__seed','1'); } }catch(e){}" % settings)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE, wait_until='load'); pg.wait_for_timeout(500)
    return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch()
    print('[2] 顔・盤の 絵')
    ctx, pg, errs = open_page(b, '{mute:true,bgm:true,tutDone:true}')
    diff = pg.evaluate('''(()=>{ const M=['normal','blink','focused','happy','excited','worried','surprised']; const out=[];
      [0,1,2,3,4].forEach(c=>{ const set=new Set(); M.forEach(m=>{ const cv=document.createElement('canvas'); cv.width=cv.height=120; KoroBalls.draw(cv.getContext('2d'),c,60,64,34,0,0,0,m); set.add(cv.toDataURL()); }); out.push(set.size); });
      return out; })()''')
    ok(all(n == 7 for n in diff), '5色 それぞれで 7つの 表情の 絵が ちがう', diff)
    th = pg.evaluate('''(()=>{ const out=new Set(); for(let ch=0;ch<10;ch++){ const s=new KoroSim.Sim({seed:1, rules:KoroStages.rules(ch*10)}); const cv=document.createElement('canvas'); cv.width=180; cv.height=325; const g=cv.getContext('2d'); g.scale(.5,.5); s.render(g,{theme:ch}); out.add(cv.toDataURL()); } return out.size; })()''')
    ok(th == 10 and len(pg.evaluate('KoroBalls.THEMES')) == 10, '10章 それぞれ 盤の 色・もようが ちがう', th)
    # 合体で うれしい → しばらくして ふつう・あふれそう＝こまった・たまった＝びっくり（顔は 絵だけ。玉の 数・点は 前と 同じ）
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(200)
    pg.evaluate("__koro.place(0,2,120,560); __koro.place(0,2,150,470)")
    pg.wait_for_function("__koro.sim().merges>=1", timeout=5000, polling=16); pg.wait_for_timeout(60)
    ok(any(bl.get('joyT') is not None for bl in pg.evaluate("__koro.sim().balls.map(b=>({joyT:b.joyT}))")), '合体した 玉は うれしい顔（しるし）')
    m = pg.evaluate("__koro.sim().balls.find(b=>b.joyT!=null)")
    ok(m and m['n'] == 4, '合体の 大きさは これまでどおり（2＋2→4）', m)
    ok('#res-kyu' and pg.locator('#kw-mark img').count() == 1 and 'KYUPPO WORKS' in pg.inner_text('.kw-credit'), 'タイトルに KYUPPO WORKS の マーク')
    pg.evaluate("__koro.finish('line')"); pg.wait_for_timeout(300)
    ok(pg.locator('#res-kyu img').count() == 1 and pg.get_attribute('#res-kyu', 'data-face') in ('wink', 'proud'), '結果に キュッポ', pg.get_attribute('#res-kyu', 'data-face'))
    ok('1' not in pg.inner_text('#res-kyu'), 'キュッポの 番号が 文字に まざらない（img）')
    pg.evaluate('__koro.start("stage", 1)'); pg.wait_for_timeout(200); pg.evaluate("__koro.finish('clear')"); pg.wait_for_timeout(300)
    ok(pg.get_attribute('#res-kyu', 'data-face') in ('proud', 'happy'), 'ステージ クリアは うれしい／えっへん', pg.get_attribute('#res-kyu', 'data-face'))
    pg.evaluate("document.getElementById('btn-select').click()"); pg.wait_for_timeout(200)
    ok(pg.locator('#sel-grid .sel-kyu img').count() == 1, 'ステージえらびの つぎの ステージに キュッポ')
    ok(pg.get_attribute('#scr-select', 'data-ch') is not None, 'ステージえらびに 章の 色')
    ok(not errs, 'エラー 0', errs); ctx.close()

    print('[3] 曲：BGM の スイッチ・音 オフ・iOS の もどし・ファンファーレ中は 小さく')
    ctx, pg, errs = open_page(b, '{mute:false,bgm:true,tutDone:true}')
    pg.mouse.click(30, 830); pg.wait_for_timeout(200)
    info = lambda: pg.evaluate('__koroMusic()')
    pg.wait_for_function("__koroMusic().playing==='play'", timeout=8000)
    ok(info()['enabled'] and info()['playing'] == 'play', 'タイトルで 曲が 鳴る', info())
    r = info()['regions'].get('play')
    ok(r and abs((r['end'] - r['start']) - 60.0) < 0.05, 'ループは 60 秒（切れ目なし）', r)
    pg.click('#btn-bgm'); pg.wait_for_timeout(100)
    ok(not info()['enabled'] and pg.inner_text('#btn-bgm') == 'BGM オフ', 'BGM オフで 曲だけ 止まる', info())
    ok(pg.evaluate("JSON.parse(localStorage.getItem('korokoro.settings')).bgm") is False, 'BGM の 設定は のこる')
    pg.click('#btn-bgm'); pg.click('#btn-sound'); pg.wait_for_timeout(100)
    ok(not info()['enabled'], '音 オフ なら 曲も 鳴らない', info())
    pg.click('#btn-sound'); pg.wait_for_timeout(100)
    ok(info()['enabled'], '音 オン に もどすと 曲も もどる', info())
    pg.click('#btn-howto'); pg.wait_for_timeout(100)
    ok(info()['ducked'], '遊び方を 開いている 間は 曲を 小さく', info())
    pg.click('#tut-skip'); pg.wait_for_timeout(100)
    ok(not info()['ducked'], '閉じると もとの 大きさ', info())
    pg.evaluate("KoroSound.ctx().suspend()"); pg.wait_for_timeout(150)
    ok(pg.evaluate('KoroSound.state()') == 'suspended', '（止めた）')
    pg.mouse.click(30, 830); pg.wait_for_timeout(300)
    ok(pg.evaluate('KoroSound.state()') == 'running', '止まった あとは 次の タップで もどる')
    sj = (REPO / 'js' / 'sound.js').read_text()
    ok("state !== 'running'" in sj and 'audioSession' in sj, 'interrupted でも もどす・消音スイッチでも 鳴る（playback）')
    pg.evaluate('__koro.start("stage", 1)'); pg.wait_for_timeout(200)
    pg.evaluate("(()=>{ const s=__koro.sim(); s.over='clear'; s.ev.over && s.ev.over('clear'); })()"); pg.wait_for_timeout(200)
    ok(info()['ducked'], 'クリアの ファンファーレ中は 曲を 小さく', info())
    pg.wait_for_timeout(2600)
    ok(not info()['ducked'], 'ファンファーレの あとは もどる', info())
    ok(not errs, 'エラー 0', errs); ctx.close()

    print('[4] 動きを減らす：キュッポは 動かない（表情は かわる）')
    ctx, pg, errs = open_page(b, '{mute:true,tutDone:true}', reduced=True)
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100); pg.evaluate("__koro.finish('quit')"); pg.wait_for_timeout(300)
    ok(pg.evaluate("getComputedStyle(document.querySelector('#res-kyu img')).animationName") == 'none', '結果の キュッポの ふわふわは 止まる')
    pg.evaluate("document.getElementById('btn-title').click()"); pg.wait_for_timeout(100); pg.click('#btn-stage'); pg.wait_for_timeout(200)
    ok(pg.evaluate("getComputedStyle(document.querySelector('.sel-kyu')).animationName") == 'none', 'ステージえらびの キュッポも 止まる')
    ok(not errs, 'エラー 0', errs); ctx.close()
    b.close()

print('\nぜんぶ OK（NG 0）' if not fails else '\nNG %d: %s' % (len(fails), fails))
sys.exit(1 if fails else 0)
