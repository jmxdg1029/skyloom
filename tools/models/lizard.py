"""The lizard warrior of Glasswinter: teal scales, a crimson crest, bronze plates and a fur mantle against the cold."""
from kit import *

J = {'torso': (0, .98, 0), 'head': (0, 2.08, .1), 'arm': (.33, 1.5, .02), 'leg': (.15, .9, 0), 'cleaver': (0, -5, 0), 'shield': (5, -5, 0), 'tail0': (0, .9, -.1), 'tail1': (0, .9, -.43), 'tail2': (0, .9, -.76), 'tail3': (0, .9, -1.09)}
M = Model('lizard', J, reach=.35)
BACK, SIDE, BELLY = hexc(0x1d5f66), hexc(0x3b9a90), hexc(0xf0deb0)
CREST, CREST2, BRONZE, GOLD = hexc(0xb3262e), hexc(0xff7a4a), hexc(0xb07432), hexc(0xf2c45c)
LEATH, LEATH2, MAROON, WOOD, IRON, FURW, CLAW, FLESH = hexc(0x5b3626), hexc(0x8a5a3a), hexc(0x7c2340), hexc(0x8d5c36), hexc(0x8d97a8), hexc(0xe9e6ea), hexc(0x2b2630), hexc(0xb0455a)
g = np.random.default_rng(11)


def scales(front=.35):
    """cream in front, dark along the back, with darker bands"""
    def paint(v, n, s=None):
        f = fbm(v, 7., 4) - .5; c = mix(SIDE, BACK, smooth(.25, -.75, n[:, 2] + f * .6)); c = mix(c, np.broadcast_to(BACK * .7, c.shape), smooth(.62, .72, np.sin(v[:, 1] * 21 + f * 5) * .5 + .5) * smooth(.2, -.4, n[:, 2]) * .75)
        return mix(c, np.broadcast_to(BELLY, c.shape), smooth(front, front + .3, n[:, 2] + f * .18)) * (1 + f * .35)[:, None]
    return paint


def metal(c, rimc=GOLD, wear=1.):
    def paint(v, n, s):
        f = fbm(v, 14., 9) - .5; o = mix(c * .8, np.minimum(c * 1.25, 1), smooth(-.3, .35, f)); return np.where((s.g == 1)[:, None], rimc, o)
    return paint


def leather(c): return lambda v, n, s: mix(c * .75, c * 1.2, fbm(v, np.array([30, 12, 30]), 6))


def cloth(c, edge=GOLD, band=.9):
    return lambda v, n, s: mix(mix(c, c * .55, np.clip(fbm(v, np.array([14, 3, 14]), 3) * 1.1, 0, 1)), np.broadcast_to(edge, (len(v), 3)), ((s.uv[:, 1] > band) & (s.uv[:, 1] < .97)) * 1.) * np.where(s.g == 2, .55, 1.)[:, None]


def rivets(p, pts, r=.012, c=GOLD):
    for q in pts: p.add(ball(*q, r, seg=8, rings=5), METAL, c, ink=.3)


# ---------- torso ----------
t = M.part('torso')
chest = t.organic([
    tube([[0, -.2, 0, .17, .15], [0, 0, 0, .195, .17], [0, .2, .02, .205, .175], [0, .42, .035, .275, .205], [0, .58, .03, .24, .18], [0, .72, .03, .13, .13], [0, .9, .07, .098, .115], [0, 1.08, .11, .095, .11]], 24, 5),
    ball(.12, .44, .15, .125, .1, .075), ball(-.12, .44, .15, .125, .1, .075), ball(.27, .54, .01, .1, .1, .1), ball(-.27, .54, .01, .1, .1, .1), ball(.13, .5, -.12, .11, .16, .08), ball(-.13, .5, -.12, .11, .16, .08)],
    voxel=.016, soften=5, kind=SCALE, paint=scales(.45), keep=.35,
    push=lambda v, n: -.010 * smooth(.35, .7, n[:, 2]) * smooth(.75, 1., np.abs(np.sin(v[:, 1] * 38))) * smooth(.24, .1, np.abs(v[:, 0])))
