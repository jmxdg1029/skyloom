"""The Unraveller, last guardian: a faceless weaver of night and gold who floats on her own loose threads. About seven metres with her crown."""
from kit import *

J = {'robe': (0, 2.6, 0), 'torso': (0, 2.9, 0), 'head': (0, 4.85, .2), 'halo': (0, 5.15, -.35), 'arm': (.78, 4.3, 0), 'fore': (1.35, 3.25, .05), 'low': (.55, 3.75, .1), 'strip': (0, -5, 0), 'shears': (0, -9, 0)}
M = Model('unraveller', J, reach=1.)
NIGHT, NIGHT2, VIOLET, GOLD, PALE, ROSE, TEAL, INK, SKINC = hexc(0x2c2a66), hexc(0x12112e), hexc(0x6a4fb0), hexc(0xe7b95c), hexc(0xf1ecf6), hexc(0xff4f86), hexc(0x52d6c8), hexc(0x0d0b1c), hexc(0x9a96c8)
g = np.random.default_rng(31)

def weave(c0=NIGHT, c1=NIGHT2, edge=.035, star=True):
    def paint(v, n, s):
        u, w = s.uv[:, 0], s.uv[:, 1]; c = mix(c0, c1, np.clip(fbm(v, np.array([3.2, .8, 3.2]), 2) * 1.2 - .1, 0, 1)); c = mix(c, np.broadcast_to(VIOLET, c.shape), smooth(.45, 1., w) * .55)
        if star: f = noise(v, 11., 6); c = mix(c, np.broadcast_to(PALE, c.shape), smooth(.93, .965, f) * (s.g == 0) * .9)
        if edge: c = mix(c, np.broadcast_to(GOLD, c.shape), ((u < edge) | (u > 1 - edge)) * (s.g == 0) * 1.)
        return c * np.where(s.g == 2, .55, 1.)[:, None]
    return paint
def gold(v, n, s): return mix(GOLD * .55, np.minimum(GOLD * 1.15, 1), smooth(.25, .65, fbm(v, 5., 3)))
def thread(p, pts, r=.012, c=ROSE, kind=GLOW): p.add(tube([[*q, r, r] for q in pts], 6, 4), kind, c, ink=0)

# ---------- robe: long panels over a darker lining, unravelling at the hem ----------
r = M.part('robe')
def lining(u, v): a = u * 2 * math.pi; R = .42 + .72 * v ** 1.15 + .05 * math.sin(a * 9) * v; return (math.sin(a) * R, .15 - v * 2.0 + .10 * math.sin(a * 5) * v, math.cos(a) * R * .9 - .12 * v)
r.add(shell(lining, 84, 16, .03, wrap=True), CLOTH, lambda v, n, s: weave(NIGHT2 * 1.4, INK, 0, False)(v, n, s), ink=.7)
for i in range(9): # petals of cloth
    a0 = (i + .5) / 9 * 2 * math.pi; w = .44; L = 2.05 + .30 * math.cos(a0 * 2) + .15 * (i % 2)
    def petal(u, v, a0=a0, w=w, L=L):
        x = (u - .5) * 2; a = a0 + x * w * (1 - .55 * smooth(.55, 1., v) ** 1.2); R = .46 + .80 * v ** 1.1 + .06 * math.cos(x * 1.5) + .05 * math.sin(v * 7 + a0 * 3) * v; return (math.sin(a) * R, .30 - v * L, math.cos(a) * R * .92 - .12 * v)
    r.add(shell(petal, 14, 18, .028), CLOTH, weave(edge=.07), ink=.85)
    for k in range(7): # threads at the hem
        u = .2 + k * .1; p = np.array(petal(u, .995)); q = [p]
        for m in range(1, 5): q.append(p + [math.sin(a0) * .05 * m + .05 * math.sin(m * 1.9 + k), -.17 * m * (.7 + .5 * g.random()), math.cos(a0) * .05 * m + .05 * math.cos(m * 1.7 + k * 2)])
        thread(r, q, .009 if k % 3 else .013, ROSE if k % 3 == 0 else GOLD if k % 3 == 1 else TEAL, GLOW if k % 3 != 1 else METAL)
