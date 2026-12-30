"""Small workshop for the surfaces: little scenes of real shapes (stones, leaves, blades, boards) seen from straight above, plus noise. All sheets join up at their edges.
Everything is in metres, colours are linear light. See surfaces.py for the recipes."""
import os, ctypes as C, subprocess, sys
import numpy as np
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); SO = '/root/work/surfaces/bake.so'
if not os.path.exists(SO) or os.path.getmtime(SO) < os.path.getmtime(HERE + '/bake.c'):
    subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', HERE + '/bake.c', '-o', SO, '-lm'])
Lb = C.CDLL(SO); F32, I32 = np.float32, np.int32
def P(a): return a.ctypes.data_as(C.POINTER(C.c_float if a.dtype == F32 else C.c_int32))
def f32(a): return np.ascontiguousarray(a, F32)
N = 2048
yy, xx = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N, indexing='ij'); xx = f32(xx); yy = f32(yy)  # 0..1 over the sheet
def cl(a, lo=0., hi=1.): return np.clip(a, lo, hi)
def ss(a, b, x): t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t)
def mix(a, b, t):
    t = np.asarray(t); a = np.asarray(a); b = np.asarray(b)
    if t.ndim == 2 and (a.ndim in (1, 3) or b.ndim in (1, 3)): t = t[..., None]
    return a + (b - a) * t
def hexc(h): c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F32)
def srgb(l): l = cl(l); return np.where(l <= .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055)
def fbm(fx, fy=None, oct=5, gain=.5, seed=1, mode=0, wx=0, wy=0):  # fx, fy: whole number of waves over the sheet. wx, wy: push, in parts of the sheet
    fy = fy or fx; x = f32((xx + wx) * fx); y = f32((yy + wy) * fy); o = np.empty_like(x); Lb.fbm(x.size, P(x), P(y), fx, fy, oct, C.c_float(gain), seed, mode, P(o)); return o
def fat(x, y, fx, fy, oct=4, gain=.5, seed=1, mode=0):  # noise at any places, x and y in parts of the sheet
    x = f32(x * fx); y = f32(y * fy); o = np.empty_like(x); Lb.fbm(x.size, P(x), P(y), fx, fy, oct, C.c_float(gain), seed, mode, P(o)); return o
def cells(fx, fy=None, jit=.9, seed=1, wx=0, wy=0):
    fy = fy or fx; x = f32((xx + wx) * fx); y = f32((yy + wy) * fy); o = [np.empty_like(x) for _ in range(3)] + [np.empty(x.shape, I32)] + [np.empty_like(x) for _ in range(2)]; Lb.cells(x.size, P(x), P(y), fx, fy, C.c_float(jit), seed, *[P(a) for a in o]); return o  # F1 F2 border id mx my
def rnd(ids, k=0): v = (ids.astype(np.uint32) * np.uint32(2654435761) + np.uint32(k * 7919 + 13)); v ^= v >> 15; v = v * np.uint32(0x2C1B3C6D); v ^= v >> 13; return (v & 0xffffff).astype(F32) / 16777216.
def blur(a, s): return nd.gaussian_filter(a, s if a.ndim == 2 else (s, s, 0), mode='wrap', truncate=3)
def ico(k):
    t = (1 + 5 ** .5) / 2; v = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)], float); v /= np.linalg.norm(v[0])
    q = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = list(map(tuple, v))
    for _ in range(k):
        m = {}; w = []
        def mid(a, b):
            e = (min(a, b), max(a, b))
            if e not in m: p = np.add(v[a], v[b]); v.append(tuple(p / np.linalg.norm(p))); m[e] = len(v) - 1
            return m[e]
        for a, b, c in q: d, e, f = mid(a, b), mid(b, c), mid(c, a); w += [(a, d, f), (b, e, d), (c, f, e), (d, e, f)]
        q = w
    return np.array(v, F32), np.array(q, I32)
