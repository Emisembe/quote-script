"""Cut the EFIC advert: 10 scenes + voiceover + music + overlays -> efic-advert.mp4"""
import subprocess, os, sys, json

D = os.path.dirname(os.path.abspath(__file__))
os.chdir(D)
TOTAL = 58.0
VO_DELAY = 1.0
# scene file, start, end (seconds in the final film), source offset
CUTS = [
    ('s1.mp4', 0.0, 5.9, 0.0),
    ('s2.mp4', 5.9, 8.9, 0.6),
    ('s3.mp4', 8.9, 14.5, 0.0),
    ('s4.mp4', 14.5, 18.0, 0.5),
    ('s5.mp4', 18.0, 23.1, 0.0),
    ('s6.mp4', 23.1, 28.7, 0.0),
    ('s7.mp4', 28.7, 34.9, 0.0),
    ('s8.mp4', 34.9, 41.0, 0.0),
    ('s9.mp4', 41.0, 48.2, 1.0),
    ('s10.mp4', 48.2, TOTAL, 0.0),
]
END = 's10.mp4'
_ = [
]
# overlay png, in, out
OVL = [
    ('lt_name.png', 14.8, 17.9),
    ('lt_quality.png', 18.2, 23.0),
    ('lt_logistics.png', 23.3, 28.6),
    ('lt_bpo.png', 28.9, 34.8),
    ('step1.png', 36.7, 40.9),
    ('step2.png', 38.1, 40.9),
    ('step3.png', 38.7, 40.9),
    ('step4.png', 39.8, 40.9),
    ('lt_book.png', 43.4, 47.9),
    ('end1.png', 48.4, TOTAL),
    ('end2.png', 50.2, TOTAL),
    ('end3.png', 52.3, TOTAL),
]


def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))


args = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error']
fc = []
for i, (f, a, b, off) in enumerate(CUTS):
    args += ['-i', f]
    need = b - a
    have = dur(f) - off
    speed = max(1.0, need / have)  # slow down a little if the clip is short
    base = (f'[{i}:v]trim=start={off},setpts=PTS-STARTPTS,setpts={speed:.4f}*PTS,'
            f'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,'
            f'trim=duration={need:.3f},setpts=PTS-STARTPTS,setsar=1,format=gbrp')
    if f == END:
        # end card: particles over the logo's exact navy (#142634), so the logo sits on its own colour
        fc.append(base + f',eq=brightness=-0.10:contrast=1.15[p{i}]')
        fc.append(f'color=c=0x142634:s=1920x1080:r=30:d={need:.3f},format=gbrp[n{i}]')
        fc.append(f'[n{i}][p{i}]blend=all_mode=lighten,format=yuv420p[v{i}]')
    else:
        # one shared grade: navy shadows, warm gold highlights (logo colours)
        fc.append(base + ',colorbalance=rs=-0.05:gs=-0.01:bs=0.06:rm=-0.01:bm=0.02:rh=0.05:gh=0.02:bh=-0.04,'
                  'eq=contrast=1.04:saturation=0.97,format=yuv420p' + f'[v{i}]')
n = len(CUTS)
fc.append(''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[cat]')
fc.append('[cat]vignette=PI/5,noise=alls=3:allf=t,format=yuv420p[g0]')
last = 'g0'
k = n
for j, (png, t0, t1) in enumerate(OVL):
    args += ['-loop', '1', '-framerate', '30', '-t', f'{t1 - t0:.3f}', '-i', png]
    d = t1 - t0
    fades = f'fade=t=in:st=0:d=0.45:alpha=1'
    if t1 < TOTAL:
        fades += f',fade=t=out:st={d - 0.4:.3f}:d=0.4:alpha=1'
    fc.append(f'[{k}:v]format=rgba,{fades},setpts=PTS-STARTPTS+{t0}/TB[o{j}]')
    fc.append(f"[{last}][o{j}]overlay=x=0:y='if(lt(t-{t0},0.7),24*pow(1-(t-{t0})/0.7,2),0)':eval=frame:eof_action=pass[g{j + 1}]")
    last = f'g{j + 1}'
    k += 1
fc.append(f'[{last}]fade=t=in:st=0:d=0.5,fade=t=out:st={TOTAL - 0.9}:d=0.9,format=yuv420p[vout]')
# audio
vo, mu = k, k + 1
args += ['-i', 'vo.mp3', '-i', 'music.mp3']
ms = int(VO_DELAY * 1000)
fc.append(f'[{vo}:a]aresample=48000,adelay={ms}|{ms},highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=1.6,apad=whole_dur={TOTAL},asplit=2[vo1][vo2]')
fc.append(f'[{mu}:a]aresample=48000,volume=0.9,afade=t=out:st={TOTAL - 1.5}:d=1.5,apad=whole_dur={TOTAL}[mu]')
fc.append('[mu][vo2]sidechaincompress=threshold=0.04:ratio=5:attack=30:release=450:makeup=1[duck]')
fc.append(f'[duck][vo1]amix=inputs=2:duration=first:normalize=0,atrim=0:{TOTAL},loudnorm=I=-14:TP=-1.5:LRA=9[aout]')
args += ['-filter_complex', ';'.join(fc), '-map', '[vout]', '-map', '[aout]',
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
         '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', str(TOTAL),
         sys.argv[1] if len(sys.argv) > 1 else 'efic-advert.mp4']
subprocess.run(args, check=True)
print('done')