on = surface(chest)
for i in range(9): # the crest down the neck and back
    y = 1.02 - i * .125; p, q = on((0, y, -1), (0, 0, 1)); t.add(lock(p - q * .02, (0, .55, -1), .17 - abs(i - 2) * .010, .035, sag=-.1, flat=.25, seg=6, up=(1, 0, 0)), SCALE, lambda v, n, s: mix(CREST, CREST2, s.t), ink=.7)
# cuirass: leather with a bronze breastplate over it
def wrap(y0, y1, prof, a0, a1, off):
    def f(u, v):
        a = a0 + (a1 - a0) * u; y = y0 + (y1 - y0) * v; p, n = on((math.sin(a) * .6, y, .02 + math.cos(a) * .6), (-math.sin(a), 0, -math.cos(a))); r = np.hypot(p[0], p[2] - .02) + off + prof(a, v); return (math.sin(a) * r, y, .02 + math.cos(a) * r)
    return f
t.add(shell(wrap(-.02, .40, lambda a, v: 0, 0, 2 * math.pi, .016), 40, 8, .022, wrap=True), CLOTH, leather(LEATH), ink=.6)
def breast(u, v):
    a = -1.02 + 2.04 * u; k = abs(u - .5) * 2; y = .24 + (.36 - .09 * k * k) * v + .07 * k; p, n = on((math.sin(a) * .6, y, .02 + math.cos(a) * .6), (-math.sin(a), 0, -math.cos(a))); r = np.hypot(p[0], p[2] - .02) + .036 + .014 * math.cos(a * 1.5); return (math.sin(a) * r, y, .02 + math.cos(a) * r)
t.add(shell(breast, 26, 12, .026), METAL, metal(BRONZE))
t.add(prism([(0, .085), (.03, .03), (.075, .02), (.035, -.02), (0, -.09), (-.035, -.02), (-.075, .02), (-.03, .03)], .02, .006, on((0, .47, 1), (0, 0, -1))[0] + [0, 0, .062]), METAL, GOLD, ink=.5)
t.add(ball(*(on((0, .47, 1), (0, 0, -1))[0] + [0, .0, .073]), .019, seg=12, rings=8), GLOW, hexc(0x5fe8ff), ink=0)
for y, k in ((.02, 0), (.12, 1), (.215, 2)): # lames over the belly
    t.add(shell(wrap(y - .052, y + .052, lambda a, v, k=k: .014 * (1 - v), -1.25, 1.25, .032), 22, 4, .018), METAL, metal(BRONZE * (.82 + .09 * k)))
# belt, buckle, loincloth with a fur hem
t.add(shell(wrap(-.10, -.03, lambda a, v: .006 * math.sin(v * math.pi), 0, 2 * math.pi, .05), 40, 4, .024, wrap=True), CLOTH, leather(LEATH2))
t.add(ring((0, -.065, .262), .052, .0125, rot(math.pi / 2, 0, 0), 20, 8), METAL, GOLD, ink=.5); t.add(prism([(-.009, -.06), (.009, -.06), (.009, .06), (-.009, .06)], .014, .004, (0, -.065, .265)), METAL, GOLD, ink=.3)
def flap(z, w, L, sway):
    def f(u, v):
        x = (u - .5) * 2; return (x * w * (1 - .12 * v + .25 * v * v * 0) + .008 * math.sin(v * 7), -.08 - v * L + .03 * x * x * v, z * (1 + .22 * math.sin(v * 1.9)) + sway * .016 * math.sin(x * 5.5 + v * 3) * v * (1 if z > 0 else -1))
    return f
