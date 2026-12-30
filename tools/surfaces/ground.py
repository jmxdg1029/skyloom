"""Recipes for the loose ground.  python3 ground.py name name ..."""
import sys
from bake import *
def earth(s, seed, lump=.02, rough=.008):  # lumpy soil to start from
    h = fbm(3, oct=3, seed=seed) * lump + fbm(14, oct=5, seed=seed + 1, gain=.55) * rough; s.z[:] = h - h.min(); return s
def crumbs(s, n, hi=.012, sink=.35): s.stones('crumb', n, .0022, hi, power=2.6, sink=sink, flat=.8, cuts=4, lump=.3, k=1, tilt=.3)
def soilcol(seed, dark=0x3a2a1c, mid=0x59422d, light=0x7a6044): a = fbm(4, oct=6, seed=seed, gain=.6); b = fbm(40, oct=4, seed=seed + 5, gain=.7); return pal([dark, mid, light], .5 + a * .7 + b * .45)
def paint(s, col, kind, c, a=1.):
    m = s.mask(kind); col[m] = mix(col[m], np.broadcast_to(c, col.shape)[m], a if np.isscalar(a) else a[m][..., None]); return m
def grain(f=170, seed=3, oct=3): return fbm(f, oct=oct, seed=seed, gain=.8)
def rock(s, seed, tones, sat=.5):  # colours of single stones: every one its own tone, speckled, with a few veins
    i = s.id; t = rnd(i, seed); ox = rnd(i, 3); oy = rnd(i, 4); sp = fat(xx + ox, yy + oy, 90, 90, 4, .75, seed); bl = fat(xx + ox, yy + oy, 16, 16, 4, .6, seed + 1); v = fat(xx + oy, yy + ox, 12, 12, 3, .5, seed + 2, 1); c = pal(tones, t); c = c * (1 + sp * .7 + bl * .45)[..., None]; c = mix(c, c * 1.7, ss(.93, .99, v) * (rnd(i, 9) > .6) * .6); return cl(c, .01, .9)
STONES = [0x5b5650, 0x837b70, 0x6d665c, 0x9a9182, 0x77685a, 0x8c8a86, 0xa89a84, 0x5f5a58]
def leafcol(s, tones, seed, vein=.5, dry=.35, light=1.):  # leaves: own colour, veins, spots, browned edges
    i = s.id; u, v = s.u, s.v; a = cl(np.abs(u)); c = pal(tones, rnd(i, seed)); c = c * (.75 + .5 * rnd(i, seed + 1))[..., None]; mid = 1 - ss(.0, .09, a); sv = np.abs(((v * 9 - a * 1.5 + rnd(i, 5)) % 1) - .5) * 2; side = ss(.8, .98, sv) * (1 - a) ** .5; c = mix(c, c * 1.6 + .015, cl(mid * .8 + side * .4) * vein); sp = fbm(60, oct=4, seed=seed, gain=.7); c = c * (1 + sp * .55)[..., None]; e = ss(.5, 1, a + sp * .7) * rnd(i, seed + 2); c = mix(c, c * np.array([.55, .42, .35]), e * dry * 1.6); h = ss(.38, .5, sp + rnd(i, 7) * .2); return cl(mix(c, c * .35, h * .7) * light, .004, .9)
def bladecol(s, tones, seed, tip=0x9a9a48, base=.45): i = s.id; t = rnd(i, seed); c = pal(tones, t); c = c * ((.7 + .55 * rnd(i, seed + 1)) * mix(base, 1.12, ss(0, .75, s.v)) * (1 - .18 * (1 - ss(.0, .25, np.abs(s.u)))))[..., None]; return mix(c, hexc(tip), ss(.75, 1.1, s.v) * rnd(i, seed + 2) * .5)

