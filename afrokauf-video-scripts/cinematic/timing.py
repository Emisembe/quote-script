"""Find where each scene starts in one voiceover file.

We know the text of every scene, and ffmpeg tells us where the voice pauses.
Each scene start is placed on a pause, close to where the text length says it
should be; longer pauses are preferred (scenes are joined with a pause).
"""
import re
import subprocess


def pauses(mp3, noise='-38dB', d=0.3):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', mp3, '-af', 'silencedetect=noise=%s:d=%s' % (noise, d),
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    res = []
    for m in re.finditer(r'silence_end: ([0-9.]+) \| silence_duration: ([0-9.]+)', out):
        res.append((float(m.group(1)), float(m.group(2))))
    return res


def weight(vo):
    t = re.sub(r'/[^/]+/', 'Afrokauf Ferbund', vo)       # IPA brand name ~ its letters
    t = re.sub(r'\[[^\]]+\]', ' ', t)
    n = len(re.sub(r'[^A-Za-z]', '', t))
    n += 6 * len(re.findall(r'[.?!:,]', t))               # sentence breaks take time
    return n


def scene_starts(vos, mp3, total):
    sil = pauses(mp3)
    w = [weight(v) for v in vos]
    gap = 12                                              # the pause between scenes, in letters
    unit = [x + gap for x in w]
    s = sum(unit)
    est, acc = [], 0
    for u in unit[:-1]:
        acc += u
        est.append(total * acc / s)
    # dynamic programme: pick len(est) pauses in order, close to the estimate, long pauses preferred
    n, m = len(est), len(sil)
    INF = 1e9
    best = [[INF] * m for _ in range(n)]
    back = [[-1] * m for _ in range(n)]
    cost = lambda k, j: abs(sil[j][0] - est[k]) - 1.5 * min(sil[j][1], 1.2)
    for j in range(m):
        best[0][j] = cost(0, j)
    for k in range(1, n):
        run, arg = INF, -1
        for j in range(m):
            if j > 0 and best[k - 1][j - 1] < run:
                run, arg = best[k - 1][j - 1], j - 1
            if arg >= 0:
                best[k][j] = run + cost(k, j)
                back[k][j] = arg
    j = min(range(m), key=lambda j: best[n - 1][j])
    picks = []
    for k in range(n - 1, -1, -1):
        picks.append(j)
        j = back[k][j]
    picks.reverse()
    return [0.0] + [sil[p][0] - 0.05 for p in picks]