ICO = {k: ico(k) for k in (1, 2, 3, 4)}
def stone(rng, k=3, cuts=7, soft=.12, lump=.18, flat=.6):  # a pebble or a broken stone: a ball with planes cut off
    v, q = ICO[k]; v = v.copy(); n = rng.normal(size=(6, 3)); n /= np.linalg.norm(n, axis=1)[:, None]; ph = rng.uniform(0, 6.28, 6); fr = rng.uniform(1.2, 3.4, 6)
    v = v * (1 + lump * (np.sin(v @ n.T * fr + ph) @ rng.uniform(.1, .4, 6))[:, None])
    for _ in range(cuts):
        c = rng.normal(size=3); c /= np.linalg.norm(c); d = rng.uniform(.45, .82); o = v @ c - d; v = v - np.where(o > 0, o * (1 - soft), 0)[:, None] * c
    return (v * np.array([1, rng.uniform(.6, .95), flat])).astype(F32), q
def leafmesh(rng, kind='oak', nu=5, nv=18):  # along v from the stalk to the tip, u across. Lies flat, curled. Length 1
    v = np.linspace(0, 1, nv); u = np.linspace(-1, 1, nu); b = np.sin(np.pi * np.clip(v, 0, 1) ** .8)
    w = {'oak': .27 * b ** .7 * (1 + .34 * np.sin(v * 27 + 1)) + .02, 'beech': .27 * b ** .85, 'birch': .33 * np.clip(v * 3.2, 0, 1) ** .7 * (1 - v) ** .8 * 1.25, 'willow': .1 * b ** .8, 'maple': np.interp(v, [0, .05, .1, .16, .22, .3, .36, .42, .5, .56, .62, .7, .76, .82, .9, 1], [.012, .012, .1, .3, .17, .46, .4, .5, .16, .3, .24, .34, .1, .16, .07, 0]), 'needle': .012 * np.ones(nv)}[kind].copy(); w[-1] = 0; w[0] = max(w[0], .012) if kind != 'needle' else w[0]
    U, V = np.meshgrid(u, v); W = w[:, None] * U; cu = rng.uniform(-.35, .6); cv = rng.uniform(-.3, .55); tw = rng.uniform(-.5, .5); a = np.abs(U)
    z = cu * W * W / .3 + cv * (V - .5) ** 2 - cv * .1 + tw * W * (V - .5) + .025 * a * (w[:, None] > .05) + rng.uniform(.0, .03) * np.sin(V * rng.uniform(6, 14) + 3 * np.sign(U) + rng.uniform(0, 6)) * a; bend = rng.uniform(-.25, .25) * (V - .3) ** 2
    p = np.stack([W + bend, V - .5, z], -1).reshape(-1, 3).astype(F32); uv = np.stack([U, V], -1).reshape(-1, 2).astype(F32); g = np.arange(nu * nv).reshape(nv, nu); q = np.concatenate([np.stack([g[:-1, :-1], g[1:, :-1], g[:-1, 1:]], -1).reshape(-1, 3), np.stack([g[:-1, 1:], g[1:, :-1], g[1:, 1:]], -1).reshape(-1, 3)]); return p, uv, q
