"""Voice the Classic story with Qwen3-TTS VoiceDesign. Run from the repository root.

Each line is spoken by a voice designed from its character's description at that point in the
story, acted by the line's `how` direction in src/story.js. The seed is fixed by character and
age, so a voice stays close to itself from line to line.

    python tools/voice.py            # every missing clip
    python tools/voice.py --force    # every clip, again
    python tools/voice.py kenta      # one character's missing clips (add --force to redo them)
"""
import json, subprocess, sys, time, zlib
from pathlib import Path
import numpy as np
import torch
from qwen_tts import Qwen3TTSModel

MODEL = 'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign'
REVISION = '5ecdb67327fd37bb2e042aab12ff7391903235d3'
OUT = Path('public/voice')


def kenta(ch):
    return {
        'harbor': 'Teenage boy, 15, a fisherman\'s son with a quick temper; rough, restless, young voice',
        'dojo': 'Teenage boy, 15, stubborn and cheeky; young, slightly breaking voice',
        'rival': 'Young man, 17, cocky and warm; light, bright voice',
        'tournament': 'Young man, 19, a fighter full of confidence; clear, energetic voice',
        'neon': 'Man, 24, a nightclub bouncer, worn down and hard; low, rough voice',
        'mountain': 'Man, 31, quiet and weathered by years of drifting; low, husky voice',
        'return': 'Man, 42, a calm karate teacher; steady, warm baritone',
    }.get(ch, 'Man, 55, a karate master, calm and wise with a dry sense of humor; deep, warm, slightly gravelly voice')

def yui(ch):
    if ch in ('dojo', 'rival'): return 'Teenage girl, 16, sharp-tongued and confident; bright, quick voice'
    if ch == 'tournament': return 'Young woman, 20, spirited and fond; bright, clear voice'
    if ch == 'mountain': return 'Woman, 32, strong and weary; clear, firm voice'
    if ch == 'return': return 'Woman, 43, warm and wry; mellow voice'
    return 'Woman, 56, warm, wise and teasing; mellow, slightly husky voice'

def tetsu(ch):
    if ch in ('harbor', 'rival'): return 'Teenage boy, 17, timid and eager to please; soft, uncertain voice'
    return 'Man, 44, a property developer, resentful and proud; nasal, tense, mid-pitched voice'

def ren(ch):
    return ('Young man, 17, a privileged karate prodigy, arrogant' if ch == 'rival'
            else 'Young man, 19, karate champion, arrogant and proud') + '; crisp, sharp voice'

def saeki(ch):
    if ch == 'neon': return 'Man, 43, a disgraced swordsman, cold and controlled; quiet, low, steely voice'
    return 'Old man, 74, a former swordsman worn out by prison; thin, rasping, low voice'

def shoei(ch):
    age = {'harbor': 45, 'tournament': 49}.get(ch, 61)
    return f'Man, {age}, a gentle fisherman and father, warm and wry; soft, weathered baritone'

CAST = {
    'kenta': kenta, 'yui': yui, 'tetsu': tetsu, 'ren': ren, 'saeki': saeki, 'shoei': shoei,
    'sora': lambda ch: 'Boy, 14, a proud runaway, fierce and wounded; young, light voice',
    'haru': lambda ch: 'Old woman, 81, a tiny karate grandmaster, serene, sharp and dryly funny; clear, crisp, aged voice',
    'masa': lambda ch: 'Teenage boy, 17, a harbor bully, swaggering and mean; rough, nasal voice',
    'gushiken': lambda ch: 'Man, 50, a slick karate academy owner, smug; smooth, polished voice',
    'shinji': lambda ch: 'Young man, 20, huge and silent; very deep, slow voice',
    'kaori': lambda ch: 'Young woman, 19, a quick, witty fighter; bright, fast voice',
    'kuroda': lambda ch: 'Man, 50, a Tokyo fight promoter and gangster; smooth, cold, low voice',
    'okabe': lambda ch: 'Man, 30, a thuggish club enforcer; loud, coarse voice',
    'sakuma': lambda ch: 'Man, 28, a knife fighter, calm and detached; quiet, thin voice',
    'shiroma': lambda ch: 'Old man, 86, a cranky hermit karate master; gravelly, creaky, aged voice',
    'hokama': lambda ch: 'Man, 35, a hired heavy, blunt; deep, flat voice',
    'kudo': lambda ch: 'Man, 60, a wealthy sword collector, aristocratic and smug; refined, silky voice',
    'rin': lambda ch: 'Young woman, 22, an undefeated fighter, formal and intense; composed, clear voice',
}

def instruct(line):
    persona = CAST[line['say']](line['chapter'])
    how = line.get('how', '')
    if line.get('yell'): how = (how + ', shouting').strip(', ')
    return f'{persona}. Speaking English. Delivery: {how}.'

def seed(line):
    return zlib.crc32((line['say'] + '|' + CAST[line['say']](line['chapter'])).encode())

def encode(samples, rate, path):
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < .01:
        raise ValueError(f'Silent or broken take: {path}')
    part = path.with_suffix('.part.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0',
                    '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
                           'loudnorm=I=-18:TP=-2:LRA=11',
                    '-ar', '24000', '-b:a', '96k', str(part)],
                   input=samples.astype('<f4').tobytes(), check=True)
    part.replace(path)

if __name__ == '__main__':
    force = '--force' in sys.argv
    only = {a for a in sys.argv[1:] if not a.startswith('--')}
    lines = json.loads(subprocess.check_output(['node', 'tools/lines.mjs']))
    lines = [l for l in lines if not only or l['say'] in only]
    OUT.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(max(1, torch.get_num_threads()))
    model = Qwen3TTSModel.from_pretrained(MODEL, revision=REVISION, device_map='cpu', dtype=torch.float32)
    start = time.monotonic()
    for i, line in enumerate(lines):
        path = OUT / (line['id'] + '.mp3')
        if not force and path.exists() and path.stat().st_size > 500: continue
        torch.manual_seed(seed(line))
        wavs, rate = model.generate_voice_design(text=line['text'].replace('’', "'"), instruct=instruct(line), language='English')
        encode(wavs[0], rate, path)
        print(f"{i + 1}/{len(lines)} {time.monotonic() - start:.0f}s {line['say']}: {line['text'][:40]}", flush=True)
