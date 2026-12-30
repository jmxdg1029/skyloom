# Models leaves, twigs, needles, grasses and flowers and photographs them flat for the plant atlas.
#   python3 atlas.py OUTDIR [scale=1] [only=cell,cell]   writes colour.png normal.png data.png (4096x2048 at scale 1), see pack.py for what comes next
# One cell is 1 x 1. Every plant grows from the middle of its cell's lower edge upwards (ivy hangs from the top).
# colour: leaves in greys around .62 that take the plant's own colour later, wood and flower hearts in their real colours. data: r takes the plant's colour, g lets light through, b shade between the leaves
import bpy, sys, math, os, json
import numpy as np
OUT = sys.argv[1]; SC = float(sys.argv[2]) if len(sys.argv) > 2 else 1; ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
os.makedirs(OUT, exist_ok=True)
V = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v) + 1e-9)
def rot(v, k, a): k = unit(k); return v * math.cos(a) + np.cross(k, v) * math.sin(a) + k * np.dot(k, v) * (1 - math.cos(a))

class Mesh:  # collects points, faces, colour and data
    def __init__(s, seed): s.p = []; s.f = []; s.c = []; s.d = []; s.n = 0; s.r = np.random.default_rng(seed); s.quiet = 0
    def add(s, P, F, C, D):
        P = np.asarray(P, float); k = len(P); s.p.append(P); s.f += [tuple(i + s.n for i in q) for q in F]; C = np.asarray(C, float); s.c.append(np.broadcast_to(C, (k, 3)) if C.ndim < 2 else C); D = np.asarray(D, float); s.d.append(np.broadcast_to(D, (k, 2)) if D.ndim < 2 else D); s.n += k
    def u(s, a=0, b=1): return s.r.uniform(a, b)
    def tube(s, pts, r0, r1, col, sides=5, data=(0, 0)):
        pts = np.asarray(pts, float); n = len(pts); P = []; C = []; x = V(1, .13, .21)
        for i in range(n):
            t = unit(pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]); x = unit(x - t * np.dot(x, t)); y = np.cross(t, x); r = r0 + (r1 - r0) * i / (n - 1)
            for k in range(sides): a = k / sides * 2 * math.pi; P.append(pts[i] + (x * math.cos(a) + y * math.sin(a)) * r); C.append(np.array(col) * (.8 + .3 * s.u()))
        F = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(n - 1) for k in range(sides)]; s.add(P, F, C, data)
    # a leaf with a rib, folded and curled. w(t): half width along the leaf, shares of its length
    def leaf(s, at, d, up, L, w, K=9, fold=.35, curl=.5, col=(.62, .62, .6), vein=1.16, dark=.86, wob=.0, data=(1, 1), veins=1):
        d = unit(d); up = unit(up - d * np.dot(up, d)); side = np.cross(d, up); P = []; C = []; col = np.array(col, float); p = np.array(at, float); q = d.copy()
        for i in range(K + 1):
            t = i / K; ww = max(0, w(t)) * L; lift = fold * ww + wob * math.sin(t * 19 + s.n) * L * .03; n2 = np.cross(side, q)
            v = (1.07 if (i % 2 == 0) else .95) if veins else 1
            for k, e in ((-1, 0), (0, 1), (1, 0)): P.append(p + side * ww * k + n2 * (-0 if e else lift)); C.append(np.clip(col * (vein if e else dark * v * (1.04 if k > 0 else .97)) , 0, 1))
            q = rot(q, side, -curl / K); p = p + q * L / K
        F = [(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3) for i in range(K) for k in (0, 1)]; s.add(P, F, C, data)
    # a leaf as a star of lobes: maple, ivy
    def star(s, at, d, up, L, lobes, col, N=54, curl=.3, data=(1, 1)):
        d = unit(d); up = unit(up - d * np.dot(up, d)); side = np.cross(d, up); P = [np.array(at) + d * L * .36]; C = [np.clip(np.array(col) * 1.16, 0, 1)]; col = np.array(col, float)
        for i in range(N):
            a = i / N * 2 * math.pi - math.pi; r = .1
            for (la, ll, lw) in lobes: x = abs(math.atan2(math.sin(a - la), math.cos(a - la))) / lw; r = max(r, ll * max(0, 1 - x ** 1.05) ** .58 * (1 + .1 * math.sin(a * 23)))
            e = d * math.cos(a) * r * L + side * math.sin(a) * r * L; near = min(abs(math.atan2(math.sin(a - la), math.cos(a - la))) / lw for la, _, lw in lobes); P.append(P[0] + e - up * curl * r * r * L); C.append(np.clip(col * (1.1 if near < .16 else .88), 0, 1))
        s.add(P, [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)], C, data)
    def blob(s, c, r, col, data, n=1, j=.18):
        P = []; F = []; a = 8; b = 5
        for q in range(b + 1):
            for i in range(a): v = q / b * math.pi; h = i / a * 2 * math.pi; k = 1 + s.u(-j, j); P.append(np.array(c) + np.array([math.sin(v) * math.cos(h) * r[0], math.sin(v) * math.sin(h) * r[1], math.cos(v) * r[2]]) * k)
        F = [(q * a + i, q * a + (i + 1) % a, (q + 1) * a + (i + 1) % a, (q + 1) * a + i) for q in range(b) for i in range(a)]; s.add(P, F, col, data)
    def path(s, at, d, L, n, bend, jit=.12):  # a line that wanders
        P = [np.array(at, float)]; d = unit(np.array(d, float)); k = s.r.normal(0, 1, 3) * bend
        for _ in range(n): d = unit(d + k / n + s.r.normal(0, jit, 3) * V(1, 1, .6)); P.append(P[-1] + d * L / n)
        return P

