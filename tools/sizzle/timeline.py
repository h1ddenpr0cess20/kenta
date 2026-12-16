import json
V, VO, MU, FX = [], [], [], []
t = 0.0
def seg(dur, src=None, start=0, over=(), **kw):
    global t
    s = {'dur': dur, **kw}
    if src: s['src'] = src; s['start'] = start
    s['over'] = [dict(png=o[0], t0=o[1], t1=o[2], **(o[3] if len(o) > 3 else {})) for o in over]
    V.append(s); t0 = t; t += dur; return t0
def vo(name, at, gain=0): VO.append({'file': f'vo/final/{name}.wav', 'at': at, 'gain': gain})
def mu(name, at, frm, ln, fi=0.5, fo=1.0, gain=-3): MU.append({'file': f'music/{name}.wav', 'at': at, 'from': frm, 'len': ln, 'fi': fi, 'fo': fo, 'gain': gain})
def fx(name, at, gain=0): FX.append({'file': f'sfx/{name}.wav', 'at': at, 'gain': gain})
HARBOR_CROP = '1280:720:0:0'

# Cold open: the old master's voice in the dark.
a = seg(2.9, fadeout=0); vo('g_fish', 0.35, 1)
# 1985. The harbor.
a = seg(4.4, 'harbor', 0, [('place_harbor', 0.5, 4.2)], crop=HARBOR_CROP, fadein=0.8); vo('n01', a + 0.2)
a = seg(2.8, 'harborfight', 20, hitgain=-9)
# The teacher.
a = seg(5.6, 'dojobow', 0, [('place_dojo', 0.3, 3.2)], crop='1100:619:90:60'); vo('n02', a + 0.3); vo('g_haru', a + 1.75, 1)
# The rival.
a = seg(2.9, 'dojofight', 62, hitgain=-9); vo('n03', a + 0.35)
# The Budokan.
a = seg(2.4, 'hallwide', 0, [('place_hall', 0.2, 2.4, {'fo': 0.3})]); vo('n04', a + 0.3)
a = seg(2.3, 'hallfight', 131, hitgain=-7)
# Tokyo.
a = seg(2.1, 'alley', 22, [('place_tokyo', 0.1, 2.1, {'fo': 0.2})], hitgain=-8); vo('n05', a + 0.2)
a = seg(2.4, 'rooftop', 82, hitgain=-7)
# The mountain.
a = seg(4.4, 'forest', 20, [('place_forest', 0.4, 4.0)], crop='800:450:200:150'); vo('n06', a + 0.5)
# Home, 2025: the last fight, and the open hand.
a = seg(2.4, 'finale', 62, [('place_home', 0.1, 2.3, {'fo': 0.2})], hitgain=-7); vo('g_open', a + 0.45, 2)
fin = seg(6.0, 'finale2', 0, hitgain=-6); vo('g_all', fin + 4.1, 2)
# Title.
ttl = seg(5.0, 'hometitle', 0, [('title', 0.5, 4.9, {'fi': 0.8, 'fo': 0.6})], fadeout=0.3); vo('n07', ttl + 1.1)
fx('whoosh', ttl - 0.9, -10); fx('boom', ttl, -2)
# What it is.
a = seg(3.3, 'town-aerial', 0, [('s_chapters', 0.2, 3.2, {'fo': 0.3})]); vo('n08', ttl + 3.75)
code = seg(2.6, 'town-market', 0, [('s_code', 0.4, 2.6, {'fo': 0.01})])
seg(2.6, 'town-shrine', 0, [('s_code', 0.0, 2.6, {'fi': 0.01, 'fo': 0.01})])
seg(2.6, 'town-bridge', 0, [('s_code', 0.0, 2.6, {'fi': 0.01, 'fo': 0.01})])
seg(1.6, 'hallwide', 100, [('s_code', 0.0, 1.6, {'fi': 0.01, 'fo': 0.3})], hits=False)
vo('n09', code + 0.25)
vce = seg(2.4, 'hallfight', 10, [('s_voices', 0.4, 2.4, {'fo': 0.01})], hitgain=-12)
seg(2.4, 'dojofight', 100, [('s_voices', 0.0, 2.4, {'fi': 0.01, 'fo': 0.3})], hitgain=-12)
vo('n10', vce + 0.5)
dev = seg(4.3, None, 0, [('s_dev', 0.3, 4.1)]); vo('n11', dev + 0.35)
far = seg(3.4, 'harbor', 60, [('s_far', 0.3, 3.3)], crop=HARBOR_CROP, fadein=0.4, hits=False); vo('n12', far + 0.3)
end = seg(5.2, None, 0, [('end', 0.0, 5.2, {'fi': 0.6, 'fo': 0.01})]); vo('n13', end + 0.5)
fx('whoosh', end - 0.9, -10); fx('boom', end, -3)

# Music: the game's own score.
mu('title', 0.0, 0, 16.4, fi=2.0, fo=1.5, gain=-3)
mu('hall', 15.6, 14, 12.4, fi=0.3, fo=1.0, gain=-4)
mu('forest', 27.4, 0, 5.4, fi=0.8, fo=0.6, gain=-1)
mu('duel', 32.1, 0, 5.6, fi=0.3, fo=1.2, gain=-4)
mu('title', 36.4, 8, ttl + 5.0 - 36.4, fi=1.0, fo=0.8, gain=-3)
mu('hall', ttl + 4.9, 20, end - (ttl + 4.9) + 0.4, fi=0.4, fo=1.0, gain=-4)
mu('home', end - 0.1, 0, 5.4, fi=0.2, fo=3.0, gain=-3)
json.dump({'video': V, 'voice': VO, 'music': MU, 'fx': FX}, open('timeline.json', 'w'), indent=1)
print('total', round(t, 2), 'title at', ttl, 'end at', end)
