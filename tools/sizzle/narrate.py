import json, sys, time
from pathlib import Path
import librosa, numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4)
BASE = ('Qwen/Qwen3-TTS-12Hz-1.7B-Base', 'fd4b254389122332181a7c3db7f27e918eec64e3')
DESIGN = ('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', '5ecdb67327fd37bb2e042aab12ff7391903235d3')
OUT = Path('vo')  # relative to the work directory
OUT.mkdir(exist_ok=True)
REF_TEXT = 'In a world where every story has been told, one man stands alone. This summer, the legend begins.'
INSTRUCT = ('Man, 50, a Hollywood movie trailer narrator. Very deep, booming, resonant bass voice with gravel and gravitas. '
            'Slow, dramatic, epic cinematic delivery. Speaking English.')
def pitch(x, rate): return float(np.median(librosa.yin(x.astype(np.float32), fmin=50, fmax=400, sr=rate)))

mode = sys.argv[1]
if mode == 'design':
    m = Qwen3TTSModel.from_pretrained(DESIGN[0], revision=DESIGN[1], device_map='cpu', dtype=torch.float32)
    for seed in range(4):
        torch.manual_seed(seed)
        t = time.time()
        wavs, rate = m.generate_voice_design(text=REF_TEXT, language='English', instruct=INSTRUCT)
        sf.write(OUT / f'ref{seed}.flac', wavs[0], rate)
        print(seed, round(pitch(wavs[0], rate)), 'Hz', round(len(wavs[0]) / rate, 1), 's', round(time.time() - t), 's', flush=True)
elif mode == 'speak':
    ref_name = sys.argv[2]
    lines = json.load(open(Path(__file__).parent / 'lines.json'))
    only = set(sys.argv[3:])
    m = Qwen3TTSModel.from_pretrained(BASE[0], revision=BASE[1], device_map='cpu', dtype=torch.float32)
    ref, rate = sf.read(OUT / f'{ref_name}.flac', dtype='float32')
    prompt = m.create_voice_clone_prompt(ref_audio=(ref, rate), ref_text=REF_TEXT)
    refhz = pitch(ref, rate)
    for key, text in lines.items():
        if only and key not in only: continue
        for seed in range(3):
            torch.manual_seed(seed)
            wavs, r = m.generate_voice_clone(text=text, language='English', voice_clone_prompt=prompt)
            off = abs(np.log2(pitch(wavs[0], r) / refhz))
            sf.write(OUT / f'{key}-s{seed}.wav', wavs[0], r)
            print(key, seed, round(off, 2), round(len(wavs[0]) / r, 2), 's', flush=True)
            if off < 0.3: break