t.add(shell(flap(.235, .125, .52, 1), 16, 16, .012), CLOTH, cloth(MAROON)); t.add(shell(flap(-.235, .15, .58, 1), 16, 16, .012), CLOTH, cloth(MAROON))
for q in (-1, 1): # tassets
    def tas(u, v, q=q):
        a = q * (.72 + 1.15 * u); r = .262 + .055 * math.sin(v * 1.7) + .012 * math.sin(u * math.pi); return (math.sin(a) * r, -.06 - v * (.25 - .08 * abs(u - .5) * 2), .0 + math.cos(a) * r)
    t.add(shell(tas, 14, 8, .018), METAL, metal(BRONZE * .9)); rivets(t, [tas(u, .12) + np.array([math.sin(q * (.72 + 1.15 * u)), 0, math.cos(q * (.72 + 1.15 * u))]) * .013 for u in (.15, .5, .85)])
    # strap from shoulder to belt
    t.add(tube([[*(on((q * .2, .62 - k * .1, 1), (0, 0, -1))[0] + [0, 0, .012]), .024, .007] for k in range(0, 2)] , 8, 2, 3), CLOTH, LEATH2, ink=.4)
# fur mantle
for r in range(4):
    for i in range(26):
        a = (i + .5 * (r % 2)) / 26 * 2 * math.pi; d = np.array([math.sin(a), 0, math.cos(a)]); R = .125 + r * .055; y = .80 - r * .045; c = np.array([d[0] * R * 1.35, y, .035 + d[2] * R * .95]); t.add(lock(c, d * .9 + [0, -.55 - .12 * r, 0], .15 + .05 * g.random(), .036, sag=.22, lean=unit(d + [0, .7, 0])), FUR, lambda v, n, s: mix(hexc(0xb9b4c2), FURW, smooth(.1, .7, s.t)), ink=.45, lean=.55)
t.add(ring((0, .80, .05), .135, .022, None, 28, 8, 1., .125), CLOTH, LEATH2)
# bones on a cord
for i in range(7): a = (i - 3) * .24; t.add(lock((math.sin(a) * .2, .655 - .06 * math.cos(a), .06 + math.cos(a) * .17), (math.sin(a) * .2, -1, .45), .075 + .02 * (i % 2), .012, sag=0, flat=.9), BONE, mix(BELLY, CLAW, .1), ink=.5)

# ---------- head ----------
h = M.part('head')
def face(v, n, s=None):
    f = fbm(v, 16., 2) - .5; c = mix(SIDE, BACK, smooth(.02, .14, v[:, 1] + f * .05)); c = mix(c, np.broadcast_to(BELLY, c.shape), smooth(-.02, -.075, v[:, 1] + .03 * (v[:, 2] > .3) + f * .03)); eye = np.hypot((v[:, 2] - .135) / .085, (v[:, 1] - .085) / .05); return mix(c, np.broadcast_to(CREST * .6, c.shape), smooth(1.45, .8, eye) * (np.abs(v[:, 0]) > .07) * .9) * (1 + f * .4)[:, None]
sk = h.organic([tube([[0, -.05, -.17, .098, .12], [0, .03, -.05, .142, .142], [0, .045, .09, .145, .122], [0, .02, .22, .112, .088], [0, .0, .36, .083, .062], [0, -.005, .47, .068, .052], [0, -.012, .53, .03, .03]], 24, 5),
    ball(.095, .125, .1, .05, .032, .095, rot(.1, .25, .3)), ball(-.095, .125, .1, .05, .032, .095, rot(.1, -.25, -.3)), ball(.035, .045, .455, .022, .018, .035), ball(-.035, .045, .455, .022, .018, .035), ball(.1, -.035, .0, .05, .06, .1), ball(-.1, -.035, .0, .05, .06, .1)],
    voxel=.0098, soften=4, kind=SCALE, paint=face, keep=.42)
