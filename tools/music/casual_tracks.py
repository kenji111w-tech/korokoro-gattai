# つみつみキュッポ・ころころ合体 の オリジナル曲（作曲・編曲・音づくり：このファイルと synth.py で。サンプル素材なし）
# 使い方：python3 casual_tracks.py [tsumi koro]   → out/tsumi-play.wav・out/koro-play.wav
#   tsumi ＝「つみつみ おひさま タワー」 G メジャー 124 BPM 32小節（61.94 秒）
#            積み木の「コトン」：木の ブロック・ピチカートの ベース・マリンバ・口笛。8小節ごとに 上がっていく ふし（積み上がる）
#   koro  ＝「ころころ ぽよん」        F メジャー 128 BPM 32小節（60.0 秒）
#            玉が ころがって くっつく：8分で ころがる セレスタ・ぽよんと はねる ベース・あわの「ぽこっ」
# どれも 前奏なしで 頭から切れ目なくループ（曲の余韻を ループの頭に重ねる）
import sys, os, time
from synth import Song, midi, master, write_wav, SR, seq
from tracks import chord, OUT


def low(c, top='E3'):
    root, tones = chord(c, 3)
    if root > midi(top):
        root -= 12; tones = [t - 12 for t in tones]
    return root, tones


def beats(text):
    return sum(float(tok.split('/')[1]) for tok in text.split())


def tsumi():
    S = Song(124, 32 * 4)
    prog = ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'D',
            'Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'D',
            'C', 'D', 'Bm', 'Em', 'Am', 'D', 'G', 'D',
            'C', 'G', 'Am', 'Em', 'C', 'G', 'Am', 'D7']
    for bar, c in enumerate(prog):
        b0 = bar * 4; sec = bar // 8
        root, tones = low(c)
        for bt, off, v in ((0, 0, 0.95), (1, 7, 0.55), (2, 0, 0.8), (2.5, 12, 0.5), (3, 7, 0.6)):
            S.note('bass', 'pizz', b0 + bt, 0.42, root - 12 + off + (12 if root < midi('C3') else 0), v)
        hi = sorted(t + 12 for t in tones[:3])
        for k in range(4):
            for j, m in enumerate(hi):
                S.note('gtr', 'pluck', b0 + k + 0.5 + j * 0.014, 0.26, m, 0.42 if k % 2 else 0.5)
        if sec in (1, 3):
            for m in hi:
                S.note('pad', 'strings', b0, 4.0, m, 0.24, bright=0.25, att=0.4)
        # 木の ブロック（コトン・コトン）：積み木
        S.hit('drm', 'softkick', b0, 0.85); S.hit('drm', 'softkick', b0 + 2.5, 0.5)
        for bt, v in ((1, 0.45), (3, 0.5), (3.75, 0.3)):
            S.hit('blk', 'tick' if sec % 2 == 0 else 'rim', b0 + bt, v)
        if sec >= 1:
            S.hit('drm', 'clap', b0 + 1, 0.34); S.hit('drm', 'clap', b0 + 3, 0.4)
        for k in range(8):
            S.hit('shk', 'shaker', b0 + k * 0.5, 0.5 if k % 2 else 0.26)
        if bar % 8 == 7:   # のぼる 合図（積み上がる）
            S.line('up', 'marimba', b0 + 2, 'D5/.25 G5/.25 B5/.25 D6/.25 G6/1', 0.45)
    A = ('D5/.5 G5/.5 r/.5 G5/.5 B5/1 A5/1 F#5/.5 A5/.5 r/.5 A5/.5 D6/1 C6/.5 B5/.5 G5/1 E5/1 B4/1 E5/1 G5/3 r/1 '
         'D5/.5 G5/.5 r/.5 G5/.5 B5/1 D6/1 C6/.5 B5/.5 A5/1 F#5/1 D5/1 E5/1 G5/1 C6/1 B5/.5 A5/.5 A5/2 r/1 D5/1')
    B = ('B4/1.5 E5/.5 G5/2 E5/1 G5/1 C6/2 B5/1.5 A5/.5 G5/1 D5/1 F#5/3 r/1 '
         'B4/1.5 E5/.5 G5/1 B5/1 C6/1 B5/1 A5/1 G5/1 E5/1 G5/1 A5/1 C6/1 B5/1 A5/1 F#5/1 D5/1')
    C = ('C5/.5 E5/.5 G5/.5 C6/.5 B5/1 G5/1 D5/.5 F#5/.5 A5/.5 D6/.5 C6/1 A5/1 B4/.5 D5/.5 F#5/.5 B5/.5 A5/1 F#5/1 G5/2 E5/2 '
         'A5/.5 C6/.5 E6/.5 C6/.5 A5/1 G5/1 F#5/1 A5/1 D6/2 B5/.5 D6/.5 G6/1 D6/.5 B5/.5 G5/1 A5/1 B5/.5 A5/.5 F#5/1 D5/1')
    D = ('E5/1 G5/1 C6/1.5 B5/.5 B5/1 D6/1 G5/2 A5/1 C6/1 E6/1.5 D6/.5 B5/3 r/1 '
         'E5/1 G5/1 C6/1 E6/1 D6/1 B5/1 G5/1 B5/1 C6/1 A5/1 E5/1 A5/1 F#5/1 A5/1 C6/1 D6/1')
    for t in (A, B, C, D): assert beats(t) == 32, beats(t)
    S.line('lead', 'marimba', 0, A, 0.9, legato=0.9)
    S.line('lead2', 'whistle', 0, A, 0.3, transpose=-12, legato=0.85)
    S.line('wh', 'whistle', 32, B, 0.75, legato=0.93)
    S.line('lead2', 'marimba', 32, B, 0.3, transpose=-12, legato=0.9)
    S.line('lead', 'marimba', 64, C, 0.9, legato=0.9)
    S.line('glk', 'glock', 64, C, 0.26, transpose=12)
    S.line('wh', 'reed', 96, D, 0.68, legato=0.93, kind='flute')
    S.line('lead2', 'marimba', 96, D, 0.34, legato=0.9)
    x = S.mix({'bass': 0.7, 'gtr': 0.42, 'pad': 0.42, 'drm': 0.5, 'blk': 0.55, 'shk': 1.0, 'up': 0.6, 'lead': 1.0, 'lead2': 0.6, 'wh': 0.85, 'glk': 0.7},
              {'bass': 0.08, 'gtr': 0.2, 'pad': 0.4, 'drm': 0.1, 'blk': 0.15, 'shk': 0.1, 'up': 0.4, 'lead': 0.3, 'lead2': 0.3, 'wh': 0.35, 'glk': 0.45},
              rev_time=1.8, rev_gain=0.34)
    return master(x, drive=1.4), 0.0


