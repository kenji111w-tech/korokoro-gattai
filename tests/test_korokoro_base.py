"""ころころ合体の テストで 共通に使う 道具（サーバー・ページを開く・打つ）"""
import functools, http.server, os, pathlib, socketserver, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kyuppo_kit_pw as KIT
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
SHOTS = REPO / 'shots'
SHOTS.mkdir(exist_ok=True)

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

SEEN = "try{ if(!sessionStorage.getItem('__seed')){ localStorage.setItem('korokoro.settings', JSON.stringify({mute:true,tutDone:true})); sessionStorage.setItem('__seed','1'); } }catch(e){}"

def open_page(b, kit='local', query='', w=390, h=844, seen=True, mobile=True, dpr=1):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=mobile, is_mobile=mobile,
                        locale='ja-JP', timezone_id='Asia/Tokyo', accept_downloads=True)
    if kit == 'off': ctx.route(KIT.PATTERN, lambda r: r.abort())
    else: ctx.route(KIT.PATTERN, KIT._sync_handler)
    if seen: ctx.add_init_script(SEEN)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def con(m):
        if m.type != 'error': return
        url = (m.location or {}).get('url', '')
        if kit == 'off' and url.startswith(KIT.PREFIX): return
        errs.append(m.text)
    pg.on('console', con)
    pg.goto(BASE + query, wait_until='load')
    pg.wait_for_timeout(600)
    return ctx, pg, errs

def screen(pg): return pg.evaluate('__koro.screen()')
def simv(pg, expr): return pg.evaluate('(()=>{const s=__koro.sim();return ' + expr + '})()')
def wpt(pg, x, y):
    """ゲームの座標 → 画面の座標"""
    box = pg.locator('#cv').bounding_box(); k = box['width'] / 360
    return box['x'] + x * k, box['y'] + y * k
def shoot(pg, x0, x1=None, y1=None):
    """x0 を押して (x1,y1) まで なぞって はなす（ゲームの座標）"""
    sx, sy = wpt(pg, x0, 62)
    pg.mouse.move(sx, sy); pg.mouse.down()
    if x1 is not None:
        ex, ey = wpt(pg, x1, y1); pg.mouse.move(ex, ey, steps=5)
    pg.mouse.up()

STAMP_JS = '''() => {
  const s = document.querySelector('.kyb-stamp'); if (!s) return ['刻印なし'];
  const r = s.getBoundingClientRect(), bad = [];
  document.querySelectorAll('button,a').forEach(e => {
    if (!e.getClientRects().length) return;
    const st = getComputedStyle(e); if (st.visibility === 'hidden' || st.display === 'none') return;
    let p = e; while (p) { if (p.hidden) return; p = p.parentElement; }
    const q = e.getBoundingClientRect(); if (!q.width || !q.height) return;
    if (q.left < r.right && q.right > r.left && q.top < r.bottom + 4 && q.bottom + 4 > r.top) bad.push(e.id || e.className);
  });
  if (document.documentElement.scrollWidth > innerWidth + 0.5) bad.push('横スクロール');
  return bad;
}'''
# 床の上（ポケットのない所）に置く高さ
def FY(n=1): return 606 - 15 * n ** 0.42 - 0.5
