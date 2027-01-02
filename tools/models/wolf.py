"""The wolf of Emberquay: long legs, a deep chest and a mane of ember-tipped spikes."""
from kit import *

J = {'body': (0, 0, 0), 'head': (0, 1.6, .9), 'jaw': (0, 1.5, 1.1), 'tail': (0, 1.27, -.95), 'fu': (.2, 1.08, .34), 'fl': (.2, .58, .31), 'hu': (.2, 1.08, -.72), 'hl': (.2, .6, -.82)}
M = Model('wolf', J, reach=.45)
TOP, MID, LOW, PALE = hexc(0x2f3d56), hexc(0x566b88), hexc(0xaebccb), hexc(0xf1ead9)
EMBER, DARK, CLAW, FLESH = hexc(0xff7a30), hexc(0x171a24), hexc(0x2a2530), hexc(0x9a4450)


def coat(v, n, s=None, y0=1.2, band=.34):
    """dark along the back, pale below, with clumps of fur in the colour"""
    h = n[:, 1] * .62 + (v[:, 1] - y0) * 1.1; f = fbm(v, np.array([26, 9, 11]), 3) - .5; c = mix(LOW, MID, smooth(-.75, -.05, h + f * .5)); c = mix(c, np.broadcast_to(TOP, c.shape), smooth(.05, .6, h + f * .6)); c = mix(c, np.broadcast_to(PALE, c.shape), smooth(-.45, -.95, h + f * .4) * .85)
    return c * (1 + f * .5)[:, None]


def fur(r, tip, hot=0.):
    def paint(v, n, s):
        c = mix(r, tip, smooth(.2, .95, s.t)); return mix(c, np.broadcast_to(EMBER, c.shape), smooth(.55, 1., s.t) * hot) * (.72 + .28 * smooth(0, .3, s.t))[:, None]
    return paint


def clumps(f, k): return lambda v, n: (fbm(v, np.array([34, 10, 12]), f) - .5) * k


# ---------- body ----------
b = M.part('body')
torso = b.organic([
    tube([[0, 1.2, -1.02, .09, .12], [0, 1.21, -.86, .21, .25], [0, 1.19, -.56, .215, .27], [0, 1.2, -.18, .19, .235], [0, 1.13, .16, .25, .36], [0, 1.17, .42, .265, .38], [0, 1.36, .66, .2, .27], [0, 1.52, .86, .15, .18]], 26, 5),
    ball(.14, 1.08, -.73, .155, .27, .235), ball(-.14, 1.08, -.73, .155, .27, .235), ball(.15, 1.16, .32, .14, .27, .2), ball(-.15, 1.16, .32, .14, .27, .2), ball(0, .93, .42, .13, .14, .2)],
    voxel=.021, soften=7, kind=FUR, paint=coat, push=clumps(1, .03), keep=.3)
find = surface(torso); g = np.random.default_rng(3)
# the mane: five collars of spikes that sweep back, longest at the nape
for r in range(6):
    z = .80 - r * .115; y = 1.47 - r * .052; n = 17
    for i in range(n):
        a = (i + .5 * (r % 2)) / n * 2 * math.pi; d = np.array([math.sin(a), math.cos(a) * 1.05, 0]); p, q = find(np.array([0, y, z]) + d * .8, -d); back = .9 + .25 * max(0, d[1]); up = max(0, d[1]); L = (.27 + .12 * up + g.random() * .07) * (1. if r else .8)
        b.add(lock(p - q * .03, q * .55 + np.array([0, .12 * up - .25 * (1 - up), -back]), L, .062 + .012 * g.random(), sag=.10, curl=.22 * up, lean=q), FUR, fur(mix(MID, TOP, up), mix(LOW, MID, up) if up < .6 else TOP * 1.5, .85 if up > .72 and r < 5 else 0.), ink=.5, lean=.55)
for i in range(22): # the crest along the spine
    t = i / 21; p, q = find((((i % 3) - 1) * .035, 2.2, .30 - t * 1.2), (0, -1, 0)); b.add(lock(p - q * .03, (((i % 3) - 1) * .12, .42, -1), .2 + .05 * g.random(), .045, sag=.0, lean=q), FUR, fur(TOP, TOP * 1.7, .35 if i < 12 else 0.), ink=.5, lean=.6)