jaw = h.organic([tube([[0, -.075, -.06, .105, .05], [0, -.095, .1, .1, .042], [0, -.092, .28, .075, .032], [0, -.078, .42, .055, .026], [0, -.068, .49, .02, .015]], 20, 5)], voxel=.0095, soften=3, kind=SCALE, paint=lambda v, n, s: mix(BELLY, BELLY * [.75, .8, .7], fbm(v, 20., 1)), keep=.35)
h.add(tube([[0, -.055, .02, .06, .012], [0, -.05, .25, .05, .012], [0, -.05, .42, .025, .008]], 10, 3), SKIN, FLESH, ink=0)
for q in (-1, 1):
    for i in range(9): z = .47 - i * .042; w = .052 + .0075 * i; h.add(tube([[q * w, -.03, z, .008, .01], [q * (w + .004), -.062 - .012 * (i in (1, 2)), z + .004, .0012, .0015]], 6, 2), BONE, BELLY, ink=.15); h.add(tube([[q * (w - .004), -.078, z - .02, .007, .009], [q * (w - .002), -.046, z - .018, .0012, .0015]], 6, 2), BONE, BELLY, ink=0)
    h.add(ball(q * .137, .088, .135, .022, .034, .04, rot(0, 0, q * .2), 14, 10), GLOW, lambda v, n, s: mix(hexc(0xff9a1a), hexc(0xffe680), smooth(.03, .004, np.hypot(v[:, 1] - .088, v[:, 2] - .135))), ink=0); h.add(ball(q * .153, .088, .140, .0075, .029, .007, rot(0, 0, q * .2), 8, 8), BONE, CLAW * .3, ink=0)
    h.add(tube([[q * .075, .105, .24, .012, .012], [q * .128, .135, .17, .022, .014], [q * .148, .135, .08, .018, .012], [q * .135, .12, .01, .004, .004]], 10, 3), SCALE, BACK * .8, ink=.5)
    h.add(ball(q * .034, .05, .492, .006, .005, .006, seg=8, rings=5), BONE, CLAW * .3, ink=0)
    # horns and a fan behind the jaw
    h.add(tube([[q * .09, .13, -.06, .036, .036], [q * .125, .2, -.15, .032, .032], [q * .145, .235, -.27, .022, .022], [q * .135, .235, -.39, .004, .004]], 12, 4, bulge=lambda a, t: 1 + .07 * math.sin(t * 46)), BONE, lambda v, n, s: mix(hexc(0x4a3b3c), BELLY, s.t))
    for k in range(5): a = -.75 + k * .36; h.add(lock((q * .115, -.02 + k * .018, -.05), (q * .75, a * .9 + .1, -.75), .21 - abs(k - 2) * .03, .02, sag=0, flat=.4, up=(0, 0, 1)), SCALE, lambda v, n, s: mix(SIDE, CREST2, s.t), ink=.6)
    def fan(u, v, q=q): a = -.75 + 1.44 * u; r = (.18 - .045 * abs(math.cos(u * 4 * math.pi)) ** .5 * 0 - .03 * abs(u - .5)) * v; d = unit([q * .75, a * .9 + .1, -.75]); return np.array([q * .115, -.02 + u * .072, -.05]) + d * r
    h.add(shell(fan, 16, 6, .006), SCALE, lambda v, n, s: mix(CREST, CREST2, s.t), ink=.3)
for i in range(6): h.add(lock((0, .165 - .012 * abs(i - 1), .07 - i * .055), (0, .7, -1), .13 + .02 * min(i, 3), .026, sag=-.15, flat=.25, seg=6, up=(1, 0, 0)), SCALE, lambda v, n, s: mix(CREST, CREST2, s.t), ink=.7)
# a bronze brow guard
def brow(u, v): a = -1.15 + 2.3 * u; return (math.sin(a) * (.125 + .02 * v), .135 + .05 * v - .025 * abs(u - .5) * 2, .10 + math.cos(a) * (.11 - .035 * v))
h.add(shell(brow, 18, 4, .014), METAL, metal(BRONZE), ink=.6); h.add(ball(0, .165, .215, .017, seg=12, rings=8), GLOW, hexc(0x5fe8ff), ink=0)

