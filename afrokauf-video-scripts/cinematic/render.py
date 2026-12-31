# -*- coding: utf-8 -*-
"""Render one AfroKauf cinematic film from its pictures, voiceover and music.

    python3 render.py <film key> <work folder> [--preview]

The work folder holds:  img/<nn>_<ss>.png  (2048x1152 pictures from ElevenLabs)
                        audio/vo<n>.mp3, audio/mu<n>.mp3
                        logo/afrokauf-verbund-reverse@2x.png
                        times_<film key>.json  (scene start times in the voiceover, seconds)
Out: <work>/out/<film key>_1080p.mp4 (master) and <film key>_720p_drive.mp4 (under 7.5 MB).

Look: slow camera moves on every picture, thin cinema bars, soft vignette, light film
grain, brand words in Bricolage Grotesque, green and cream cards, music under the voice.
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ads  # noqa: E402

W, H, FPS = 1920, 1080, 25
BAR = 64                      # cinema bars top and bottom
LEAD, TAIL, XF = 0.6, 1.9, 0.5  # voice starts after LEAD s; film ends TAIL s after the voice; crossfade
GREEN, GOLD, CLAY, CREAM, SAND = (14, 77, 58), (233, 162, 59), (196, 85, 45), (251, 246, 238), (243, 227, 195)
FONTS = os.path.join(os.path.dirname(__file__), '..', '..', 'afrokauf-brand', 'fonts')
XB = os.path.join(FONTS, 'BricolageGrotesque-ExtraBold.ttf')
SB = os.path.join(FONTS, 'BricolageGrotesque-SemiBold.ttf')


def font(path, size):
    return ImageFont.truetype(path, size)


def ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


# ------------------------------------------------------------------ static layers
def vignette():
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2)
    v = 1 - 0.38 * np.clip((d - 0.55) / 0.9, 0, 1) ** 1.6
    return v[..., None]


def bottom_shade():
    y = np.arange(H, dtype=np.float32)
    s = 1 - 0.55 * np.clip((y - H * 0.48) / (H * 0.45), 0, 1) ** 1.3
    return s[:, None, None]


def grain(n=6, amp=3.0, seed=7):
    rng = np.random.default_rng(seed)
    g = []
    for _ in range(n):
        a = rng.normal(0, amp, (H // 2, W // 2)).astype(np.float32)
        a = np.array(Image.fromarray(a).resize((W, H), Image.BILINEAR))
        g.append(a[..., None])
    return g


def text_size(d, t, f):
    b = d.textbbox((0, 0), t, font=f)
    return b[2] - b[0], b[3] - b[1], b[1]


def words_layer(scene, card):
    """RGBA layer with the scene's words. Picture scenes: lower left. Cards: centred."""
    big, small = scene.get('text', ''), scene.get('small', '')
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    if not big and not small:
        return None
    d = ImageDraw.Draw(lay)
    if card:
        fg = CREAM if card == 'green' else GREEN
        acc = GOLD if card == 'green' else CLAY
        lines = big.split('\n')
        size = 112 if max(len(x) for x in lines) < 22 else 92 if max(len(x) for x in lines) < 30 else 78
        f, fs = font(XB, size), font(SB, 46)
        hs = [text_size(d, ln, f) for ln in lines]
        total = sum(h[1] for h in hs) + (len(lines) - 1) * int(size * 0.28) + (90 if small else 0)
        y = (H - total) // 2
        for ln, (tw, th, off) in zip(lines, hs):
            d.text(((W - tw) // 2, y - off), ln, font=f, fill=fg)
            y += th + int(size * 0.28)
        if small:
            y += 18
            d.rectangle([W // 2 - 60, y, W // 2 + 60, y + 5], fill=acc)
            tw, th, off = text_size(d, small, fs)
            d.text(((W - tw) // 2, y + 26 - off), small, font=fs, fill=acc if card == 'cream' else GOLD)
        return lay
    # picture scene: words sit low left, inside the bars, with a soft shadow
    x0, ybase = 130, H - BAR - 96
    num, rest = None, big
    parts = big.split('  ', 1)
    if parts[0].isdigit():
        num, rest = parts[0], parts[1] if len(parts) > 1 else ''
    f, fs, fn = font(XB, 84), font(SB, 50), font(XB, 150)
    blocks = []                                  # (text, font, colour) from top to bottom
    if num and not rest:                         # role number (film 2): big gold number, words under it
        blocks.append((num, fn, GOLD))
    elif rest:
        for ln in rest.split('\n'):
            blocks.append((ln, f, CREAM))
    if small:
        blocks.append((small, fs, GOLD if not num or rest else CREAM))
    hs = [text_size(d, t, fo) for t, fo, _ in blocks]
    gap = 18
    y = ybase - sum(h[1] for h in hs) - gap * (len(blocks) - 1)
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    xnum = x0
    if num and rest:                             # principle number in gold before the name
        tw, th, off = text_size(d, num, f)
        d.text((x0, y - off), num, font=f, fill=GOLD)
        sd.text((x0 + 3, y - off + 4), num, font=f, fill=(0, 0, 0, 170))
        xnum = x0 + tw + 34
    for (t, fo, col), (tw, th, off) in zip(blocks, hs):
        xx = xnum if (fo is f and num and rest) else x0
        sd.text((xx + 3, y - off + 4), t, font=fo, fill=(0, 0, 0, 170))
        d.text((xx, y - off), t, font=fo, fill=col)
        y += th + gap
    shadow = shadow.filter(ImageFilter.GaussianBlur(6))
    return Image.alpha_composite(shadow, lay)


def logo_layer(scene, logo):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    lw = 1080
    a = np.asarray(logo, dtype=np.int16)
    bgdist = np.abs(a[..., :3] - np.array(GREEN)).sum(-1)
    a = a.copy()
    a[..., 3] = np.clip((bgdist - 12) * 6, 0, 255)         # the logo's own green background becomes see-through
    logo = Image.fromarray(a.astype(np.uint8), 'RGBA')
    lg = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    y = (H - lg.height) // 2 - 50
    lay.paste(lg, ((W - lw) // 2, y))
    if scene.get('small'):
        d = ImageDraw.Draw(lay)
        fs = font(SB, 54)
        tw, th, off = text_size(d, scene['small'], fs)
        d.text(((W - tw) // 2, y + lg.height + 50 - off), scene['small'], font=fs, fill=CREAM)
    return lay


# ------------------------------------------------------------------ frames
def picture_frame(src, move, p):
    """Camera move on the still: p goes 0..1 over the scene."""
    sw, sh = src.size
    e = ease(p) * 0.6 + p * 0.4
    base = max(W / sw, H / sh)
    if move == 'in':
        z, cx, cy = 1.0 + 0.11 * e, 0.5, 0.5
    elif move == 'out':
        z, cx, cy = 1.11 - 0.11 * e, 0.5, 0.5
    elif move == 'left':
        z, cx, cy = 1.09, 0.56 - 0.12 * e, 0.5
    elif move == 'right':
        z, cx, cy = 1.09, 0.44 + 0.12 * e, 0.5
    else:  # up
        z, cx, cy = 1.09, 0.5, 0.56 - 0.12 * e
    s = base * z
    vw, vh = W / s, H / s
    x0 = min(max(cx * sw - vw / 2, 0), sw - vw)
    y0 = min(max(cy * sh - vh / 2, 0), sh - vh)
    im = src.transform((W, H), Image.AFFINE, (1 / s, 0, x0, 0, 1 / s, y0), Image.BICUBIC)
    return np.asarray(im, dtype=np.float32)


def render(key, work, preview=False):
    film = ads.FILMS[key]
    n = list(ads.FILMS).index(key) + 1
    scenes = film['scenes']
    starts = json.load(open(os.path.join(work, 'times_%s.json' % key)))
    vo = os.path.join(work, 'audio', 'vo%d.mp3' % n)
    mu = os.path.join(work, 'audio', 'mu%d.mp3' % n)
    dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                                   '-of', 'csv=p=0', f]))
    vod, mud = dur(vo), dur(mu)
    total = LEAD + vod + TAIL
    t0 = [0.0] + [LEAD + s for s in starts[1:]]
    t1 = t0[1:] + [total]
    logo = Image.open(os.path.join(work, 'logo', 'afrokauf-verbund-reverse@2x.png')).convert('RGBA')
    vig, shade, gr = vignette(), bottom_shade(), grain()
    bars = np.ones((H, W, 1), np.float32)
    bars[:BAR] = 0
    bars[H - BAR:] = 0

    prep = []
    for i, sc in enumerate(scenes):
        card = sc.get('card') if not sc.get('img') else None
        item = {'card': card, 'move': sc.get('move', 'in')}
        if sc.get('img'):
            item['src'] = Image.open(os.path.join(work, 'img', '%02d_%02d.png' % (n, i))).convert('RGB')
            wl = words_layer(sc, None)
        elif sc.get('text') == 'LOGO':
            wl = logo_layer(sc, logo)
        else:
            wl = words_layer(sc, card)
        if wl is not None:
            a = np.asarray(wl, dtype=np.float32)
            item['wrgb'], item['wa'] = a[..., :3], a[..., 3:] / 255.0
        prep.append(item)

    def scene_frame(i, t):
        it, a, b = prep[i], t0[i], t1[i]
        p = (t - a + XF) / (b - a + 2 * XF)
        if 'src' in it:
            fr = picture_frame(it['src'], it['move'], p)
            if 'wa' in it:
                fr = fr * shade
        else:
            bg = GREEN if it['card'] in ('green', None) else CREAM
            fr = np.empty((H, W, 3), np.float32)
            fr[:] = bg
            # a faint gold glow that breathes on the cards
            fr = fr * (0.9 + 0.1 * vig)
        if 'wa' in it:
            k = ease((t - a - 0.2) / 0.55) * (1 - ease((t - (b - 0.35)) / 0.35))
            if i == len(prep) - 1:
                k = ease((t - a - 0.2) / 0.7)
            rise = int(22 * (1 - ease((t - a - 0.2) / 0.7)))
            wr, wa = it['wrgb'], it['wa'] * k
            if rise:
                wr = np.roll(wr, rise, axis=0)
                wa = np.roll(wa, rise, axis=0)
            fr = fr * (1 - wa) + wr * wa
        return fr

    out = os.path.join(work, 'out')
    os.makedirs(out, exist_ok=True)
    silent = os.path.join(out, key + '_video.mp4')
    nframes = int(total * FPS) if not preview else int(6 * FPS)
    enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                            '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-', '-c:v', 'libx264',
                            '-preset', 'medium', '-crf', '22', '-pix_fmt', 'yuv420p', silent],
                           stdin=subprocess.PIPE)
    for fi in range(nframes):
        t = fi / FPS
        i = max(k for k in range(len(t0)) if t0[k] <= t)
        fr = scene_frame(i, t)
        # crossfade into the next scene during the last XF seconds
        if i + 1 < len(prep) and t > t1[i] - XF:
            k = ease((t - (t1[i] - XF)) / XF)
            fr = fr * (1 - k) + scene_frame(i + 1, t) * k
        # fade from black at the start
        if t < 0.8:
            fr = fr * ease(t / 0.8)
        fr = fr * vig + gr[fi % len(gr)]
        fr = fr * bars
        enc.stdin.write(np.clip(fr, 0, 255).astype(np.uint8).tobytes())
    enc.stdin.close()
    enc.wait()

    # ---- sound: voice on top, music under it (ducked while the voice speaks), loud enough for phones
    tempo = min(1.0, max(0.94, mud / total)) if mud < total else 1.0
    final = os.path.join(out, key + '_1080p.mp4')
    # steady_voice films: even out the voice level so no line drops to a whisper
    lev = 'dynaudnorm=f=200:g=11:p=0.9:m=6,acompressor=threshold=0.125:ratio=3:attack=8:release=180:makeup=1.5,' \
        if ads.FILMS[key].get('steady_voice') else ''
    flt = ('[1:a]' + lev + 'adelay=%d|%d,apad,atrim=0:%.2f,asplit=2[v][sc];'
           '[2:a]atempo=%.4f,volume=0.42,afade=t=in:d=0.8,afade=t=out:st=%.2f:d=2.4,apad,atrim=0:%.2f[m];'
           '[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=500[md];'
           '[v][md]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11[a]'
           % (LEAD * 1000, LEAD * 1000, total, tempo, total - 2.4, total))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', silent, '-i', vo, '-i', mu,
                    '-filter_complex', flt, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac',
                    '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', final], check=True)
    os.remove(silent)
    if preview:
        return final
    # ---- small copy for Google Drive (upload limit about 7.5 MB): 720p, two-pass to a size target
    target_bytes = 7.0e6
    abr = 96e3
    vbr = int((target_bytes * 8 / total - abr) * 0.97)
    small = os.path.join(out, key + '_720p_drive.mp4')
    common = ['-vf', 'hqdn3d=2:2:4:4,scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow',
              '-b:v', str(vbr), '-pix_fmt', 'yuv420p']
    log = os.path.join(out, key + '_2pass')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', final] + common +
                   ['-pass', '1', '-passlogfile', log, '-an', '-f', 'mp4', os.devnull], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', final] + common +
                   ['-pass', '2', '-passlogfile', log, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart',
                    small], check=True)
    for f in os.listdir(out):
        if f.startswith(key + '_2pass'):
            os.remove(os.path.join(out, f))
    return final, small


if __name__ == '__main__':
    print(render(sys.argv[1], sys.argv[2], preview='--preview' in sys.argv))
