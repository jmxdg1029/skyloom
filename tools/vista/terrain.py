"""Makes the land beyond the edge of each floor: python3 terrain.py <floor 0-3> [side]  -> /root/work/vista/land<floor>.npz and a shaded picture.
Mountains are lifted and worn down by rivers over many steps (erode.c), then rain drops cut gullies and stones slide. Heights in metres, 0 = the floor you play on."""
import ctypes, sys, os, time, numpy as np
from scipy import ndimage as nd
from PIL import Image
W = '/root/work/vista/'; L = ctypes.CDLL(W + 'erode.so'); fp = np.ctypeslib.ndpointer(np.float32, flags='C'); up = np.ctypeslib.ndpointer(np.uint8, flags='C'); I = ctypes.c_int; f = ctypes.c_float
L.uplift.argtypes = [fp, fp, fp, fp, up, fp, fp, I, f, I, f, f, ctypes.c_uint32]; L.drops.argtypes = [fp, fp, fp, fp, I, I, I, f, f, f, f, f, f, ctypes.c_uint32, I]; L.slide.argtypes = [fp, fp, fp, I, f, I, f]; L.flow.argtypes = [fp, up, fp, I]
SIZE = 12288.; A = lambda x: np.ascontiguousarray(x, np.float32)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(N, wave, seed, oct=5, gain=.5, ridge=False, x=None, z=None):
    """smooth noise, about -1 to 1 (ridge: 0 to 1, sharp crests). wave: size of the biggest lumps in metres"""
    r = np.random.default_rng(seed); g = (np.arange(N) + .5) / N * SIZE; o = np.zeros((N, N)); amp = 1; tot = 0; X = np.broadcast_to(g, (N, N)) if x is None else x + SIZE / 2; Z = np.broadcast_to(g[:, None], (N, N)) if z is None else z + SIZE / 2; w = 1.
    for k in range(oct):
        s = wave / 2 ** k; n = int(SIZE / s) + 8; t = r.normal(size=(n, n)); v = nd.map_coordinates(t, [Z / s + 3, X / s + 3], order=3, mode='wrap') * 1.1
        if s < SIZE / N * 1.6: break
        if ridge: v = np.clip(1 - np.abs(v), 0, 1) ** 2; o += v * amp * w; w = np.clip(v * 1.6, 0, 1)
        else: o += v * amp * .55
        tot += amp; amp *= gain
    return o / tot
def seg(X, Z, pts):
    """distance to a line of points, and how far along it (0 to 1)"""
    best = np.full(X.shape, 1e9); at = np.zeros(X.shape); n = len(pts) - 1
    for i in range(n):
        (a, b), (c, d) = pts[i], pts[i + 1]; ux, uz = c - a, d - b; t = np.clip(((X - a) * ux + (Z - b) * uz) / (ux * ux + uz * uz), 0, 1); q = np.hypot(X - a - ux * t, Z - b - uz * t); m = q < best; best = np.where(m, q, best); at = np.where(m, (i + t) / n, at)
    return best, at
