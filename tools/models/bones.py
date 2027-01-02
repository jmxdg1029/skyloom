"""The Bonewarden of the Last Loom: an old soldier held together by threads of light."""
from kit import *

J = {'ribs': (0, .98, 0), 'coat': (0, .98, 0), 'skull': (0, 1.92, .02), 'jaw': (0, 1.898, .025), 'arm': (.36, 1.62, 0), 'leg': (.11, .95, 0), 'sword': (0, -5, 0), 'shield': (5, -5, 0)}
M = Model('bones', J, reach=.35)
IV, IV2, DEEP = hexc(0xf0e6cc), hexc(0xb9a583), hexc(0x4a3b36)
WINE, WINE2, INK, GOLD, RUST, STEEL, LEATH, SOUL = hexc(0x7d2c52), hexc(0x42183a), hexc(0x1e1828), hexc(0xe9b953), hexc(0x9c4a30), hexc(0x9aa3b6), hexc(0x54382a), hexc(0x6ff2e0)
g = np.random.default_rng(5)


def ivory(v, n, s=None):
    f = fbm(v, np.array([24, 7, 24]), 3); return mix(mix(IV2, IV, smooth(.25, .62, f)), np.broadcast_to(DEEP, (len(v), 3)), smooth(.74, .86, fbm(v, 30., 8)) * .45)
def metal(c, rim=GOLD):
    def paint(v, n, s): f = fbm(v, 15., 9); return np.where((s.g == 1)[:, None], rim, mix(mix(c * .7, np.minimum(c * 1.2, 1), smooth(.3, .6, f)), np.broadcast_to(RUST, (len(v), 3)), smooth(.60, .72, fbm(v, 11., 2)) * .8))
    return paint
def leather(c): return lambda v, n, s: mix(c * .7, c * 1.25, fbm(v, np.array([30, 12, 30]), 6))
def torn(c, c2, seed=0):
    return lambda v, n, s: mix(mix(c, c2, np.clip(fbm(v, np.array([13, 3, 13]), 3 + seed) * .9 + smooth(.6, 1., s.uv[:, 1]) * .5, 0, 1)), np.broadcast_to(GOLD, (len(v), 3)), ((s.uv[:, 0] < .06) | (s.uv[:, 0] > .94)) * (s.g == 0) * .9) * np.where(s.g == 2, .5, 1.)[:, None]

def bone(a, b, r, r2=None, seg=12, bow=(0, 0, 0)):
    """a long bone: two knuckles on each end and a slim shaft"""
    a, b = np.array(a, float), np.array(b, float); r2 = r2 or r; d = b - a; L = np.linalg.norm(d); d = d / L; X = unit(np.cross(d, [0, 0, 1]) if abs(d[2]) < .9 else np.cross(d, [1, 0, 0])); bow = np.array(bow, float)
    pts = [[*(a + d * L * k + bow * math.sin(k * math.pi)), w * (r + (r2 - r) * k), w * .95 * (r + (r2 - r) * k)] for k, w in ((0, .7), (.05, 1.25), (.13, 1.1), (.26, .72), (.5, .62), (.74, .72), (.87, 1.1), (.95, 1.25), (1, .7))]
    return [tube(pts, seg, 3)] + [ball(*(p + X * w * .62 * q), w * .78, w * .66, w * .8, seg=10, rings=7) for p, w in ((a + d * L * .05, r * 1.25), (b - d * L * .05, r2 * 1.25)) for q in (-1, 1)]

# ---------- ribs, spine, hips ----------
t = M.part('ribs'); B = []
sp = lambda y: -.065 + .045 * math.sin((y + .1) * 3.4) - .03 * (y > .55) * (y - .55) * 4
for i in range(13):
    y = -.0 + i * .068; w = .040 - .0011 * i; z = sp(y); B += [tube([[0, y - .024, z, w, w * .8], [0, y, z, w * .78, w * .66], [0, y + .024, z, w, w * .8]], 12, 2), lock((0, y, z - .02), (0, -.35, -1), .07, .014, sag=0, flat=.7), ball(.038, y, z - .015, .022, .011, .012, seg=8, rings=5), ball(-.038, y, z - .015, .022, .011, .012, seg=8, rings=5)]
