"""Bake the gi's undyed cloth and linear height / roughness / weave mask. Requires NumPy and Pillow."""
import numpy as np
from PIL import Image
rng = np.random.default_rng(1985)

def field(w, h):
    pixels = rng.normal(size=(h, w)).astype('f')
    return np.array(Image.fromarray(pixels).resize((size, size),Image.Resampling.BICUBIC))

def bake(name, *channels):
    rgba = np.stack(channels,axis=-1).clip(0,255).astype('uint8')
    Image.fromarray(rgba).save('public/'+name+'.webp', lossless=True)

# Folds that break up into shorter, oblique creases under tension.
size = 2048
y,x = np.mgrid[:size,:size].astype('f') / size
wrinkle = field(24,6)
slub = field(78,19)
loft = .42*field(10, 7)+.25*wrinkle+.14*slub
for length in (11,23,47):
    ridge = field(length, length//2)
    loft += (1 - np.abs(ridge*3).clip(0,1)) * (0.35+0.15*slub)
flax = field(512, 78)*1.3 + field(94, 512)*.9
tone = 238 + 6*loft + 3*field(7, 7) + flax
bake('cotton',tone,tone-.8,tone-2)
bake('cotton-detail',128+loft*46+flax,128-7*loft+flax,218+slub*12)
# Alternating warp and weft bundles with imperfect twist and thread tension.
size = 1024
v,u = np.mgrid[:size,:size].astype('f') * (2*np.pi*44/size)
u += .08*field(50, 8)
v += .12*field(12, 52)
a,b = np.cos(u),np.cos(v)
weave = (a+b)*33 + (a-b)*np.sin(u*.5)*np.sin(v*.5)*23
height = 122+weave+field(440, 80)*9+field(80, 440)*9+field(size,size)*5
bake('sashiko',height,height,height)
