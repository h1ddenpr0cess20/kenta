import numpy as np, soundfile as sf
R = 48000
rng = np.random.default_rng(7)
def env(n, a, d):
    t = np.arange(n) / R
    return np.minimum(1, t / a) * np.exp(-t / d)
def lowpass(x, f):
    a = np.exp(-2 * np.pi * f / R); y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y
def thump(f0, f1, length, n):
    t = np.arange(n) / R
    freq = f1 + (f0 - f1) * np.exp(-t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(freq) / R) * np.exp(-t / length)
def hit(heavy):
    n = int(R * (0.45 if heavy else 0.3))
    noise = lowpass(rng.uniform(-1, 1, n), 1400 if heavy else 2200) * env(n, 0.001, 0.05 if heavy else 0.03)
    body = thump(110 if heavy else 140, 42, 0.12 if heavy else 0.07, n)
    x = noise * 1.6 + body * (1.0 if heavy else 0.7)
    return x / np.max(np.abs(x)) * (0.95 if heavy else 0.7)
def boom():
    n = int(R * 3.5)
    t = np.arange(n) / R
    body = thump(90, 32, 1.2, n)
    noise = lowpass(rng.uniform(-1, 1, n), 300) * np.exp(-t / 0.4) * 2
    x = body + noise
    return x / np.max(np.abs(x)) * 0.95
def whoosh():
    n = int(R * 1.2)
    t = np.arange(n) / R
    x = rng.uniform(-1, 1, n)
    y = lowpass(x, 900) * np.sin(np.pi * t / 1.2) ** 2
    return y / np.max(np.abs(y)) * 0.5
sf.write('sfx/hit.wav', hit(False), R)
sf.write('sfx/heavy.wav', hit(True), R)
sf.write('sfx/boom.wav', boom(), R)
sf.write('sfx/whoosh.wav', whoosh(), R)
