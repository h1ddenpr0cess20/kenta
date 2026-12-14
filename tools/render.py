"""Render the Classic story offline. Run from repository root with model files in VOICE_MODELS."""
import json, os, subprocess, time
from pathlib import Path
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

models = Path(os.environ['VOICE_MODELS'])
out = Path('public/voice')
out.mkdir(parents=True, exist_ok=True)
lines = json.loads(subprocess.check_output(['node', 'tools/lines.mjs']))
opts = ort.SessionOptions()
opts.intra_op_num_threads = 2
opts.inter_op_num_threads = 1
opts.add_session_config_entry('session.intra_op.allow_spinning', '0')
kokoro = Kokoro.from_session(ort.InferenceSession(str(models/'kokoro.onnx'), opts), str(models/'voices.bin'))

# Primary voice, secondary color, base pace
cast = {
    'kenta': ('am_michael','am_fenrir',.97), 'sora': ('am_puck','am_liam',1.04),
    'shoei': ('am_onyx','am_michael',.92), 'masa': ('am_fenrir','am_onyx',1.05),
    'tetsu': ('am_eric','am_fenrir',1.03), 'haru': ('bf_emma','af_kore',.94),
    'yui': ('af_heart','af_bella',1.02), 'gushiken': ('bm_george','bm_lewis',.96),
    'ren': ('am_liam','am_puck',1.02), 'shinji': ('am_adam','am_onyx',.95),
    'kaori': ('af_bella','af_sky',1.08), 'kuroda': ('bm_daniel','bm_george',1),
    'okabe': ('am_echo','am_eric',1), 'sakuma': ('am_puck','am_echo',1.07),
    'saeki': ('bm_fable','bm_daniel',.94), 'shiroma': ('bm_lewis','bm_george',.91),
    'hokama': ('am_onyx','am_adam',1.02), 'kudo': ('am_santa','am_michael',.96),
    'rin': ('af_kore','af_aoede',.98),
}

def synth(line):
    a,b,speed = cast[line['say']]
    if line['say']=='kenta' and line['chapter'] in ('harbor','dojo','rival','tournament'):
        b, speed = 'am_puck', 1.05
    style = .72*kokoro.get_voice_style(a) + .28*kokoro.get_voice_style(b)
    text = line['text'].replace('’', "'").replace('Oshiro','Oh-sheer-oh').replace('Shoei','Sho-ay')
    if '!' in text: speed += .08
    elif '...' in text or '…' in text: speed -= .07
    return kokoro.create(text,style,speed,lang='en-gb' if a.startswith('b') else 'en-us')[0]

def encode(samples, path):
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < .01:
        raise ValueError(path)
    temporary = path.with_suffix('.part.mp3')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar','24000','-ac','1',
                    '-i','pipe:0','-af','loudnorm=I=-18:TP=-2:LRA=9','-ar','24000',
                    '-b:a','64k',str(temporary)],input=samples.astype('<f4').tobytes(),check=True)
    temporary.replace(path)

if __name__ == '__main__':
    start = time.monotonic()
    for i,line in enumerate(lines):
        path = out/(line['id']+'.mp3')
        if path.exists() and path.stat().st_size > 500: continue
        samples = synth(line)
        encode(samples,path)
        print(i, round(time.monotonic()-start,2), len(samples)/24000, line['text'][:25],flush=True)