for q in (-1, 1):
    for i in range(7):
        k = i / 6; w = [.13, .165, .188, .2, .2, .185, .155][6 - i]; y = .27 + i * .062; dz = [.10, .125, .135, .135, .125, .11, .09][6 - i]; fr = [.5, .72, 1, 1, 1, 1, 1][i]
        B.append(tube([[q * math.sin(a) * w, y - .075 * math.sin(a * .62) + .02, sp(y) + .01 + (1 - math.cos(a)) * (dz * .88), .0118, .0175] for a in np.linspace(.12, 1.25 + 1.45 * fr, 9)], 9, 2))
    B += [tube([[q * .03, .655, .125, .016, .016], [q * .12, .70, .10, .0145, .0145], [q * .22, .70, .03, .015, .015], [q * .315, .675, -.01, .024, .022]], 10, 4)]
    B.append(shell(lambda u, v, q=q: (q * (.10 + .15 * u * (1 - .55 * v)), .66 - v * .25 + .03 * u, -.155 + .03 * abs(u - .5) + .05 * u), 8, 8, .014)) # shoulder blade
    # hip: a winged bowl
    B.append(shell(lambda u, v, q=q: (q * (.035 + math.sin(.25 + u * 1.9) * (.135 - .05 * v)), .085 - .17 * v + .035 * math.sin(u * 3.1), -.075 + (1 - math.cos(.25 + u * 1.9)) * .095), 14, 9, .024)); B.append(ring((q * .075, -.085, .02), .036, .013, rot(.9, q * .4, 0), 16, 7))
B += [tube([[0, .60, .135, .032, .012], [0, .50, .142, .022, .010], [0, .38, .135, .020, .009], [0, .31, .12, .012, .006]], 12, 4), tube([[0, .03, -.1, .05, .02], [0, -.06, -.11, .04, .018], [0, -.14, -.085, .014, .01]], 10, 4)]
t.add(B, BONE, ivory, ink=.75)
# threads of light that hold him together
def strand(p, pts, r=.0042): p.add(tube([[*q, r, r] for q in pts], 5, 3), GLOW, SOUL, ink=0)
t.add(ball(0, .43, .02, .046, .056, .046, seg=14, rings=10), GLOW, lambda v, n, s: mix(SOUL, np.ones(3), smooth(.0, 1., n[:, 1]) * .5), ink=0)
for i in range(7): a = i * .9; strand(t, [(0, .43, .02), (math.sin(a) * .07, .43 + math.cos(a * 1.7) * .08, .02 + math.cos(a) * .06), (math.sin(a) * .17, .43 + math.cos(a * 1.7) * .15, .0 + math.cos(a) * .10)], .0032)

# ---------- coat ----------
c = M.part('coat')
def skirt(u, v): # open in front, torn at the hem
    a = .55 + u * (2 * math.pi - 1.1); tear = .09 * (noise(np.array([[a * 3.1, 0, 0]]), 1., 3)[0] + noise(np.array([[a * 8.3, 1, 0]]), 1., 5)[0]); L = .62 - tear; r = .19 + .15 * v ** 1.1 + .024 * math.sin(a * 7 + 1) * v; return (math.sin(a) * r * 1.08, .07 - v * L, math.cos(a) * r * .9 - .02 - .06 * v)
