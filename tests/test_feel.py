#!/usr/bin/env python3
"""手ざわり（合体の音・ふるえ・3れんさ以上の「れんさ ボーナス ×N」）の確かめ。見た目と音だけで、点は これまでどおり。
使い方: python3 tests/test_feel.py"""
import functools, http.server, os, pathlib, socketserver, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kyuppo_kit_pw as KIT
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
fails = []


def ok(cond, msg, info=''):
    print(('  OK  ' if cond else '  NG  ') + msg + (('  … ' + str(info)) if info and not cond else ''), flush=True)
    if not cond: fails.append(msg)


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()


srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(REPO)))
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]

SPY = """window.__vib = []; window.__snd = [];
  try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (ms) { window.__vib.push(ms); return true; } }); } catch (e) {}
  try { Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive: true, isActive: true } }); } catch (e) {}
  (function wrap(){ if (!window.KoroSound) return setTimeout(wrap, 2);
    ['merge', 'combo'].forEach(function (k) { var f = KoroSound[k]; KoroSound[k] = function () { window.__snd.push([k].concat([].slice.call(arguments))); return f.apply(this, arguments); }; }); })();"""


def open_page(b, mute=False, w=390, h=844, reduced=False):
    ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, locale='ja-JP', timezone_id='Asia/Tokyo',
                        reduced_motion='reduce' if reduced else 'no-preference')
    ctx.route(KIT.PATTERN, KIT._sync_handler)
    ctx.add_init_script("try{ if(!sessionStorage.getItem('__seed')){ localStorage.setItem('korokoro.settings', JSON.stringify({mute:%s,tutDone:true})); sessionStorage.setItem('__seed','1'); } }catch(e){}" % ('true' if mute else 'false'))
    ctx.add_init_script(SPY)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE, wait_until='load')
    pg.wait_for_timeout(400)
    return ctx, pg, errs


def FY(n=1): return 606 - 15 * n ** 0.42 - 0.5


def three_at_once(pg, mode='normal'):
    pg.evaluate('__koro.start("%s")' % mode); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{const s=__koro.sim(); s.balls.length=0; window.__snd.length=0; window.__vib.length=0;'
                '__koro.place(0,2,45,%f); __koro.place(0,2,80,%f); __koro.place(1,3,235,%f); __koro.place(1,3,280,%f); __koro.place(2,1,312,%f); __koro.place(2,1,336,%f);})()'
                % (FY(2), FY(2), FY(3), FY(3), FY(1), FY(1)))
    pg.wait_for_timeout(250)