def turf():
    M = 2.; s = earth(Scene(M, 11), 11, .02, .006); crumbs(s, 30000, .008); s.stones('peb', 90, .006, .018, sink=.4)
    clump = fbm(7, oct=4, seed=5, gain=.6); d = fbm(5, oct=2, seed=9) * 5
    s.leaves('dead', 'willow', 500, .02, .05, tilt=.2)
    k = cl(.8 + clump * 1.1, .2, 1); s.blades('moss', 60000, .005, .011, (.0009, .0016), (.6, 1.5), 3)
    for q, (n, lo, hi) in enumerate([(32000, .02, .05), (32000, .03, .07), (18000, .04, .09)]):
        xy = s.rng.uniform(0, M, (n, 2)); a = d[(xy[:, 1] / s.px).astype(int) % N, (xy[:, 0] / s.px).astype(int) % N] + s.rng.normal(0, 1.1, n); s.blades('grass', n, lo, hi, (.0017, .0036), (.25, 1.3), 6, where=xy, dirs=a, keep=k)
    s.blades('straw', 1500, .03, .08, (.0007, .0014), (.05, .6)); 
    cv = [leafmesh(s.rng, 'birch') for _ in range(6)]; n = 420; c = s.rng.uniform(0, M, (n, 2)); a = s.rng.uniform(0, 6.28, n)
    for j in range(3): b = a + j * 2.094; z = s.rng.uniform(.012, .02, n); s.put('clover', cv, n, .015, where=c + np.stack([-np.sin(b), np.cos(b)], 1) * .0085, yaw=b, lift=.016, tilt=.15, rest=.03)
    col = soilcol(3); paint(s, col, 'crumb', soilcol(4) * (.7 + .6 * rnd(s.id, 2))[..., None]); paint(s, col, 'peb', rock(s, 5, STONES)); paint(s, col, 'dead', leafcol(s, [0x6b5236, 0x8a7046, 0x55402a], 3)); big_ = fbm(3, oct=3, seed=77)
    g = bladecol(s, [0x33501c, 0x47662a, 0x5c7a34, 0x6f8740, 0x3d5a2c, 0x7d8a45], 1) * (1 + big_ * .5)[..., None]; paint(s, col, 'grass', g); paint(s, col, 'moss', bladecol(s, [0x4a5a1e, 0x5d6b25, 0x39491a], 4)); paint(s, col, 'straw', bladecol(s, [0x9c8a5c, 0xb8a878, 0x86754a], 5)); paint(s, col, 'clover', leafcol(s, [0x3f6428, 0x4c7a34, 0x375c2a], 7, .8, .05))
    save('turf', col, s.z, .78 - .1 * s.mask('grass', 'clover') + grain() * .12, M, deep=.55, cavity=.6, reach=.06, fine=1.)
def meadow():
    M = 2.5; s = earth(Scene(M, 21), 21, .03, .008); crumbs(s, 25000, .01); s.leaves('dead', 'willow', 700, .03, .07); clump = fbm(6, oct=4, seed=25, gain=.6); d = fbm(4, oct=2, seed=29) * 5; k = cl(.75 + clump * 1.2, .15, 1); s.blades('low', 50000, .008, .02, (.001, .0022), (.4, 1.4), 4)
    for n, lo, hi in [(24000, .04, .09), (24000, .05, .13), (13000, .08, .16)]:
        xy = s.rng.uniform(0, M, (n, 2)); a = d[(xy[:, 1] / s.px).astype(int) % N, (xy[:, 0] / s.px).astype(int) % N] + s.rng.normal(0, 1., n); s.blades('grass', n, lo, hi, (.002, .0046), (.15, 1.15), 7, where=xy, dirs=a, keep=k)
    s.blades('straw', 7000, .06, .17, (.0008, .0019), (.05, .7)); cv = [leafmesh(s.rng, 'beech') for _ in range(6)]; n = 160; c = s.rng.uniform(0, M, (n, 2)); a = s.rng.uniform(0, 6.28, n)
    for j in range(6): b = a + j * 1.05 + s.rng.normal(0, .2, n); s.put('plantain', cv, n, s.rng.uniform(.03, .06, n), where=c + np.stack([-np.sin(b), np.cos(b)], 1) * .025, yaw=b, lift=.018, tilt=.2, rest=.05)
    col = soilcol(23); paint(s, col, 'crumb', soilcol(24) * (.7 + .6 * rnd(s.id, 2))[..., None]); paint(s, col, 'dead', leafcol(s, [0x7a6440, 0x9a8252, 0x604a30], 3)); B = fbm(3, oct=3, seed=78)
    paint(s, col, 'low', bladecol(s, [0x4e6424, 0x60702c, 0x414f20], 4)); g = bladecol(s, [0x4c6626, 0x647c34, 0x8a9148, 0x55702e, 0xa39a58, 0x728a3e], 1, 0xb5a468) * (1 + B * .5)[..., None]; paint(s, col, 'grass', g); paint(s, col, 'straw', bladecol(s, [0xa8955f, 0xc4b27e, 0x8f7c4c, 0xb09a62], 5, base=.7)); paint(s, col, 'plantain', leafcol(s, [0x466a2c, 0x5a7a36, 0x4a6030], 7, .8, .15))
    save('meadow', col, s.z, .8 - .1 * s.mask('grass') + grain() * .12, M, deep=.5, cavity=.6, reach=.08, fine=1.)
