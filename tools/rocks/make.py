"""Sculpts all the rock of the game and writes rock-art.js. Needs numpy, scipy and Blender as a module (bpy).
   python3 make.py [wall|stones|cave ...] [--draft]      then    python3 make.py pack
Every rock is a solid block in a 3D grid that is broken along the faces of random cells, big ones first and then smaller ones: each cell is a
piece of rock that sticks out or stands back and has its own tilted face, so edges, ledges and cracks come out sharp like broken stone.
Layers of harder and softer rock, joints and wear follow. The grid becomes a mesh, Blender thins it out to three sizes, and how deep every
corner lies in the shade is measured from the grid itself (how much rock surrounds it)."""
import sys, os, json, base64, time
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = '/root/work/stone/'; os.makedirs(OUT, exist_ok=True)
DRAFT = '--draft' in sys.argv

def noise(p, seed, f=1.0, oct=3):  # smooth value noise from a random block of numbers
    r = np.random.RandomState(seed); s = 0; a = 1; t = 0
    for o in range(oct):
        N = 32; b = r.rand(N, N, N).astype(np.float32) * 2 - 1; q = [np.mod(c * f * 2 ** o + 7.3 * o + 100, N) for c in p]
        s = s + a * map_coordinates(b, q, order=1, mode='grid-wrap'); t += a; a *= .5
    return s / t

class Cells:  # random cells: which one a point is in, and how near the border to the next one is
    def __init__(self, lo, hi, size, seed, jitter=.95, turn=0.):
        r = np.random.RandomState(seed); self.s = np.array(size, float); self.c, self.sn = np.cos(turn), np.sin(turn); X = np.array([[(lo, hi)[i][0], (lo, hi)[j][1]] for i in (0, 1) for j in (0, 1)]); u, v = X[:, 0] * self.c + X[:, 1] * self.sn, -X[:, 0] * self.sn + X[:, 1] * self.c; a = [u.min(), v.min(), lo[2]]; b = [u.max(), v.max(), hi[2]]
        g = [np.arange(np.floor(a[k] / size[k]) - 2, np.ceil(b[k] / size[k]) + 2) for k in range(3)]
        G = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3); G[:, 0] += .5 * (np.mod(G[:, 1], 2)); self.p = G + r.rand(*G.shape) * jitter; self.t = cKDTree(self.p); n = len(G)
        self.h = r.rand(n) * 2 - 1; self.n = r.normal(size=(n, 3)); self.n /= np.linalg.norm(self.n, axis=1)[:, None]; self.k = r.rand(n)
    def at(self, P, two=True):
        q = P.copy(); q[:, 0], q[:, 1] = P[:, 0] * self.c + P[:, 1] * self.sn, -P[:, 0] * self.sn + P[:, 1] * self.c
        q = q / self.s; d, i = self.t.query(q, k=2, workers=4); a = i[:, 0]; b = i[:, 1]; w = self.p[b] - self.p[a]; e = ((q - (self.p[a] + self.p[b]) / 2) * w).sum(1) / np.linalg.norm(w, axis=1); rel = (q - self.p[a]) * self.s
        return a, b, -e * self.s.min(), rel  # e: metres to the border

def broken(P, lo, hi, seed, big=1., layers=True, cracks=1., levels=((3.3, 2.9, 3., .72, .27), (1.5, .8, 1.4, .34, .36), (.62, .42, .6, .13, .34), (.27, .2, .26, .03, .22)), turn=.16):
    """how far the surface moves out (+) or in (-) at each point"""
    out = np.zeros(len(P), np.float32)
    w = np.stack([noise([P[:, 0], P[:, 1], P[:, 2]], seed + 50 + k, .22 / big, 1) for k in range(3)], 1) * .3 * big
    for l, (sx, sy, sz, amp, tilt) in enumerate(levels):
        C = Cells(lo - big, hi + big, (sx * big, sy * big, sz * big), seed * 10 + l, turn=turn * (1 if l < 2 else -1)); a, b, e, rel = C.at(P + w * (1 if l < 2 else .4))
        out += amp * big * C.h[a] + tilt * np.einsum('ij,ij->i', C.n[a], rel) * (1 if l < 3 else .8)
        if l < 3 and cracks:  # a gap between some neighbours
            open_ = ((C.k[a] + C.k[b]) % 1 < [.55, .4, .22][l]); wd = [.09, .055, .035][l] * big; out -= cracks * [.42, .2, .08][l] * big * open_ * np.clip(1 - np.maximum(e, 0) / wd, 0, 1)
    if layers:  # beds of harder and softer rock, a little tilted
        r = np.random.RandomState(seed + 9); t = np.cumsum(r.choice([.28, .45, .7, 1.1], 200) * big); v = r.rand(201) * 2 - 1; y = P[:, 1] + P[:, 0] * .09 + P[:, 2] * .16 + noise([P[:, 0], P[:, 1] * .3, P[:, 2]], seed + 3, .3 / big, 2) * .35 * big - lo[1] + 6 * big
        i = np.searchsorted(t, y); f = np.where(i > 0, y - t[np.maximum(i - 1, 0)], 1); out += .13 * big * v[i] - .1 * big * np.clip(1 - f / (.07 * big), 0, 1) * (v[i] > -.3)
    out += noise([P[:, 0], P[:, 1] * .55, P[:, 2]], seed + 4, 2.1 / big, 3) * .025 * big
    return out