# ---------- arm (the left one; the right is its mirror image) ----------
a = M.part('arm')
arm = a.organic([tube([[0, .05, 0, .065, .075], [0, -.06, 0, .088, .095], [0, -.17, -.01, .078, .086], [0, -.28, -.015, .056, .058], [0, -.38, .025, .068, .07], [0, -.5, .07, .048, .046], [0, -.57, .09, .04, .046]], 20, 5), ball(0, -.625, .105, .05, .06, .046), ball(-.045, -.6, .135, .018, .04, .022, rot(.4, 0, .5))] + [tube([[x, -.655, .12, .0175, .018], [x * 1.05, -.70, .155, .0165, .017], [x * 1.0, -.695, .195, .013, .014]], 10, 3) for x in (-.036, -.012, .012, .036)],
    voxel=.0098, soften=3, kind=SCALE, paint=lambda v, n, s: mix(scales(.5)(v, n), BACK, smooth(-.45, -.62, v[:, 1]) * .35), keep=.36)
for x in (-.036, -.012, .012, .036): a.add(tube([[x, -.693, .198, .010, .011], [x, -.702, .228, .0015, .002]], 7, 3), BONE, CLAW, ink=.2)
def paul(k):
    def f(u, v):
        b = -1.35 + 2.7 * u; e = .12 + v * 1.12; R = .165 - .012 * k; s = math.sin(e) * R * 1.02; return (.02 + math.cos(b) * s * 1.02 + .0 * k, .035 - .075 * k + math.cos(e) * R * .82, math.sin(b) * s * 1.05)
    return f
for k in (2, 1, 0): a.add(shell(paul(k), 22, 9, .018), METAL, metal(BRONZE * (1 - .1 * k)))
for i in range(3): a.add(lock((.085 + .035 * i, .15 - .05 * i, 0), (.55 + .3 * i, 1 - .3 * i, 0), .12 - .02 * i, .027, sag=0, flat=.9, seg=8), BONE, lambda v, n, s: mix(hexc(0x4a3b3c), BELLY, s.t))
def vamb(u, v): b = u * 2 * math.pi; y = -.345 - v * .17; r = .078 - .022 * v + .006 * math.sin(v * math.pi); return (math.cos(b) * r, y, .012 + v * .065 + math.sin(b) * r)
a.add(shell(vamb, 26, 8, .016, wrap=True), METAL, metal(BRONZE * .9)); [a.add(ring((0, -.345 - v * .17, .012 + v * .065), .081 - .022 * v, .009, None, 24, 7), METAL, GOLD, ink=.3) for v in (.0, .5, 1.)]
a.add(shell(lambda u, v: (math.cos(u * 6.2832) * .096, -.19 - v * .045, math.sin(u * 6.2832) * .1 - .01), 24, 3, .014, wrap=True), CLOTH, leather(LEATH2), ink=.5)

# ---------- leg (left) ----------
l = M.part('leg')
l.organic([tube([[0, .08, 0, .09, .12], [0, -.08, .03, .125, .15], [0, -.24, .075, .102, .115], [0, -.38, .1, .075, .082], [0, -.5, .02, .07, .078], [0, -.66, -.075, .046, .05], [0, -.79, -.04, .052, .056], [0, -.86, -.01, .05, .07]], 20, 5), ball(0, -.845, .05, .072, .048, .12)] + [tube([[x, -.86, .12, .028, .026], [x * 1.25, -.868, .21, .024, .021]], 10, 2) for x in (-.05, 0, .05)], voxel=.0125, soften=4, kind=SCALE, paint=scales(.5), keep=.34)
for x in (-.06, 0, .06): l.add(tube([[x, -.862, .215, .016, .017], [x * 1.05, -.868, .26, .011, .012], [x * 1.08, -.888, .295, .0015, .002]], 8, 2), BONE, CLAW, ink=.3)
def greave(u, v): b = -1.5 + 3.0 * u; y = -.41 - v * .30; zc = .09 - .175 * v; r = .092 - .030 * v + .012 * math.sin(v * math.pi); return (math.sin(b) * r, y, zc + math.cos(b) * r * 1.02)
l.add(shell(greave, 18, 10, .018), METAL, metal(BRONZE * .9)); l.add(ball(0, -.395, .18, .05, .055, .028, rot(-.25, 0, 0), 16, 10), METAL, metal(BRONZE)); l.add(lock((0, -.395, .2), (0, .35, 1), .07, .018, sag=0, flat=.9, seg=8), METAL, GOLD, ink=.5)
for v in (.3, .8): l.add(ring((0, -.41 - v * .3, .09 - .175 * v), .088 - .03 * v, .010, rot(.3, 0, 0), 22, 7), CLOTH, LEATH2, ink=.3)
def thigh(u, v): b = u * 2 * math.pi; r = .137 - .02 * v; return (math.sin(b) * r, -.06 - v * .09, .025 + math.cos(b) * r * 1.16 + .02 * v)
l.add(shell(thigh, 26, 4, .012, wrap=True), CLOTH, leather(LEATH), ink=.5)