# a belt of gold with a spindle
r.add(shell(lambda u, v: (math.sin(u * 6.2832) * (.475 + .03 * math.sin(v * 3.14)), .22 + v * .2, math.cos(u * 6.2832) * (.43 + .03 * math.sin(v * 3.14))), 48, 5, .04, wrap=True), METAL, gold, ink=.7)
for i in range(12): a = i / 12 * 6.2832; r.add(ball(math.sin(a) * .52, .32, math.cos(a) * .475, .045, .045, .03, rot(0, a, 0), 10, 7), GLOW if i % 3 == 0 else METAL, ROSE if i % 3 == 0 else GOLD * .7, ink=.3)
r.add(prism([(0, -.52), (.10, -.18), (.17, .02), (.10, .17), (0, .24), (-.10, .17), (-.17, .02), (-.10, -.18)], .09, .02, (0, .25, .50)), METAL, gold); r.add(ball(0, .28, .56, .075, .1, .05, seg=14, rings=10), GLOW, ROSE, ink=0)

# ---------- torso ----------
t = M.part('torso')
def chestc(v, n, s=None): return mix(NIGHT2 * 1.3, NIGHT, smooth(-.2, .7, n[:, 2] * .6 + n[:, 1] * .4 + (fbm(v, 5., 2) - .5)))
b = t.organic([tube([[0, -.25, 0, .42, .37], [0, .1, .02, .36, .31], [0, .5, .05, .44, .37], [0, .95, .06, .58, .42], [0, 1.28, .02, .56, .34], [0, 1.5, .04, .22, .2], [0, 1.9, .12, .15, .16]], 26, 5), ball(.66, 1.32, 0, .22, .2, .22), ball(-.66, 1.32, 0, .22, .2, .22), ball(.2, .88, .3, .2, .19, .15), ball(-.2, .88, .3, .2, .19, .15)], voxel=.036, soften=4, kind=CLOTH, paint=chestc, keep=.42)
on = surface(b)
for q in (-1, 1): # ribs of gold that hold an open chest with a knot of light
    for i in range(5):
        y = 1.18 - i * .165; pts = []
        for k in range(9): a = .10 + k * .27 - i * .01; p, n = on(np.array([math.sin(a) * 2 * q, y - .10 * math.sin(a), .05 + math.cos(a) * 2]), (-q * math.sin(a), 0, -math.cos(a))); pts.append([*(p + n * .035), .034 * (1 - k / 11), .022])
        t.add(tube(pts, 9, 3), METAL, gold, ink=.6)
    # mantle: three tiers of stiff feathers of cloth
    for k in range(3):
        for i in range(9):
            a = (.15 + i * .30) * q; d = np.array([math.sin(a), 0, math.cos(a)]); c = np.array([q * .36, 1.44 - .06 * k, -.02]) + d * (.16 + .12 * k); t.add(lock(c, d * [1.15, 0, 1] + [0, -.28 - .28 * k, 0], .62 + .20 * k, .105, sag=.25, flat=.22, seg=6, n=5, lean=unit(d + [0, .7, 0])), CLOTH, lambda v, n, s, k=k: mix(mix(NIGHT, VIOLET, smooth(.1, .8, s.t)), np.broadcast_to(GOLD, (len(v), 3)), smooth(.86, .97, s.t)), ink=.7, lean=.35)