def soil():
    M = 2.; s = earth(Scene(M, 31), 31, .035, .016); s.stones('clod', 900, .008, .035, power=2.6, sink=.55, flat=.7, cuts=5, lump=.35, k=2); crumbs(s, 70000, .012); s.stones('peb', 420, .005, .022, sink=.45, power=2.4); s.tubes('root', 60, .15, .6, (.0012, .0035), .5, 26, -.001, ends=.3, wander=.16); s.leaves('dead', 'willow', 90, .02, .045); s.tubes('twig', 90, .02, .07, (.0006, .0013), .2, 6); crumbs(s, 9000, .005, .2); s.blades('green', 260, .012, .03, (.0009, .0017), (.4, 1.3))
    base = soilcol(33) ; col = base.copy(); w = soilcol(35) * (.72 + .56 * rnd(s.id, 2))[..., None]; paint(s, col, 'crumb', w); paint(s, col, 'clod', w * 1.05); paint(s, col, 'peb', mix(rock(s, 5, STONES), base, .25)); paint(s, col, 'root', pal([0x6a5138, 0x8a7050, 0x54402c], rnd(s.id, 1)) * (1 + fat(s.u * .1, s.v * .3, 30, 60, 3, .7, 4) * .6)[..., None]); paint(s, col, 'dead', leafcol(s, [0x6b5236, 0x8a7046], 3)); paint(s, col, 'twig', pal([0x5a4632, 0x7d6a52], rnd(s.id, 1))); paint(s, col, 'green', bladecol(s, [0x4a6326, 0x5f7a32], 1))
    save('soil', cl(col * (1 + grain(220) * .5)[..., None], .006, 1), s.z, .92 - .22 * s.mask('peb') + grain() * .1, M, deep=.8, cavity=.45)
