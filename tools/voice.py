"""Voice the Classic story with Qwen3-TTS. Run from the repository root.

Each character has one approved reference voice in tools/voices (a few have one young and one old).
Every line is spoken by cloning that voice, so a character sounds the same in every clip, and each
take is pitch-checked against its reference.

    python tools/voice.py              # every missing clip
    python tools/voice.py --force      # every clip, again
    python tools/voice.py shoei        # one voice's (or character's) missing clips; add --force to redo
    python tools/voice.py --design shoei   # design a new reference voice (listen before keeping it)
"""
import json, subprocess, sys, time
from pathlib import Path
import librosa
import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

BASE = ('Qwen/Qwen3-TTS-12Hz-1.7B-Base', 'fd4b254389122332181a7c3db7f27e918eec64e3')
DESIGN = ('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', '5ecdb67327fd37bb2e042aab12ff7391903235d3')
VOICES = Path('tools/voices')
OUT = Path('public/voice')
REF_TEXT = 'I have lived on this island my whole life. The sea gives, and the sea takes, and you learn to be grateful for both.'

MALE, FEMALE = (75, 165), (165, 300)
# Each reference voice: its description for --design, and the pitch range (Hz) a take must fall in.
CAST = {
    'kenta-teen': ("Teenage boy, 16, a fisherman's son, quick-tempered and cheeky; young male voice", (105, 190)),
    'kenta-adult': ('Man, 32, a karate fighter, calm and weathered; male baritone voice', MALE),
    'kenta-old': ('Man, 55, a karate master, calm and wise with a dry sense of humor; deep, warm, slightly gravelly male voice', (75, 150)),
    'yui-young': ('Young woman, 18, sharp-tongued and confident; bright female voice', FEMALE),
    'yui-adult': ('Woman, 45, warm, wry and strong; mellow female voice', FEMALE),
    'tetsu-young': ('Teenage boy, 17, timid and eager to please; soft young male voice', (100, 185)),
    'tetsu-adult': ('Man, 44, a property developer, resentful and proud; tense male tenor voice', MALE),
    'saeki-adult': ('Man, 43, a disgraced swordsman, cold and controlled; quiet, low male voice', MALE),
    'saeki-old': ('Old man, 74, a former swordsman worn out by prison; thin, rasping, low male voice', MALE),
    'shoei': ('Man, 50, a gentle fisherman and father, warm and wry; soft, weathered male baritone', (75, 150)),
    'ren': ('Young man, 18, a privileged karate prodigy, arrogant; crisp male voice', MALE),
    'sora': ('Boy, 14, a proud runaway, fierce and wounded; young boy voice', (140, 280)),
    'haru': ('Old woman, 81, a tiny karate grandmaster, serene, sharp and dryly funny; clear, aged female voice', FEMALE),
    'masa': ('Teenage boy, 17, a harbor bully, swaggering and mean; rough young male voice', (100, 185)),
    'gushiken': ('Man, 50, a slick karate academy owner, smug; smooth male voice', MALE),
    'shinji': ('Young man, 20, huge and silent; very deep male voice', (70, 130)),
    'kaori': ('Young woman, 19, a quick, witty fighter; bright female voice', FEMALE),
    'kuroda': ('Man, 50, a Tokyo fight promoter and gangster; smooth, cold, low male voice', MALE),
    'okabe': ('Man, 30, a thuggish club enforcer; loud, coarse male voice', MALE),
    'sakuma': ('Man, 28, a knife fighter, calm and detached; quiet male voice', MALE),
    'shiroma': ('Old man, 86, a cranky hermit karate master; gravelly, creaky male voice', MALE),
    'hokama': ('Man, 35, a hired heavy, blunt; deep, flat male voice', (70, 140)),
    'kudo': ('Man, 60, a wealthy sword collector, aristocratic and smug; refined male voice', MALE),
    'rin': ('Young woman, 22, an undefeated fighter, formal and intense; composed female voice', FEMALE),
}
TEEN = {'harbor', 'dojo', 'rival', 'tournament'}