p0, n0 = on((0, .86, 2), (0, 0, -1)); t.add(ball(*(p0 + n0 * .01), .115, .145, .07, seg=18, rings=12), GLOW, lambda v, n, s: mix(ROSE, np.ones(3), smooth(.4, 1., n[:, 2]) * .5), ink=0)
for i in range(14): a = i / 14 * 6.2832; q = []; [q.append(on(np.array([math.sin(a + .15 * m) * (.10 + .085 * m), .86 + math.cos(a + .15 * m) * (.12 + .10 * m), 2]), (0, 0, -1))[0] + [0, 0, .008 + .02 * math.sin(m)]) for m in range(4)]; thread(t, q, .0075, ROSE if i % 2 else TEAL)
# high collar, and a long cape that is half thread
def collar(u, v): a = .8 + u * (2 * math.pi - 1.6); R = .24 + .32 * v ** .8; return (math.sin(a) * R * 1.05, 1.44 + v * .70 * (1 - .55 * max(0, math.cos(a))), .02 + math.cos(a) * R * .9 - .08 * v)
t.add(shell(collar, 44, 10, .028), CLOTH, lambda v, n, s: np.where((s.g == 2)[:, None], ROSE * .55, weave(edge=.03)(v, n, s)) if 0 else weave(edge=.03)(v, n, s), ink=.9)
for i in range(13): a = .8 + i / 12 * (2 * math.pi - 1.6); p = np.array(collar(i / 12, 1.)); t.add(lock(p - [0, .03, 0], (math.sin(a) * .5, 1, math.cos(a) * .4), .26 - .1 * abs(i - 6) / 6, .030, sag=0, flat=.6, seg=6), METAL, gold, ink=.6)
def cape(u, v): a = 1.95 + u * 2.38; tear = .30 * noise(np.array([[a * 4.3, 0, 0]]), 1., 9)[0]; R = .50 + .50 * v + .07 * math.sin(a * 8) * (v + .15); return (math.sin(a) * R * 1.25, 1.36 - v * (2.9 - tear * 2), math.cos(a) * R * .85 - .35 * v ** 1.4)
t.add(shell(cape, 64, 22, .026), CLOTH, weave(hexc(0x3b2a78), NIGHT2, .02), ink=.9)
for i in range(22): # the cape unravels into light
    p = np.array(cape(.03 + i / 22 * .95, .99)); q = [p]; [q.append(q[-1] + [.07 * math.sin(m * 1.7 + i), -.18 - .10 * g.random(), -.07 + .06 * math.cos(m * 1.3 + i * 2)]) for m in range(4)]; thread(t, q, .010, [ROSE, TEAL, GOLD][i % 3], METAL if i % 3 == 2 else GLOW)

# ---------- head: a porcelain mask under a hood ----------
h = M.part('head')
def maskc(v, n, s=None):
    x = np.abs(v[:, 0]); y = v[:, 1]; c = mix(PALE, hexc(0xb9a9d6), smooth(.30, -.25, y) * .6); eye = smooth(1.2, .75, np.hypot((x - .125) / .088, (y - .06 - (x - .125) * .25) / .026)); return mix(c, np.broadcast_to(INK, c.shape), eye * (v[:, 2] > .05))
h.organic([ball(0, .05, .06, .27, .36, .25), ball(0, -.17, .12, .15, .17, .15), tube([[0, .12, .28, .022, .03], [0, 0, .325, .032, .035], [0, -.03, .32, .035, .02]], 10, 3)], voxel=.018, soften=4, kind=BONE, paint=maskc, keep=.45)
for q in (-1, 1):
    h.add(tube([[q * .05, .045, .315, .004, .004], [q * .10, .05, .308, .011, .008], [q * .16, .072, .285, .013, .009], [q * .215, .10, .24, .004, .004]], 8, 4), GLOW, ROSE * [1, 1.15, 1.15], ink=0)
    for i, (x, w, L) in enumerate([(.10, .014, .34), (.155, .010, .22)]): h.add(tube([[q * x, .02, .305 - .1 * (x - .1), w, .006], [q * (x + .004), -.12, .27 - .3 * (x - .1), w * .7, .005], [q * x, .02 - L, .20, .002, .003]], 7, 4), GLOW, ROSE, ink=0) # tears of light
    h.add(tube([[q * .05, .13, .315, .006, .006], [q * .13, .175, .30, .016, .008], [q * .24, .18, .21, .004, .004]], 7, 4), METAL, gold, ink=.3)
