"""Rimehorn, guardian of Glasswinter: a winter giant in fur and living ice. About six and a half metres tall."""
from kit import *

J = {'hips': (0, 2.3, 0), 'torso': (0, 2.5, 0), 'head': (0, 4.75, .75), 'jaw': (0, 4.5, 1.05), 'arm': (1.45, 4.25, .05), 'fore': (1.85, 2.95, .0), 'thigh': (.62, 2.35, 0), 'shin': (.72, 1.25, .12)}
M = Model('rimehorn', J, reach=1.3)
FURW, FURB, FURD = hexc(0xdbe7f5), hexc(0x8fb0d6), hexc(0x42628f)
HIDE, HIDE2, ICE1, ICE2, CORE, GOLD, STEEL, LEATH, DARK = hexc(0x5d7ca6), hexc(0x33486e), hexc(0x8fd6f4), hexc(0x3f8fd0), hexc(0x66f0ff), hexc(0xd9b36a), hexc(0x8796b0), hexc(0x40405e), hexc(0x141a2c)
g = np.random.default_rng(21)


def hide(v, n, s=None): f = fbm(v, 2.4, 3) - .5; return mix(HIDE2, HIDE, smooth(-.35, .35, n[:, 1] * .4 + n[:, 2] * .25 + f * 1.6)) * (1 + (fbm(v, 9., 5) - .5) * .35)[:, None]
def ice(v, n, s): k = np.clip(s.t * .95 + (noise(v, 2.3, 4) - .5) * .5, 0, 1); return mix(mix(hexc(0x2f74c4), hexc(0x6fc6f0), smooth(0, .6, k)), np.broadcast_to(hexc(0xd3f2ff), (len(v), 3)), smooth(.62, 1.05, k))
def fur(a, b): return lambda v, n, s: mix(a, b, smooth(.05, .8, s.t)) * (.7 + .3 * smooth(0, .25, s.t))[:, None]
def steel(v, n, s): f = fbm(v, 3.2, 9); return np.where((s.g == 1)[:, None], GOLD, mix(mix(STEEL * .45, STEEL, smooth(.3, .62, f)), np.ones((len(v), 3)) * [.85, .94, 1.], smooth(.35, .9, n[:, 1] + (f - .5)) * .8))
def cluster(p, at, to, L, r, n, seed, spread=.5, ink=.5):
    q = np.random.default_rng(seed); to = unit(to)
    for i in range(n): k = (1 if i == 0 else .45 + .4 * q.random()); d = unit(to + (q.random(3) - .5) * spread * (i > 0) * 2); p.add(crystal(np.array(at) + (q.random(3) - .5) * r * 1.8 * (i > 0) - d * L * .15, d, L * k, r * (.55 + .45 * k), 6, seed * 31 + i), ICE, ice, ink=ink)
def ruff(p, pts, L, r, a=FURB, b=FURW, ink=.5, lean=.5):
    for at, to, n1 in pts: p.add(lock(at, to, L * (.8 + .4 * g.random()), r * (.85 + .3 * g.random()), sag=.18, curl=.1, lean=n1), FUR, fur(a, b), ink=ink, lean=lean)

# ---------- torso ----------
t = M.part('torso')
body = t.organic([tube([[0, -.35, 0, .78, .62], [0, .1, .02, .86, .72], [0, .7, .08, 1.05, .88], [0, 1.3, .1, 1.32, .98], [0, 1.75, .05, 1.12, .8], [0, 2.1, .25, .55, .5], [0, 2.35, .5, .42, .4]], 30, 5),
    ball(.52, 1.35, .72, .58, .46, .38), ball(-.52, 1.35, .72, .58, .46, .38), ball(1.2, 1.72, 0, .52, .46, .52), ball(-1.2, 1.72, 0, .52, .46, .52), ball(.55, 1.5, -.6, .5, .6, .4), ball(-.55, 1.5, -.6, .5, .6, .4)] + [ball(q * .26, .78 - i * .31, .80 - .05 * i, .24, .165, .12) for q in (-1, 1) for i in range(3)],
    voxel=.062, soften=5, paint=hide, keep=.45, push=lambda v, n: (fbm(v, 5., 1) - .5) * .06)