# ---------- tail ----------
W = [.15, .118, .084, .05, .006]
for i in range(4):
    p = M.part(f'tail{i}'); q = p.organic([tube([[0, 0, .06, W[i], W[i]], [0, 0, -.1, mix(W[i], W[i + 1], .3), mix(W[i], W[i + 1], .3)], [0, 0, -.25, mix(W[i], W[i + 1], .75), mix(W[i], W[i + 1], .75)], [0, 0, -.37, W[i + 1], W[i + 1]]], 18, 5)], voxel=.013 - .0015 * i, soften=2, kind=SCALE, keep=.36,
        paint=lambda v, n, s, i=i: mix(mix(BACK, SIDE, smooth(.55, -.25, n[:, 1])), np.broadcast_to(BELLY, (len(v), 3)), smooth(-.45, -.75, n[:, 1])) * (1 - .35 * smooth(.6, .9, np.sin((v[:, 2] - i * .33) * 30) * .5 + .5) * smooth(-.3, .3, n[:, 1]))[:, None])
    for k in range(3): z = .02 - k * .115; r = float(mix(W[i], W[i + 1], k / 3.)); p.add(lock((0, r * .85, z), (0, .6, -1), .145 - .012 * i - .01 * k, .03 - .004 * i, sag=-.1, flat=.25, seg=6, up=(1, 0, 0)), SCALE, lambda v, n, s: mix(CREST, CREST2, s.t), ink=.7)
p = M.part('tail1'); p.add(shell(lambda u, v: (math.cos(u * 6.2832) * .118, math.sin(u * 6.2832) * .118, .02 - v * .09), 26, 3, .016, wrap=True), METAL, metal(BRONZE)); [p.add(lock((math.cos(k) * .12, math.sin(k) * .12, -.025), (math.cos(k), math.sin(k), 0), .07, .017, sag=0, flat=.9, seg=7, up=(0, 0, 1)), METAL, IRON, ink=.5) for k in (.3, 1.57, 2.84)]

# ---------- cleaver: along z, edge down ----------
c = M.part('cleaver'); turn = rot(0, -math.pi / 2, 0)
c.add(tube([[0, 0, -.15, .021, .025], [0, 0, 0, .024, .029], [0, 0, .17, .021, .025]], 14, 4, bulge=lambda a, t: 1 + .06 * math.sin(t * 60 + a)), CLOTH, LEATH, ink=.5); c.add(ball(0, 0, -.165, .032, .036, .03), METAL, GOLD, ink=.6)
c.add(prism([(.15, -.085), (.185, -.095), (.21, -.05), (.21, .05), (.185, .095), (.15, .085), (.165, 0)], .05, .01, m=turn), METAL, GOLD)
out = [(.2, -.045)] + [tuple(x) for x in catmull([(.32, -.065), (.55, -.085), (.78, -.10), (.96, -.05), (1.07, .09), (1.10, .24)], 5)] + [(1.02, .17), (.96, .135), (.93, .165), (.87, .125), (.60, .085), (.2, .05)]
c.add(prism(out, .034, .0, m=turn, edge=.026), METAL, lambda v, n, s: mix(IRON * .62, np.minimum(IRON * 1.5, 1), fbm(v, np.array([20, 20, 5]), 3)))
c.add(prism([(.26, -.018), (.62, -.022), (.84, .012), (.84, .035), (.60, .022), (.26, .018)], .042, .006, m=turn), METAL, IRON * .45, ink=.3); rivets(c, [(x, y * 1., z) for z, y in ((.3, 0), (.44, 0), (.58, 0)) for x in (-.022, .022)], .009)
for i in range(3): c.add(tube([[0, .03, .135, .010, .006], [.02, -.07 - .03 * i, .11 - .03 * i, .014, .005], [.01 * (i - 1), -.17 - .05 * i, .09 - .035 * i, .002, .002]], 7, 3), CLOTH, MAROON, ink=.4)