def litter():
    M = 2.; s = earth(Scene(M, 41), 41, .05, .014); crumbs(s, 30000, .01); s.blades('moss', 70000, .006, .013, (.0009, .0017), (.6, 1.5), 3, keep=ss(.08, .3, fbm(4, oct=4, seed=44)))
    T = [0x4a3422, 0x6b4a2c, 0x7d5a36, 0x8f6b42, 0x5a3c26, 0x9c7a50, 0x64503a]
    for lay in range(4): s.tubes('twig', 130, .03, .16, (.0009, .0028), .25, 9, .001); s.leaves('oak', 'oak', 520, .055, .1, lift=.0015, tilt=.14); s.leaves('beech', 'beech', 620, .04, .07, lift=.0015, tilt=.16); s.leaves('needle', 'needle', 1500, .03, .05, tilt=.12)
    s.tubes('twig', 22, .15, .5, (.003, .006), .15, 14, .002, wander=.05); s.stones('nut', 60, .006, .011, cuts=0, lump=.05, flat=.8, sink=.1)
    s.blades('green', 500, .02, .05, (.001, .0019), (.4, 1.3))
    col = soilcol(43, 0x2b1f15, 0x46331f, 0x5e4830); paint(s, col, 'crumb', soilcol(45, 0x2b1f15, 0x46331f, 0x5e4830) * (.7 + .6 * rnd(s.id, 2))[..., None]); paint(s, col, 'moss', bladecol(s, [0x4c5c1c, 0x66752a, 0x39491a], 4)); paint(s, col, 'oak', leafcol(s, T, 1)); paint(s, col, 'beech', leafcol(s, [0x7a5230, 0x935f34, 0xa87848, 0x5f4028, 0x8c6a48], 2)); tw = pal([0x4a3a2c, 0x6d5a48, 0x857668, 0x3a2c20], rnd(s.id, 1)) * (1 + fat(s.u * .1, s.v * .3, 30, 60, 3, .7, 4) * .8)[..., None]; paint(s, col, 'twig', tw); paint(s, col, 'needle', pal([0x7a4a26, 0x9a6a3a, 0x573619], rnd(s.id, 1))); paint(s, col, 'nut', pal([0x6a4424, 0x8a6434], rnd(s.id, 1))); paint(s, col, 'green', bladecol(s, [0x4a6326, 0x5f7a32], 1))
    save('litter', col, s.z, .8 - .16 * s.mask('oak', 'beech') + grain() * .15, M, deep=.8, cavity=.55, lim=1.8)
def autumn():
    M = 2.; s = earth(Scene(M, 51), 51, .05, .012); crumbs(s, 20000, .01); T = [0xa8481a, 0xc26a1c, 0xd0912c, 0x8a3216, 0xb87a2c, 0x74391c, 0xd8a848, 0x9a5a28]
    for lay in range(5): s.tubes('twig', 50, .03, .14, (.0009, .0024), .25, 9, .001); s.leaves('maple', 'maple', 460, .06, .11, lift=.002, tilt=.15); s.leaves('birch', 'birch', 700, .03, .055, lift=.0015, tilt=.18); s.leaves('oak', 'oak', 160, .055, .09, lift=.0015, tilt=.15)
    s.tubes('twig', 14, .15, .45, (.0025, .005), .15, 14, .002, wander=.05)
    col = soilcol(53, 0x2b1f15, 0x46331f, 0x5e4830); paint(s, col, 'maple', leafcol(s, T, 1, .6, .4)); paint(s, col, 'birch', leafcol(s, [0xc89430, 0xd9ac4a, 0xb0702a, 0x8f5a2c, 0xc98434], 2, .5, .4)); paint(s, col, 'oak', leafcol(s, [0x7a4a26, 0x9a6232, 0x5f3a22], 3)); paint(s, col, 'twig', pal([0x4a3a2c, 0x6d5a48, 0x857668, 0x3a2c20], rnd(s.id, 1)) * (1 + fat(s.u * .1, s.v * .3, 30, 60, 3, .7, 4) * .8)[..., None])
    old = ss(-.1, .45, fbm(4, oct=4, seed=56)); g = col.mean(-1, keepdims=True); col = mix(col, (col * .4 + g * np.array([.5, .38, .26])) * .75, old * .7)
    save('autumn', col, s.z, .74 + grain() * .15, M, deep=.8, cavity=.55, lim=1.8)