c.add(shell(skirt, 72, 16, .010), CLOTH, torn(WINE, WINE2), ink=.8)
def vest(u, v): a = .62 + u * (2 * math.pi - 1.24); r = .192 + .055 * math.sin(v * 2.2) + .008 * math.sin(a * 6); return (math.sin(a) * r * (1.08 + .12 * v), .07 + v * .6, math.cos(a) * r * (.82 - .12 * v) - .01 - .02 * v)
c.add(shell(vest, 48, 12, .012), CLOTH, lambda v, n, s: torn(WINE * .85, WINE2)(v, n, type('q', (), dict(uv=np.column_stack([s.uv[:, 0], 1 - s.uv[:, 1]]), g=s.g))), ink=.8)
def collar(u, v): a = .95 + u * (2 * math.pi - 1.9); r = .135 + .055 * v; return (math.sin(a) * r, .66 + v * .15 * (1 - .35 * abs(math.cos(a)) * (math.cos(a) > 0)), -.02 + math.cos(a) * r * .95)
c.add(shell(collar, 32, 6, .014), CLOTH, torn(WINE, WINE2 * .8), ink=.8)
# belt, buckle and a second belt that hangs
def belt(y, r, tilt, h=.05): return lambda u, v: (math.cos(u * 6.2832) * r * 1.1, y + (v - .5) * h + tilt * math.cos(u * 6.2832), math.sin(u * 6.2832) * r * .88 - .012)
c.add(shell(belt(.075, .212, 0), 44, 3, .018, wrap=True), CLOTH, leather(LEATH), ink=.6); c.add(shell(belt(.02, .235, .055, .036), 44, 3, .014, wrap=True), CLOTH, leather(LEATH * .8), ink=.5)
c.add(prism([(-.045, -.04), (.045, -.04), (.045, .04), (-.045, .04)], .02, .007, (0, .075, .188)), METAL, GOLD, ink=.6); c.add(prism([(-.024, -.02), (.024, -.02), (.024, .02), (-.024, .02)], .024, .004, (0, .075, .19)), METAL, INK, ink=0)
for i in range(3): c.add(ball(-.17 - .03 * i, -.02 - .012 * i, .16 - .05 * i, .026, .034, .022, seg=10, rings=7), CLOTH, LEATH * 1.3, ink=.5) # pouches
# pauldrons: three plates, a spike and a torn half cape on the left
for q in (-1, 1):
    for k in (2, 1, 0):
        def plate(u, v, q=q, k=k): b = -1.5 + 3.0 * u; e = .10 + v * 1.15; R = .152 - .008 * k; s = math.sin(e) * R; return (q * (.325 + .03 * k + math.cos(b) * s * 1.05), .705 - .052 * k + math.cos(e) * R * .62, -.005 + math.sin(b) * s * 1.08)
        c.add(shell(plate, 20, 7, .016), METAL, metal(STEEL * (.62 + .1 * (2 - k))), ink=.9)
    c.add(lock((q * .36, .785, 0), (q * .7, .75, -.15), .14, .024, sag=0, flat=1, seg=8), METAL, STEEL * .8, ink=.8)
    for k in range(3): b = (k - 1) * .8; c.add(ball(q * (.33 + math.cos(b) * .128), .742, math.sin(b) * .135, .0115, seg=8, rings=5), METAL, GOLD, ink=.3)
def cape(u, v): a = 2.0 + u * 2.35; tear = .16 * noise(np.array([[a * 5.3, 0, 0]]), 1., 9)[0]; r = .25 + .12 * v + .026 * math.sin(a * 9) * (v + .2); return (math.sin(a) * r * 1.15, .74 - v * (.92 - tear), math.cos(a) * r * .72 - .07 * v - .02)
c.add(shell(cape, 52, 16, .009), CLOTH, torn(hexc(0x35244a), INK, 4), ink=.8)
c.add(tube([[-.24, .66, .09, .022, .007], [-.1, .48, .165, .022, .007], [.05, .28, .185, .022, .007], [.17, .11, .15, .022, .007]], 8, 4, 3), CLOTH, leather(LEATH), ink=.4)

