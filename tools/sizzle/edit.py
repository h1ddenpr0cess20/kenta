import json, subprocess, sys, os
FPS = 30
T = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
os.makedirs('build', exist_ok=True)
def run(args):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-y'] + args)
    if r.returncode: sys.exit(r.returncode)

# ---- video: one clip per segment, then concat
clips, t = [], 0.0
sfx = []
for i, s in enumerate(T['video']):
    out = f'build/seg{i:02d}.mp4'
    n = round(s['dur'] * FPS)
    ins, fc = [], []
    if 'src' in s:
        ins += ['-framerate', str(FPS), '-start_number', str(s.get('start', 0)), '-i', f"raw/{s['src']}/%05d.jpg"]
        crop = f"crop={s['crop']}," if 'crop' in s else ''
        base = f"[0:v]trim=end_frame={n},setpts=PTS-STARTPTS,{crop}scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p"
        # Hits from the fight log, in sync.
        logf = f"raw/{s['src']}/log.json"
        if os.path.exists(logf) and s.get('hits', True):
            log = json.load(open(logf))
            st = s.get('start', 0)
            for k in range(st + 1, min(st + n, len(log))):
                a, b = log[k - 1], log[k]
                if not a or not b: continue
                drop = max(x - y for x, y in zip(a['hp'], b['hp']))
                if drop > 0.5:
                    sfx.append({'file': 'sfx/heavy.wav' if drop >= 12 else 'sfx/hit.wav', 'at': t + (k - st) / FPS, 'gain': s.get('hitgain', -6)})
    else:
        ins += ['-f', 'lavfi', '-i', f"color=c=black:s=1920x1080:r={FPS}:d={s['dur']}"]
        base = '[0:v]format=yuv420p'
    if s.get('fadein'): base += f",fade=t=in:st=0:d={s['fadein']}"
    if s.get('fadeout'): base += f",fade=t=out:st={s['dur'] - s['fadeout']}:d={s['fadeout']}"
    fc.append(base + '[v0]')
    last = 'v0'
    for j, o in enumerate(s.get('over', [])):
        ins += ['-loop', '1', '-framerate', str(FPS), '-t', str(s['dur']), '-i', f"cards/{o['png']}.png"]
        k = j + 1
        fi, fo = o.get('fi', 0.5), o.get('fo', 0.5)
        fc.append(f"[{k}:v]format=rgba,fade=t=in:st={o['t0']}:d={fi}:alpha=1,fade=t=out:st={o['t1'] - fo}:d={fo}:alpha=1[o{k}]")
        fc.append(f"[{last}][o{k}]overlay=0:0:enable='between(t,{o['t0']},{o['t1']})'[v{k}]")
        last = f'v{k}'
    run(ins + ['-filter_complex', ';'.join(fc), '-map', f'[{last}]', '-frames:v', str(n), '-r', str(FPS),
               '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', out])
    clips.append(out)
    t += n / FPS
total = t
with open('build/list.txt', 'w') as f:
    for c in clips: f.write(f"file '{os.path.abspath(c)}'\n")
run(['-f', 'concat', '-safe', '0', '-i', 'build/list.txt', '-c', 'copy', 'build/video.mp4'])

# ---- audio
def items(kind): return [dict(x, kind=kind) for x in T.get(kind, [])]
all_items = items('music') + items('voice') + items('fx') + [dict(x, kind='fx') for x in sfx]
ins, fc, buses = [], [], {'music': [], 'voice': [], 'fx': []}
for i, a in enumerate(all_items):
    ins += ['-i', a['file']]
    chain = f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo"
    if 'from' in a or 'len' in a:
        chain += f",atrim=start={a.get('from', 0)}" + (f":duration={a['len']}" if 'len' in a else '') + ",asetpts=PTS-STARTPTS"
    if a.get('fi'): chain += f",afade=t=in:st=0:d={a['fi']}"
    if a.get('fo') and 'len' in a: chain += f",afade=t=out:st={a['len'] - a['fo']}:d={a['fo']}"
    chain += f",volume={a.get('gain', 0)}dB,adelay={int(a['at'] * 1000)}:all=1[a{i}]"
    fc.append(chain)
    buses[a['kind']].append(f'[a{i}]')
for k, v in buses.items():
    fc.append(''.join(v) + f"amix=inputs={len(v)}:normalize=0:duration=longest[{k}]")
fc.append('[voice]asplit=2[vk][vo]')
fc.append('[vk]apad[vkp]')
fc.append('[music][vkp]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450:makeup=1[md]')
fc.append('[md][vo][fx]amix=inputs=3:normalize=0:duration=longest,alimiter=limit=0.89:level=false,'
          f'atrim=end={total},afade=t=out:st={total - 1.2}:d=1.2[out]')
run(ins + ['-filter_complex', ';'.join(fc), '-map', '[out]', '-ar', '48000', '-c:a', 'pcm_s16le', 'build/audio.wav'])
run(['-i', 'build/audio.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', 'build/audio_n.wav'])
run(['-i', 'build/video.mp4', '-i', 'build/audio_n.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', OUT])
print('done', round(total, 2), 's,', len(sfx), 'hits')