def koro():
    S = Song(128, 32 * 4)
    prog = ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C',
            'Dm', 'Am', 'Bb', 'F', 'Gm', 'C', 'F', 'C',
            'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'F', 'F',
            'Bb', 'F', 'Gm', 'Dm', 'Bb', 'C', 'Gm', 'C7']
    for bar, c in enumerate(prog):
        b0 = bar * 4; sec = bar // 8
        root, tones = low(c)
        # ぽよんと はねる ベース
        for bt, off, v in ((0, 0, 0.95), (0.75, 0, 0.45), (1.5, 12, 0.55), (2, 0, 0.8), (3, 7, 0.6), (3.5, 12, 0.45)):
            S.note('bass', 'pickbass', b0 + bt, 0.4, root - 12 + off + (12 if root < midi('C3') else 0), v)
        hi = sorted(t + 12 for t in tones[:3])
        for bt, v in ((0.5, 0.4), (1.5, 0.34), (2.5, 0.4), (3.5, 0.34)):
            for m in hi:
                S.note('ep', 'ep', b0 + bt, 0.5, m, v)
        # ころがる 8分（マレット）
        up = sorted(t + 24 for t in tones[:3])
        pat = [up[0], up[1], up[2], up[1] + 12 if sec == 2 else up[1], up[0] + 12, up[2], up[1], up[2]]
        for k, m in enumerate(pat):
            S.note('mal', 'mallet', b0 + k * 0.5, 0.35, m, 0.3 if k % 2 else 0.38)
        S.hit('drm', 'softkick', b0, 0.85); S.hit('drm', 'softkick', b0 + 2, 0.6)
        if sec >= 1:
            S.hit('drm', 'clap', b0 + 1, 0.38); S.hit('drm', 'clap', b0 + 3, 0.44)
        else:
            S.hit('drm', 'rim', b0 + 1, 0.3); S.hit('drm', 'rim', b0 + 3, 0.34)
        for k in range(8):
            S.hit('shk', 'shaker', b0 + k * 0.5, 0.5 if k % 2 else 0.24)
        if bar % 2 == 1:   # あわの「ぽこっ」（合体）
            S.hit('bub', 'bubble', b0 + 3.5, 0.5)
        if bar % 8 == 7:
            S.line('up', 'glock', b0 + 2, 'C6/.25 F6/.25 A6/.25 C7/1.25', 0.4)
    A = ('A5/.5 G5/.5 F5/.5 G5/.5 A5/1 C6/1 G5/.5 F5/.5 E5/.5 F5/.5 G5/2 F5/.5 E5/.5 D5/.5 E5/.5 F5/1 A5/1 D6/2 C6/1 r/1 '
         'A5/.5 G5/.5 F5/.5 G5/.5 A5/1 C6/1 E6/1 D6/.5 C6/.5 G5/2 F5/1 G5/1 A5/1 Bb5/1 C6/1 r/.5 C6/.5 C6/2')
    B = ('F5/1.5 A5/.5 D6/2 C6/1 A5/1 E5/2 D5/1 F5/1 Bb5/1 A5/1 A5/3 r/1 '
         'G5/1.5 Bb5/.5 D6/2 C6/1 Bb5/1 G5/1 E5/1 F5/1 A5/1 C6/1 A5/1 G5/3 r/1')
    C = ('D6/.5 r/.5 D6/.5 C6/.5 Bb5/1 F5/1 E6/.5 r/.5 E6/.5 D6/.5 C6/1 G5/1 C6/.5 B5/.5 C6/.5 E6/.5 A5/2 F5/.5 A5/.5 D6/.5 F6/.5 E6/1 D6/1 '
         'Bb5/.5 D6/.5 G6/1 F6/.5 E6/.5 D6/1 C6/1 E6/1 G6/2 F6/1 C6/1 A5/1 F5/1 A5/.5 C6/.5 F6/1 r/2')
    D = ('D5/1 F5/1 Bb5/1.5 A5/.5 A5/1 C6/1 F5/2 G5/1 Bb5/1 D6/1.5 C6/.5 A5/3 r/1 '
         'D6/1 C6/1 Bb5/1 D6/1 C6/1 Bb5/1 G5/1 E5/1 D5/1 G5/1 Bb5/1 D6/1 C6/1 Bb5/1 G5/1 E5/1')
    for t in (A, B, C, D): assert beats(t) == 32, beats(t)
    S.line('lead', 'celesta', 0, A, 0.8, legato=0.95)
    S.line('lead2', 'marimba', 0, A, 0.35, transpose=-12, legato=0.9)
    S.line('wh', 'whistle', 32, B, 0.72, legato=0.93)
    S.line('lead', 'marimba', 64, C, 0.85, legato=0.9)
    S.line('glk', 'glock', 64, C, 0.24, transpose=12)
    S.line('wh', 'reed', 96, D, 0.66, legato=0.93, kind='flute')
    S.line('lead2', 'celesta', 96, D, 0.4, legato=0.95)
    x = S.mix({'bass': 0.68, 'ep': 0.45, 'mal': 0.6, 'drm': 0.5, 'shk': 1.0, 'bub': 0.7, 'up': 0.6, 'lead': 1.0, 'lead2': 0.6, 'wh': 0.85, 'glk': 0.7},
              {'bass': 0.05, 'ep': 0.35, 'mal': 0.35, 'drm': 0.1, 'shk': 0.1, 'bub': 0.4, 'up': 0.45, 'lead': 0.4, 'lead2': 0.3, 'wh': 0.38, 'glk': 0.45},
              rev_time=2.0, rev_gain=0.36)
    return master(x, drive=1.35), 0.0


TRACKS = {'tsumi': tsumi, 'koro': koro}

if __name__ == '__main__':
    for name in sys.argv[1:] or TRACKS:
        t0 = time.time()
        x, intro = TRACKS[name]()
        write_wav(os.path.join(OUT, name + '-play.wav'), x)
        print(name, '%.3fs' % (len(x) / SR), 'render %.1fs' % (time.time() - t0), flush=True)