on = surface(body)
# the core: a heart of ice behind a broken plate
p0, n0 = on((0, 1.18, 3), (0, 0, -1)); t.add(ball(*(p0 - n0 * .06), .26, .32, .2, seg=18, rings=12), GLOW, lambda v, n, s: mix(CORE, np.ones(3), smooth(.3, 1., n[:, 2]) * .6), ink=0)
for i in range(11): a = i / 11 * 6.283 + .2; d = np.array([math.sin(a), math.cos(a), 0]); q, m = on(np.array([0, 1.18, 3]) + d * .36, (0, 0, -1)); t.add(crystal(q - m * .1, d * .75 + m * .8, .42 + .22 * g.random(), .10 + .04 * g.random(), 6, 40 + i), ICE, ice, ink=.5)
for i in range(9): # veins of light run out from it
    a = i / 9 * 6.283 + .4; pts = []
    for k in range(6): r = .3 + k * .15; b = a + .28 * math.sin(k * 2.1 + i); q, m = on(np.array([math.sin(b) * r * 1.15, 1.18 + math.cos(b) * r, 3]), (0, 0, -1)); pts.append([*(q + m * .004), .024 * (1 - k / 6.2), .012])
    t.add(tube(pts, 6, 3), GLOW, CORE, ink=0)
# mantle of fur over the shoulders and back
for r in range(7):
    y = 2.28 - r * .17; R = .55 + r * .165; n = 26 + r * 5
    for i in range(n):
        a = (i + .5 * (r % 2)) / n * 2 * math.pi; front = math.cos(a)
        if front > .35 and r > 2 + 2 * (1 - front): continue
        d = np.array([math.sin(a), 0, math.cos(a)]); q, m = on(np.array([d[0] * 3, y + .1 * abs(d[0]), .08 + d[2] * 3]), (-d[0], 0, -d[2])); ruff(t, [(q - m * .05, m * .55 + np.array([0, -.95, 0]) + d * .25, unit(m + [0, .5, 0]))], .62, .135, mix(FURD, FURB, r / 6.), FURW)
# crystals growing out of the back and shoulders
for q in (-1, 1):
    cluster(t, (q * 1.05, 2.02, -.1), (q * .55, 1, -.35), 1.35, .19, 6, 3 + q, .45); cluster(t, (q * .5, 2.05, -.62), (q * .25, 1, -.7), 1.1, .16, 5, 9 + q, .4); cluster(t, (q * .35, 1.3, -.95), (q * .2, .55, -1), .8, .14, 4, 15 + q, .4)
# chains and a belt of old steel
def belt(u, v): a = u * 2 * math.pi; return (math.sin(a) * (.92 + .04 * math.sin(v * 3.14)), -.28 + v * .34, .02 + math.cos(a) * (.78 + .04 * math.sin(v * 3.14)))
t.add(shell(belt, 48, 5, .07, wrap=True), CLOTH, lambda v, n, s: mix(LEATH * .7, LEATH * 1.4, fbm(v, np.array([6, 3, 6]), 2)))
t.add(prism([(math.sin(k * 1.0472) * .3, math.cos(k * 1.0472) * .3) for k in range(6)], .12, .035, (0, -.1, .84)), METAL, steel); t.add(crystal((0, -.1, .86), (0, .1, 1), .2, .17, 6, 77, .4), ICE, ice)
for i in range(13): a = -2.2 + i * .37; t.add(ring((math.sin(a) * .97, .0 - .10 * abs(math.sin(i * .7)), .02 + math.cos(a) * .83), .075, .022, rot(0, a, (i % 2) * 1.57), 14, 6, 1, .055), METAL, STEEL, ink=.5)

# ---------- hips and kilt ----------
h = M.part('hips')
h.organic([ball(0, .05, 0, .82, .45, .66), ball(.4, -.15, 0, .45, .4, .5), ball(-.4, -.15, 0, .45, .4, .5)], voxel=.07, soften=4, paint=hide, keep=.5)
for r in range(3):
    for i in range(30): a = (i + .5 * (r % 2)) / 30 * 6.2832; d = np.array([math.sin(a), 0, math.cos(a)]); ruff(h, [(d * [.84 - .03 * r, 0, .70 - .03 * r] + [0, .12 - r * .2, 0], d * .32 + [0, -1, 0], unit(d + [0, .4, 0]))], .72 + .1 * r, .135, FURD, FURB if r else FURW)