def path():
    M = 2.5; s = Scene(M, 61); h = fbm(3, oct=4, seed=61) * .03 + fbm(9, oct=5, seed=62, gain=.5) * .012; f = cells(9, jit=1., seed=63, wx=fbm(9, oct=3, seed=65) * .02, wy=fbm(9, oct=3, seed=66) * .02); crack = (1 - ss(.0, .035, f[2])) * ss(.12, .5, fbm(4, oct=3, seed=64)) * .8; s.z[:] = h - h.min() - crack * .006
    big_ = cl(.5 + fbm(4, oct=3, seed=67) * 1.4); s.stones('peb', 190, .02, .055, power=2., sink=.3, flat=.6, cuts=8, k=3, tilt=.06); s.stones('peb', 2300, .006, .022, power=2.3, sink=.28, k=2, keep=cl(big_ + .15), tilt=.08); s.stones('peb', 15000, .0025, .008, power=2.2, sink=.2, k=1, keep=big_); crumbs(s, 26000, .006, .45); s.tubes('twig', 40, .02, .08, (.0007, .0016), .2, 6); s.leaves('dead', 'beech', 24, .03, .05); s.leaves('dead', 'willow', 60, .02, .05); s.blades('green', 240, .01, .025, (.0009, .0017), (.4, 1.3))
    base = soilcol(63, 0x5c4531, 0x7d6147, 0x9e8263); base = mix(base, base * np.array([.72, .66, .62]), ss(.0, .4, -fbm(3, oct=4, seed=69))); base = mix(base, base * .5, crack * .8); col = base.copy(); paint(s, col, 'crumb', base * (.75 + .5 * rnd(s.id, 2))[..., None]); paint(s, col, 'peb', mix(rock(s, 5, STONES + [0xa08870, 0x8f7258]), base, cl(.22 + fbm(30, oct=3, seed=8) * .8, 0, .8))); paint(s, col, 'twig', pal([0x5a4632, 0x8d7a62], rnd(s.id, 1))); paint(s, col, 'dead', leafcol(s, [0x7a5836, 0x947046], 3)); paint(s, col, 'green', bladecol(s, [0x4f6326, 0x6a7a38], 1))
    save('path', cl(col * (1 + grain(200) * .4)[..., None], .008, 1), s.z, .88 - .25 * s.mask('peb') + grain() * .12, M, deep=.9, cavity=.4)
def gravel():
    M = 1.8; s = earth(Scene(M, 71), 71, .02, .004); crumbs(s, 20000, .006)
    s.stones('peb', 4200, .012, .042, power=2.5, sink=.2, k=2, flat=.62, cuts=6, tilt=.15); s.stones('peb', 16000, .006, .016, power=2.4, sink=.1, k=2, cuts=5); s.stones('peb', 420, .02, .055, power=2., sink=.15, k=3, flat=.6, cuts=9); s.stones('peb', 26000, .003, .008, sink=.1, k=1); s.leaves('dead', 'willow', 40, .02, .04)
    b = soilcol(73, 0x44372a, 0x64533f, 0x85725a); col = b.copy(); paint(s, col, 'crumb', b * (.7 + .6 * rnd(s.id, 2))[..., None]); r = rock(s, 5, STONES + [0x9c9488, 0x6f6257, 0xb0a48e]); low = 1 - ss(.0, .03, s.z - blur(s.z, 24)); paint(s, col, 'peb', mix(r, b, low * .35)); paint(s, col, 'dead', leafcol(s, [0x7a5836, 0x947046], 3))
    save('gravel', col, s.z, .72 + grain() * .2, M, deep=.8, cavity=.5)
def sand():
    M = 2.5; s = Scene(M, 81); w = fbm(3, oct=3, seed=82) * .03; v = yy * 22 + fat(xx + w, yy, 4, 3, 3, .5, 83) * 1.6; r = (v + .22 * np.sin(v * 6.2832)) % 1; rip = np.where(r < .68, r / .68, (1 - r) / .32); k = ss(-.25, .25, fbm(3, oct=3, seed=84)); h = blur(rip, 5) * .0075 * (.3 + .7 * k) + fbm(3, oct=3, seed=85) * .02 + fbm(60, oct=4, seed=86, gain=.7) * .0012; s.z[:] = h - h.min()
    s.stones('peb', 260, .003, .014, sink=.5, power=2.6); s.stones('grit', 26000, .0009, .0028, sink=.4, k=1); s.stones('shell', 40, .005, .012, cuts=0, flat=.35, sink=.2); s.tubes('twig', 14, .02, .08, (.0008, .0018), .3, 8)
    a = fbm(5, oct=6, seed=87, gain=.6); g = grain(400, 88, 2); col = pal([0x9d855e, 0xc2a97d, 0xd9c49b], .5 + a * .6 + g * .5 + (blur(rip, 6) - .5) * .25); paint(s, col, 'peb', rock(s, 5, STONES + [0xb8a080])); paint(s, col, 'grit', pal([0x6a5a48, 0xb09a78, 0xe0d2b4, 0x8a6a4c], rnd(s.id, 1))); paint(s, col, 'shell', pal([0xd8ccb8, 0xe8ddd0, 0xc8a890], rnd(s.id, 1))); paint(s, col, 'twig', pal([0x5a4632, 0x8d7a62], rnd(s.id, 1)))
    save('sand', col, s.z, .85 + g * .2, M, deep=1.1, cavity=.3)