def curve(pts, k=14):
    p = np.array(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for i in range(1, len(p) - 2):
        for t in np.arange(k) / k: o.append(.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
    o.append(p[-2]); return [tuple(q) for q in o]
P = lambda a, r: (np.cos(np.radians(a)) * r, np.sin(np.radians(a)) * r)
# a, r: direction (degrees, 0 east, 90 south) and distance from the middle of the map. The middle is the floor, on floor 1 the point between town and floor (z = 240)
FLOOR = [
  dict(seed=11, low=-88, long=240, peak=1180, massif=[(20, 3700, 900, 1.0), (62, 3300, 650, .8), (118, 3900, 1000, 1.05), (168, 3000, 600, .7), (205, 3800, 850, .95), (262, 3500, 800, .95), (300, 3000, 520, .62), (335, 4600, 800, .8)], river=[[P(92, 6000), P(86, 4600), P(96, 3300), P(78, 2300), P(60, 1500), P(28, 1230), P(-8, 1180), P(-38, 1400), P(-50, 2300), P(-42, 3400), P(-52, 4700), P(-48, 6200)], [P(228, 6200), P(232, 4300), P(222, 2900), P(236, 1900), P(270, 1250), P(-38, 1400)]],
       lakes=[(52, 1500, 330, 210), (-30, 1330, 260, 170), (232, 2250, 420, 230), (150, 1750, 300, 190)], crit=(.75, 1.25), wide=(900, 2700), near=560),
  dict(seed=23, low=-92, long=0, peak=520, massif=[(10, 4300, 1100, .9), (75, 3600, 900, .8), (130, 4600, 1200, 1.), (190, 3900, 900, .8), (250, 4200, 1200, 1.), (310, 3700, 900, .85)], river=[[P(150, 6200), P(140, 4300), P(154, 3000), P(136, 2000), P(110, 1150), P(65, 820), P(20, 900), P(-14, 1500), P(-6, 2600), P(-20, 3800), P(-12, 6200)], [P(262, 6200), P(254, 4200), P(268, 2800), P(282, 1700), P(320, 1050), P(-14, 1500)]],
       lakes=[(108, 1130, 190, 120), (-10, 2200, 260, 150)], crit=(.7, 1.1), wide=(500, 1700), near=480),
  dict(seed=37, low=-90, long=0, peak=1420, massif=[(0, 3200, 800, 1.), (40, 3900, 900, 1.05), (85, 3100, 700, .9), (150, 3700, 1000, 1.1), (200, 3200, 700, .9), (245, 4000, 900, 1.), (290, 3100, 700, .95), (328, 4200, 900, 1.)], river=[[P(115, 6200), P(118, 4300), P(108, 3000), P(100, 1900), P(70, 1000), P(20, 860), P(-20, 1100), P(-44, 1900), P(-52, 3100), P(-60, 4500), P(-56, 6200)]],
       lakes=[], fjord=True, crit=(.95, 1.7), wide=(700, 2100), near=480),
  dict(seed=53, low=-94, long=0, peak=760, massif=[(15, 3300, 700, .9), (60, 4100, 900, 1.), (110, 3300, 650, .8), (160, 4000, 900, 1.), (215, 3300, 700, .9), (270, 4100, 900, 1.), (320, 3500, 700, .85)], river=[[P(80, 6200), P(84, 4200), P(70, 2800), P(88, 1900), P(50, 1000), P(0, 830), P(-46, 1080), P(-70, 2000), P(-60, 3200), P(-74, 4600), P(-68, 6200)], [P(185, 6200), P(190, 4200), P(178, 2700), P(196, 1700), P(230, 1000), P(-46, 1080)]],
       lakes=[(62, 1200, 260, 170), (205, 1500, 300, 180), (-62, 2500, 340, 200)], crit=(1.0, 1.9), wide=(600, 2000), near=480)]
def grid(N): g = (np.arange(N) + .5) / N * SIZE - SIZE / 2; return np.meshgrid(g, g)
def plan(i, N):
    """what stands where: how fast the land rises, how soft it is, where water stays"""
    F = FLOOR[i]; X, Z = grid(N); s = F['seed']; dx = SIZE / N; wx, wz = noise(N, 1500, s + 1, 5) * 330, noise(N, 1500, s + 2, 5) * 330; x, z = X + wx, Z + wz
    r = np.hypot(X, np.maximum(np.abs(Z) - F['long'], 0) if F['long'] else Z); rw = np.hypot(x, np.maximum(np.abs(z) - F['long'], 0)); a, b = F['wide']
    ring = sm(a, b, rw); base = noise(N, 3400, s + 3, 4) * .5 + .5; U = .035 + ring * (.10 + .5 * np.clip(base, 0, 1) ** 1.4)
    for an, d, w, k in F['massif']:
        px, pz = P(an, d); e = np.radians(an + 60 * np.sin(an)); u, v = (x - px) * np.cos(e) + (z - pz) * np.sin(e), -(x - px) * np.sin(e) + (z - pz) * np.cos(e); U += k * np.exp(-((u / (w * 1.5)) ** 2 + (v / (w * .8)) ** 2) * .9)
    U += .10 * sm(.45, .9, noise(N, 700, s + 4, 3, ridge=True)) * sm(F['near'] + 60, a + 500, r)
    U *= sm(6300, 5300, np.hypot(X, Z)) * .6 + .4
    rd = np.full(X.shape, 1e9); k = 0 if i == 2 else 62; mx, mz = noise(N, 520, s + 11, 2) * k, noise(N, 520, s + 12, 2) * k
    for q in F['river']:
        c = curve(q); d, at = seg(X + wx * .35 + mx, Z + wz * .35 + mz, c); rd = np.minimum(rd, d)
    U *= .12 + .88 * sm(60, 900 if i != 2 else 700, rd)
    U *= .1 + .9 * sm(F['near'], F['near'] + 420, r)
    lake = np.full(X.shape, 1e9)
    for an, d, ra, rb in F['lakes']:
        px, pz = P(an, d); e = np.radians(an + 90 + 20 * np.sin(an * 3)); u, v = (X - px) * np.cos(e) + (Z - pz) * np.sin(e), -(X - px) * np.sin(e) + (Z - pz) * np.cos(e); q = (np.hypot(u / ra, v / rb) - 1) * (ra + rb) / 2 + noise(N, 760, s + 6, 5) * 210; lake = np.minimum(lake, q)
    width = {0: 13, 1: 15, 2: 190, 3: 15}[i]; water = np.minimum(rd - width * (1 + .5 * noise(N, 900, s + 7, 2)), lake)
    if i == 2: water = np.minimum(water, rd - 190 - 190 * sm(.1, .8, noise(N, 1700, s + 8, 2)) + noise(N, 300, s + 9, 3) * 45)
    water = np.maximum(water, F['near'] - 70 - r)  # never under the floor itself
    return dict(X=X, Z=Z, r=r, U=U, water=water, rd=rd, dx=dx)
def grow(i, side=1536):
    F = FLOOR[i]; s = F['seed']; h = None; t0 = time.time()
    k0 = {0: 1., 1: .8, 2: .9, 3: .8}[i] * .034
    for N, steps in ((256, 160), (512, 60), (1024, 14)):
        p = plan(i, N); fix = (p['water'] < 0).astype(np.uint8); fix[0] = fix[-1] = fix[:, 0] = fix[:, -1] = 1
        if h is None: h = A(np.random.default_rng(s).random((N, N)) * 2)
        else: h = A(nd.zoom(h, N / h.shape[0], order=1) + np.random.default_rng(s + N).normal(size=(N, N)) * .4)
        e = p['X'], p['Z']; b = (np.hypot(*e) > SIZE * .49) | (fix > 0)
        edgeh = 70 * sm(5200, 6100, np.hypot(*e)) * sm(200, 900, p['rd'])
        h = np.where(fix > 0, np.where(p['water'] < 0, 0, edgeh), h)
        soft = np.exp(noise(N, 900, s + 20, 5) * .7) * k0; lo, hi = F['crit']; crit = lo + (hi - lo) * sm(-.7, .8, noise(N, 1100, s + 21, 6)); area = np.zeros((N, N), np.float32); h = A(h)
        creep = np.clip((.02 + .5 * sm(.45, .05, p['U'])) * (N / 512) ** 1.3, 0, .9)
        L.uplift(h, A(p['U'] * 7.2 * F['peak'] / 1000), A(soft), A(crit), np.ascontiguousarray(fix), A(creep), area, N, SIZE / N, steps, 1., .5, s + N)
        print(N, 'max', h.max().round(), 'p99', np.percentile(h, 99).round(), round(time.time() - t0, 1), flush=True)
    return p, h, area, fix
def shade(h, dx, sun=(.5, .45, .35)):
    gz, gx = np.gradient(h, dx); n = np.stack([-gx, np.ones_like(h), -gz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); s = np.array(sun) / np.linalg.norm(sun); return np.clip(n @ s, 0, 1)
def slope(h, dx): gz, gx = np.gradient(h, dx); return np.hypot(gx, gz)
def finish(i, side=1536):
    """from the raw ranges to the finished land: broken rock, gullies, scree, strata, shores"""
    F = FLOOR[i]; s = F['seed']; d = np.load(W + f'raw{i}.npz'); N = side; dx = SIZE / N; p = plan(i, N); h = nd.zoom(d['h'].astype(np.float64), N / d['h'].shape[0], order=3); water = p['water']; t0 = time.time()
    st = nd.gaussian_filter(slope(h, dx), 3); rock = sm(.32, .75, st)
    if i == 1: h = mesa(h, N, s, p); st = nd.gaussian_filter(slope(h, dx), 3); rock = sm(.35, .9, st) * .35
    if i == 2: h = h * (1 - .30 * sm(500, 0, h)) # old ice has scooped the valleys out
    big = noise(N, 620, s + 40, 6, gain=.55, ridge=True); amp = {0: 95, 1: 26, 2: 125, 3: 80}[i]
    h += rock * (big - .33) * amp * (.45 + .55 * sm(0, 500, h)); h += noise(N, 260, s + 41, 5) * (1.6 + 5 * rock) + noise(N, 900, s + 42, 4) * 5 * sm(0, 160, water)
    hard = np.clip(.15 + .5 * noise(N, 500, s + 43, 4) + .25, 0, .85); cut = np.zeros((N, N), np.float32); lay = cut.copy(); h = A(h); pre = h.copy(); soft = sm(0, 40, water)
    L.drops(h, cut, lay, A(hard), N, int(N * N * .55), 46, .06, 5., .28, .25, .025, .006, s + 5, 2)
    L.drops(h, cut, lay, A(hard), N, int(N * N * .35), 30, .02, 4., .3, .25, .03, .006, s + 6, 2)
    tan = {0: 1.35, 1: 2.6, 2: 1.9, 3: 2.6}[i]; L.slide(h, A(np.full((N, N), tan) + noise(N, 300, s + 44, 4) * .4), lay, N, dx, 40, 1.)
    if i == 3: h = A(spires(h, N, s, p))
    if i == 1: h = A(buttes(h, N, s, p))
    # shores: the bed of a lake lies flat on its level, the land comes down to it in a gentle bank
    lift = sm(0, 26, water); h = np.where(water < 0, 0, h * lift + np.minimum(h, water * .11) * (1 - lift)); h = np.where(water < 0, 0, np.maximum(h, np.minimum(water * .05, .6))); h = np.minimum(h, 2400) + F['low']
    area = np.zeros((N, N), np.float32); L.flow(A(h), np.ascontiguousarray(((water < 0) | (np.hypot(p['X'], p['Z']) > SIZE * .495)).astype(np.uint8)), area, N)
    print('finish', i, 'top', h.max().round(), round(time.time() - t0, 1), flush=True); return dict(h=A(h), water=A(water), area=area, cut=cut, lay=lay, r=A(p['r']), rd=A(p['rd']))
def mesa(h, N, s, p):
    """tableland: flat layers of hard rock that break off in walls, with slopes of rubble between them"""
    w = noise(N, 1400, s + 50, 5) * 34 + noise(N, 240, s + 51, 4) * 9; v = h * 1.0 + w; steps = [(0, 0), (38, 14), (74, 40), (84, 104), (120, 122), (170, 142), (182, 218), (225, 238), (292, 262), (306, 352), (352, 374), (430, 402), (446, 470), (520, 492), (900, 560), (3000, 900)]; x, y = zip(*steps); t = np.interp(v, x, y); k = sm(6, 60, v) * sm(p['r'].min(), 700, p['r']); return h * (1 - k) + t * k
def spires(h, N, s, p):
    """the dusk world: thin leaning teeth of rock on the crests, some alone in the plain"""
    r = np.random.default_rng(s + 60); X, Z = p['X'], p['Z']; o = h.copy(); n = 0; dx = SIZE / N; tries = 0
    while n < 170 and tries < 9000:
        tries += 1; a = r.uniform(0, 2 * np.pi); d = 900 + 4700 * r.random() ** .8; x, z = np.cos(a) * d, np.sin(a) * d; i, j = int((z + SIZE / 2) / dx), int((x + SIZE / 2) / dx)
        if not (30 < i < N - 30 and 30 < j < N - 30) or p['water'][i, j] < 40: continue
        q = sm(20, 420, h[i, j]) * .8 + .14
        if r.random() > q: continue
        R = r.uniform(24, 58) * (1 + d / 5000); H = R * r.uniform(3.2, 7.5); lx, lz = r.normal(size=2) * .10; k = int(R * 3.4 / dx) + 3; y0, x0 = max(i - k, 0), max(j - k, 0); S = np.s_[y0:i + k, x0:j + k]; u, v = X[S] - x, Z[S] - z
        def body(cx, cz, R, H, n):
            U, V = u - cx, v - cz; an = np.arctan2(V, U); q = np.hypot(U, V) / (R * (1 + .16 * np.sin(an * 3 + n) + .13 * np.sin(an * 5 + n * 2) + .09 * np.sin(an * 11 + n * 3))); return H * (np.clip(1 - q, 0, 1) ** .62 * .72 + .28 * np.clip(1 - q * 2.1, 0, 1)) * (1 + .05 * np.sin(q * 17 + n)) + R * .75 * np.exp(-q * q * .55) - R * .12
        top = body(0, 0, R, H, n)
        for _ in range(int(r.integers(1, 4))): an = r.uniform(0, 6.28); top = np.maximum(top, body(np.cos(an) * R * r.uniform(.8, 1.4), np.sin(an) * R * r.uniform(.8, 1.4), R * r.uniform(.4, .7), H * r.uniform(.3, .7), n + an))
        o[S] = np.maximum(o[S], np.minimum(h[S], h[i, j] + 20) * .5 + h[i, j] * .5 + top); n += 1
    return o
def buttes(h, N, s, p):
    """tables of red rock left standing in the plain: a skirt of rubble, a wall, a flat top, some worn down to a finger"""
    r = np.random.default_rng(s + 61); X, Z = p['X'], p['Z']; o = h.copy(); n = 0; dx = SIZE / N; tries = 0; rough = noise(N, 170, s + 62, 5)
    while n < 46 and tries < 6000:
        tries += 1; a = r.uniform(0, 2 * np.pi); d = 760 + 3300 * r.random() ** 1.1; x, z = np.cos(a) * d, np.sin(a) * d; i, j = int((z + SIZE / 2) / dx), int((x + SIZE / 2) / dx)
        if p['water'][i, j] < 110 or h[i, j] > 90: continue
        fin = r.random() < .4; R = r.uniform(24, 44) if fin else r.uniform(60, 190); H = r.uniform(80, 170) * (.75 if d < 1000 else 1.1); e = r.uniform(0, 3.14); st = r.uniform(.45, 1); k = int((R + H * 1.6) / dx) + 6; S = np.s_[max(i - k, 0):i + k, max(j - k, 0):j + k]; u, v = X[S] - x, Z[S] - z; U, V = (u * np.cos(e) + v * np.sin(e)) * st, -u * np.sin(e) + v * np.cos(e)
        q = R * (1 + rough[S] * .5) - np.hypot(U, V); sk = np.clip(H * .42 + q * .62, 0, H * .42); wall = sm(0, 13, q) * H * .40; cap = sm(13, 26, q) * H * .18 * (1 + .25 * rough[S]); o[S] = np.maximum(o[S], h[S] * .5 + h[i, j] * .5 + sk + wall + cap - 2); n += 1
    return o
def picture(i, d, name='land'):
    h = d['h']; dx = SIZE / len(h); c = shade(h, dx) * .8 + .12; im = np.stack([c] * 3, -1); st = slope(h, dx); im *= np.where((st < .5)[..., None], (.75, .95, .6), (1, .95, .9)); im[d['water'] < 0] = (.1, .3, .5); Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(W + f'{name}{i}.jpg', quality=90)
if __name__ == '__main__':
    i = int(sys.argv[1])
    if 'finish' not in sys.argv:
        p, h, area, fix = grow(i, 1024); np.savez(W + f'raw{i}.npz', h=h, area=area)
    d = finish(i); np.savez(W + f'land{i}.npz', **d); picture(i, d)