for q in (-1, 1): # steel tassets hung with ice
    def tas(u, v, q=q): a = q * (.85 + 1.25 * u); r = .98 + .14 * v; return (math.sin(a) * r, .08 - v * (.85 - .25 * abs(u - .5) * 2), math.cos(a) * r * .86)
    h.add(shell(tas, 12, 7, .06), METAL, steel)
    for i in range(4): p = np.array(tas(.14 + i * .24, 1.)); h.add(crystal(p + [0, .08, 0], (0, -1, 0), .32 + .12 * (i % 2), .05, 5, 90 + i), ICE, ice, ink=.4)
def flap(u, v): x = (u - .5) * 2; return (x * .36 * (1 - .15 * v), .02 - v * 1.35 + .1 * x * x, .80 + .12 * math.sin(v * 2) + .035 * math.sin(x * 5 + v * 3) * v)
h.add(shell(flap, 16, 14, .035), CLOTH, lambda v, n, s: mix(mix(hexc(0x24406e), hexc(0x162748), fbm(v, np.array([4, 1, 4]), 2)), np.broadcast_to(GOLD, (len(v), 3)), (np.abs(s.uv[:, 0] - .5) > .42) * (np.abs(s.uv[:, 0] - .5) < .47) * 1. + ((s.uv[:, 1] > .88) & (s.uv[:, 1] < .93)) * 1. > 0))

# ---------- head ----------
k = M.part('head')
def dig(v, n): x = np.abs(v[:, 0]); return -.10 * smooth(1.2, .3, np.hypot((x - .22) / .15, (v[:, 1] - .12 - (x - .2) * .35) / .09)) * (v[:, 2] > .2) + (fbm(v, 9., 1) - .5) * .03
def mask(v, n, s=None):
    x = np.abs(v[:, 0]); f = fbm(v, 6., 2); c = mix(hexc(0xc9dcef), hexc(0x7c98bd), smooth(.35, .75, f)); eye = smooth(1.35, .7, np.hypot((x - .22) / .15, (v[:, 1] - .12 - (x - .2) * .35) / .09)) * (v[:, 2] > .15); return mix(mix(c, np.broadcast_to(HIDE2, c.shape), smooth(.1, -.3, v[:, 2])), np.broadcast_to(DARK, c.shape), eye)
sk = k.organic([ball(0, .1, .0, .5, .5, .56), tube([[0, .1, .3, .36, .3], [0, -.02, .55, .27, .21], [0, -.08, .78, .22, .16], [0, -.1, .88, .1, .08]], 20, 4), ball(.24, .26, .36, .24, .10, .18, rot(.1, .35, .3)), ball(-.24, .26, .36, .24, .10, .18, rot(.1, -.35, -.3)), ball(.33, -.06, .28, .13, .12, .2), ball(-.33, -.06, .28, .13, .12, .2)], voxel=.03, soften=4, kind=BONE, paint=mask, push=dig, keep=.4)
hn = surface(sk)
for q in (-1, 1):
    k.add(ball(q * .225, .125, .40, .088, .045, .05, rot(0, q * .3, q * .38), 16, 10), GLOW, lambda v, n, s: mix(CORE, np.ones(3), .35), ink=0)
    k.add(tube([[q * .08, .15, .60, .03, .03], [q * .2, .225, .54, .065, .045], [q * .36, .31, .38, .06, .04], [q * .47, .34, .15, .012, .012]], 10, 3), BONE, HIDE2, ink=.7)
    k.add(ball(q * .07, -.02, .86, .03, .022, .03, seg=10, rings=6), BONE, DARK, ink=0)
    # great horns: ridged bone that turns to ice
    H = [[q * .34, .36, .02, .20, .20], [q * .72, .50, -.1, .195, .195], [q * 1.12, .46, .02, .175, .175], [q * 1.42, .62, .32, .145, .145], [q * 1.50, 1.0, .58, .105, .105], [q * 1.34, 1.42, .66, .06, .06], [q * 1.16, 1.72, .60, .008, .008]]
    k.add(tube(H, 16, 8, bulge=lambda a, u: 1 + .085 * math.sin(u * 95) * (1 - u)), ICE, lambda v, n, s: mix(mix(hexc(0x39496e), ICE2, smooth(.1, .45, s.t)), np.ones((len(v), 3)) * [.86, .97, 1.], smooth(.45, 1., s.t)))
    for i, (x, y, z, L) in enumerate([(1.0, .6, -.02, .5), (1.4, .78, .36, .62), (1.5, 1.1, .6, .4), (.7, .64, -.1, .36)]): k.add(crystal((q * x, y - .08, z), (q * (.5 - .2 * i), 1, -.25), L, .085, 6, 60 + i), ICE, ice, ink=.5)
    k.add(ring((q * .52, .44, -.03), .21, .035, rot(0, 0, q * 1.2), 22, 7), METAL, GOLD, ink=.5)
    ruff(k, [((q * .42, .12 - i * .07, .12 - .03 * i), (q * .75, -.55 - .1 * i, -.25), (q, .3, .2)) for i in range(7)], .5, .09, FURB, FURW)
    for i in range(4): k.add(tube([[q * (.205 - .01 * i), -.17, .70 - i * .11, .026, .03], [q * (.215 - .01 * i), -.28, .71 - i * .11, .004, .004]], 7, 2), BONE, FURW, ink=.2)