h.add(prism([(0, .15), (.035, .05), (.02, 0), (0, -.09), (-.02, 0), (-.035, .05)], .02, .005, (0, .255, .295), rot(-.25)), METAL, gold, ink=.5); h.add(ball(0, .28, .30, .02, .03, .014, seg=10, rings=7), GLOW, TEAL, ink=0); h.add(tube([[-.04, -.185, .262, .003, .003], [0, -.19, .27, .009, .005], [.04, -.185, .262, .003, .003]], 7, 3), BONE, hexc(0x9a2c56), ink=0)
def hood(u, v): a = .62 + u * (2 * math.pi - 1.24); e = -.62 + v * 2.15; R = .43 * math.cos(e * .92) + .03; point = .22 * smooth(.6, 1., v); return (math.sin(a) * R * (1 - .1 * v), .08 + math.sin(e) * .48 + .0 * v, -.04 + math.cos(a) * R * (1.02 if math.cos(a) > 0 else 1.25) - point)
h.add(shell(hood, 48, 18, .03), CLOTH, weave(edge=.03), ink=.9)
for q in (-1, 1): # veils of hair like spun silver
    for i in range(13): a = q * (1.0 + i * .14); h.add(lock((math.sin(a) * .30, .05 - .02 * i, math.cos(a) * .28), (math.sin(a) * .25, -1, math.cos(a) * .25 + .12), 1.15 + .35 * math.sin(i * 1.3), .042, sag=0, flat=.4, curl=.10 * q, n=7, lean=(math.sin(a), .2, math.cos(a))), FUR, lambda v, n, s: mix(mix(hexc(0xb9b4e0), PALE, smooth(0, .5, s.t)), np.broadcast_to(ROSE, (len(v), 3)), smooth(.75, 1., s.t) * .7), ink=.5, lean=.4)

# ---------- halo: a crown of needles round a broken loom wheel. Turns about z ----------
o = M.part('halo')
for R, w in ((.92, .034), (.80, .016)): o.add(ring((0, 0, 0), R, w, rot(math.pi / 2, 0, 0), 64, 8), METAL, gold, ink=.6)
for i in range(24):
    a = i / 24 * 6.2832; d = np.array([math.sin(a), math.cos(a), 0]); big = i % 3 == 0; L = (.95 if big else .5) * (1.15 if d[1] > .2 else 1.); o.add(tube([[*(d * .74), .012, .012], [*(d * .95), .036 if big else .022, .022], [*(d * (.95 + L * .5)), .024 if big else .014, .014], [*(d * (.95 + L)), .001, .001]], 8, 4, ax=(-d[1], d[0], 0)), METAL if i % 2 else GLOW, gold if i % 2 else (ROSE if big else TEAL), ink=.4 if i % 2 else 0)
    if big: o.add(ball(*(d * .92), .05, seg=12, rings=8), GLOW, ROSE, ink=0)
for i in range(18): a = i / 18 * 6.2832; c = a + 2.35; thread(o, [(math.sin(a) * .79, math.cos(a) * .79, 0), (math.sin((a + c) / 2) * .30, math.cos((a + c) / 2) * .30, -.01), (math.sin(c) * .79, math.cos(c) * .79, 0)], .0055, [ROSE, TEAL][i % 2])

