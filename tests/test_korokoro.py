#!/usr/bin/env python3
"""ころころ合体 の確かめ（Playwright・chromium）。
使い方: python3 tests/test_korokoro.py   （サーバーは自分で立てる。キットは手元の kenji111w-tech.github.io/kit を使う）
写真: shots/title.png・select.png・play.png・clear.png・result.png（390x844）・card.png"""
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

with sync_playwright() as p:
    b = p.chromium.launch()

    print('[読みこみ・タイトル]')
    ctx, pg, errs = open_page(b, dpr=2)
    ok(screen(pg) == 'title', 'タイトル画面が出る')
    ok(pg.locator('meta[name="kyuppo-game"][content="korokoro-gattai"]').count() == 1, 'meta kyuppo-game = korokoro-gattai')
    ok(pg.locator('#other-games-slot .kyb-bar').count() == 1, '「ほかのゲーム」の帯が空き場所に入る')
    ok(pg.locator('#scr-play[data-kyuppo-play]').count() == 1, 'ゲーム画面に data-kyuppo-play')
    ok(pg.evaluate("!!document.querySelector('link[rel=manifest]') && !!document.querySelector('link[rel=apple-touch-icon]') && !!document.querySelector('link[href=\"css/kyu-ui.css\"]')"), 'manifest・ホーム画面アイコン・kyu-ui.css')
    pg.wait_for_timeout(1500)
    pg.screenshot(path=str(SHOTS / 'title.png'))
    ok(not errs, 'ページのエラー 0 件', errs)

    print('[打つ]')
    pg.click('#btn-start'); pg.wait_for_timeout(200)
    ok(screen(pg) == 'play', '「エンドレス」でゲーム開始')
    pg.wait_for_timeout(400)
    ok(pg.evaluate("document.querySelector('.kyb-stamp').classList.contains('kyb-hide')"), 'ゲーム中は右下の刻印を隠す')
    shoot(pg, 120, 200, 300)
    pg.wait_for_timeout(60)
    ok(simv(pg, 's.shots') == 1 and simv(pg, 's.balls.length') == 1, '押して なぞって はなすと 1発 出る')
    st = simv(pg, '({x:s.balls[0].x, vx:s.balls[0].vx, vy:s.balls[0].vy})')
    ok(st['vx'] > 20 and st['vy'] > 20, 'なぞった方向（右下）へ 飛ぶ', st)
    pg.wait_for_timeout(2500)
    ok(simv(pg, 's.balls[0].y') > 500, '坂を ころがって 下の たまり場へ', simv(pg, 's.balls[0].y'))
    ok(simv(pg, 's.canShoot()'), '次を打てる')
    # タップだけ＝真下へ弱く
    shoot(pg, 300); pg.wait_for_timeout(50)
    r = simv(pg, '[s.balls[s.balls.length-1].vx, s.balls[s.balls.length-1].vy]')
    ok(abs(r[0]) < 1 and r[1] < 200, 'タップだけなら 真下へ そっと', r)
    for i in range(8):
        pg.wait_for_timeout(700); shoot(pg, 40 + i * 37, 40 + i * 37 + (i % 3 - 1) * 60, 260)
    pg.wait_for_timeout(1500)
    pg.screenshot(path=str(SHOTS / 'play.png'))
    ok(not errs, 'プレイ中 エラー 0', errs)

    print('[ガイドどおりに飛ぶ]')
    r = pg.evaluate('''(()=>{const S=KoroSim; const out=[];
      for (const [x,a,pw] of [[60,0.5,0.7],[180,0,0.3],[300,-0.9,1],[200,0.2,0.05]]) {
        const s=new S.Sim({seed:1, rules:{stone:false}}); const pts=s.predict(x,a,pw,0.7); const b=s.shoot(x,a,pw);
        let err=0; for(let i=0;i<pts.length/2;i++){ for(let k=0;k<8;k++) s.step(1/240); err=Math.max(err, Math.hypot(b.x-pts[2*i], b.y-pts[2*i+1])); }
        out.push(+err.toFixed(3)); }
      return out;})()''')
    ok(max(r) < 0.5, 'ガイドの点線と 本物の通り道が ずれない（最大 %.3f）' % max(r), r)

    print('[合体]')
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{const y=%f; __koro.place(0,1,60,y); __koro.place(0,1,89,y);})()' % FY())
    pg.wait_for_timeout(500)
    r = simv(pg, '({n:s.balls.length, size:s.balls[0]&&s.balls[0].n, r:s.balls[0]&&s.balls[0].r, merges:s.merges, score:s.score})')
    ok(r['n'] == 1 and r['size'] == 2 and r['merges'] == 1, '同じ色が ふれると 合体して 大きさ2 に', r)
    ok(r['r'] > 19, '合体すると 半径が大きくなる（15 → %.1f）' % r['r'], r)
    ok(r['score'] == 20, '合体の点 10×大きさ', r)
    pg.evaluate('(()=>{__koro.place(0,1,90,%f);})()' % (FY() - 40))
    pg.wait_for_timeout(900)
    r = simv(pg, '[s.balls.length, s.balls[0].n, s.maxSize, s.balls[0].m]')
    ok(r == [1, 3, 3, 3], 'もう1つ当てると 大きさ3（重さも 3）', r)
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{const y=%f; __koro.place(0,1,60,y); __koro.place(1,1,89,y); __koro.place(2,1,118,y); __koro.place(9,2,300,%f);})()' % (FY(), FY(2)))
    pg.wait_for_timeout(1200)
    ok(simv(pg, '[s.balls.length, s.merges]') == [4, 0], 'ちがう色・いしは 合体しない', simv(pg, '[s.balls.length, s.merges]'))
    # 重い玉は 軽い玉を おしのける
    r = pg.evaluate('''(()=>{const S=KoroSim; const run=(n)=>{ const s=new S.Sim({seed:2, rules:{stone:false, pockets:[]}});
        const a=s.add(0,n,100,560); a.vx=300; a.vy=0; const b=s.add(1,1,100+S.radius(n)+17,590); for(let i=0;i<240;i++) s.step(1/240); return b.x; };
      return [run(1), run(6)];})()''')
    ok(r[1] > r[0] + 20, '重い玉ほど ほかの玉を 遠くへ おしのける', r)
    # まんまる（大きさ8）
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{__koro.place(9,2,53,%f); __koro.place(1,4,100,%f); __koro.place(1,4,152,%f);})()' % (FY(2), FY(4), FY(4)))
    pg.wait_for_timeout(900)
    r = simv(pg, '[s.bursts, s.balls.length, s.score]')
    ok(r[0] == 1 and r[1] == 0, '大きさ8で まんまる！ 消える（となりの いしも くだける）', r)

    print('[ポケット]')
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{__koro.place(0,4,180,520);})()'); pg.wait_for_timeout(1500)
    r = simv(pg, '[s.pocketN, s.pocketed[4]||0, s.balls.length]')
    ok(r == [1, 1, 0], '大きさ4 は ポケットに すいこまれる', r)
    pg.evaluate('(()=>{__koro.place(2,3,180,540); __koro.place(1,1,110,560);})()'); pg.wait_for_timeout(1500)
    r = simv(pg, '[s.balls.length, s.pocketN, s.balls.every(b=>b.y+b.r<=606.5)]')
    ok(r == [2, 1, True], '大きさ4より小さい玉は ポケットの あみの上に のる（すいこまれない）', r)
    pg.evaluate('(()=>{__koro.place(2,1,184,%f);})()' % (FY() - 60)); pg.wait_for_timeout(1500)
    r = simv(pg, '[s.pocketN, s.pocketed[4]||0, s.balls.length]')
    ok(r == [2, 2, 1], '同じ色を当てて 大きさ4 にすると あみを ぬけて すいこまれる', r)
    print('[たまる → 結果 → もう一回]')
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{const y=%f; __koro.place(0,1,60,y); __koro.place(0,1,89,y);})()' % FY())
    pg.wait_for_timeout(500)
    pg.evaluate('(()=>{const s=__koro.sim(); for(let i=0;i<6;i++) for(let j=0;j<7;j++) __koro.place(9,2,40+j*44+(i%2)*20, 580-i*40);})()')
    pg.wait_for_function('__koro.screen()==="result"', timeout=8000)
    ok(screen(pg) == 'result', '赤い線より上まで たまると 結果画面')
    ok('たまった' in pg.inner_text('#res-reason'), '理由「赤い線まで たまった」', pg.inner_text('#res-reason'))
    sc = pg.evaluate('__koro.result().score')
    ok(sc >= 20 and pg.inner_text('#res-num') == str(sc), '結果の点数（%d）' % sc, pg.inner_text('#res-num'))
    ok(pg.is_visible('#res-newbest'), '★自己ベスト更新 が出る')
    ok(pg.evaluate("localStorage.getItem('korokoro.best')") == str(sc), 'korokoro.best に保存')
    pg.wait_for_timeout(900)
    pg.screenshot(path=str(SHOTS / 'result.png'))
    with pg.expect_download(timeout=5000) as dl:
        pg.click('#btn-save')
    d = dl.value
    data = open(d.path(), 'rb').read()
    ok(data[:8] == b'\x89PNG\r\n\x1a\n' and len(data) > 20000, '「結果を画像で保存」で PNG（%d バイト）' % len(data))
    ok(d.suggested_filename.startswith('korokoro-gattai-') and d.suggested_filename.endswith('-%d.png' % sc), 'ファイル名に点数', d.suggested_filename)
    open(SHOTS / 'card.png', 'wb').write(data)
    t0 = time.perf_counter()
    pg.click('#btn-retry')
    pg.wait_for_function('__koro.screen()==="play" && __koro.sim().score===0 && __koro.sim().t>0', timeout=3000, polling=16)
    dt = time.perf_counter() - t0
    ok(dt < 0.5, '「もう一回」から %.0f ms でゲームが動きだす（0.5秒以内）' % (dt * 1000))
    inner = pg.evaluate("(()=>{const t=performance.now(); document.getElementById('btn-title').click(); document.getElementById('btn-retry').click(); return window.__koroStartedAt - t})()")
    ok(inner < 50, 'ページの中の再開処理 %.1f ms' % inner)
    ok(not errs, '結果・もう一回 エラー 0', errs)
    ctx.close()

    print('[しずまる（ゆれない）]')
    ctx, pg, errs = open_page(b)
    r = pg.evaluate('''(()=>{const S=KoroSim, R=S.rng(5); const s=new S.Sim({seed:11, rules:{stone:false, colors:5}}); const times=[];
      for(let k=0;k<24;k++){ s.cool=0; s.shoot(30+R()*300, (R()*2-1)*0.9, R()); let t=0; while(!s.allAsleep() && t<10){ s.step(1/240); t+=1/240; } times.push(+t.toFixed(2)); }
      const pos=s.balls.map(b=>[b.x,b.y]); for(let i=0;i<240*3;i++) s.step(1/240);
      let drift=0; s.balls.forEach((b,i)=>{ drift=Math.max(drift, Math.hypot(b.x-pos[i][0], b.y-pos[i][1])); });
      return {max: Math.max(...times), avg: times.reduce((a,b)=>a+b)/times.length, drift, n:s.balls.length, over:s.over};})()''')
    ok(r['max'] <= 4.0, '打って %.2f 秒以内に ぜんぶ止まる（飛んでいる時間ふくむ・平均 %.2f 秒・4秒以内）' % (r['max'], r['avg']), r)
    ok(r['drift'] < 0.01, '止まったあと ぷるぷる しない（3秒で %.4f）' % r['drift'], r)
    r = pg.evaluate('''(()=>{const S=KoroSim; const s=new S.Sim({seed:3, rules:{stone:false, pockets:[], layout:'rows2', colors:5}});
      // ピンの真上に そっと落とす → ピンの上で止まらない
      const ps=s.pegs.map(p=>[p.x,p.y]); ps.forEach((p,i)=>{ const b=s.add(i%5,1,p[0],p[1]-40); });
      for(let i=0;i<240*6;i++) s.step(1/240); return s.balls.every(b=>b.y>s.line);})()''')
    ok(r, 'ピンの てっぺんで 止まらない（ぜんぶ 下まで ころがる）')
    ok(not errs, 'エラー 0', errs)
    ctx.close()

    print('[自己ベストの保存と読みこみ・音の設定]')
    ctx, pg, errs = open_page(b)
    pg.evaluate("localStorage.setItem('korokoro.best','1234')")
    pg.click('#btn-sound')
    pg.reload(); pg.wait_for_timeout(500)
    ok(pg.inner_text('#best-num') == '1234', '開き直しても 自己ベストが出る')
    ok(pg.inner_text('#btn-sound') == '音 オン' and pg.evaluate("JSON.parse(localStorage.getItem('korokoro.settings')).mute") is False, '音のオンオフが保存される')
    pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
    pg.evaluate('__koro.finish("quit")'); pg.wait_for_timeout(200)
    ok(pg.evaluate("localStorage.getItem('korokoro.best')") == '1234', '低い点では 自己ベストは変わらない')
    ok(not errs, 'エラー 0', errs)
    ctx.close()

    print('[今日の1回]')
    seeds = []
    for i in range(2):
        ctx, pg, errs = open_page(b)
        pg.click('#btn-daily'); pg.wait_for_timeout(150)
        ok(screen(pg) == 'play', '今日の1回 が始まる（%d回目の端末）' % (i + 1))
        seeds.append((simv(pg, 's.seed'), pg.evaluate('__koro.seq(40)')))
        if i == 0:
            pg.evaluate('__koro.finish("line")')
            ok('今日の1回' in pg.inner_text('#res-mode'), '結果に「今日の1回」')
            pg.click('#btn-title'); pg.wait_for_timeout(200)
            ok(pg.evaluate("document.getElementById('btn-daily').classList.contains('done')"), '終わったら「今日の記録」（1日1回）', pg.inner_text('#daily-sub'))
            pg.click('#btn-daily'); pg.wait_for_timeout(200)
            ok(screen(pg) == 'title', '同じ日は 2回目の今日の1回 を始めない')
            pg.reload(); pg.wait_for_timeout(400)
            ok('今日の記録' in pg.inner_text('#daily-sub'), '開き直しても 今日の記録が残る', pg.inner_text('#daily-sub'))
        ok(not errs, 'エラー 0', errs)
        ctx.close()
    ok(seeds[0] == seeds[1] and len(set(seeds[0][1])) > 1, '同じ日付なら たね（seed）と玉の色の並びが同じ')
    ctx, pg, errs = open_page(b)
    r = pg.evaluate("[__koro.jstDate(Date.UTC(2026,11,13,14,59)), __koro.jstDate(Date.UTC(2026,11,13,15,0)), __koro.dailySeed('2026-12-14')===__koro.dailySeed('2026-12-14'), __koro.dailySeed('2026-12-14')!==__koro.dailySeed('2026-12-15')]")
    ok(r == ['2026-12-13', '2026-12-14', True, True], '日付は日本時間（0時で切りかわる）・日がちがえば たねもちがう', r)
    a = pg.evaluate("(()=>{const S=KoroSim; const run=()=>{const s=new S.Sim({seed:__koro.dailySeed('2026-12-14')}); const o=[]; for(let i=0;i<30;i++){o.push(s.current()); s.cool=0; s.shoot(40+i*9%280, (i%5-2)*0.3, (i%4)/4); for(let k=0;k<300;k++) s.step(1/240);} return JSON.stringify([o, s.score, s.balls.map(b=>b.x.toFixed(6)+','+b.y.toFixed(6))]);}; return run()===run();})()")
    ok(a, '同じたね・同じ操作なら 物理も同じ結果（決まった乱数）')
    ctx.close()

    print('[遊び方]')
    ctx, pg, errs = open_page(b, seen=False)
    pg.click('#btn-start'); pg.wait_for_timeout(200)
    ok(pg.is_visible('#tut'), 'はじめて遊ぶときは 遊び方（3ステップ）が出る')
    for i in range(3): pg.click('#tut-next'); pg.wait_for_timeout(150)
    ok(screen(pg) == 'play' and not pg.is_visible('#tut'), '3ステップのあと ゲームが始まる')
    ok(not errs, 'エラー 0', errs)
    ctx.close()
    for kit in ('local', 'off'):
        ctx, pg, errs = open_page(b, kit=kit, query='?tutorial=1')
        pg.wait_for_timeout(400)
        ok(pg.is_visible('#tut'), '?tutorial=1 で遊び方が出る（キット%s）' % ('あり' if kit == 'local' else 'なし'))
        if kit == 'local':
            ok(pg.evaluate("typeof KyuppoBrand.onTutorial==='function' && KyuppoBrand.ready===true"), 'KyuppoBrand.onTutorial を登録')
        ok(not errs, 'エラー 0', errs)
        ctx.close()

    print('[キットが読めないとき]')
    ctx, pg, errs = open_page(b, kit='off')
    ok(pg.locator('.kyb-bar,.kyb-stamp').count() == 0, '帯・刻印は出ない')
    pg.click('#btn-start'); pg.wait_for_timeout(150)
    shoot(pg, 180, 200, 250); pg.wait_for_timeout(1200)
    ok(screen(pg) == 'play' and simv(pg, 's.balls.length') == 1, 'キットなしでも 遊べる')
    pg.evaluate('__koro.finish("line")'); pg.wait_for_timeout(100)
    pg.click('#btn-retry'); pg.wait_for_timeout(100)
    ok(screen(pg) == 'play', 'キットなしでも 結果→もう一回')
    ok(not errs, 'キットなし エラー 0', errs)
    ctx.close()

    print('[画面の大きさ・右下の刻印]')
    for (w, h) in [(320, 568), (375, 667), (390, 844)]:
        tag = '%dx%d' % (w, h)
        ctx, pg, errs = open_page(b, w=w, h=h)
        pg.wait_for_timeout(500)
        bad = pg.evaluate(STAMP_JS)
        ok(not bad, tag + ' タイトル：刻印がボタンに重ならない', bad)
        for bid in ('#btn-stage', '#btn-start', '#btn-daily'):
            bb = pg.locator(bid).bounding_box()
            ok(bb and bb['y'] + bb['height'] <= h, tag + ' ' + bid + ' が最初の画面に入る', bb)
        pg.click('#btn-stage'); pg.wait_for_timeout(200)
        ok(screen(pg) == 'select', tag + ' ステージえらび')
        lb = pg.locator('#sel-grid button').last.bounding_box()
        ok(lb['y'] + lb['height'] <= h and lb['x'] + lb['width'] <= w + 0.5, tag + ' 30ステージが1画面に入る', lb)
        bad = pg.evaluate(STAMP_JS)
        ok(not bad, tag + ' ステージえらび：刻印がボタンに重ならない', bad)
        pg.click('#sel-grid button >> nth=0'); pg.wait_for_timeout(300)
        gb = pg.locator('#goalbar').bounding_box(); cvb = pg.locator('#cv').bounding_box()
        ok(pg.is_visible('#goalbar') and cvb['y'] >= gb['y'] + gb['height'] - 1 and cvb['y'] + cvb['height'] <= h + 0.5, tag + ' ステージ：お題の帯と盤が画面に収まる', [gb, cvb])
        ok(pg.evaluate("document.getElementById('goalbar').scrollWidth <= document.getElementById('goalbar').clientWidth + 1"), tag + ' お題の帯が はみ出さない')
        pg.evaluate('__koro.start("normal")'); pg.wait_for_timeout(100)
        pg.evaluate("__koro.finish('quit')"); pg.click('#btn-title'); pg.wait_for_timeout(200)
        pg.click('#btn-start'); pg.wait_for_timeout(500)
        ok(pg.evaluate("document.querySelector('.kyb-stamp').classList.contains('kyb-hide')"), tag + ' ゲーム中は刻印を隠す')
        cvb = pg.locator('#cv').bounding_box(); hud = pg.locator('.hud').bounding_box()
        ok(cvb['y'] >= hud['y'] + hud['height'] - 1 and cvb['x'] >= -0.5 and cvb['x'] + cvb['width'] <= w + 0.5 and cvb['y'] + cvb['height'] <= h + 0.5, tag + ' 盤が画面に収まる', cvb)
        pg.evaluate('__koro.finish("line")')
        pg.wait_for_timeout(1200)
        bad = pg.evaluate(STAMP_JS)
        ok(not bad, tag + ' 結果：刻印がボタンに重ならない', bad)
        rb = pg.locator('#btn-retry').bounding_box()
        ok(rb['y'] + rb['height'] <= h, tag + ' 「もう一回」が最初の画面に入る', rb)
        pg.click('#btn-title'); pg.wait_for_timeout(200)
        pg.click('#btn-howto'); pg.wait_for_timeout(200)
        nb = pg.locator('#tut-next').bounding_box()
        ok(nb['y'] + nb['height'] <= h, tag + ' 遊び方の「つぎへ」が画面に入る', nb)
        ok(not errs, tag + ' エラー 0', errs)
        ctx.close()

    print('[ステージ：えらぶ・お題・クリア・失敗・保存]')
    ctx, pg, errs = open_page(b)
    ok(pg.evaluate("localStorage.getItem('korokoro.stars')") is None, 'はじめは ステージの記録なし')
    pg.click('#btn-stage'); pg.wait_for_timeout(200)
    ok(screen(pg) == 'select', 'タイトルの「ステージ」で ステージえらび')
    ok(pg.locator('#sel-grid button').count() == 10 and pg.locator('#sel-tabs button').count() == 10 and pg.evaluate('KoroStages.COUNT') == 100, 'ステージは 100（10ステージ×10ページ）')
    ok(pg.evaluate("[...document.querySelectorAll('#sel-grid button')].filter(b=>b.classList.contains('lock')).length") == 9, 'はじめは ステージ1 だけ遊べる')
    pg.click('#sel-grid button >> nth=1', force=True); pg.wait_for_timeout(150)
    ok(screen(pg) == 'select', 'まだのステージは はじまらない')
    pg.click('#sel-grid button >> nth=0'); pg.wait_for_timeout(300)
    ok(screen(pg) == 'play' and pg.is_visible('#goalbar'), 'ステージ1 が始まり お題が出る')
    lim = pg.evaluate('KoroStages.list[0].limit')
    ok('合体を 1回' in pg.inner_text('#goal-text') and pg.inner_text('#goal-prog') == '0/1' and pg.inner_text('#goal-left') == str(lim), 'お題・進み具合・のこり数', [pg.inner_text('#goal-text'), pg.inner_text('#goal-prog'), pg.inner_text('#goal-left')])
    pg.evaluate('(()=>{const s=__koro.sim(); s.queue[0]=0; s.queue[1]=1;})()')
    shoot(pg, 60); pg.wait_for_timeout(700); shoot(pg, 300); pg.wait_for_timeout(1500)
    ok(pg.inner_text('#goal-left') == str(lim - 2), '打つと のこり数がへる', pg.inner_text('#goal-left'))
    pg.evaluate('(()=>{const s=__koro.sim(); s.balls.length=0; const y=%f; __koro.place(1,1,60,y); __koro.place(1,1,89,y);})()' % FY())
    pg.wait_for_function('__koro.screen()==="result"', timeout=5000)
    ok('クリア' in pg.inner_text('#res-reason'), 'お題を達成すると クリア', pg.inner_text('#res-reason'))
    exp = pg.evaluate('KoroStages.stars(%d,%d)' % (lim - 2, lim))
    ok(pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars'))") == {'1': exp}, 'korokoro.stars に ★%d を保存（のこり %d/%d）' % (exp, lim - 2, lim), pg.evaluate("localStorage.getItem('korokoro.stars')"))
    ok(pg.inner_text('#btn-retry') == 'つぎのステージ' and pg.is_visible('#btn-select'), '「つぎのステージ」「ステージえらび」が出る')
    pg.wait_for_timeout(800)
    pg.screenshot(path=str(SHOTS / 'clear.png'))
    pg.click('#btn-retry'); pg.wait_for_timeout(300)
    ok(screen(pg) == 'play' and pg.inner_text('#goal-no') == '2', '「つぎのステージ」で ステージ2')
    # 失敗：たまる
    pg.evaluate('(()=>{for(let i=0;i<6;i++) for(let j=0;j<7;j++) __koro.place(9,2,40+j*44+(i%2)*20, 580-i*40);})()')
    pg.wait_for_function('__koro.screen()==="result"', timeout=8000)
    ok('たまった' in pg.inner_text('#res-reason') and pg.inner_text('#btn-retry') == 'もう一回', 'ステージ失敗：たまった → もう一回')
    ok('2' not in pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars'))"), '失敗したステージは 記録しない')
    pg.click('#btn-retry'); pg.wait_for_timeout(300)
    ok(screen(pg) == 'play' and pg.inner_text('#goal-no') == '2', '「もう一回」で 同じステージ')
    # 失敗：打てる数を使いきる
    pg.evaluate('(()=>{const s=__koro.sim(); s.shots=s.rules.limit-1; s.queue[0]=0; s.queue[1]=1;})()')
    shoot(pg, 180); pg.wait_for_timeout(200)
    ok(not simv(pg, 's.canShoot()') and pg.inner_text('#goal-left') == '0', 'のこり 0 で もう打てない')
    pg.wait_for_function('__koro.screen()==="result"', timeout=10000)
    ok('なくなった' in pg.inner_text('#res-reason'), 'ステージ失敗：打てる玉が なくなった', pg.inner_text('#res-reason'))
    # 保存の読みこみ
    pg.evaluate("localStorage.setItem('korokoro.stars', JSON.stringify({'1':3,'2':1}))")
    pg.reload(); pg.wait_for_timeout(500)
    ok('★ 4' in pg.inner_text('#stage-sub'), 'タイトルに ★の合計', pg.inner_text('#stage-sub'))
    pg.click('#btn-stage'); pg.wait_for_timeout(200)
    cls = pg.evaluate("[...document.querySelectorAll('#sel-grid button')].slice(0,4).map(b=>b.className)")
    ok(cls == ['clear', 'clear', 'next', 'lock'], '開き直しても クリア・つぎ・まだ が出る', cls)
    pg.evaluate("__koro.start('stage', 2)"); pg.wait_for_timeout(100)
    pg.evaluate('(()=>{const s=__koro.sim(); s.balls.length=0; __koro.place(0,2,60,%f); __koro.place(0,1,90,%f);})()' % (FY(2), FY() - 30))
    pg.wait_for_function('__koro.screen()==="result"', timeout=6000)
    ok(pg.evaluate("JSON.parse(localStorage.getItem('korokoro.stars'))['2']") == 3 and pg.is_visible('#res-newbest'), '★が ふえたら 上書き・「記録更新」')
    keys = pg.evaluate('Object.keys(localStorage)')
    ok(all(k.startswith('korokoro.') for k in keys), 'localStorage のキーは korokoro. だけ', keys)
    # 全ステージ：形が正しく作れて 最初の配置が 線より下
    r = pg.evaluate('''(()=>{const S=KoroSim, T=KoroStages, bad=[];
      for(let i=0;i<T.COUNT;i++){ const s=new S.Sim({seed:1, rules:T.rules(i)}); for(let k=0;k<240*3;k++) s.step(1/240);
        if(s.over || s.balls.some(b=>b.y-b.r<s.line)) bad.push(i+1); if(!(T.list[i].limit>0)) bad.push('limit'+(i+1)); }
      return bad;})()''')
    ok(not r, '100ステージ すべて 始めは 線より下・打てる数あり', r)
    pg.evaluate("localStorage.setItem('korokoro.stars', JSON.stringify({'1':3,'2':2,'3':3,'4':1,'5':2,'6':3,'7':2,'8':3}))")
    pg.reload(); pg.wait_for_timeout(400); pg.click('#btn-stage'); pg.wait_for_timeout(300)
    pg.screenshot(path=str(SHOTS / 'select.png'))
    ok(not errs, 'ステージ エラー 0', errs)
    ctx.close()
    b.close()

print('\n%s（NG %d）' % ('ぜんぶ OK' if not fails else 'NG あり', len(fails)))
sys.exit(1 if fails else 0)