WOOD = (.40, .33, .26); BARE = (.42, .36, .31); STEM = (.42, .50, .24)
grey = lambda m, a=.5, b=.76, hue=.05: np.clip(np.array([1 + m.r.normal(0, hue) + .02, 1, 1 - abs(m.r.normal(0, hue))]) * m.u(a, b), 0, 1)
oakW = lambda t: .30 * math.sin(math.pi * min(1, t ** .75)) ** .8 * (1 + .34 * math.cos(2 * math.pi * 4 * t + 2.4)) + .012
beechW = lambda t: .29 * math.sin(math.pi * t ** .85) ** .9 + .008
birchW = lambda t: (.40 * math.sin(math.pi * t ** .62) ** .95) * (1 + .10 * math.cos(t * 44)) + .006
hazelW = lambda t: (.42 * math.sin(math.pi * t ** .8) ** .8) * (1 + .07 * math.cos(t * 50)) + .006
MAPLE = [(0, .64, .62), (.80, .58, .60), (-.80, .58, .60), (1.65, .40, .62), (-1.65, .40, .62)]; IVY = [(0, .62, .6), (1.0, .44, .55), (-1.0, .44, .55), (2.0, .30, .6), (-2.0, .30, .6)]

def spray(m, leaf, subs=7, per=8, ang=.85, sub=.5, bend=.35, wood=WOOD, droop=0, tilt=.9, thin=.011, solo=1, spread=1.):
    ax = m.path((0, 0, 0), (m.u(-.12, .12), 1, 0), .92, 12, bend, .06); m.tube(ax, thin, .003, wood); L = []
    for i in range(subs):
        t = .14 + .8 * i / (subs - 1) if subs > 1 else .5; q = ax[int(t * 12)]; sg = 1 if i % 2 else -1; a = ang * m.u(.8, 1.2) * sg; d = unit(ax[min(12, int(t * 12) + 1)] - ax[max(0, int(t * 12) - 1)]); d = rot(d, V(0, 0, 1), a) + V(0, 0, m.u(-.4, .4)); l = sub * (1 - .45 * t) * m.u(.75, 1.15) * spread
        P = m.path(q, d, l, 8, bend * 1.4, .09); P = [p - V(0, droop * (k / 8) ** 2 * l, 0) for k, p in enumerate(P)]; m.tube(P, thin * .55, .0022, wood); L.append((P, per))
        if m.u() < .6: k = int(m.u(2, 5)); d2 = rot(unit(P[k + 1] - P[k]), V(0, 0, 1), -a * m.u(.5, 1)); P2 = m.path(P[k], d2, l * .5, 6, bend, .09); m.tube(P2, thin * .4, .002, wood); L.append((P2, max(3, per // 2)))
    L.append((ax[5:], per + 2))
    for P, n in L:
        for j in range(n):
            f = (j + .7) / n * (len(P) - 1.01); k = int(f); q = P[k] + (P[k + 1] - P[k]) * (f - k); d = unit(P[k + 1] - P[k]); sg = 1 if j % 2 else -1; e = rot(d, V(0, 0, 1), sg * m.u(.45, 1.15) * (0.25 if j == n - 1 else 1)); e = unit(e + V(0, -droop, m.u(-.35, .35))); up = unit(V(m.u(-1, 1) * tilt, m.u(-1, 1) * tilt * .8, 1)); at = q + e * m.u(.008, .02); m.tube([q, (q + at) / 2, at], .0018, .0015, STEM, 3, (.6, .6)); leaf(m, at, e, up)
lf = lambda W, L, K=10, **o: (lambda m, at, d, up: m.leaf(at, d, up, L * m.u(.72, 1.15), W, K, fold=m.u(.05, .55), curl=m.u(-.3, 1.0), col=grey(m), **o))
def oak(m): spray(m, lf(oakW, .128, 18, wob=1), subs=10, per=9, sub=.56, bend=.28)
def beech(m): spray(m, lf(beechW, .100, 10), subs=12, per=12, ang=.78, sub=.58, bend=.2)
def birch(m): spray(m, lf(birchW, .070, 12), subs=13, per=14, ang=.7, sub=.56, bend=.35, droop=.3, thin=.007, wood=(.30, .20, .17))
def maple(m): spray(m, lambda m, at, d, up: m.star(at, d, up, .175 * m.u(.65, 1.1), MAPLE, grey(m), curl=m.u(-.2, .7)), subs=9, per=6, ang=.9, sub=.52, bend=.25)
def hazel(m): spray(m, lf(hazelW, .100, 14), subs=11, per=10, ang=.95, sub=.56, bend=.3)
def small(m): spray(m, lf(beechW, .062, 6, veins=0), subs=15, per=15, ang=.8, sub=.5, bend=.3, thin=.008)
def ivy(m):
    for i in range(15):
        x = -.44 + i * .063 + m.u(-.03, .03); l = m.u(.55, .97); P = m.path((x, 0, m.u(-.02, .02)), (m.u(-.1, .1), -1, 0), l, 16, .25, .1); m.tube(P, .006, .002, (.33, .25, .18))
        for k in range(1, 17):
            for _ in range(4 if k < 12 else 2):
                p = P[k] + V(m.u(-.055, .055), m.u(-.02, .02), m.u(.0, .05)); m.star(p, unit(V(m.u(-.8, .8), -1, .25)), unit(V(m.u(-.4, .4), .35, 1)), m.u(.055, .095), IVY, grey(m, .44, .76), 30, .3)
def needles(m, P, n, L, col, r=.0016, ang=.9, lean=1, data=(1, .35), flat=.6):
    for i in range(n):
        f = m.u(0, len(P) - 1.01); k = int(f); q = P[k] + (P[k + 1] - P[k]) * (f - k); d = unit(P[k + 1] - P[k]); a = m.u(0, 2 * math.pi); s = unit(np.cross(d, V(0, 0, 1))); o = s * math.cos(a) + V(0, 0, 1) * math.sin(a) * flat; e = unit(d * lean * m.u(.7, 1.3) + o * ang); l = L * m.u(.7, 1.15); w = np.cross(e, unit(V(m.u(-.3, .3), m.u(-.3, .3), 1))) * r; c = np.array(col) * m.u(.72, 1.22); c[0] *= m.u(.94, 1.1)
        m.add([q - w, q + w, q + e * l * .7 + w * .8, q + e * l, q + e * l * .7 - w * .8], [(0, 1, 2, 3, 4)], np.clip([c * .75, c * .75, c, c * 1.15, c], 0, 1), data)
def spruce(m, snow=0):
    ax = m.path((0, 0, 0), (0, 1, 0), .93, 14, .12, .03); m.tube(ax, .011, .003, (.36, .27, .20)); needles(m, ax, 420, .036, (.60, .62, .58)); T = [(ax, .5)]
    for i in range(26):
        t = .04 + .9 * i / 26; k = int(t * 14); q = ax[k] + (ax[k + 1] - ax[k]) * (t * 14 - k); sg = 1 if i % 2 else -1; l = (.46 * (1 - t) ** .75 + .06) * m.u(.75, 1.1); d = rot(V(0, 1, 0), V(0, 0, 1), sg * m.u(.75, 1.05)) + V(0, 0, m.u(-.15, .12)); P = m.path(q, d, l, 7, .25, .05); m.tube(P, .0045, .002, (.36, .27, .20), 4); needles(m, P, int(1250 * l), .034, np.array((.60, .62, .58)) * m.u(.86, 1.1)); T.append((P, l))
        if l > .2:
            for j in (2, 4): P2 = m.path(P[j], rot(unit(P[j + 1] - P[j]), V(0, 0, 1), -sg * m.u(.5, .9)), l * .42, 5, .2, .05); needles(m, P2, int(1100 * l * .42), .032, (.62, .64, .6)); T.append((P2, l * .4))
    if snow: load(m, T, .021)
def load(m, T, w, share=.6):  # snow lying on the twigs: long low cushions, broken here and there
    for P, l in T:
        k = 0.
        while k < len(P) - 1.3:
            if m.u() < share:
                n = m.u(.5, 1.3)
                for f in np.arange(0, n, .22):
                    g = min(k + f, len(P) - 1.01); h = int(g); q = P[h] + (P[h + 1] - P[h]) * (g - h); z = m.u(.93, 1.); r = w * m.u(.5, .85) * (1 - .45 * g / len(P)) * math.sin(math.pi * min(1, (f + .15) / (n + .2))) ** .5; m.blob(q + V(m.u(-.006, .006), m.u(-.006, .006), .02), (r, r, r * .7), (z * .96, z * .98, z), (0, .55), j=.07)
                k += n
            k += m.u(.15, .6)
def pine(m, snow=0):
    ax = m.path((0, 0, 0), (0, 1, 0), .66, 10, .3, .06); m.tube(ax, .013, .005, (.45, .30, .20)); T = [(ax, 1)]; ends = [ax]
    for i in range(9): t = .2 + .75 * i / 9; q = ax[int(t * 10)]; sg = 1 if i % 2 else -1; P = m.path(q, rot(V(0, 1, 0), V(0, 0, 1), sg * m.u(.55, 1.15)) + V(0, 0, m.u(-.3, .3)), .36 * (1.1 - t * .6) * m.u(.8, 1.1), 6, .5, .07); m.tube(P, .006, .003, (.45, .30, .20), 4); ends.append(P); T.append((P, 1))
    for P in ends: needles(m, P[-4:], 170, .125, np.array((.60, .62, .56)) * m.u(.85, 1.12), .0019, .75, 1.2, flat=.9); needles(m, [P[-2], P[-1]], 110, .12, np.array((.64, .66, .58)) * m.u(.9, 1.1), .0019, .9, .8, flat=1)
    if snow:
        for P in ends:
            for _ in range(26): a = m.u(0, 6.28); d = m.u(0, .075); r = m.u(.010, .024); m.blob(P[-1] + unit(P[-1] - P[-2]) * m.u(-.05, .07) + V(math.cos(a) * d, math.sin(a) * d, .06 + m.u(0, .03)), (r * 1.5, r, r * .7), np.array((.955, .975, 1.)) * m.u(.93, 1), (0, .55), j=.1)
        load(m, T, .02)
def bare(m, frost=0):
    col = (.80, .85, .90) if frost else BARE
    def go(at, d, l, r, lv):
        P = m.path(at, d, l, 9, .5, .1); m.tube(P, r, r * .35, col if lv else ((.52, .50, .52) if frost else BARE), 4, (0, .3 if frost else 0))
        if frost: needles(m, P, int(260 * l), .016, (.95, .97, 1.), .0022, 1.3, .3, (0, .6))
        if lv < 3:
            for i in range([9, 5, 4][lv]): k = int(m.u(1.2, 8.8)); sg = 1 if i % 2 else -1; go(P[k], rot(unit(P[k + 1] - P[k]) if k < 9 else d, V(0, 0, 1), sg * m.u(.4, .95)) + V(0, 0, m.u(-.3, .3)), l * m.u(.38, .62), r * .55, lv + 1)
    go(V(0, 0, 0), V(0, 1, 0), .85, .011, 0)
def flower(m, c, up, R, col, petals=5, heart=(.86, .68, .25), W=lambda t: .42 * math.sin(math.pi * min(1, t ** 1.3 * .93 + .03)) ** .8, cup=.35, mask=1, K=5):
    up = unit(up); x = unit(np.cross(up, V(.3, 1, .2))); y = np.cross(up, x); a0 = m.u(0, 6)
    for k in range(petals): a = a0 + k / petals * 2 * math.pi; d = x * math.cos(a) + y * math.sin(a); m.leaf(c + d * R * .08, unit(d + up * cup), up, R, W, K, fold=.2, curl=m.u(-.1, .7), col=np.array(col) * m.u(.93, 1.06), vein=1.0, dark=1.0, data=(mask, 1), veins=0)
    m.blob(np.array(c) + up * R * .08, (R * .17, R * .17, R * .17), heart, (0, .2))
def blossom(m):
    def one(m, at, d, up):
        if m.u() < .16: m.leaf(at, d, up, .07 * m.u(.7, 1.1), beechW, 7, col=grey(m, .42, .6), data=(1, 1)); return
        for _ in range(2): flower(m, at + V(m.u(-.03, .03), m.u(-.03, .03), m.u(0, .04)), V(m.u(-.8, .8), m.u(-.8, .8), 1), m.u(.028, .042), (.80, .77, .78), heart=(.80, .52, .42))
    spray(m, one, subs=11, per=10, sub=.54, bend=.28, wood=(.32, .24, .25))
def frond(m, x, L, pinn, wide, deep=1, y0=0, lean=0, col=1):  # a fern leaf
    ax = m.path((x, y0, 0), (lean, 1, 0), L, 24, .22, .015); m.tube(ax, .0065, .0016, (.42, .42, .2), 4, (.4, .4)); N = pinn
    for i in range(N):
        t = .10 + .89 * i / N; f = t * 24; k = min(23, int(f)); q = ax[k] + (ax[k + 1] - ax[k]) * (f - k); d = unit(ax[k + 1] - ax[k]); l = wide * L * min(1, (t + .12) * 3.2) * (1 - t) ** .72 + .008
        for sg in (-1, 1):
            e = unit(rot(d, V(0, 0, 1), sg * (1.28 - .35 * t)) + V(0, 0, m.u(-.18, .18))); c = grey(m, .5, .72, .04) * col; tilt = V(m.u(-.35, .35), m.u(-.35, .35), 1)
            if deep: n = max(3, int(l / .0105)); m.leaf(q, e, tilt, l, lambda s: (.0135 / max(l, .02)) * (1 - s ** 1.6 * .7) * (1.0 + .85 * math.cos(s * n * 2 * math.pi)) + .002, min(46, n * 4), fold=.2, curl=m.u(.1, .7), col=c, veins=0, dark=.95)
            else: m.leaf(q, e, tilt, l, lambda s: .13 * math.sin(math.pi * min(1, s * .9 + .1)) , 8, fold=.25, curl=m.u(.1, .7), col=c)
def fern(m, x=0, lean=0): frond(m, x, .96, 36, .235, 1, 0, lean)
def bracken(m):
    ax = m.path((0, 0, 0), (.05, 1, 0), .95, 24, .18, .01); m.tube(ax, .008, .002, (.45, .40, .2), 5, (.3, .3))
    for i in range(11):
        t = .24 + .72 * i / 11; f = t * 24; k = int(f); q = ax[k]; d = unit(ax[k + 1] - ax[k]); l = .47 * (1 - t) ** .7 * min(1, .6 + t) + .04
        for sg in (-1, 1):
            e = unit(rot(d, V(0, 0, 1), sg * 1.12) + V(0, 0, m.u(-.2, .2))); P = m.path(q, e, l, 10, .2, .02); m.tube(P, .0035, .001, (.45, .42, .2), 3, (.4, .4)); n = max(4, int(l / .022)); c = grey(m, .5, .72, .05)
            for j in range(n):
                g = (j + .5) / n * 10; h = min(9, int(g)); a = P[h] + (P[h + 1] - P[h]) * (g - h); dd = unit(P[h + 1] - P[h]); ll = .115 * (1 - (j / n) ** 1.3 * .85) * (l / .47) ** .5 + .006
                for s2 in (-1, 1): m.leaf(a, rot(dd, V(0, 0, 1), s2 * 1.15), V(m.u(-.3, .3), m.u(-.3, .3), 1), ll, lambda s, ll=ll: .13 * (1 - s ** 2) * (1 + .5 * math.cos(s * 6 * 2 * math.pi)) + .01, 16, fold=.15, curl=.3, col=c * m.u(.9, 1.1), veins=0, dark=.95)
def blade(m, x, h, lean, w, col, K=9, z=0, data=(1, .9), curl=1.):
    d = unit(V(lean, 1, m.u(-.25, .25))); P = []; C = []; p = V(x, 0, z); face = m.u(-.9, .9); col = np.array(col)
    for i in range(K + 1):
        t = i / K; s = unit(np.cross(d, V(math.sin(face), 0, math.cos(face)))); ww = w * (1 - t ** 2.2) * (.75 + .25 * min(1, t * 5)) + .0006; P += [p - s * ww, p + V(0, 0, .3 * ww), p + s * ww]; k = .5 + .62 * t ** .7; C += [np.clip(col * k * .92, 0, 1), np.clip(col * k * 1.1, 0, 1), np.clip(col * k * .97, 0, 1)]
        d = unit(d + V(lean * curl * .28 * (1 + t * 2), -abs(lean) * curl * .20 * t * t * 4, 0)); p = p + d * h / K
    m.add(P, [(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3) for i in range(K) for k in (0, 1)], C, data)
def tuft(m, n=150, h=(.35, .95), w=(.0035, .008), foot=.16, lean=.75, dry=.12, col=None):
    for i in range(n): x = m.r.normal(0, foot * .5); g = m.u(*h); c = (.80, .70, .42) if m.u() < dry else (grey(m, .55, .78, .09) if col is None else np.array(col) * m.u(.75, 1.12)); blade(m, x, g, np.clip(x / foot * .35 + m.r.normal(0, .28), -1, 1) * lean, m.u(*w), c, z=m.u(-.1, .1), data=(0 if c is not None and m.quiet else (.0 if np.array_equal(c, (.80, .70, .42)) else 1), .9))
def seeded(m):
    tuft(m, 95, (.3, .72), (.003, .006), .2, .6, .2)
    for i in range(30):
        x = m.r.normal(0, .11); lean = np.clip(x * 1.6 + m.r.normal(0, .12), -.5, .5); L = m.u(.62, .97); P = [V(x, 0, m.u(-.1, .1))]; d = unit(V(lean * .5, 1, 0))
        for _ in range(12): d = unit(d + V(lean * .09, 0, 0)); P.append(P[-1] + d * L / 12)
        c = np.array((.78, .68, .42)) * m.u(.8, 1.1); m.tube(P, .0024, .0014, c * .95, 3, (.15, .6)); head = P[-5:]
        for j in range(46): f = m.u(0, 3.99) ** 1.0; k = int(f); q = head[k] + (head[k + 1] - head[k]) * (f - k); e = unit(unit(head[k + 1] - head[k]) + V(m.u(-.55, .55), 0, m.u(-.5, .5))); m.leaf(q, e, V(0, 0, 1), m.u(.022, .04) * (1.2 - f / 5), lambda t: .2 * math.sin(math.pi * t), 3, col=np.array((.84, .72, .50)) * m.u(.78, 1.12), veins=0, vein=1, dark=.95, data=(.1, .8))
def dry(m): m.quiet = 1; tuft(m, 130, (.3, .95), (.0028, .006), .17, .95, 0, (.82, .72, .48))
def reed(m):
    for i in range(34): x = m.r.normal(0, .12); blade(m, x, m.u(.55, .98), np.clip(x * 1.2 + m.r.normal(0, .12), -.5, .5), m.u(.007, .012), grey(m, .5, .72, .06), 12, m.u(-.1, .1), curl=.6)
    for i in range(6): x = m.u(-.2, .2); P = m.path((x, 0, .1), (x * .3, 1, 0), m.u(.75, .95), 10, .08, .01); m.tube(P, .004, .003, (.55, .56, .32), 4, (.3, .3)); q = P[8]; e = P[10] - P[8]; m.tube([q, q + e * .06, q + e * .5, q + e * .56], .013, .013, (.36, .23, .14), 8); m.tube([q + e * .56, q + e], .003, .001, (.6, .5, .3), 4)
def nettle(m):
    for i in range(9):
        x = m.r.normal(0, .13); L = m.u(.55, .95); P = m.path((x, 0, m.u(-.15, .15)), (x * .9, 1, m.u(-.1, .1)), L, 12, .2, .03); m.tube(P, .006, .002, (.45, .42, .25), 4, (.4, .3))
        for k in range(2, 13):
            s = .15 * math.sin(math.pi * min(1, .25 + .62 * k / 12)) * (.8 if k > 10 else 1); a = k * 1.571 + i
            for q in (0, math.pi): d = unit(V(math.cos(a + q), .12 - .3 * (1 - k / 12), math.sin(a + q) * .8)); m.leaf(P[k] if k < 13 else P[12], d, V(m.u(-.2, .2), 1, .55), s * m.u(.8, 1.1), lambda t: (.31 * math.sin(math.pi * t ** .62) ** .9) * (1 + .15 * math.cos(t * 60)) + .004, 20, fold=.35, curl=m.u(.4, 1.1), col=grey(m, .5, .74, .04) * (1.15 if k > 9 else 1))
def daisy(m):
    tuft(m, 90, (.10, .30), (.002, .004), .7, .6, .05)
    for i in range(30):
        x = m.u(-.85, .85); P = m.path((x, 0, m.u(-.1, .1)), (m.u(-.25, .25), 1, .05), m.u(.22, .43), 6, .25, .04); m.tube(P, .0028, .002, (.42, .50, .24), 3, (.3, .4)); flower(m, P[-1], V(m.u(-.7, .7), m.u(.1, .9), 1), m.u(.042, .062), (.80, .80, .78), 9, W=lambda t: .20 * math.sin(math.pi * min(1, t * .9 + .05)) ** .6, cup=.12, K=3)
def heather(m):
    for i in range(95):
        x = m.r.normal(0, .38); P = m.path((x * .72, 0, m.u(-.15, .15)), (x * .75 + m.u(-.2, .2), 1, m.u(-.2, .2)), m.u(.22, .46) * (1 - min(.6, abs(x) * .45)), 7, .3, .06); m.tube(P, .0028, .001, (.38, .28, .2), 3, (0, 0)); needles(m, P[:5], 45, .014, (.36, .42, .24), .002, 1, .7, (0, .4))
        for j in range(24): f = m.u(2.4, 6.99); k = int(f); q = P[k] + (P[k + 1] - P[k]) * (f - k); c = np.array((.70, .66, .70)) * m.u(.75, 1.2); m.blob(q + V(m.u(-.011, .011), m.u(-.004, .004), m.u(-.01, .014)), (.0062, .0078, .006), np.clip(c, 0, 1), (1, .7))
def umbel(m):
    for i in range(3):
        x = [-.02, .06, -.08][i]; P = m.path((x, 0, 0), ([.02, .22, -.2][i], 1, 0), [.86, .70, .6][i], 10, .12, .02); m.tube(P, .005, .003, (.44, .52, .26), 4, (.4, .3)); heads = [(P[-1], unit(P[-1] - P[-2]))]
        for b in (6, 8): sg = 1 if (b + i) % 4 else -1; Q = m.path(P[b], (sg * .7, 1, 0), .16, 5, .1, .02); m.tube(Q, .003, .002, (.44, .52, .26), 3, (.4, .3)); heads.append((Q[-1], unit(Q[-1] - Q[-2])))
        for h, (c, d) in enumerate(heads):
            R = .085 if h == 0 else .055
            for k in range(26 if h == 0 else 16):
                a = k * 2.4; rr = math.sqrt((k + .5) / (26 if h == 0 else 16)) * R; e = c + V(math.cos(a) * rr, .05 - rr * .22 + m.u(-.005, .005), math.sin(a) * rr * .8); m.tube([c, e], .0012, .001, (.5, .56, .3), 3, (.4, .4))
                for _ in range(8): m.blob(e + V(m.u(-.013, .013), m.u(-.004, .006), m.u(-.013, .013)), (.0052, .004, .0052), np.array((.88, .88, .84)) * m.u(.82, 1.08), (.0, .8))
        for k in (1, 3, 5): sg = 1 if (k + i) % 4 < 2 else -1; Q = m.path(P[k], (sg, .5, .1), .13, 5, .3, .05); [m.leaf(Q[j], (s2 * .8 + sg * .5, .5, .1), V(0, 0, 1), .06, lambda t: .2 * math.sin(math.pi * t) * (1 + .6 * math.cos(t * 30)) + .01, 12, col=grey(m, .5, .7), veins=0) for j in range(1, 6) for s2 in (-1, 1)]
def bell(m):
    for i in range(8):
        x = m.u(-.1, .1); L = m.u(.5, .95); P = m.path((x, 0, m.u(-.08, .08)), (x * 1.2, 1, 0), L, 14, .15, .02); m.tube(P, .0045, .0015, (.42, .5, .25), 4, (.4, .3))
        for k in range(6, 14):
            for q in range(3): a = q * 2.1 + k * 1.1; s = .085 * (1.2 - k / 16); d = unit(V(math.cos(a), -.55, math.sin(a) + .3)); m.leaf(P[k], d, V(0, 1, .5), s, lambda t: .30 * (t ** .5) * (1 if t < .9 else 1.25), 5, fold=-.8, curl=-.5, col=np.array((.70, .67, .70)) * m.u(.8, 1.18), veins=0, vein=.9, dark=1.05)
    for i in range(12): x = m.u(-.1, .1); blade(m, x, m.u(.25, .5), x * 4 + m.u(-.3, .3), .008, grey(m, .5, .7), 8, m.u(-.1, .1))
def clover(m):  # seen from above
    for i in range(150):
        a = m.u(0, 6.28); d = .45 * math.sqrt(m.u()); c = V(math.cos(a) * d, .5 + math.sin(a) * d, m.u(-.05, .05)); a0 = m.u(0, 6.28); s = m.u(.026, .046); g = grey(m, .48, .76, .04)
        for k in range(3): b = a0 + k * 2.094; m.leaf(c, V(math.cos(b), math.sin(b), .15), V(m.u(-.3, .3), m.u(-.3, .3), 1), s, lambda t: .52 * math.sin(math.pi * min(1, t ** .8 * .82)) ** .8, 7, fold=.25, curl=.3, col=g, veins=0, vein=1.22)
    for i in range(16): a = m.u(0, 6.28); d = .4 * math.sqrt(m.u()); c = V(math.cos(a) * d, .5 + math.sin(a) * d, .08); [m.blob(c + V(m.r.normal(0, .007), m.r.normal(0, .007), m.u(0, .015)), (.004, .004, .005), (.90, .84, .84), (0, .7), j=.1) for _ in range(26)]
def fallen(m):  # leaves on the ground, seen from above
    for i in range(230):
        a = m.u(0, 6.28); d = .45 * m.u() ** .55; c = V(math.cos(a) * d, .5 + math.sin(a) * d, i * .0009); b = m.u(0, 6.28); e = V(math.cos(b), math.sin(b), m.u(-.1, .3)); up = V(m.u(-.35, .35), m.u(-.35, .35), 1); g = grey(m, .40, .78, .16)
        if i % 3 == 0: m.star(c, e, up, m.u(.09, .13), MAPLE, g, 44, m.u(-.5, .6), (1, .4))
        elif i % 3 == 1: m.leaf(c, e, up, m.u(.08, .12), oakW, 14, .2, m.u(-.8, .9), g, data=(1, .4))
        else: m.leaf(c, e, up, m.u(.05, .08), beechW, 8, .3, m.u(-.8, .9), g, data=(1, .4))
    for i in range(9): a = m.u(0, 6.28); d = .3 * m.u(); m.tube(m.path((math.cos(a) * d, .5 + math.sin(a) * d, .14), (m.u(-1, 1), m.u(-1, 1), 0), m.u(.12, .3), 6, .3, .06), .004, .002, (.36, .28, .2), 4)

# name: x, y, wide, high (cells, from the top left), what, seed, how it fits: 'up' grown from the lower edge, 'down', 'all'
C = {}
def put(k, x, y, f, seed, w=1, h=1, fit='up'): C[k] = (x, y, w, h, f, seed, fit)
for i, (k, f) in enumerate([('oakA', oak), ('oakB', oak), ('beechA', beech), ('beechB', beech), ('birchA', birch), ('birchB', birch), ('mapleA', maple), ('mapleB', maple)]): put(k, i, 0, f, i * 7 + 3)
for i, (k, f) in enumerate([('spruceA', spruce), ('spruceB', spruce), ('pineA', pine), ('pineB', pine), ('spruceS', lambda m: spruce(m, 1)), ('pineS', lambda m: pine(m, 1)), ('frost', lambda m: bare(m, 1)), ('bare', bare)]): put(k, i, 1, f, i * 5 + 40)
for i, (k, f) in enumerate([('blossomA', blossom), ('blossomB', blossom), ('bushA', hazel), ('bushB', small)]): put(k, i, 2, f, i * 5 + 90)
put('ivy', 4, 2, ivy, 7, fit='down'); put('fernA', 5, 2, fern, 8, .5); put('fernB', 5.5, 2, lambda m: fern(m, 0, .12), 9, .5); put('bracken', 6, 2, bracken, 10); put('nettle', 7, 2, nettle, 11)
put('tuft', 0, 3, tuft, 12); put('seeded', 1, 3, seeded, 13); put('dry', 2, 3, dry, 14); put('reed', 3, 3, reed, 15); put('daisy', 4, 3, daisy, 16, 1, .5); put('heather', 4, 3.5, heather, 17, 1, .5); put('umbel', 5, 3, umbel, 18, .5); put('bell', 5.5, 3, bell, 19, .5); put('clover', 6, 3, clover, 20, fit='all'); put('fallen', 7, 3, fallen, 21, fit='all')

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; mat = bpy.data.materials.new('m'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); N = nt.nodes.new
    out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); nt.links.new(em.outputs[0], out.inputs[0]); ac = N('ShaderNodeAttribute'); ac.attribute_name = 'col'; ad = N('ShaderNodeAttribute'); ad.attribute_name = 'dat'; geo = N('ShaderNodeNewGeometry'); mul = N('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY_ADD'; mul.inputs[1].default_value = (.5,) * 3; mul.inputs[2].default_value = (.5,) * 3; nt.links.new(geo.outputs['Normal'], mul.inputs[0])
    ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = .09; ao.only_local = False; sep = N('ShaderNodeSeparateColor'); comb = N('ShaderNodeCombineColor'); nt.links.new(ad.outputs['Color'], sep.inputs[0]); nt.links.new(sep.outputs[0], comb.inputs[0]); nt.links.new(sep.outputs[1], comb.inputs[1]); nt.links.new(ao.outputs['AO'], comb.inputs[2])
    BOX = {}
    for k, (x, y, w, h, f, seed, fit) in C.items():
        if ONLY and k not in ONLY: continue
        m = Mesh(seed); f(m); P = np.concatenate(m.p); lo = P[:, :2].min(0); hi = P[:, :2].max(0); g = .022
        W = w - 2 * g; H = h - 2 * g; a = W / (hi[0] - lo[0]); b = H / (hi[1] - (0 if fit == 'up' else lo[1])) if fit != 'down' else H / -lo[1]; lim = {3: 2.4}.get(int(y), 1.3); a = min(a, b * lim); b = min(b, a * lim) # a cell is filled even if the plant is wide or tall: the card gets the true shape back
        x0 = w / 2 - (lo[0] + hi[0]) / 2 * a; y0 = g * .2 if fit == 'up' else h - g * .2 if fit == 'down' else h / 2 - (lo[1] + hi[1]) / 2 * b
        if fit == 'up': P[:, 1] = np.maximum(P[:, 1], 0)
        P = P * np.array([a, b, a]) + np.array([x0 + x, y0 + 4 - y - h, 0]); q0 = P[:, :2].min(0); q1 = P[:, :2].max(0); e = .008; r = [max(x, q0[0] - e), max(y, 4 - q1[1] - e), min(x + w, q1[0] + e), min(y + h, 4 - q0[1] + (e if fit != 'up' else 0))]; BOX[k] = [*(round(v, 4) for v in r), round((r[2] - r[0]) / a / ((r[3] - r[1]) / b), 3), round((x0 + x - r[0]) / (r[2] - r[0]), 3)] # left, top, right, bottom in cells; true width / height; where the stem stands
        me = bpy.data.meshes.new(k); me.from_pydata(P.tolist(), [], m.f); a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); cc = np.ones((len(P), 4), 'f4'); cc[:, :3] = np.concatenate(m.c); a.data.foreach_set('color', cc.ravel()); b = me.color_attributes.new('dat', 'FLOAT_COLOR', 'POINT'); dd = np.ones((len(P), 4), 'f4'); dd[:, :2] = np.concatenate(m.d); b.data.foreach_set('color', dd.ravel()); me.materials.append(mat)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(k, me); sc.collection.objects.link(o); print(k, 'faces', len(m.f), BOX[k], flush=True)
    json.dump(BOX, open(os.path.join(OUT, 'cells.json'), 'w'))
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = 8; co.location = (4, 2, 5); cam.clip_end = 20
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = 24; cy.use_adaptive_sampling = False; cy.use_denoising = False; cy.max_bounces = 0; cy.transparent_max_bounces = 0; cy.pixel_filter_type = 'BOX' if hasattr(cy, 'pixel_filter_type') else cy.pixel_filter_type; cy.filter_width = 1.0
    sc.render.film_transparent = True; sc.render.resolution_x = int(4096 * SC); sc.render.resolution_y = int(2048 * SC); sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3
    for name, sock in (('colour', ac.outputs['Color']), ('normal', mul.outputs[0]), ('data', comb.outputs[0])):
        nt.links.new(sock, em.inputs[0]); cy.samples = 24 if name != 'data' else 16; sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); print('done', name, flush=True)