for q0 in (-1, 1):
    for i in range(16): # flanks, elbow and belly fringe
        t = i / 15; p, q = find((q0 * .9, 1.06 - .05 * math.sin(t * 9), .16 - t * .95), (-q0, 0, 0)); b.add(lock(p - q * .03, (q0 * .18, -.6, -.9), .2 + .04 * g.random(), .05, sag=.05, lean=q), FUR, fur(MID, LOW), ink=.35, lean=.7)
    for i in range(9):
        p, q = find((q0 * .05, .2, .42 - i * .1), (0, 1, 0)); b.add(lock(p - q * .03, (q0 * .1, -.7, -.7), .17, .045, lean=q), FUR, fur(LOW, PALE), ink=.3, lean=.6)
    for i in range(10): # haunch
        a = i / 9; p, q = find((q0 * .9, 1.3 - a * .32, -.62 - .2 * math.sin(a * 3)), (-q0, 0, 0)); b.add(lock(p - q * .03, (q0 * .2, -.5, -1), .2, .05, lean=q), FUR, fur(MID, LOW), ink=.3, lean=.7)
# war paint: three old claw scars that still glow on the shoulder
for i in range(3):
    pts = []
    for k in range(6): p, q = find((.9, 1.34 - k * .055 - i * .01, .34 - i * .07 + k * .012), (-1, 0, 0)); pts.append([*(p + q * .004), .0105 * math.sin((k + .6) / 6.2 * math.pi), .006])
    b.add(tube(pts, 6, 2), GLOW, EMBER, ink=0.)

# ---------- head ----------
h = M.part('head')
def face(v, n, s=None):
    f = fbm(v, np.array([40, 30, 14]), 5) - .5; c = mix(MID, TOP, smooth(.0, .16, v[:, 1] + f * .1)); side = smooth(.06, .15, np.abs(v[:, 0])) * smooth(.12, -.05, v[:, 1]); c = mix(c, np.broadcast_to(LOW, c.shape), np.maximum(side, smooth(-.02, -.10, v[:, 1] + f * .05))); c = mix(c, np.broadcast_to(PALE, c.shape), smooth(-.05, -.12, v[:, 1]))
    c = mix(c, np.broadcast_to(TOP, c.shape), smooth(.045, .0, np.abs(v[:, 0])) * smooth(.05, .3, v[:, 2]) * smooth(-.02, .03, v[:, 1]) * .85); eye = np.hypot((np.abs(v[:, 0]) - .118) / .07, (v[:, 1] - .072) / .038); return mix(c, np.broadcast_to(DARK, c.shape), smooth(1.5, .8, eye) * (v[:, 2] > .1)) * (1 + f * .35)[:, None]
skull = h.organic([
    tube([[0, -.03, -.2, .13, .15], [0, .03, -.02, .185, .175], [0, .035, .12, .172, .15], [0, .0, .24, .118, .105], [0, -.018, .38, .085, .078], [0, -.022, .52, .07, .062], [0, -.03, .585, .045, .045]], 24, 5),
    ball(.085, .115, .15, .07, .035, .1, rot(.3, 0, .35)), ball(-.085, .115, .15, .07, .035, .1, rot(.3, 0, -.35)), ball(.115, -.03, .1, .07, .08, .12), ball(-.115, -.03, .1, .07, .08, .12), ball(.045, -.055, .47, .035, .035, .075), ball(-.045, -.055, .47, .035, .035, .075)],
    voxel=.0115, soften=5, kind=FUR, paint=face, keep=.36, push=lambda v, n: (fbm(v, np.array([60, 40, 18]), 2) - .5) * .008)
