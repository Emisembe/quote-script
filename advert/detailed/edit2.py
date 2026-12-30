"""Cut the EFIC 2-minute detailed video -> efic-detailed.mp4
Times below are written against a 2.0 s voice start and shifted by SHIFT,
so the music's big hit (90.1 s) lands on the closing 'Efic Consultancy'."""
import subprocess, os, sys

D = os.path.dirname(os.path.abspath(__file__))
os.chdir(D)
TOTAL = 104.0
SHIFT = 2.05
VO_DELAY = 2.0 + SHIFT
# file, start, end, source offset, options (flip / zoom)
C = [
    ('s1.mp4', 0.0, 4.0, 0.0, {}),            # promise
    ('n1.mp4', 4.0, 8.2, 0.0, {}),            # customers, partners, people
    ('s4.mp4', 8.2, 12.9, 0.0, {}),           # at Efic we help you keep it
    ('s2.mp4', 12.9, 13.8, 0.0, {}),          # quality
    ('s3.mp4', 13.8, 14.9, 0.0, {}),          # logistics
    ('s7.mp4', 14.9, 16.76, 3.0, {'flip': 1}),  # business processes
    ('s2.mp4', 16.76, 19.0, 1.5, {}),         # standards
    ('n2.mp4', 19.0, 23.3, 0.0, {'logo': (1430, 740, 32, 24, 150)}),          # ISO compliance
    ('s5.mp4', 23.3, 27.2, 0.0, {}),          # review systems, close gaps
    ('s4.mp4', 27.2, 31.26, 1.0, {'flip': 1, 'zoom': 1.12}),  # certification
    ('s3.mp4', 31.26, 33.9, 1.0, {}),         # every link matters
    ('n3.mp4', 33.9, 37.0, 0.0, {}),          # supplier audits
    ('n4.png', 37.0, 40.6, 0.0, {'drift': 1}),          # risk management
    ('s6.mp4', 40.6, 44.6, 0.0, {}),          # supply chain
    ('n5.mp4', 44.6, 49.67, 0.0, {}),         # trade facilitation
    ('s8.mp4', 49.67, 52.4, 2.3, {}),         # make work flow
    ('n6.png', 52.4, 57.3, 0.0, {'drift': -1}),          # project management
    ('s7.mp4', 57.3, 63.83, 0.0, {}),         # process mapping
    ('s8.mp4', 63.83, 66.9, 0.0, {}),         # four steps
    ('n7.mp4', 66.9, 70.2, 0.0, {}),          # concept
    ('n2.mp4', 70.2, 74.2, 1.0, {'flip': 1, 'zoom': 1.15, 'logo': (1430, 740, 32, 24, 150)}),  # prepare
    ('n8.mp4', 74.2, 78.7, 0.0, {}),          # execute
    ('n1.mp4', 78.7, 81.65, 1.9, {'zoom': 1.25}),  # finalise
    ('s9.mp4', 81.65, 88.04, 1.0, {}),        # book online, track live
    ('s10.mp4', 88.04, None, 0.0, {'end': 1}),  # logo
]
O = [  # png, in, out, fade
    ('lt_name.png', 8.5, 12.7, .45),
    ('tag_q.png', 12.95, 13.75, .15), ('tag_l.png', 13.85, 14.85, .15), ('tag_b.png', 14.95, 16.6, .15),
    ('t_q.png', 19.2, 30.4, .45), ('i_iso.png', 19.2, 27.0, .35), ('i_cert.png', 27.4, 30.4, .35),
    ('t_l.png', 34.1, 49.4, .45), ('i_audit.png', 34.1, 36.85, .3), ('i_risk.png', 37.2, 40.45, .3),
    ('i_chain.png', 40.85, 44.4, .3), ('i_trade.png', 44.85, 49.4, .3),
    ('t_b.png', 50.0, 63.6, .45), ('i_pm.png', 52.8, 57.1, .3), ('i_map.png', 57.5, 63.6, .3),
    ('step1.png', 66.9, 81.4, .45), ('step2.png', 70.2, 81.4, .45), ('step3.png', 74.2, 81.4, .45), ('step4.png', 78.7, 81.4, .45),
    ('lt_book.png', 82.2, 87.8, .45),
    ('end1.png', 88.1, None, .5), ('end2.png', 90.1, None, .5), ('end3.png', 93.6, None, .5),
]
sh = lambda t: TOTAL if t is None else (0.0 if t == 0 else t + SHIFT)
CUTS = [(f, sh(a), sh(b), off, o) for f, a, b, off, o in C]
OVL = [(p, sh(a), sh(b), fd) for p, a, b, fd in O]


def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))


args = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error']
fc = []
for i, (f, a, b, off, o) in enumerate(CUTS):
    need = b - a
    if f.endswith('.png'):  # still picture: slow cinematic push-in with a gentle drift
        fr = int(round(need * 30))
        args += ['-loop', '1', '-framerate', '30', '-t', f'{need:.3f}', '-i', f]
        dx = o.get('drift', 1)
        fc.append(f"[{i}:v]scale=3840:2160,zoompan=z='1.0+0.09*on/{fr}':x='iw/2-(iw/zoom/2)+{dx}*on*0.6':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30,"
                  f"trim=duration={need:.3f},setpts=PTS-STARTPTS,setsar=1,format=gbrp,"
                  "colorbalance=rs=-0.05:gs=-0.01:bs=0.06:rm=-0.01:bm=0.02:rh=0.05:gh=0.02:bh=-0.04,"
                  f"eq=contrast=1.04:saturation=0.97,format=yuv420p[v{i}]")
        continue
    args += ['-i', f]
    speed = max(1.0, need / (dur(f) - off - 0.05))
    z = o.get('zoom', 1.0)
    sc = f'scale={int(1920 * z)}:{int(1080 * z)}:force_original_aspect_ratio=increase,crop=1920:1080'
    src = f'[{i}:v]'
    if o.get('logo'):  # tracked blur over a brand logo: (x0, y0, vx, vy, size)
        x0, y0, vx, vy, s = o['logo']
        X, Y = f"'{x0}+{vx}*t-{s // 2}'", f"'{y0}+{vy}*t-{s // 2}'"
        fc.append(f'[{i}:v]split[la{i}][lb{i}];[lb{i}]crop=w={s}:h={s}:x={X}:y={Y},boxblur=24:4[lc{i}];'
                  f'[la{i}][lc{i}]overlay=x={X}:y={Y}:eval=frame[lg{i}]')
        src = f'[lg{i}]'
    base = (f'{src}trim=start={off},setpts=PTS-STARTPTS,setpts={speed:.4f}*PTS,{sc},'
            + ('hflip,' if o.get('flip') else '')
            + f'fps=30,trim=duration={need:.3f},setpts=PTS-STARTPTS,setsar=1,format=gbrp')
    if o.get('end'):
        fc.append(base + f',eq=brightness=-0.10:contrast=1.15[p{i}]')
        fc.append(f'color=c=0x142634:s=1920x1080:r=30:d={need:.3f},format=gbrp[n{i}]')
        fc.append(f'[n{i}][p{i}]blend=all_mode=lighten,format=yuv420p[v{i}]')
    else:
        fc.append(base + ',colorbalance=rs=-0.05:gs=-0.01:bs=0.06:rm=-0.01:bm=0.02:rh=0.05:gh=0.02:bh=-0.04,'
                  'eq=contrast=1.04:saturation=0.97,format=yuv420p' + f'[v{i}]')
n = len(CUTS)
fc.append(''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[cat]')
fc.append('[cat]vignette=PI/5,noise=alls=3:allf=t,format=yuv420p[g0]')
last, k = 'g0', n
for j, (png, t0, t1, fd) in enumerate(OVL):
    d = t1 - t0
    args += ['-loop', '1', '-framerate', '30', '-t', f'{d:.3f}', '-i', png]
    fades = f'fade=t=in:st=0:d={fd}:alpha=1'
    if t1 < TOTAL:
        fades += f',fade=t=out:st={d - fd:.3f}:d={fd}:alpha=1'
    slide = 0.7 if fd > 0.2 else 0.3
    fc.append(f'[{k}:v]format=rgba,{fades},setpts=PTS-STARTPTS+{t0}/TB[o{j}]')
    fc.append(f"[{last}][o{j}]overlay=x=0:y='if(lt(t-{t0},{slide}),24*pow(1-(t-{t0})/{slide},2),0)':eval=frame:eof_action=pass[g{j + 1}]")
    last, k = f'g{j + 1}', k + 1
fc.append(f'[{last}]fade=t=in:st=0:d=0.8,fade=t=out:st={TOTAL - 1.2}:d=1.2,format=yuv420p[vout]')
vo, mu = k, k + 1
args += ['-i', 'vo.mp3', '-i', 'music_ext.wav']
ms = int(VO_DELAY * 1000)
fc.append(f'[{vo}:a]aresample=48000,adelay={ms}|{ms},highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,volume=1.6,apad=whole_dur={TOTAL},asplit=2[vo1][vo2]')
fc.append(f'[{mu}:a]aresample=48000,volume=0.9,afade=t=out:st={TOTAL - 3.5}:d=3.5,apad=whole_dur={TOTAL}[mu]')
fc.append('[mu][vo2]sidechaincompress=threshold=0.04:ratio=5:attack=30:release=450:makeup=1[duck]')
fc.append(f'[duck][vo1]amix=inputs=2:duration=first:normalize=0,atrim=0:{TOTAL},loudnorm=I=-14:TP=-1.5:LRA=9[aout]')
args += ['-filter_complex', ';'.join(fc), '-map', '[vout]', '-map', '[aout]',
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
         '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', str(TOTAL),
         sys.argv[1] if len(sys.argv) > 1 else 'efic-detailed.mp4']
subprocess.run(args, check=True)
print('done')