with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    print('[合体の音・ふるえ]')
    ctx, pg, errs = open_page(b)
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{window.__snd.length=0; __koro.place(0,1,60,%f); __koro.place(0,1,89,%f);})()' % (FY(), FY()))
    pg.wait_for_timeout(400)
    snd = pg.evaluate('window.__snd'); vib = pg.evaluate('window.__vib')
    ok([s[:3] for s in snd] == [['merge', 2, 1]], '合体の音（大きさ2・1れんさ）', snd)
    ok(len(vib) == 1 and 8 <= vib[0] <= 30, '合体で 短く ふるえる（%s ms）' % vib, vib)
    ok(pg.evaluate('__koro.sim().score') == 20, '点は これまでどおり（10×大きさ）')
    ok(not pg.evaluate("document.getElementById('combo').classList.contains('on')"), '1れんさでは ボーナス表示なし')
    # 大きいほど 低い音・層が ふえる（音の部品を 数える）
    r = pg.evaluate('''(async()=>{ KoroSound.unlock(); await new Promise(r=>setTimeout(r,120));
      const AC = window.AudioContext, rec = []; const co = AC.prototype.createOscillator, cb = AC.prototype.createBufferSource;
      AC.prototype.createOscillator = function(){ const o = co.call(this); const f = o.frequency.setValueAtTime.bind(o.frequency);
        o.frequency.setValueAtTime = function(v,t){ rec.push(v); return f(v,t); }; return o; };
      AC.prototype.createBufferSource = function(){ rec.push('noise'); return cb.call(this); };
      const take = (n)=>{ rec.length=0; KoroSound.merge(n,1); return rec.slice(); };
      const out = { state: KoroSound.state(), s2: take(2), s4: take(4), s7: take(7) };
      AC.prototype.createOscillator = co; AC.prototype.createBufferSource = cb; return out; })()''')
    ok(r['state'] == 'running' and r['s7'][0] < r['s4'][0] < r['s2'][0], '大きい玉ほど 低い音（%s → %s → %s Hz）' % (r['s2'][:1], r['s4'][:1], r['s7'][:1]), r)
    ok(len(r['s2']) < len(r['s4']) < len(r['s7']) and 'noise' in r['s7'], '大きい玉ほど 音の層が ふえる（%d・%d・%d）' % (len(r['s2']), len(r['s4']), len(r['s7'])), r)
    ctx.close()

    print('[3れんさ以上（同時の合体）→「れんさ ボーナス ×3」]')
    ctx, pg, errs = open_page(b)
    three_at_once(pg)
    snd = pg.evaluate('window.__snd'); vib = pg.evaluate('window.__vib')
    r = pg.evaluate('(()=>{const s=__koro.sim(); return [s.merges, s.maxChain, s.score];})()')
    ok(r[0] == 3 and r[1] == 3, '3つ 同時に合体 → 3れんさ', r)
    ok(r[2] == 2 * 20 + 2 * 60 + 3 * 20, '点は もとの れんさの かけ算だけ（40+120+60＝220・新しい点なし）', r)
    ok(pg.evaluate("document.getElementById('combo').classList.contains('on')") and '3れんさ' in pg.inner_text('#combo')
       and '×3' in pg.inner_text('#combo'), '「3れんさ！ ボーナス ×3」が出る', pg.inner_text('#combo'))
    ok(['combo', 3] in [s[:2] for s in snd], 'れんさの音（3）', snd)
    ok(sorted(s[1] for s in snd if s[0] == 'merge') == [2, 4, 6], '合体の音は 大きさを わたす（2・4・6）', snd)
    ok(len(vib) == 3 and max(vib) > min(vib), '合体ごとに ふるえる・大きいほど 少し長い', vib)
    pg.wait_for_timeout(1300)
    ok(not pg.evaluate("document.getElementById('combo').classList.contains('on')"), 'ボーナス表示は 自動で消える')
    # ステージでも 表示だけ（点は stage の お題に 影響しない＝新しい点がない）
    three_at_once(pg, 'stage')
    ok(pg.evaluate("document.getElementById('combo').classList.contains('on')"), 'ステージでも 表示（点は もとのまま）')
    ok(not errs, 'ページのエラー 0', errs)
    ctx.close()

    print('[音 オフ：音も ふるえも なし]')
    ctx, pg, errs = open_page(b, mute=True)
    three_at_once(pg)
    ok(pg.evaluate('KoroSound.isMuted()') and pg.evaluate('window.__vib.length') == 0, '音オフでは ふるえない')
    ok(pg.evaluate("document.getElementById('combo').classList.contains('on')"), '音オフでも 表示は出る')
    ctx.close()

    print('[動きを減らす・3サイズ]')
    ctx, pg, errs = open_page(b, reduced=True)
    three_at_once(pg)
    an = pg.evaluate("getComputedStyle(document.getElementById('combo')).animationName")
    ok(an == 'koroComboStill', '動きを減らす：ふくらまず 出て消えるだけ', an)
    ctx.close()
    for w, h in ((320, 568), (375, 667), (390, 844)):
        ctx, pg, errs = open_page(b, w=w, h=h)
        three_at_once(pg)
        pg.wait_for_timeout(300)
        r = pg.evaluate('''(()=>{ const c=document.getElementById('combo').getBoundingClientRect(), st=document.getElementById('stage').getBoundingClientRect();
          const hud=document.querySelector('.hud').getBoundingClientRect();
          return { inside: c.left>=st.left-0.5 && c.right<=st.right+0.5 && c.top>=hud.bottom, over: document.documentElement.scrollWidth<=innerWidth+0.5 && document.documentElement.scrollHeight<=innerHeight+0.5,
            stamp: !!document.querySelector('.kyb-stamp.kyb-hide') || !document.querySelector('.kyb-stamp') }; })()''')
        ok(r['inside'] and r['over'] and r['stamp'], '%dx%d：ボーナス表示が 盤の中・はみ出さない・刻印は隠れている' % (w, h), r)
        ctx.close()
    b.close()

print('\n%s（NG %d）' % ('ぜんぶ OK' if not fails else 'NG あり', len(fails)))
sys.exit(1 if fails else 0)