on = surface(skull)
h.add(ball(0, -.004, .60, .038, .03, .03), BONE, DARK); h.add(ball(.014, -.008, .623, .009, .007, .006), BONE, DARK * .3, ink=0); h.add(ball(-.014, -.008, .623, .009, .007, .006), BONE, DARK * .3, ink=0)
for q in (-1, 1):
    # ear: a cupped leaf with a pale lining
    def ear(u, t, q=q):
        a = (u - .5) * 2.5; w = .082 * (1 - t) ** .75 * (1 + .35 * math.sin(t * 3)); return (q * (.105 + .055 * t + .05 * t * t) + math.sin(a) * w * .95, .125 + t * .33, -.035 - .035 * t + (1 - math.cos(a)) * w * .85)
    e = shell(ear, 12, 9, .012); h.add(e, FUR, lambda v, n, s: np.where((s.g == 0)[:, None], mix(hexc(0xc9a7a0), TOP, smooth(.5, 1., s.t)), mix(MID, TOP, smooth(.1, .7, s.t))) if q < 9 else 0, ink=.7)
    for i in range(5): h.add(lock((q * (.085 + i * .016), .15 + i * .012, -.005 - abs(i - 2) * .008), (q * .1, 1, .25), .13, .017, sag=0, n=4), FUR, fur(LOW, PALE), ink=0)
    # eye: a slanted ember under a heavy brow
    h.add(ball(q * .112, .076, .207, .046, .0225, .022, rot(0, q * .75, q * .42), 14, 8), GLOW, lambda v, n, s: mix(hexc(0xff5a1e), hexc(0xffd27a), smooth(.016, .002, np.hypot(np.abs(v[:, 0]) - .116, v[:, 1] - .074))), ink=0); h.add(ball(q * .119, .074, .221, .0052, .0125, .006, rot(0, q * .75, 0), 8, 6), BONE, DARK * .2, ink=0)
    h.add(tube([[q * .05, .068, .262, .008, .007], [q * .088, .098, .24, .016, .012], [q * .135, .118, .185, .015, .011], [q * .165, .118, .115, .004, .004]], 8, 3), FUR, DARK, ink=.4)
    # cheeks and brow tufts
    for i in range(13):
        a = i / 12; p, n1 = on((q * .6, .11 - a * .22, .02 - .04 * math.sin(a * 3)), (-q, 0, 0)); h.add(lock(p - n1 * .02, (q * .62, -.28 - .25 * a, -.95), .17 + .05 * math.sin(a * 3.1), .038, sag=.05, lean=n1), FUR, fur(mix(MID, LOW, a), PALE if i % 2 else LOW), ink=.5, lean=.5)
    h.add(lock((q * .07, .15, .12), (q * .5, .5, -1), .2, .022, sag=-.1), FUR, fur(TOP, MID, .8), ink=.4)
    # fangs
    h.add(tube([[q * .05, -.07, .50, .014, .015], [q * .052, -.115, .505, .0105, .011], [q * .05, -.165, .49, .002, .002]], 8, 3), BONE, PALE, ink=.3)
    for i in range(5): h.add(tube([[q * (.056 + i * .007), -.066, .45 - i * .048, .009, .011], [q * (.057 + i * .007), -.096, .448 - i * .048, .0015, .002]], 6, 1), BONE, PALE, ink=0)
for i in range(7): h.add(lock(((i - 3) * .03, .16 - abs(i - 3) * .008, -.03 + (i % 2) * .05), ((i - 3) * .1, .55, -1), .2 + .04 * (i % 2), .035, sag=0, curl=.2), FUR, fur(TOP, TOP * 1.6, .7), ink=.5)
for q in (-1, 1): h.add(tube([[q * .004, -.07, .56, .006, .004], [q * .045, -.072, .5, .006, .004], [q * .085, -.062, .34, .006, .004], [q * .115, -.045, .2, .004, .003]], 6, 3), BONE, DARK, ink=0) # lip line

# ---------- jaw ----------
j = M.part('jaw')
j.organic([tube([[0, -.02, -.1, .085, .045], [0, -.03, .06, .078, .036], [0, -.022, .22, .056, .028], [0, -.006, .345, .03, .018]], 18, 4)], voxel=.010, soften=3, keep=.35, kind=FUR, paint=lambda v, n, s: mix(mix(PALE, LOW, smooth(.05, .25, v[:, 2])), np.broadcast_to(FLESH * .55, (len(v), 3)), smooth(.35, .7, n[:, 1])))
j.add(tube([[0, .006, .0, .035, .012], [0, .014, .16, .036, .012], [0, .012, .30, .022, .008]], 10, 3), SKIN, FLESH * 1.5, ink=0)
for q in (-1, 1):
    j.add(tube([[q * .036, .0, .305, .0115, .012], [q * .04, .045, .315, .008, .008], [q * .04, .088, .31, .0015, .0015]], 8, 3), BONE, PALE, ink=.3)
    for i in range(5): j.add(tube([[q * (.044 + i * .006), .0, .25 - i * .045, .008, .01], [q * (.045 + i * .006), .028, .25 - i * .045, .0015, .002]], 6, 1), BONE, PALE, ink=0)