def solidify(F, h, lo):  # surface nets: grid of numbers (inside < 0) to a mesh of quads
    nx, ny, nz = F.shape; S = F < 0; c = [S[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]; s = sum(q.astype(np.int8) for q in c); cell = (s > 0) & (s < 8); I = np.argwhere(cell); idx = -np.ones(cell.shape, np.int64); idx[cell] = np.arange(len(I))
    acc = np.zeros((len(I), 3)); cnt = np.zeros(len(I)); K = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; val = {k: F[I[:, 0] + k[0], I[:, 1] + k[1], I[:, 2] + k[2]] for k in K}
    for a in K:
        for ax in range(3):
            if a[ax]: continue
            b = tuple(1 if q == ax else a[q] for q in range(3)); va, vb = val[a], val[b]; m = (va < 0) != (vb < 0); t = np.where(m, va / np.where(m, va - vb, 1), 0); p = np.array(a, float)[None].repeat(len(I), 0); p[:, ax] += t; acc[m] += p[m]; cnt[m] += 1
    V = (I + acc / cnt[:, None]) * h + lo; Q = []
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; sl = [slice(1, -1)] * 3; sl[ax] = slice(0, -1); A = S[tuple(sl)]; sl2 = [slice(1, -1)] * 3; sl2[ax] = slice(1, None); B = S[tuple(sl2)]; E = np.argwhere(A != B); off = np.array([1, 1, 1]); off[ax] = 0; E += off
        du = np.zeros(3, int); du[u] = 1; dv = np.zeros(3, int); dv[v] = 1; g = lambda e: idx[e[:, 0], e[:, 1], e[:, 2]]; q = np.stack([g(E - du - dv), g(E - dv), g(E), g(E - du)], 1); ins = S[E[:, 0], E[:, 1], E[:, 2]]; q[~ins] = q[~ins][:, ::-1]; Q.append(q)
    return V.astype(np.float32), np.concatenate(Q)

def thin(V, Q, tris):  # Blender takes out corners where the rock is flat and keeps the edges
    import bpy
    me = bpy.data.meshes.new('r'); me.from_pydata([], [], []); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); n = len(Q); k = Q.shape[1]; me.loops.add(n * k); me.loops.foreach_set('vertex_index', Q.ravel().astype(np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * k, k, dtype=np.int32)); me.update(); me.validate()
    o = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(o); have = n * (k - 2)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / have); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); t = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', t); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return v.reshape(-1, 3), t.reshape(-1, 3)

def loose(V, T, keep=1):  # drops crumbs that hang in the air
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(V); e = np.concatenate([T[:, [i, (i + 1) % T.shape[1]]] for i in range(T.shape[1])]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); c = np.bincount(l); ok = c >= c.max() * .02 if keep == 1 else c > keep; k = ok[l]; m = -np.ones(n, int); m[k] = np.arange(k.sum()); return V[k], m[T[k[T[:, 0]]]]

