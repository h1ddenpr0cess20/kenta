import sys
from faster_whisper import WhisperModel
import librosa
m = WhisperModel('Systran/faster-whisper-small.en', device='cpu', compute_type='int8', cpu_threads=2)
for f in sys.argv[1:]:
    segs, info = m.transcribe(librosa.load(f, sr=16000, mono=True)[0], beam_size=3, word_timestamps=True)
    segs = list(segs)
    print(f, '|', ' '.join(s.text.strip() for s in segs), '|', ' '.join(f"{w.word.strip()}@{w.start:.2f}-{w.end:.2f}" for s in segs for w in s.words), flush=True)