for i in range(6): j.add(lock(((i % 3 - 1) * .03, -.045, .1 - (i // 3) * .09), ((i % 3 - 1) * .2, -.8, -.7), .1, .024), FUR, fur(LOW, PALE), ink=.3)

# ---------- tail ----------
t = M.part('tail')
t.organic([tube([[0, 0, .08, .05, .05], [0, 0, -.18, .085, .085], [0, .01, -.45, .125, .125], [0, .04, -.7, .09, .09], [0, .08, -.95, .012, .012]], 18, 5)], voxel=.022, soften=3, keep=.4, kind=FUR, paint=lambda v, n, s: mix(MID, TOP, smooth(-.4, .5, n[:, 1])) * .8)
for i in range(74):
    a = i * 2.399; k = i / 73; z = -.06 - k * .74; r = .05 + .075 * math.sin(min(1, k * 1.25) * math.pi); d = np.array([math.sin(a), math.cos(a), 0]); up = d[1] * .5 + .5
    t.add(lock(d * r * .7 + [0, .04 * k, z], d * .42 + [0, .02, -1], .27 + .07 * g.random(), .05, sag=.03, curl=.12, lean=d), FUR, fur(mix(MID, TOP, up), LOW if k < .6 else PALE, .9 if k > .72 and up > .35 else 0.), ink=.45, lean=.5)

# ---------- legs ----------
def limb(part, shapes, tufts=(), vox=.0135, paint=None):
    p = M.part(part); o = p.organic(shapes, voxel=vox, soften=5, kind=FUR, paint=paint or (lambda v, n, s: mix(mix(TOP, MID, smooth(.25, -.05, v[:, 1] + n[:, 1] * .1)), np.broadcast_to(mix(MID, LOW, .35), (len(v), 3)), smooth(-.05, -.5, v[:, 1])) * (1 + (fbm(v, np.array([40, 12, 30]), 2) - .5) * .5)[:, None]), push=lambda v, n: (fbm(v, np.array([40, 12, 30]), 2) - .5) * .012, keep=.28); w = surface(o)
    for at, to, L, r in tufts: q, n1 = w(at); p.add(lock(q - n1 * .02, to, L, r, lean=n1), FUR, fur(MID, LOW), ink=.35, lean=.65)
    return p
ring_t = lambda y, r, L, n=9: [((math.sin(i / n * 6.283) * r, y, math.cos(i / n * 6.283) * r), (math.sin(i / n * 6.283) * .35, -1, math.cos(i / n * 6.283) * .3 - .45), L, .036) for i in range(n)]
limb('fu', [tube([[0, .2, .02, .03, .06], [0, .12, .02, .095, .165], [0, -.04, .02, .118, .19], [0, -.28, -.01, .078, .1], [0, -.5, -.03, .058, .062]], 18, 5), ball(0, -.47, -.055, .035, .05, .04)], ring_t(-.12, .2, .18) + [((0, -.42, -.2), (0, -.8, -.8), .16, .034)])
legc = lambda v, n, s=None: mix(mix(mix(MID, LOW, .35), LOW, smooth(-.02, -.3, v[:, 1])), np.broadcast_to(PALE, (len(v), 3)), smooth(-.36, -.52, v[:, 1])) * (1 + (fbm(v, np.array([50, 14, 50]), 2) - .5) * .4)[:, None]
def paw(y, z): return [ball(0, y + .045, z + .02, .066, .048, .09)] + [ball(q * .044, y + .026, z + .105 - abs(q) * .016, .027, .03, .052) for q in (-1.35, -.45, .45, 1.35)]
def claws(p, y, z):
    for q in (-1.35, -.45, .45, 1.35): p.add(tube([[q * .044, y + .03, z + .145 - abs(q) * .016, .0095, .012], [q * .046, y + .026, z + .178 - abs(q) * .016, .007, .009], [q * .047, y + .004, z + .206 - abs(q) * .016, .0015, .002]], 7, 2), BONE, CLAW, ink=.2)
p = limb('fl', [tube([[0, .05, 0, .056, .06], [0, -.18, .012, .043, .05], [0, -.4, .03, .043, .05], [0, -.52, .045, .055, .06]], 16, 5)] + paw(-.57, .05), ring_t(-.08, .09, .13, 7), .0105, legc); claws(p, -.57, .05)
limb('hu', [tube([[0, .16, .04, .03, .06], [0, .08, .04, .085, .15], [0, -.06, .05, .12, .225], [0, -.26, .015, .085, .145], [0, -.48, -.095, .052, .06]], 18, 5)], ring_t(-.16, .24, .2, 11))
p = limb('hl', [tube([[0, .05, 0, .053, .06], [0, -.1, -.082, .042, .05], [0, -.17, -.1, .042, .055], [0, -.36, .0, .037, .045], [0, -.53, .055, .05, .056]], 16, 5), ball(0, -.13, -.13, .026, .05, .03)] + paw(-.59, .08), [((0, -.1, -.3), (0, -.5, -1), .14, .032), ((.06, -.05, -.1), (.2, -.7, -.8), .13, .03), ((-.06, -.05, -.1), (-.2, -.7, -.8), .13, .03)], .0105, legc); claws(p, -.59, .08)

if __name__ == '__main__':
    import sys; M.write(sys.argv[1] if len(sys.argv) > 1 else 'wolf.json')