def normals(V, T):
    a = V[T[:, 1]] - V[T[:, 0]]; b = V[T[:, 2]] - V[T[:, 0]]; f = np.cross(a, b); n = np.zeros_like(V); [np.add.at(n, T[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]

class Rock:
    def __init__(s, name, lo, hi, h, base, seed, band=1.6, soft=.75, **kw):  # base(P): distance to the plain shape, inside < 0
        t = time.time(); s.name = name; lo = np.array(lo, float); hi = np.array(hi, float); h = h * (1.6 if DRAFT else 1); g = [np.arange(lo[k], hi[k] + h, h, dtype=np.float32) for k in range(3)]; sh = tuple(len(q) for q in g); F = np.empty(sh, np.float32); s.h, s.lo = h, lo
        for i in range(0, sh[0], 64):
            X = np.stack(np.meshgrid(g[0][i:i + 64], g[1], g[2], indexing='ij'), -1).reshape(-1, 3); b = base(X).astype(np.float32); m = np.abs(b) < band; w = np.clip((band - np.abs(b[m])) / (band * .3), 0, 1); q = X[m].astype(np.float64); d = broken(q, lo, hi, seed, **kw); lim = kw.get('big', 1.) * 1.; b[m] -= d * w; s.post = getattr(s, 'post', None)
            F[i:i + 64] = b.reshape(-1, sh[1], sh[2])
        s.F = gaussian_filter(F, soft); print(name, sh, 'carved', round(time.time() - t, 1), flush=True)
    def cut(s, f):  # f(x, y, z): keeps what is inside < 0
        n = s.F.shape; g = [s.lo[k] + np.arange(n[k]) * s.h for k in range(3)]
        for i in range(n[0]): s.F[i] = np.maximum(s.F[i], f(g[0][i], g[1][:, None], g[2][None]))
        return s
    def shade(s, radii=(.16, .5, 1.5)):
        S = (s.F < 0).astype(np.float32); s.A = [gaussian_filter(S, r / s.h, truncate=2.5, mode='nearest') for r in radii]
    def mesh(s, sizes, keep=1, one=False):
        s.shade(); s.out = []
        for k, n in enumerate(sizes):  # the simple sizes start from a softer grid, without the cracks and holes that can't be thinned out
            if k != 1 or not one: V, Q = loose(*solidify(gaussian_filter(s.F, [0, 1.7, 3.2][k]) if k else s.F, s.h, s.lo), keep)
            v, t = thin(V, Q, n) if one is False or k != 1 else thin(v, t, n); N = normals(v, t); q = ((v + N * s.h * 1.2 - s.lo) / s.h).T; a = [map_coordinates(A, q, order=1, mode='nearest') for A in s.A]
            ao = np.clip(1.25 - 1.7 * np.maximum(a[1] - .28, 0) - 1.15 * np.maximum(a[2] - .36, 0), .12, 1) ; cav = np.clip(.5 + (.46 - a[0]) * 2.2, 0, 1); s.out.append((v, N, t, ao, cav)); print(' ', s.name, len(t), 'triangles', len(v), 'corners', flush=True)
        np.savez_compressed(OUT + s.name + '.npz', **{f'{k}{i}': x for i, o in enumerate(s.out) for k, x in zip(('v', 'n', 't', 'ao', 'cav'), o)}, spots=getattr(s, 'spots', np.zeros((0, 3))), lods=len(s.out)); return s

# ---------------------------------------------------------------- the pieces
LEN, TOP, FOOT = (32 if DRAFT else 96), 16., -1.
def wall():  # one long rock face, x along it, y up, z out towards you. The game bends stretches of it along the foot of a hill
    def base(P):
        x, y, z = P.T; b = noise([x, y * .35, x * 0], 71, .13, 2) * .95; ht = TOP + noise([x, x * 0, z * .6], 72, .35, 2) * .9
        z0 = .18 - .072 * np.maximum(y - 2, 0) + b - .5 * np.clip((y - TOP + 1.4) / 1.4, 0, 1) ** 2; return np.maximum(z - z0, y - ht)
    r = Rock('wall', (0, FOOT, -5.2), (LEN, TOP + 2.2, 2.2), .1, base, 5, band=1.9); r.cut(lambda x, y, z: np.maximum(z - .66 - .14 * np.sin(x * 1.7 + y * 1.1) * np.sin(y * 1.9 - x * .7) - .1 * np.maximum(y - 4, 0), -4.7 - z + 0 * y))
    r.shade(); r.mesh([115000 * LEN // 96, 24000 * LEN // 96, 4600 * LEN // 96], one=True)
    n = normals(*r.out[1][:1], r.out[1][2]); v = r.out[1][0]; m = (n[:, 1] > .86) & (v[:, 1] < TOP + 2) & (v[:, 1] > 1); rs = np.random.RandomState(3); c = v[m][rs.permutation(m.sum())]; keep = []
    for p in c:
        if all(np.linalg.norm(p - q) > .8 for q in keep): keep.append(p)
        if len(keep) >= 420: break
    r.spots = np.array(keep); r.mesh([]) if 0 else None
    d = dict(np.load(OUT + 'wall.npz')); d['spots'] = r.spots; np.savez_compressed(OUT + 'wall.npz', **d); print('spots', len(keep))

def box(P, c, b, R=None, round_=.1):
    q = P - np.array(c); q = q @ R if R is not None else q; d = np.abs(q) - np.array(b) + round_; return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - round_
def turnm(r, a=.5):
    from scipy.spatial.transform import Rotation; return Rotation.from_euler('yxz', [r.rand() * 6.28, (r.rand() - .5) * a, (r.rand() - .5) * a]).as_matrix()
def stones():
    A = ((.95, .85, .95, .2, .28), (.46, .34, .46, .1, .3), (.2, .16, .2, .035, .32)); one = lambda f, seed, name, sizes=(1200, 250, 60), big=1., **k: Rock(name, (-1.35, -1.25, -1.35), (1.35, 1.35, 1.35), .026, f, seed, band=.5, levels=A, big=big, cracks=.35, **k).mesh(list(sizes))
    for i, b in enumerate([(.86, .7, .72), (.95, .5, .8), (.66, .95, .6), (.9, .78, .62), (.8, .62, .9)]):  # broken blocks
        r = np.random.RandomState(20 + i); R = turnm(r, .5); one(lambda P: np.maximum(box(P, (0, 0, 0), b, R, .2), np.linalg.norm(P * [.98, 1.1, 1.02], axis=1) - 1.02), 30 + i, f'boulder{i}')
    for i, b in enumerate([(.98, .62, .84), (.88, .7, .95), (1., .46, .74)]):  # worn by water and weather
        one(lambda P: (np.linalg.norm(P / b, axis=1) - 1) * min(b), 50 + i, f'worn{i}', big=.8, soft=2.6, layers=False)
    for i, t in enumerate([.62, .55]):  # level on top, to stand on
        r = one(lambda P: np.maximum((np.linalg.norm(P * [1, .8, 1], axis=1) - 1.0), P[:, 1] - t - .3), 60 + i, f'step{i}', sizes=(), big=.8, soft=1.4); wob = noise([np.arange(3)], 1) if 0 else 0
        r.cut(lambda x, y, z: y - t - 0 * z); r.mesh([1500, 300, 80])
    for i in range(3):  # heaps of fallen stone: x and z reach about 1, the ground is at 0
        r = np.random.RandomState(80 + i); L = []
        for k in range(26):
            a = r.rand() * 6.28; d = 1.15 * r.rand() ** .6; s = (.34 if k < 5 else .2 if k < 13 else .11) * (.8 + r.rand() * .5); L.append(((np.cos(a) * d * 1.15, s * .55 + (.28 * (1 - d) if k < 9 else 0), np.sin(a) * d * .8), (s * (.8 + r.rand() * .5), s * (.55 + r.rand() * .3), s * (.7 + r.rand() * .4)), turnm(r, 1.)))
        def heap(P):
            o = np.full(len(P), 9.); 
            for c, b, R in L: o = np.minimum(o, box(P, c, b, R, .03))
            return o
        q = Rock(f'heap{i}', (-1.9, -.3, -1.6), (1.9, 1.1, 1.6), .024, heap, 90 + i, band=.2, levels=A[1:], big=.7, cracks=.3, layers=False); q.cut(lambda x, y, z: -.22 - y + 0 * z); q.mesh([2600, 620, 150], keep=60)
def cave():
    # the way in: an arch of rock, x across, y up, z out. The opening is 5.4 wide and 4.6 tall
    def arch(P):
        x, y, z = P.T; w = 5.6 + noise([x, y, x * 0], 12, .4, 2) * .8; t = 7.4 + noise([x, x * 0, z], 13, .5, 2) * .7 - .035 * x * x; return np.maximum(np.maximum(np.abs(x) - w, y - t), np.maximum(z - .62 + .1 * np.maximum(y - 5.2, 0) + .05 * np.maximum(np.abs(x) - 4, 0), -3.6 - z))
    def hole(P):
        x, y, z = P.T; f = np.clip((.6 - z) / 4, 0, 1); hw = 2.75 - .35 * f; hh = 4.55 - .5 * f; q = np.where(y > hh - hw * .8, np.hypot(x, (y - (hh - hw * .8)) / .8) - hw, np.abs(x) - hw); return q
    r = Rock('arch', (-7, -1, -4), (7, 9.4, 1.6), .07, lambda P: np.maximum(arch(P), -hole(P)), 7, band=1.3, levels=((2.2, 1.9, 2.2, .4, .22), (1.05, .7, 1.1, .2, .3), (.45, .36, .45, .1, .34), (.2, .18, .2, .04, .35)))
    r.cut(lambda x, y, z: np.maximum(z - 1.35 + 0 * y, -(np.where(y > 2.3, np.hypot(x, (y - 2.3) / .8) - 2.5, np.abs(x) - 2.5) + 0 * z))); r.mesh([9000, 2000, 420])
    for i, (h, w, e) in enumerate([(1., .30, 1.5), (1., .22, 2.2), (1., .42, 1.2)]):  # stone teeth, hanging from y = 0 down to -1; upside down they stand on the floor
        r = np.random.RandomState(100 + i); S = [((r.rand() - .5) * w * 1.5, (r.rand() - .5) * w * 1.5, .3 + r.rand() * .5, w * (.3 + r.rand() * .35)) for _ in range(5)] + [(0, 0, h, w)]
        def tooth(P):
            x, y, z = P.T; o = np.full(len(P), 9.); wob = noise([x, y, z], 110 + i, 1.4, 2) * .05
            for a, b, H, R in S: t = np.clip(-y / H, 0, 1.2); rr = R * (np.clip(1 - t, 0, 1) ** e * .82 + .18 * np.clip(1 - t, 0, 1) ** .4) * (1 + .13 * np.sin(-y * 38 / (1 + H) + a * 30)); o = np.minimum(o, np.maximum(np.hypot(x - a + wob, z - b + wob) - rr, -y - H))
            return np.maximum(o * .8, y - .12)
        Rock(f'tooth{i}', (-.75, -1.05, -.75), (.75, .2, .75), .0125, tooth, 120 + i, band=.12, levels=((.3, .5, .3, .03, .12), (.12, .1, .12, .012, .16)), big=.6, cracks=.2, layers=False, soft=1.).mesh([1100, 260, 60])
    for i in range(2):  # pillars, from y = 0 to 1, about .2 thick in the middle
        def pillar(P):
            x, y, z = P.T; t = np.abs(y - .5) * 2; R = .13 + .16 * t ** 2.6 + .02 * np.sin(y * 60 + i); a = np.arctan2(z, x); return (np.hypot(x + .03 * np.sin(y * 7 + i), z + .03 * np.cos(y * 6)) - R * (1 + .12 * np.sin(a * 5 + y * 4 + i) + .07 * np.sin(a * 11 - y * 3))) * .85
        r = Rock(f'pillar{i}', (-.45, -.05, -.45), (.45, 1.05, .45), .0115, pillar, 140 + i, band=.12, levels=((.3, .3, .3, .035, .16), (.12, .1, .12, .015, .2)), big=.7, cracks=.4, layers=False, soft=.9); r.mesh([2600, 600, 140])

def pack():
    b64 = lambda a: base64.b64encode(a.tobytes()).decode(); art = {}; tot = 0
    for f in sorted(os.listdir(OUT)):
        if not f.endswith('.npz'): continue
        z = np.load(OUT + f); L = []
        for i in range(int(z['lods'])):
            v, n, t, ao, cav = [z[f'{k}{i}'] for k in ('v', 'n', 't', 'ao', 'cav')]
            # corners close together are stored close together
            _, first = np.unique(t.ravel(), return_index=True); order = t.ravel()[np.sort(first)]; m = np.empty(len(v), int); m[order] = np.arange(len(order)); v, n, ao, cav, t = v[order], n[order], ao[order], cav[order], m[t]; lo, hi = v.min(0), v.max(0); s = np.maximum(hi - lo, 1e-6)
            P = np.round((v - lo) / s * 65535).astype('<u2'); B = np.concatenate([np.round(n * 127).astype(np.int8).view(np.uint8), np.round(ao * 255).astype(np.uint8)[:, None], np.round(cav * 255).astype(np.uint8)[:, None]], 1); big = len(v) > 65535; assert not big, f; L.append({'n': len(v), 'lo': [round(float(q), 4) for q in lo], 's': [round(float(q), 4) for q in s], 'p': b64(P), 'b': b64(B), 't': b64(t.astype('<u2'))})
        art[f[:-4]] = {'l': L}
        if len(z['spots']): art[f[:-4]]['spots'] = [round(float(q), 2) for q in z['spots'].ravel()]
    s = "// Rock, sculpted by tools/rocks/make.py. Do not edit by hand.\nwindow.ROCK_ART = " + json.dumps(art, separators=(',', ':')) + ';\n'; open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../rock-art.js'), 'w').write(s); print('rock-art.js', round(len(s) / 1e6, 2), 'MB')
if __name__ == '__main__':
    for a in sys.argv[1:]:
        if not a.startswith('--'): globals()[a]()