def voice(role, chapter):
    """Which reference voice speaks for `role` in `chapter`."""
    if role == 'kenta': return 'kenta-teen' if chapter in TEEN else 'kenta-old' if chapter in ('prologue', 'open') else 'kenta-adult'
    if role == 'yui': return 'yui-young' if chapter in TEEN else 'yui-adult'
    if role == 'tetsu': return 'tetsu-young' if chapter in ('harbor', 'rival') else 'tetsu-adult'
    if role == 'saeki': return 'saeki-adult' if chapter == 'neon' else 'saeki-old'
    return role

def pitch(samples, rate):
    return float(np.median(librosa.yin(samples.astype(np.float32), fmin=60, fmax=500, sr=rate)))

def encode(samples, rate, path):
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < .01:
        raise ValueError(f'Silent or broken take: {path}')
    part = path.with_suffix('.part.mp3')
    trim = 'silenceremove=start_periods=1:start_threshold=-50dB'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0',
                    '-af', f'{trim},areverse,{trim},areverse,loudnorm=I=-18:TP=-2:LRA=11',
                    '-ar', '24000', '-b:a', '96k', str(part)],
                   input=samples.astype('<f4').tobytes(), check=True)
    part.replace(path)

def design(names):
    model = Qwen3TTSModel.from_pretrained(DESIGN[0], revision=DESIGN[1], device_map='cpu', dtype=torch.float32)
    VOICES.mkdir(parents=True, exist_ok=True)
    for name in names:
        text, (low, high) = CAST[name]
        for attempt in range(6):
            torch.manual_seed(1000 + attempt)
            wavs, rate = model.generate_voice_design(text=REF_TEXT, language='English',
                                                     instruct=f'{text}. Speaking English. Delivery: natural, conversational.')
            hz = pitch(wavs[0], rate)
            print(name, attempt, round(hz), 'kept' if low <= hz <= high else 'out of range', flush=True)
            if low <= hz <= high:
                sf.write(VOICES / f'{name}.flac', wavs[0], rate)
                break

def speak(only, force):
    lines = json.loads(subprocess.check_output(['node', 'tools/lines.mjs']))
    lines = [l for l in lines if not only or l['say'] in only or voice(l['say'], l['chapter']) in only]
    model = Qwen3TTSModel.from_pretrained(BASE[0], revision=BASE[1], device_map='cpu', dtype=torch.float32)
    prompts, refs = {}, {}
    OUT.mkdir(parents=True, exist_ok=True)
    start = time.monotonic()
    for i, line in enumerate(lines):
        path = OUT / (line['id'] + '.mp3')
        if not force and path.exists() and path.stat().st_size > 500: continue
        name = voice(line['say'], line['chapter'])
        if name not in prompts:
            ref, rate = sf.read(VOICES / f'{name}.flac', dtype='float32')
            prompts[name] = model.create_voice_clone_prompt(ref_audio=(ref, rate), ref_text=REF_TEXT)
            refs[name] = pitch(ref, rate)
        best = None
        for attempt in range(3):
            torch.manual_seed(attempt)
            wavs, rate = model.generate_voice_clone(text=line['text'].replace('’', "'"), language='English',
                                                    voice_clone_prompt=prompts[name])
            # Shouts and whispers move the pitch, but a take more than half an octave off is another voice.
            off = abs(np.log2(pitch(wavs[0], rate) / refs[name]))
            if best is None or off < best[2]: best = (wavs[0], rate, off)
            if off < 0.6: break
        encode(best[0], best[1], path)
        note = '' if best[2] < 0.6 else '  PITCH OFF, listen to this one'
        print(f"{i + 1}/{len(lines)} {time.monotonic() - start:.0f}s {name}: {line['text'][:40]}{note}", flush=True)

if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--design' in sys.argv: design(names or list(CAST))
    else: speak(set(names), '--force' in sys.argv)