def snow():
    M = 3.; s = Scene(M, 91); wx = fbm(3, oct=3, seed=92) * .05; d = fat(xx + wx, yy, 3, 9, 4, .45, 93) * .03 + fbm(3, oct=3, seed=94) * .045; r = fat(xx * 1 + wx * 1.5, yy + wx, 5, 24, 3, .5, 95, 1); h = d + ss(.35, 1, r) * .011 * ss(-.2, .3, fbm(4, oct=2, seed=96)) + fbm(90, oct=4, seed=97, gain=.75) * .0016; f = cells(70, jit=1, seed=98); h += (1 - ss(0, .45, f[0])) * .0014; s.z[:] = h - h.min(); s.stones('clump', 700, .004, .018, power=2.6, sink=.45, cuts=3, lump=.3, k=2); s.stones('clump', 9000, .0015, .004, power=2.4, sink=.4, k=1)
    a = fbm(4, oct=6, seed=99, gain=.6); g = grain(420, 90, 2); c = mix(hexc(0xdde6f0), hexc(0xfbfcfe), cl(.6 + a * .6 + g * .35 + (h - blur(h, 40)) * 25)); save('snow', c, s.z, .62 + g * .5 + a * .15, M, deep=1.25, cavity=.18, reach=.2)
def moss():
    M = 1.6; s = Scene(M, 101); f = cells(9, jit=1, seed=102, wx=fbm(8, oct=3, seed=103) * .03, wy=fbm(8, oct=3, seed=104) * .03); g = cells(26, jit=1, seed=105); h = np.sqrt(cl(1 - f[0] ** 2 * 1.5)) * .05 + np.sqrt(cl(1 - g[0] ** 2 * 1.6)) * .012 + fbm(3, oct=3, seed=106) * .05; s.z[:] = blur(h - h.min(), 3); s.leaves('dead', 'beech', 60, .025, .05); hue = fbm(5, oct=4, seed=107)
    s.blades('moss', 150000, .005, .012, (.0008, .0015), (.5, 1.5), 3, droop=.6); s.blades('moss', 60000, .008, .016, (.0008, .0014), (.2, 1.4), 4); s.leaves('dead', 'birch', 45, .02, .035, lift=.004); s.leaves('needle', 'needle', 420, .025, .045, lift=.003); s.tubes('twig', 26, .03, .12, (.0008, .002), .25, 8, .003); s.blades('stalk', 900, .012, .022, (.0004, .0006), (.9, 1.5), 4)
    col = soilcol(103, 0x231d10, 0x3a3018, 0x4c4020); c = bladecol(s, [0x3a4c12, 0x526718, 0x6d8026, 0x465a18, 0x7f8f34], 1, 0xa0a848, .35); c = c * (1 + hue * .8)[..., None] * mix(np.array([1, 1, 1.]), np.array([1.25, 1.02, .7]), ss(0, .4, hue)); paint(s, col, 'moss', c); paint(s, col, 'dead', leafcol(s, [0x6b4a2c, 0x8a6236], 3)); paint(s, col, 'needle', pal([0x7a4a26, 0x9a6a3a], rnd(s.id, 1))); paint(s, col, 'twig', pal([0x4a3a2c, 0x6d5a48], rnd(s.id, 1))); paint(s, col, 'stalk', pal([0x8a4a24, 0xa8702c], rnd(s.id, 1)))
    save('moss', cl(col, .004, 1), s.z, .92 + grain() * .1, M, deep=.8, cavity=.6, reach=.08, fine=.9)
if __name__ == '__main__': [globals()[k]() for k in sys.argv[1:]]