# ---------- skull ----------
h = M.part('skull')
def dig(v, n): # sockets, nose, temples
    x = np.abs(v[:, 0]); eye = smooth(1.15, .35, np.hypot((x - .064) / .047, (v[:, 1] - .098 - (x - .064) * .22) / .043)) * (v[:, 2] > .05); nose = smooth(1.1, .3, np.hypot(x / .019, (v[:, 1] - .038) / .03)) * (v[:, 2] > .1); tem = smooth(1.1, .2, np.hypot((v[:, 2] - .05) / .07, (v[:, 1] - .08) / .06)) * (x > .1); return -.052 * eye - .030 * nose - .012 * tem + (fbm(v, 40., 1) - .5) * .004
def bonec(v, n, s=None):
    x = np.abs(v[:, 0]); o = ivory(v, n); eye = smooth(1.2, .7, np.hypot((x - .064) / .047, (v[:, 1] - .098) / .043)) * (v[:, 2] > .03); nose = smooth(1.2, .7, np.hypot(x / .019, (v[:, 1] - .038) / .03)) * (v[:, 2] > .08); return mix(o, np.broadcast_to(INK * .6, o.shape), np.maximum(eye, nose))
h.organic([ball(0, .155, -.035, .142, .145, .172), ball(0, .12, .06, .125, .105, .095), ball(.062, .145, .125, .058, .026, .034), ball(-.062, .145, .125, .058, .026, .034), ball(.098, .045, .098, .036, .022, .05, rot(0, .5, 0)), ball(-.098, .045, .098, .036, .022, .05, rot(0, -.5, 0)), tube([[0, .075, .125, .05, .04], [0, .03, .13, .062, .05], [0, -.012, .128, .058, .045]], 16, 4), ball(0, .078, .158, .016, .03, .018)],
    voxel=.0066, soften=4, kind=BONE, paint=bonec, push=dig, keep=.30)
for q in (-1, 1): h.add(ball(q * .064, .1, .112, .019, .019, .015, seg=12, rings=8), GLOW, lambda v, n, s: mix(SOUL, np.ones(3), .25), ink=0)
for i in range(8): x = (i - 3.5) * .0148; h.add(tube([[x, -.012, .168 - abs(i - 3.5) * .0052, .0068, .0055], [x, -.03, .172 - abs(i - 3.5) * .0052, .0066, .005], [x, -.041, .170 - abs(i - 3.5) * .0052, .003, .003]], 7, 2), BONE, IV * 1.03, ink=.15)
h.add(tube([[-.02, .285, .03, .0012, .001], [-.035, .24, .1, .0028, .002], [-.03, .215, .125, .003, .002], [-.05, .185, .135, .0012, .001]], 5, 3), BONE, INK, ink=0) # a crack
# an old crowned circlet and a few last strands of hair
def circ(u, v): a = u * 2 * math.pi; z = math.sin(a); return (math.cos(a) * .15, .185 + (v - .5) * .034 + .022 * (-z) * .6 + .012 * (z > .9), -.028 + z * .172)
h.add(shell(circ, 44, 3, .012, wrap=True), METAL, metal(GOLD * .8, GOLD)); 
for i in range(5): a = math.pi / 2 + (i - 2) * .42; h.add(lock((math.cos(a) * .152, .182 - .01 * math.sin(a), -.028 + math.sin(a) * .174), (math.cos(a) * .25, 1, math.sin(a) * .25), .085 - .016 * abs(i - 2), .015, sag=0, flat=.6, seg=6), METAL, GOLD, ink=.6)
for i in range(26): a = -2.9 + i * .105 * 1.0 + .0; a = math.pi + (i - 12.5) * .15; h.add(lock((math.sin(a) * .135, .15 + .05 * g.random(), -.035 + math.cos(a) * .165), (math.sin(a) * .35, -.55, math.cos(a) * .55), .26 + .14 * g.random(), .019, sag=.35, flat=.5, lean=(math.sin(a), .3, math.cos(a))), FUR, lambda v, n, s: mix(hexc(0xd9d5e6), hexc(0x8a7fa8), s.t), ink=.4, lean=.4)
j = M.part('jaw')
j.organic([tube([[-.104, .055, .0, .014, .022], [-.1, -.01, .02, .016, .026], [-.085, -.06, .06, .015, .022], [-.045, -.078, .135, .015, .02], [0, -.08, .158, .018, .022], [.045, -.078, .135, .015, .02], [.085, -.06, .06, .015, .022], [.1, -.01, .02, .016, .026], [.104, .055, .0, .014, .022]], 12, 4, ax=(0, 0, 1))], voxel=.0062, soften=3, kind=BONE, paint=ivory, keep=.34)
for i in range(8): x = (i - 3.5) * .0138; j.add(tube([[x, -.062, .155 - abs(i - 3.5) * .0066, .0062, .005], [x, -.044, .156 - abs(i - 3.5) * .0066, .006, .0045], [x, -.034, .155 - abs(i - 3.5) * .0066, .003, .003]], 7, 2), BONE, IV, ink=.15)

