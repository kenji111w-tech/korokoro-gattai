"""ころころ合体：ステージの盤の一覧（10ステージ＝1枚）→ shots/stages/chNN.png（コミットしない）
   python3 tools/contact.py [から章] [まで章]"""
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'shots' / 'stages'; OUT.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
a = int(sys.argv[1]) if len(sys.argv) > 1 else 1
b = int(sys.argv[2]) if len(sys.argv) > 2 else 10
JS = """(ch) => {
  const S = KoroSim, ST = KoroStages, k = 0.62, cw = Math.round(360 * k), chh = Math.round(650 * k) + 44;
  const c = document.createElement('canvas'); c.width = cw * 5 + 12; c.height = chh * 2 + 40; c.id = 'sheet';
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#2A2A3A'; g.font = '900 22px sans-serif'; g.fillText((ch * 10 + 1) + '〜' + (ch * 10 + 10) + '：' + ST.CHAPTERS[ch], 8, 26);
  for (let i = 0; i < 10; i++) {
    const n = ch * 10 + i, sim = new S.Sim({ seed: 5, rules: ST.rules(n) });
    for (let s = 0; s < 240; s++) sim.step(1 / 240);
    const x = (i % 5) * cw + 6, y = Math.floor(i / 5) * chh + 36;
    g.save(); g.translate(x, y + 40); g.scale(k, k); g.beginPath(); g.rect(0, 0, 360, 650); g.clip(); sim.render(g, { held: sim.current(), still: true }); g.restore();
    g.fillStyle = '#2A2A3A'; g.font = '900 14px sans-serif'; g.fillText((n + 1) + ' ' + ST.goalText(ST.list[n].goal), x + 2, y + 16);
    g.font = '700 12px sans-serif'; g.fillStyle = '#4A5672'; g.fillText(ST.list[n].limit + '発・' + ST.list[n].ru.colors + '色', x + 2, y + 33);
  }
  document.body.innerHTML = ''; document.body.appendChild(c); document.body.style.margin = '0';
  return [c.width, c.height];
}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    for ch in range(a - 1, b):
        pg = br.new_page(viewport={'width': 1200, 'height': 900})
        pg.goto('http://127.0.0.1:%d/index.html' % srv.server_address[1]); pg.wait_for_function('window.KoroStages')
        pg.evaluate(JS, ch)
        pg.locator('#sheet').screenshot(path=str(OUT / ('ch%02d.png' % (ch + 1))))
        pg.close(); print(OUT / ('ch%02d.png' % (ch + 1)))
    br.close()
