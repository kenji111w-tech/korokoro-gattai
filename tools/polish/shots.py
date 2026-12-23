"""ころころ合体 磨き（設定書 v1）の 前後の 写真（390x844）→ shots/polish/<name>_<ver>.png ＋ contact_sheet.png
使い方: python3 tools/polish/shots.py [before] [after]
before は `git archive <rev> | tar -x -C /home/claude/polish_srv_koro/before`、after は この リポジトリへの リンク"""
import functools, http.server, socketserver, sys, threading, pathlib, base64, json
REPO = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / 'tests'))
import kyuppo_kit_pw as KIT
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
ROOT = '/home/claude/polish_srv_koro'
OUT = REPO / 'shots' / 'polish'; OUT.mkdir(parents=True, exist_ok=True)
VERS = sys.argv[1:] or ['before', 'after']
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
PORT = srv.server_address[1]
STARS = json.dumps({str(i): (i % 3) + 1 for i in range(1, 47)})
def snap(pg, name, ver): pg.screenshot(path=str(OUT / ('%s_%s.png' % (name, ver))))
# 盤に 玉を 置く（色, 大きさ, x, y）
FILL = "[[0,3,60,560],[1,2,120,566],[2,4,200,548],[3,1,262,572],[0,2,310,560],[4,3,90,500],[1,5,250,480],[2,1,170,500],[9,2,320,500]]"
with sync_playwright() as p:
    b = p.chromium.launch()
    for ver in VERS:
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale='ja-JP', timezone_id='Asia/Tokyo')
        ctx.route(KIT.PATTERN, KIT._sync_handler)
        ctx.add_init_script("try{ if(!sessionStorage.getItem('__seed')){ localStorage.setItem('korokoro.settings', JSON.stringify({mute:true,bgm:false,tutDone:true})); localStorage.setItem('korokoro.stagesVer','2'); localStorage.setItem('korokoro.stars', '%s'); localStorage.setItem('korokoro.best','5230'); sessionStorage.setItem('__seed','1'); } }catch(e){} window.__koroSeed=777;" % STARS)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:%d/%s/index.html' % (PORT, ver), wait_until='load')
        pg.wait_for_timeout(2600); snap(pg, '1_title', ver)
        pg.click('#btn-stage'); pg.wait_for_timeout(500); snap(pg, '2_select', ver)
        for i, n in enumerate((3, 45, 75, 88)):
            pg.evaluate('__koro.start("stage", %d)' % n); pg.wait_for_timeout(300)
            pg.evaluate("(()=>{ %s.forEach(a=>__koro.place(a[0],a[1],a[2],a[3])); })()" % FILL)
            pg.wait_for_timeout(2200)
            snap(pg, '3_stage%02d' % n, ver)
        # 合体の 瞬間・あふれそう
        pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(300)
        pg.evaluate("(()=>{ %s.forEach(a=>__koro.place(a[0],a[1],a[2],a[3])); __koro.place(0,3,60,470); })()" % FILL)
        pg.wait_for_timeout(450); snap(pg, '4_merge', ver)
        pg.evaluate("(()=>{ for(let i=0;i<7;i++) __koro.place(i%5,1+(i%3),50+i*42,150); })()"); pg.wait_for_timeout(1800); snap(pg, '5_danger', ver)
        pg.evaluate("__koro.finish('line')"); pg.wait_for_timeout(1300); snap(pg, '6_result_endless', ver)
        pg.evaluate('__koro.start("stage", 1)'); pg.wait_for_timeout(200); pg.evaluate("__koro.finish('clear')"); pg.wait_for_timeout(1300); snap(pg, '7_result_clear', ver)
        pg.evaluate("document.getElementById('btn-select').click()"); pg.wait_for_timeout(200)
        pg.evaluate("document.getElementById('btn-sel-back').click()"); pg.wait_for_timeout(200)
        pg.click('#btn-howto'); pg.wait_for_timeout(300); pg.click('#tut-next'); pg.wait_for_timeout(2000); snap(pg, '8_howto', ver)
        if ver == 'after':
            url = pg.evaluate('''()=>{ const cv=document.createElement('canvas'); cv.width=1240; cv.height=700; const c=cv.getContext('2d'); c.fillStyle='#FFF3D6'; c.fillRect(0,0,1240,700);
              const M=['normal','blink','focused','happy','excited','worried','surprised']; c.font='bold 18px sans-serif'; c.textAlign='center'; c.fillStyle='#3A2630';
              M.forEach((m,j)=>c.fillText(m,190+j*150,30));
              [0,1,2,3,4].forEach(i=>M.forEach((m,j)=>KoroBalls.draw(c,i,190+j*150,90+i*95,32,0,j+1,0,m)));
              [1,2,3,4,5,6,7,8].forEach((n,i)=>KoroBalls.draw(c,i%5,70+i*140,640,KoroSim.radius(n)*1.4,0,n,0,'normal'));
              KoroBalls.draw(c,9,60,300,30,0,0,0); return cv.toDataURL('image/png'); }''')
            (OUT / 'faces_after.png').write_bytes(base64.b64decode(url.split(',')[1]))
            # 章ごとの 盤（10章）
            url = pg.evaluate('''()=>{ const cv=document.createElement('canvas'); cv.width=5*240; cv.height=2*440; const c=cv.getContext('2d');
              for(let ch=0;ch<10;ch++){ const s=new KoroSim.Sim({seed:1, rules:KoroStages.rules(ch*10+4)}); c.save(); c.translate((ch%5)*240, Math.floor(ch/5)*440); c.scale(240/360, 240/360); s.render(c,{theme:ch}); c.restore(); }
              return cv.toDataURL('image/png'); }''')
            (OUT / 'chapters_after.png').write_bytes(base64.b64decode(url.split(',')[1]))
        print(ver, 'errors', errs); ctx.close()
    b.close()
names = sorted({f.name.rsplit('_', 1)[0] for f in OUT.glob('*_*.png') if not f.name.startswith(('contact', 'faces', 'chapters'))})
TW = 195; TH = 422
font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 16)
COLS = 3; cellw = TW * 2 + 24; cellh = TH + 30
rows = (len(names) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * cellw + 10, rows * cellh + 10), '#20202a'); d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    x0 = 10 + (i % COLS) * cellw; y0 = 10 + (i // COLS) * cellh
    d.text((x0, y0), n + '（左：前／右：後）', fill='#fff', font=font)
    for j, v in enumerate(['before', 'after']):
        f = OUT / ('%s_%s.png' % (n, v))
        if f.exists(): sheet.paste(Image.open(f).convert('RGB').resize((TW, TH)), (x0 + j * (TW + 6), y0 + 24))
sheet.save(OUT / 'contact_sheet.png')
print('sheet', OUT / 'contact_sheet.png')