class Scene:
    def __init__(s, M, seed=1):
        s.M = M; s.px = M / N; s.rng = np.random.default_rng(seed); s.z = np.zeros((N, N), F32); s.u = np.zeros((N, N), F32); s.v = np.zeros((N, N), F32); s.id = np.zeros((N, N), I32); s.n = 1; s.kinds = [(0, 1, 'ground')]
    def tris(s, xyz, uv, ids): q = f32(xyz).copy(); q[..., :2] /= s.px; uv = f32(uv); ids = np.ascontiguousarray(ids, I32); Lb.raster(N, len(q), P(q), P(uv), P(ids), P(s.z), P(s.u), P(s.v), P(s.id))
    def at(s, x, y, r=0, how='mean'):  # height of what is there already
        i = (np.floor(x / s.px).astype(int)) % N; j = (np.floor(y / s.px).astype(int)) % N
        if r: g = nd.maximum_filter(s.z[::8, ::8], max(1, int(r / s.px / 8)), mode='wrap') if how == 'max' else blur(s.z[::4, ::4], max(.5, r / s.px / 4)); k = 8 if how == 'max' else 4; return g[j // k, i // k]
        return s.z[j, i]
    def put(s, kind, templates, n, size, where=None, lift=.0, tilt=.25, sink=0., grade=None, rest=None, yaw=None, keep=None, lie=.8):
        """n copies of the templates [(verts, uv, faces)], scaled by size (n,), resting on what is there. lift: height above, sink: part of the size under it, tilt: how far they lean at random"""
        r = s.rng; size = np.broadcast_to(size, n).astype(F32); xy = r.uniform(0, s.M, (n, 2)) if where is None else np.asarray(where)
        if keep is not None: ok = r.random(n) < keep[(xy[:, 1] / s.px).astype(int) % N, (xy[:, 0] / s.px).astype(int) % N]; xy = xy[ok]; size = size[ok]; yaw = yaw[ok] if yaw is not None else None; n = len(xy)
        if not n: return
        base = s.at(xy[:, 0], xy[:, 1], rest if rest is not None else float(np.median(size)) * .4) + lift - sink * size; g = blur(s.z[::4, ::4], max(1, float(np.median(size)) * .35 / s.px / 4)); gx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) / (8 * s.px); gy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) / (8 * s.px); i = (xy[:, 0] / s.px / 4).astype(int) % (N // 4); j = (xy[:, 1] / s.px / 4).astype(int) % (N // 4); gx = np.clip(gx[j, i], -1, 1) * lie + r.normal(0, tilt, n); gy = np.clip(gy[j, i], -1, 1) * lie + r.normal(0, tilt, n)
        yaw = r.uniform(0, 2 * np.pi, n) if yaw is None else yaw; c, sn = np.cos(yaw), np.sin(yaw); which = r.integers(0, len(templates), n); ids = np.arange(s.n, s.n + n); s.kinds.append((s.n, s.n + n, kind)); s.n += n
        for t, (v, uv, q) in enumerate(templates):
            k = np.nonzero(which == t)[0]
            for a in range(0, len(k), 4000):
                m = k[a:a + 4000]; w = v[None] * size[m, None, None]; X = w[..., 0] * c[m, None] - w[..., 1] * sn[m, None]; Y = w[..., 0] * sn[m, None] + w[..., 1] * c[m, None]; Z = w[..., 2] + X * gx[m, None] + Y * gy[m, None] + base[m, None]
                p = np.stack([X + xy[m, 0, None], Y + xy[m, 1, None], Z], -1)[:, q].reshape(-1, 3, 3); t2 = np.broadcast_to(uv[None][:, q], (len(m),) + q.shape + (2,)).reshape(-1, 3, 2); s.tris(p, t2, np.repeat(ids[m], len(q)))
    def stones(s, kind, n, lo, hi, power=2.2, sink=.25, flat=.55, cuts=6, lump=.18, soft=.12, k=2, **o):
        u = s.rng.random(n); e = 1 - power; size = (lo ** e + u * (hi ** e - lo ** e)) ** (1 / e); T = []
        for _ in range(14): v, q = stone(s.rng, k, cuts, soft, lump, flat); T.append((v, v[:, :2], q))
        s.put(kind, T, n, size, sink=sink, tilt=o.pop('tilt', .12), **o)
    def leaves(s, kind, sort, n, lo, hi, count=12, **o): s.put(kind, [leafmesh(s.rng, sort) for _ in range(count)], n, s.rng.uniform(lo, hi, n), **o)
    def tubes(s, kind, n, lo, hi, thick, bend=.3, seg=9, lift=0., keep=None, ends=.35, wander=.0):  # twigs, roots, stalks lying about
        r = s.rng; L = r.uniform(lo, hi, n); xy = r.uniform(0, s.M, (n, 2)); a = r.uniform(0, 6.283, n); th = r.uniform(*thick, n) if isinstance(thick, tuple) else np.full(n, thick); t = np.linspace(0, 1, seg); cur = r.normal(0, bend, n)[:, None] * (t - .5) + np.cumsum(r.normal(0, wander, (n, seg)), 1); ang = a[:, None] + cur; st = L[:, None] / (seg - 1); px = np.cumsum(np.cos(ang) * st, 1) + xy[:, 0, None]; py = np.cumsum(np.sin(ang) * st, 1) + xy[:, 1, None]
        if keep is not None: ok = r.random(n) < keep[(xy[:, 1] / s.px).astype(int) % N, (xy[:, 0] / s.px).astype(int) % N]; px, py, ang, th, L = px[ok], py[ok], ang[ok], th[ok], L[ok]; n = len(px)
        z = s.at(px.ravel(), py.ravel(), .012).reshape(n, seg); line = z.min(1)[:, None] * .25 + z * .75; z = nd.gaussian_filter1d(np.maximum(line, z - th[:, None]), 1, axis=1) + lift + th[:, None] * .5; w = th[:, None] * (1 - (1 - ends) * t); ids = np.arange(s.n, s.n + n); s.kinds.append((s.n, s.n + n, kind)); s.n += n; R = 7; V = []; UV = []
        for i in range(R): b = np.pi * i / (R - 1); V.append(np.stack([px - np.sin(ang) * np.cos(b) * w, py + np.cos(ang) * np.cos(b) * w, z + np.sin(b) * w], -1)); UV.append(np.stack([np.full((n, seg), i / (R - 1) * 2 - 1), np.broadcast_to(t, (n, seg)) * L[:, None] * 10], -1))
        V = np.stack(V, 1); UV = np.stack(UV, 1); q = lambda A: np.concatenate([np.stack([A[:, :-1, :-1], A[:, 1:, :-1], A[:, :-1, 1:]], 3).reshape(-1, 3, A.shape[-1]), np.stack([A[:, :-1, 1:], A[:, 1:, :-1], A[:, 1:, 1:]], 3).reshape(-1, 3, A.shape[-1])]); I = np.broadcast_to(ids[:, None, None, None], (n, R, seg, 1)); s.tris(q(V), q(UV), q(I)[:, 0, 0])
    def blades(s, kind, n, lo, hi, wide, stand=(.2, 1.1), seg=6, where=None, dirs=None, keep=None, fold=.35, droop=1.2, lift=0.):  # grass, moss, needles: each grows from the ground and bends over
        r = s.rng; L = r.uniform(lo, hi, n); xy = r.uniform(0, s.M, (n, 2)) if where is None else where
        if keep is not None: ok = r.random(n) < keep[(xy[:, 1] / s.px).astype(int) % N, (xy[:, 0] / s.px).astype(int) % N]; xy = xy[ok]; L = L[ok]; dirs = dirs[ok] if dirs is not None else None; n = len(xy)
        a = r.uniform(0, 6.283, n) if dirs is None else dirs; w = r.uniform(*wide, n); up = r.uniform(*stand, n); t = np.linspace(0, 1, seg); an = up[:, None] - droop * r.uniform(.3, 1.2, n)[:, None] * t ** 1.4; st = L[:, None] / (seg - 1); d = np.cumsum(np.cos(an) * st, 1) - np.cos(an[:, :1]) * st; z = np.cumsum(np.sin(an) * st, 1) + s.at(xy[:, 0], xy[:, 1])[:, None] + lift; z = np.maximum(z, s.at(xy[:, 0], xy[:, 1], .01)[:, None] + .0012 * r.random(n)[:, None]); side = r.normal(0, .25, n)[:, None] * t ** 2; ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]; cx = xy[:, 0, None] + ca * d - sa * side * L[:, None]; cy = xy[:, 1, None] + sa * d + ca * side * L[:, None]; ww = w[:, None] * (np.clip(1 - t, 0, 1) ** .6 * np.clip(.55 + t * 2, 0, 1)); roll = r.uniform(-.8, .8, n)[:, None]
        ids = np.arange(s.n, s.n + n); s.kinds.append((s.n, s.n + n, kind)); s.n += n; V = np.stack([np.stack([cx - sa * ww * o, cy + ca * ww * o, z + ww * (np.abs(o) * fold + o * roll)], -1) for o in (-1, 0, 1)], 1); UV = np.stack([np.stack([np.full((n, seg), o, float), np.broadcast_to(t, (n, seg))], -1) for o in (-1, 0, 1)], 1)
        q = lambda A: np.concatenate([np.stack([A[:, :-1, :-1], A[:, 1:, :-1], A[:, :-1, 1:]], 3).reshape(-1, 3, A.shape[-1]), np.stack([A[:, :-1, 1:], A[:, 1:, :-1], A[:, 1:, 1:]], 3).reshape(-1, 3, A.shape[-1])]); I = np.broadcast_to(ids[:, None, None, None], (n, 3, seg, 1)); s.tris(q(V), q(UV), q(I)[:, 0, 0])
    def mask(s, *kinds): m = np.zeros(s.n + 1, bool); [m.__setitem__(slice(a, b), True) for a, b, k in s.kinds if k in kinds]; return m[s.id]