# ---------- arms (left) ----------
def glove(v, n, s=None): return mix(mix(SKINC, NIGHT, smooth(.0, -.5, v[:, 1])), np.broadcast_to(INK, (len(v), 3)), smooth(.55, .8, fbm(v, 6., 2)) * .25)
a = M.part('arm')
a.organic([tube([[-.06, .04, 0, .17, .17], [.1, -.1, 0, .155, .155], [.32, -.5, .02, .11, .11], [.5, -.88, .04, .085, .09], [.57, -1.05, .05, .09, .09]], 18, 5)], voxel=.03, soften=3, kind=CLOTH, paint=lambda v, n, s: mix(NIGHT, NIGHT2, fbm(v, 5., 1)), keep=.45)
def bell(u, v): b = u * 2 * math.pi; R = .17 + .18 * v ** 1.5 + .018 * math.sin(b * 6) * v; c = np.array([.05 + .44 * v, -.0 - .78 * v, .03 * v]); return (c[0] + math.cos(b) * R, c[1] + .10 * math.cos(b) * v - .18 * v * max(0, -math.sin(b)), c[2] + math.sin(b) * R)
a.add(shell(bell, 40, 12, .025, wrap=True), CLOTH, lambda v, n, s: mix(weave(edge=0)(v, n, s), np.broadcast_to(GOLD, (len(v), 3)), ((s.uv[:, 1] > .90) & (s.g == 0)) * 1.), ink=.9)
for k in range(3): a.add(shell(lambda u, v, k=k: (.04 + .06 * k + math.cos(-1.6 + 3.2 * u) * (.27 - .01 * k) * math.sin(.1 + v * 1.3), .10 - .09 * k + math.cos(.1 + v * 1.3) * .2, math.sin(-1.6 + 3.2 * u) * (.27 - .01 * k) * math.sin(.1 + v * 1.3)), 18, 7, .028), METAL, gold, ink=.8)
a.add(lock((.18, .25, 0), (.8, .8, -.1), .45, .05, sag=-.2, flat=.7, seg=8), METAL, gold)
f = M.part('fore')
fing = []
for i, (x, L) in enumerate([(-.085, .95), (-.03, 1.1), (.03, 1.06), (.082, .9)]): fing += [tube([[x, -1.16, .09, .034, .036], [x * 1.5, -1.16 - .22 * L, .15, .024, .025], [x * 1.55, -1.16 - .24 * L, .155, .029, .029], [x * 1.7, -1.16 - .42 * L, .26, .02, .02], [x * 1.7, -1.16 - .44 * L, .275, .024, .024], [x * 1.6, -1.16 - .56 * L, .40, .004, .004]], 9, 3)]
fing += [tube([[-.09, -1.02, .1, .035, .04], [-.20, -1.16, .2, .026, .026], [-.22, -1.28, .33, .02, .02], [-.18, -1.36, .43, .003, .003]], 9, 3)]
f.organic([tube([[0, .08, 0, .085, .085], [0, -.2, .02, .095, .095], [0, -.6, .04, .072, .07], [0, -.9, .06, .055, .05]], 16, 5), ball(0, -1.06, .075, .105, .14, .055)] + fing, voxel=.0165, soften=2, kind=SKIN, paint=glove, keep=.34)
for z0, w in ((-.30, .115), (-.42, .106), (-.80, .078)): f.add(ring((0, z0, .035), w, .017, None, 26, 7), METAL, gold, ink=.5)
for i, (x, L) in enumerate([(-.085, .95), (-.03, 1.1), (.03, 1.06), (.082, .9)]): f.add(lock((x * 1.68, -1.16 - .50 * L, .345), (x, -.72, .8), .22, .02, sag=-.1, flat=.8, seg=6), METAL, gold, ink=.4); thread(f, [(x * 1.6, -1.16 - .6 * L, .46), (x * 2.2, -1.9 - .1 * i, .50), (x * 3 + .05 * math.sin(i), -2.25 - .15 * i, .40), (x * 3.4, -2.7 - .12 * i, .44)], .008, [ROSE, TEAL][i % 2])
def frill(u, v): b = u * 2 * math.pi; R = .10 + .11 * v + .018 * math.sin(b * 7) * v; return (math.cos(b) * R, -.02 - v * .26 * (1 + .25 * math.sin(b * 3)), .01 + math.sin(b) * R)
f.add(shell(frill, 32, 5, .016, wrap=True), CLOTH, weave(edge=0), ink=.6)
# the lower pair, folded as if at the loom
l = M.part('low')
l.organic([tube([[-.05, 0, 0, .10, .10], [.28, -.25, .12, .075, .075], [.52, -.50, .32, .062, .062], [.50, -.50, .42, .062, .062], [.34, -.38, .78, .048, .046], [.24, -.32, 1.0, .04, .032]], 14, 5), ball(.20, -.30, 1.08, .06, .038, .09)] + [tube([[.17 + .028 * i, -.30, 1.13, .019, .02], [.13 + .034 * i, -.34, 1.28, .014, .014], [.10 + .04 * i, -.42, 1.40, .003, .003]], 8, 3) for i in range(4)] + [tube([[.26, -.28, 1.08, .018, .02], [.31, -.24, 1.2, .012, .012], [.31, -.25, 1.3, .003, .003]], 8, 3)], voxel=.0125, soften=1, kind=SKIN, paint=lambda v, n, s: mix(NIGHT, SKINC, smooth(.35, .9, v[:, 2])), keep=.36)
for p, m in (((.36, -.395, .74), rot(1.4, .35, 0)), ((.44, -.45, .58), rot(1.4, .35, 0))): l.add(ring(p, .066, .013, m, 22, 7), METAL, gold, ink=.4)
def ls(u, v): b = u * 2 * math.pi; R = .13 + .07 * v + .014 * math.sin(b * 6) * v; return (-.02 + .44 * v + math.cos(b) * R * .8, .01 - .40 * v + math.sin(b) * R - .1 * v * max(0, -math.sin(b)), .0 + .22 * v + math.cos(b) * R * -.5)
l.add(shell(ls, 30, 8, .018, wrap=True), CLOTH, lambda v, n, s: mix(weave(edge=0)(v, n, s), np.broadcast_to(GOLD, (len(v), 3)), ((s.uv[:, 1] > .88) & (s.g == 0)) * 1.), ink=.8)