cluster(k, (0, .55, .05), (0, 1, -.35), .62, .10, 7, 33, .55)
for i in range(36): a = math.pi + (i - 17.5) * .125; d = np.array([math.sin(a), 0, math.cos(a)]); ruff(k, [(d * [.44, 0, .48] + [0, .32 - .3 * (i % 3) * .5, 0], d * .6 + [0, -.7, 0], unit(d + [0, .5, 0]))], .75, .11, FURB, FURW)
j = M.part('jaw')
j.organic([tube([[0, 0, -.25, .3, .12], [0, -.07, .05, .27, .10], [0, -.06, .32, .2, .085], [0, .0, .48, .10, .05]], 18, 4)], voxel=.03, soften=3, kind=BONE, paint=mask, keep=.45)
for q in (-1, 1): j.add(tube([[q * .17, .0, .34, .055, .055], [q * .22, .14, .42, .05, .05], [q * .24, .32, .43, .032, .032], [q * .22, .46, .38, .005, .005]], 10, 4), ICE, lambda v, n, s: mix(hexc(0xbcd2ea), np.ones(3), s.t)); [j.add(tube([[q * (.12 + .02 * i), .02, .38 - i * .11, .024, .026], [q * (.125 + .02 * i), .12, .38 - i * .11, .004, .004]], 7, 2), BONE, FURW, ink=.2) for i in range(4)]
for r in range(4): # a beard of fur that ends in icicles
    for i in range(9 - r): x = (i - (8 - r) / 2) * .062; ruff(j, [((x, -.10, .36 - r * .15 - abs(x) * .3), (x * .8, -1, .12), (x, .2, 1))], .62 - .25 * abs(x), .075, FURB, FURW)
for i in range(5): x = (i - 2) * .09; j.add(crystal((x, -.4, .3 - abs(x) * .3), (x * .3, -1, .05), .42 - .9 * abs(x), .04, 5, 50 + i), ICE, ice, ink=.4)

# ---------- arms (left) ----------
a = M.part('arm')
A = a.organic([tube([[-.1, .12, 0, .42, .42], [.06, -.2, 0, .44, .42], [.22, -.65, 0, .37, .36], [.36, -1.1, -.02, .29, .29], [.4, -1.32, 0, .27, .27]], 22, 5)], voxel=.055, soften=4, paint=hide, keep=.45, push=lambda v, n: (fbm(v, 5., 1) - .5) * .05); af = surface(A)
for r in range(5):
    for i in range(15): u = i / 15 * 6.2832 + r * .2; d = np.array([math.cos(u), 0, math.sin(u)]); c = np.array([.0 + r * .075, .05 - r * .22, 0]); q, m = af(c + d * 2, -d); ruff(a, [(q - m * .04, m * .45 + np.array([.15, -1, 0]), unit(m + [0, .4, 0]))], .5, .115, mix(FURD, FURB, r / 4.), FURW)
def paul(n):
    def f(u, v): b = -1.7 + 3.4 * u; e = .05 + v * 1.25; R = .78 - .05 * n; s = math.sin(e) * R; return (.06 + math.cos(b) * s * .95 + .05 * n, .12 - .2 * n + math.cos(e) * R * .62, math.sin(b) * s)
    return f