# ---------- shield: faces +z ----------
s = M.part('shield')
def board(k):
    x0 = -.33 + k * .165
    def f(u, v): x = x0 + .004 + u * .157; y = (v - .5) * .82 * (1 - .10 * abs(x / .33) ** 2) * (1 - min(1, abs(x / .34)) ** 5) ** .2; return (x, y, .055 * math.cos(x * 4.2) + .012 * math.cos(y * 3) - .03)
    return f
for k in range(4): s.add(shell(board(k), 5, 12, .04, bevel=.3), CLOTH, lambda v, n, q, k=k: mix(WOOD * (.62 + .1 * (k % 2)), WOOD * 1.25, fbm(v, np.array([46, 4, 20]), k * 3.)), ink=.6)
def edge(t): a = t * 2 * math.pi; x = math.cos(a); y = math.sin(a); k = (abs(x) ** 5 + abs(y) ** 5) ** (-1 / 5); X = x * k * .338; Y = y * k * .42 * (1 - .10 * abs(X / .33) ** 2); return [X, Y, .055 * math.cos(X * 4.2) + .012 * math.cos(Y * 3) - .03, .024, .030]
rg = [edge(i / 40) for i in range(41)]; s.add(tube(rg, 8, 1, 3, ax=(0, 0, 1), closed=False), METAL, IRON * .8)
for y in (-.24, .24): s.add(tube([[x, y, .055 * math.cos(x * 4.2) - .002, .036, .012] for x in np.linspace(-.325, .325, 9)], 10, 2, 4, ax=(0, 1, 0)), METAL, lambda v, n, q: mix(IRON * .55, IRON, fbm(v, 18., 2))); rivets(s, [(x, y, .055 * math.cos(x * 4.2) + .014) for x in (-.27, -.15, .15, .27)], .014, IRON * 1.3)
s.add(shell(lambda u, v: (math.cos(u * 6.2832) * .145 * math.sin(.12 + v * 1.45), math.sin(u * 6.2832) * .145 * math.sin(.12 + v * 1.45), .03 + .085 * math.cos(.12 + v * 1.45)), 28, 9, .016, wrap=True), METAL, metal(BRONZE)); s.add(lock((0, 0, .1), (0, 0, 1), .11, .034, sag=0, flat=1, seg=10), METAL, IRON); rivets(s, [(math.cos(k) * .145, math.sin(k) * .145, .052) for k in np.arange(8) * .7854], .011)
for q in (-1, 1): # three claw marks painted across, in crimson
    pass
for i in range(3): s.add(tube([[-.17 + i * .07 + k * .017, .36 - k * .115 if k < 2 else .36 - k * .115, .055 * math.cos((-.17 + i * .07 + k * .017) * 4.2) - .0045, .016 * math.sin((k + .5) / 3 * math.pi * .9), .004] for k in range(3)], 6, 3, ax=(1, 0, 0)), CLOTH, CREST, ink=0)
s.add(tube([[-.12, .1, -.05, .018, .01], [-.05, .08, -.1, .018, .01], [.05, -.02, -.1, .018, .01], [.12, -.06, -.05, .018, .01]], 8, 3, 3), CLOTH, LEATH2, ink=.3)

if __name__ == '__main__':
    import sys; M.write(sys.argv[1] if len(sys.argv) > 1 else 'lizard.json')