# ---------- arm (left) ----------
a = M.part('arm')
a.add(bone((0, .02, 0), (0, -.30, 0), .030, .026) + bone((-.021, -.335, .002), (-.019, -.60, .0), .0175) + bone((.022, -.335, -.002), (.022, -.60, .004), .0155) + [ball(0, -.32, -.014, .026, .02, .02, seg=10, rings=7)], BONE, ivory, ink=.75)
H = [ball((i % 3 - 1) * .018, -.622 - .014 * (i // 3), .006 * (i % 2), .013, .010, .013, seg=7, rings=5) for i in range(6)]
for k in range(4):
    x = -.034 + k * .0225; H += [tube([[x * .8, -.645, .006, .0085, .0085], [x, -.685, .016, .006, .006], [x * 1.05, -.705, .024, .0088, .0088]], 7, 2), tube([[x * 1.05, -.705, .024, .0078, .0078], [x * 1.05, -.728, .05, .0055, .0055], [x * 1.03, -.728, .068, .0076, .0076]], 7, 2), tube([[x * 1.03, -.728, .068, .007, .007], [x, -.712, .092, .005, .005], [x * .98, -.694, .098, .002, .002]], 7, 2)]
H += [tube([[-.03, -.64, .015, .009, .009], [-.052, -.665, .045, .007, .007], [-.045, -.69, .075, .003, .003]], 7, 3)]; a.add(H, BONE, ivory, ink=.5)
def vamb(u, v): b = u * 2 * math.pi; r = .056 - .008 * v; return (math.cos(b) * r, -.40 - v * .16, math.sin(b) * r)
a.add(shell(vamb, 22, 6, .013, wrap=True), METAL, metal(STEEL * .7)); [a.add(ring((0, -.40 - v * .16, 0), .059 - .008 * v, .0075, None, 20, 6), METAL, GOLD, ink=.3) for v in (0., 1.)]
def sleeve(u, v): b = u * 2 * math.pi; tear = .07 * noise(np.array([[math.cos(b) * 3.1, math.sin(b) * 3.1, 0]]), 1.4, 4)[0]; r = .07 + .022 * v + .007 * math.sin(b * 5) * v; return (math.cos(b) * r, .02 - v * (.26 - tear), math.sin(b) * r)
a.add(shell(sleeve, 30, 8, .009, wrap=True), CLOTH, torn(WINE, WINE2), ink=.7)
for i in range(4): strand(a, [(.02 * math.cos(i * 1.6), -.285 - .012 * i, .02 * math.sin(i * 1.6)), (.032 * math.cos(i * 1.6 + 1), -.32, .032 * math.sin(i * 1.6 + 1)), (.02 * math.cos(i * 1.6 + 2), -.355, .02 * math.sin(i * 1.6 + 2))], .003)

# ---------- leg (left) ----------
l = M.part('leg')
l.add(bone((0, .0, 0), (0, -.40, .03), .037, .034, bow=(.01, 0, .012)) + bone((-.006, -.45, .03), (0, -.80, 0), .031, .025) + bone((.034, -.47, .01), (.026, -.79, -.01), .012) + [ball(0, -.425, .065, .032, .038, .02, seg=12, rings=8), ball(.03, .02, 0, .035, .035, .035, seg=12, rings=8)], BONE, ivory, ink=.75)
for i in range(4): strand(l, [(.03 * math.cos(i * 1.6), -.385, .03 + .03 * math.sin(i * 1.6)), (.042 * math.cos(i * 1.6 + 1), -.425, .03 + .042 * math.sin(i * 1.6 + 1)), (.03 * math.cos(i * 1.6 + 2), -.465, .03 + .03 * math.sin(i * 1.6 + 2))], .0032)
l.organic([tube([[0, -.60, .012, .066, .070], [0, -.72, .004, .058, .062], [0, -.84, .0, .060, .072], [0, -.90, .01, .06, .085]], 18, 4), tube([[0, -.895, -.075, .045, .03], [0, -.885, .0, .06, .045], [0, -.893, .11, .062, .036], [0, -.905, .21, .035, .02]], 18, 5)], voxel=.0125, soften=3, kind=CLOTH, paint=lambda v, n, s: mix(LEATH * .55, LEATH * 1.15, fbm(v, np.array([22, 9, 22]), 2)), keep=.4)
l.add(tube([[0, -.925, -.085, .05, .012], [0, -.925, .0, .06, .014], [0, -.925, .11, .063, .012], [0, -.925, .215, .035, .01]], 14, 4, 4), CLOTH, INK, ink=.4)
def cuff(u, v): b = u * 2 * math.pi; r = .074 + .012 * v; return (math.cos(b) * r, -.645 + v * .07 + .012 * math.sin(b), .01 + math.sin(b) * r)
l.add(shell(cuff, 24, 3, .012, wrap=True), CLOTH, leather(LEATH * 1.2), ink=.6)
for y in (-.70, -.79): l.add(ring((0, y, .002), .066, .009, None, 20, 6, 1.4), CLOTH, INK, ink=.3); l.add(prism([(-.018, -.016), (.018, -.016), (.018, .016), (-.018, .016)], .012, .004, (.02, y, .07)), METAL, GOLD, ink=.3)
def shin(u, v): b = -1.15 + 2.3 * u; r = .078 - .012 * v; return (math.sin(b) * r, -.47 - v * .19 + .03 * abs(u - .5) * 2 * v, .016 + math.cos(b) * r)
l.add(shell(shin, 14, 8, .014), METAL, metal(STEEL * .7))

# ---------- sabre, along z, edge down ----------
w = M.part('sword'); turn = rot(0, -math.pi / 2, 0)
w.add(tube([[0, 0, -.13, .017, .02], [0, .004, 0, .021, .024], [0, 0, .135, .017, .02]], 12, 4, bulge=lambda a, t: 1 + .08 * math.sin(t * 70 + a)), CLOTH, INK * 1.5, ink=.5); w.add(ball(0, 0, -.15, .026, .03, .026), METAL, GOLD, ink=.6); w.add(ball(0, 0, -.178, .011, seg=8, rings=6), GLOW, SOUL, ink=0)
w.add(tube([[0, .075, .15, .012, .03], [0, 0, .14, .016, .035], [0, -.08, .125, .013, .032], [0, -.115, .04, .009, .018], [0, -.085, -.06, .008, .014], [0, -.03, -.13, .008, .012]], 10, 4, ax=(1, 0, 0)), METAL, metal(GOLD * .8), ink=.7)
top = catmull([(.15, .034), (.45, .020), (.75, .055), (1.0, .145), (1.13, .225)], 5); bot = catmull([(1.13, .225), (1.03, .09), (.80, -.03), (.50, -.062), (.15, -.045)], 5)[1:]
w.add(prism([tuple(p) for p in top] + [tuple(p) for p in bot], .022, 0, m=turn, edge=.018), METAL, lambda v, n, s: mix(mix(STEEL * .8, np.minimum(STEEL * 1.55, 1), fbm(v, np.array([20, 20, 5]), 3)), np.broadcast_to(RUST, (len(v), 3)), smooth(.62, .74, fbm(v, 12., 5)) * .55))
for i in range(6): z = .24 + i * .12; y = float(np.interp(z, [.15, .45, .75, 1.0], [-.005, -.02, .012, .11])); w.add(prism([(-.02, -.007), (0, -.014), (.02, .007), (0, .014)], .027, .002, m=turn).moved((0, y, z)), GLOW, SOUL, ink=0) # runes

# ---------- round shield, faces +z ----------
s = M.part('shield'); R = .40
def dish(k):
    x0 = -R + k * (2 * R / 7)
    def f(u, v): x = x0 + .003 + u * (2 * R / 7 - .006); y = (v - .5) * 2 * math.sqrt(max(1e-4, (R * .985) ** 2 - min(abs(x), R * .984) ** 2)); return (x, y, .075 * (1 - (x * x + y * y) / (R * R)))
    return f
for k in range(7): s.add(shell(dish(k), 4, 12, .026, bevel=.3), CLOTH, lambda v, n, q, k=k: mix(mix(LEATH * .6, LEATH * 1.35, fbm(v, np.array([44, 4, 20]), k * 3.)), np.broadcast_to(WINE, (len(v), 3)), (np.hypot(v[:, 0], v[:, 1]) < .29) * (np.hypot(v[:, 0], v[:, 1]) > .17) * (q.g == 0) * smooth(.35, .5, fbm(v, 9., 1)) * .85), ink=.6)
s.add(ring((0, 0, .004), R, .024, rot(math.pi / 2, 0, 0), 44, 8, 1.2), METAL, lambda v, n, q: mix(STEEL * .45, STEEL * .95, fbm(v, 16., 2)))
for i in range(4): a0 = i * math.pi / 2 + math.pi / 4; s.add(tube([[math.cos(a0) * r, math.sin(a0) * r, .075 * (1 - r * r / (R * R)) + .018, .024 - .01 * (r / R), .008] for r in np.linspace(.11, .39, 6)], 8, 2, 3.5, ax=(-math.sin(a0), math.cos(a0), 0)), METAL, metal(STEEL * .7), ink=.5)
s.add([ball(math.cos(a0) * R, math.sin(a0) * R, .03, .013, seg=8, rings=5) for a0 in np.arange(16) * math.pi / 8], METAL, GOLD, ink=.3)
s.add(shell(lambda u, v: (math.cos(u * 6.2832) * .125 * math.sin(.1 + v * 1.47), math.sin(u * 6.2832) * .125 * math.sin(.1 + v * 1.47), .075 + .075 * math.cos(.1 + v * 1.47)), 28, 8, .014, wrap=True), METAL, metal(STEEL * .85)); s.add(ring((0, 0, .082), .125, .013, rot(math.pi / 2, 0, 0), 28, 7), METAL, GOLD, ink=.4); s.add(ball(0, 0, .152, .033, .033, .016, seg=14, rings=8), GLOW, SOUL, ink=0)
for i in range(3): a0 = 1.9 + i * .33; s.add(tube([[math.cos(a0) * .13, math.sin(a0) * .13, .09, .002, .003], [math.cos(a0) * .24, math.sin(a0) * .24, .066, .008, .004], [math.cos(a0) * .36, math.sin(a0) * .36, .034, .002, .003]], 6, 3), BONE, INK, ink=0) # old cuts

if __name__ == '__main__':
    import sys; M.write(sys.argv[1] if len(sys.argv) > 1 else 'bones.json')