for n in (2, 1, 0): a.add(shell(paul(n), 22, 8, .07), METAL, steel)
cluster(a, (.25, .58, 0), (.45, 1, 0), 1.15, .17, 7, 71, .6)
f = M.part('fore')
F = f.organic([tube([[0, .12, 0, .25, .25], [.02, -.15, .03, .34, .33], [.03, -.5, .12, .35, .33], [0, -.9, .22, .25, .25], [0, -1.1, .27, .22, .24]], 22, 5), ball(0, -1.38, .33, .34, .33, .25)] + [tube([[x, -1.5, .40, .105, .11], [x * 1.08, -1.76, .50, .10, .105], [x * 1.05, -1.80, .70, .085, .09], [x, -1.68, .80, .06, .06]], 12, 3) for x in (-.25, -.085, .085, .25)] + [tube([[-.28, -1.3, .42, .11, .11], [-.40, -1.5, .62, .095, .095], [-.28, -1.62, .78, .06, .06]], 12, 3)], voxel=.045, soften=3, paint=hide, keep=.42)
for x in (-.25, -.085, .085, .25): f.add(crystal((x * 1.05, -1.72, .76), (x * .2, -.05, 1), .32, .065, 5, 80 + int(x * 100)), ICE, ice, ink=.5); f.add(crystal((x, -1.52, .5), (x * .4, .1, 1), .2, .1, 6, 85 + int(x * 100)), ICE, ice, ink=.5)
def vamb(u, v): b = u * 2 * math.pi; r = .40 - .07 * v + .03 * math.sin(v * 3.14); return (.02 + math.cos(b) * r, -.25 - v * .62, .07 + v * .15 + math.sin(b) * r * .97)
f.add(shell(vamb, 30, 8, .06, wrap=True), METAL, steel); [f.add(ring((.02, -.25 - v * .62, .07 + v * .15), .43 - .07 * v, .04, None, 28, 7), METAL, GOLD, ink=.4) for v in (0., 1.)]
for i in range(6): f.add(crystal((.34 - .01 * i, -.25 - i * .12, .02 + .03 * i), (1, .75, -.35 + .1 * (i % 3)), .85 - .09 * i, .115, 6, 100 + i), ICE, ice, ink=.5)
for i in range(16): u = i / 16 * 6.2832; d = np.array([math.cos(u), 0, math.sin(u)]); ruff(f, [(d * .3 + [0, .05, 0], d * .5 + [0, -1, 0], unit(d + [0, .4, 0]))], .38, .09, FURB, FURW)

# ---------- legs (left) ----------
l = M.part('thigh')
L = l.organic([tube([[-.05, .15, 0, .4, .46], [0, -.2, .06, .46, .5], [.05, -.65, .12, .38, .4], [.1, -1.1, .12, .3, .31], [.1, -1.25, .1, .26, .27]], 22, 5)], voxel=.06, soften=4, paint=hide, keep=.45); lf = surface(L)
for r in range(5):
    for i in range(17): u = i / 17 * 6.2832 + r * .18; d = np.array([math.cos(u), 0, math.sin(u)]); q, m = lf(np.array([.02 * r, -.1 - r * .24, .08]) + d * 2, -d); ruff(l, [(q - m * .04, m * .4 + np.array([0, -1, -.1]), unit(m + [0, .4, 0]))], .48, .12, FURD, mix(FURB, FURW, r / 4.))
s = M.part('shin')
s.organic([tube([[0, .15, -.02, .28, .29], [0, -.15, -.02, .33, .36], [0, -.55, -.08, .27, .29], [0, -.9, -.06, .25, .28]], 20, 5), ball(0, -1.02, .12, .33, .2, .48)], voxel=.055, soften=4, paint=hide, keep=.45)
for x in (-.19, 0, .19): s.add(crystal((x, -1.1, .46), (x * .5, -.12, 1), .42, .12, 6, 120 + int(x * 10)), ICE, ice, ink=.5)
def gre(u, v): b = -1.55 + 3.1 * u; r = .40 - .06 * v + .05 * math.sin(v * 3.14); return (math.sin(b) * r, .18 - v * .92 - .12 * abs(u - .5) * 2, -.03 + math.cos(b) * r * 1.03)
s.add(shell(gre, 20, 9, .06), METAL, steel); cluster(s, (0, .2, .36), (0, 1, .55), .5, .12, 4, 130, .5)
for i in range(20): u = i / 20 * 6.2832; d = np.array([math.cos(u), 0, math.sin(u)]); ruff(s, [(d * [.27, 0, .29] + [0, -.72, -.04], d * .42 + [0, -1, 0], unit(d + [0, .4, 0]))], .36, .1, FURB, FURW)

if __name__ == '__main__':
    import sys; M.write(sys.argv[1] if len(sys.argv) > 1 else 'rimehorn.json', far=0)