# ---------- a ribbon that hangs free; the game places eight of them ----------
s = M.part('strip')
def rib(u, v): return ((u - .5) * (.20 - .10 * v) + .09 * math.sin(v * 7), -v * 2.5, .11 * math.sin(v * 5.2 + 1) - .09)
s.add(shell(rib, 5, 30, .012), CLOTH, lambda v, n, q: mix(mix(hexc(0xd8456f), hexc(0x5a1f58), q.uv[:, 1]), np.broadcast_to(GOLD, (len(v), 3)), (np.abs(q.uv[:, 0] - .5) > .33) * (q.g == 0) * .9), ink=.6)

# ---------- shears: she cuts the last thread with them. Along -y from the fist ----------
c = M.part('shears')
for q in (-1, 1):
    c.add(prism([tuple(p) for p in catmull([(0, .06), (q * .09, -.35), (q * .115, -1.1), (q * .07, -1.9), (0, -2.55)], 5)] + [(0, -2.55), (-q * .012, -1.3), (-q * .03, 0)], .05, 0, (q * .01, 0, q * .03), rot(0, 0, q * .05), edge=.026), METAL, lambda v, n, s: mix(hexc(0x7f88b4), hexc(0xe9ecff), fbm(v, np.array([9, 2, 9]), 3)), ink=.8)
    c.add(ring((q * .17, .38, q * .03), .17, .032, rot(math.pi / 2, 0, 0), 28, 8, 1, .23), METAL, gold, ink=.7); c.add(tube([[q * .09, .2, q * .03, .035, .03], [0, 0, q * .03, .05, .035]], 8, 3), METAL, gold, ink=.5)
c.add(ball(0, 0, .0, .06, .06, .085, seg=14, rings=8), GLOW, ROSE, ink=0)

if __name__ == '__main__':
    import sys; M.write(sys.argv[1] if len(sys.argv) > 1 else 'unraveller.json', far=0)