def pal(colours, t):  # picks from a row of colours, t 0..1
    c = np.array([hexc(x) if isinstance(x, int) else x for x in colours], F32); t = cl(t) * (len(c) - 1); i = np.minimum(t.astype(int), len(c) - 2); return c[i] + (c[i + 1] - c[i]) * (t - i)[..., None]
def relief(z, M, lim=2.2, fine=0.):  # bend of the surface from a height in metres
    if fine: z = blur(z, fine)
    d = M / N; gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * d); gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * d); l = np.sqrt(gx * gx + gy * gy); k = np.where(l > lim * .5, (lim * .5 + (lim * .5) * np.tanh((l - lim * .5) / (lim * .5))) / np.maximum(l, 1e-6), 1); gx *= k; gy *= k; l = np.sqrt(gx * gx + gy * gy + 1); return -gx / l, gy / l
def half(a): return a.reshape(N // 2, 2, N // 2, 2, *a.shape[2:]).mean((1, 3))
def shade(z, M, reach=.12, k=1.): h = f32(half(z) / (M / (N // 2)) * k); o = np.empty_like(h); Lb.sky(N // 2, P(h), max(4, int(reach / M * N / 2)), P(o)); return o  # at half size
def big(a): return np.repeat(np.repeat(a, 2, 0), 2, 1)
def save(name, col, z, rough, M, ao=None, deep=1., cavity=.35, lim=2.2, fine=.6, reach=.1, even=.55):
    """col linear, z metres. deep: stronger or weaker relief than real. even: how much the big light and dark patches are taken out, they would show the repeat"""
    a = shade(z, M, reach) if ao is None else ao; nx, ny = relief(z * deep, M, lim, fine); c = half(np.broadcast_to(col, (N, N, 3)).astype(F32)); lu = c.mean(-1); lw = blur(lu, 90); c = c * ((lu.mean() / np.maximum(lw, 1e-4)) ** even)[..., None]; c = c * (1 - cavity + cavity * np.sqrt(a))[..., None]; h = half(z); lo, hi = np.percentile(h, [.3, 99.7]); h = cl((h - lo) / max(hi - lo, 1e-6)); r = half(np.broadcast_to(rough, (N, N)))
    np.savez_compressed(f'/root/work/surfaces/{name}.npz', col=srgb(c).astype(np.float16), h=h.astype(np.float16), rough=cl(r).astype(np.float16), ao=a.astype(np.float16), nx=half(nx).astype(np.float16), ny=half(ny).astype(np.float16), size=M, span=hi - lo); print(name, 'mean', np.round(c.reshape(-1, 3).mean(0), 3), 'span %.3f' % (hi - lo), 'ao %.2f' % a.mean(), 'nz', round(float(np.sqrt(np.maximum(0, 1 - half(nx) ** 2 - half(ny) ** 2)).mean()), 2), flush=True)
