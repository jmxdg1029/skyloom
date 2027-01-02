"""Shared helpers for building Skyloom's monsters in Blender (run with Blender's Python, or `pip install bpy`).

A model is a set of parts. Each part hangs from a joint that the game turns, so a part is built around its joint (0, 0, 0).
Axes are the game's: x right, y up, z forward, metres.

    m = Model('wolf', joints={'body': (0, 0, 0), 'head': (0, 1.6, .9)})
    p = m.part('body')
    p.organic([tube(...), ball(...)], voxel=.02, paint=fn)   shapes melted into one skin, then smoothed
    p.add(shell(...), kind=METAL, paint=fn)                  armour and cloth with a real thickness
    p.add(lock(...), kind=FUR, paint=...)                    tufts
    m.write('mobs/wolf.json')                                bakes ambient occlusion, makes the far version, packs it all
"""
import base64, json, math
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

CLOTH, FUR, SKIN, METAL, SCALE, GLOW, ICE, BONE = 1, 2, 3, 4, 5, 6, 7, 8
rng = np.random.default_rng(7)


# ---------- small maths ----------
def hexc(h):
    """0xrrggbb -> linear light"""
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, float)
    if t.ndim and np.ndim(a) <= 1 and np.size(a) == 3: t = t[:, None]
    elif t.ndim and np.ndim(a) == 2: t = t[:, None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def _hash(i, j, k, s):
    v = np.sin(i * 127.1 + j * 311.7 + k * 74.7 + s * 19.19) * 43758.5453
    return v - np.floor(v)


def noise(p, f=1., s=0.):
    """smooth noise, 0 to 1. f: waves a metre (a number or one for each axis)"""
    q = np.asarray(p, float) * f
    i = np.floor(q); u = q - i; u = u * u * (3 - 2 * u); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, u[:, 0], 1 - u[:, 0]) * np.where(b, u[:, 1], 1 - u[:, 1]) * np.where(c, u[:, 2], 1 - u[:, 2])
                r = r + w * _hash(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c, s)
    return r


def fbm(p, f=1., s=0., o=3):
    r = 0; a = .5; n = 0
    for k in range(o): r = r + a * noise(p, np.asarray(f) * 2 ** k, s + k * 7.); n += a; a *= .5
    return r / n


def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


def unit(v):
    v = np.asarray(v, float); return v / max(1e-9, np.linalg.norm(v))


def catmull(P, sub):
    P = np.asarray(P, float); n = len(P); out = []
    for i in range(n - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]
        for k in range(sub):
            t = k / sub; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1]); return np.array(out)


# ---------- shapes: every one gives (points, faces) ----------
class Shape:
    def __init__(s, v, f, t=None, uv=None):
        s.v = np.asarray(v, float); s.f = f
        s.t = np.zeros(len(s.v)) if t is None else np.asarray(t, float)          # 0 root .. 1 tip
        s.g = np.zeros(len(s.v), int)                                            # 0 face, 1 rim, 2 back (shell)
        s.uv = np.zeros((len(s.v), 2)) if uv is None else np.asarray(uv, float)
        s.lean = None                                                            # normals to lean towards

    def moved(s, d): s.v = s.v + np.asarray(d, float); return s

    def turned(s, m, at=(0, 0, 0)):
        s.v = (s.v - at) @ np.asarray(m).T + at
        if s.lean is not None: s.lean = s.lean @ np.asarray(m).T
        return s

    def scaled(s, k): s.v = s.v * np.asarray(k, float); return s

    def mirrored(s):
        o = Shape(s.v * [-1, 1, 1], [tuple(reversed(q)) for q in s.f], s.t, s.uv); o.g = s.g.copy()
        if s.lean is not None: o.lean = s.lean * [-1, 1, 1]
        return o


def join(*ss):
    v, f, t, g, uv, n = [], [], [], [], [], 0
    for s in ss:
        v.append(s.v); f += [tuple(i + n for i in q) for q in s.f]; t.append(s.t); g.append(s.g); uv.append(s.uv); n += len(s.v)
    o = Shape(np.concatenate(v), f, np.concatenate(t), np.concatenate(uv)); o.g = np.concatenate(g); return o


def tube(pts, seg=16, sub=4, sup=2., ax=None, closed=True, bulge=None):
    """rings [x, y, z, rx, ry] with a smooth skin over them. rx lies along `ax` (x unless the tube runs along x). sup > 2: squarer. bulge(angle, t) -> factor"""
    P = catmull([list(p) + [p[3]] * (5 - len(p)) if len(p) < 5 else p for p in pts], sub); P[:, 3:] = np.maximum(P[:, 3:], 1e-4); n = len(P)
    v, t, uv = [], [], []
    for i in range(n):
        d = unit(P[min(i + 1, n - 1), :3] - P[max(i - 1, 0), :3]); X = np.array(ax, float) if ax is not None else np.array([1., 0, 0]) if abs(d[0]) < .92 else np.array([0, 0, 1.])
        X = unit(X - d * X.dot(d)); U = np.cross(d, X)
        for j in range(seg):
            a = j / seg * 2 * math.pi; c, s = math.cos(a), math.sin(a); k = (abs(c) ** sup + abs(s) ** sup) ** (-1 / sup); k *= bulge(a, i / (n - 1)) if bulge else 1
            v.append(P[i, :3] + X * c * k * P[i, 3] + U * s * k * P[i, 4]); t.append(i / (n - 1)); uv.append((j / seg, i / (n - 1)))
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)]
    if closed:
        a = len(v); v += [P[0, :3], P[-1, :3]]; t += [0, 1]; uv += [(0, 0), (0, 1)]
        for j in range(seg): f.append((a, (j + 1) % seg, j)); f.append((a + 1, (n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg))
    return Shape(v, f, t, uv)


def ball(x, y, z, rx, ry=None, rz=None, m=None, seg=18, rings=12):
    ry = rx if ry is None else ry; rz = rx if rz is None else rz; v, f = [], []
    for i in range(rings + 1):
        a = i / rings * math.pi
        for j in range(seg): b = j / seg * 2 * math.pi; v.append((math.sin(a) * math.cos(b) * rx, math.cos(a) * ry, math.sin(a) * math.sin(b) * rz))
    for i in range(rings):
        for j in range(seg): f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    s = Shape(v, f, [i / rings for i in range(rings + 1) for _ in range(seg)])
    if m is not None: s.turned(m)
    return s.moved((x, y, z))


def lock(at, to, length, r, sag=.15, flat=.45, seg=5, n=4, up=(0, 1, 0), curl=0., tipr=.02, lean=None):
    """a pointed tuft of fur, a strand or a spike. to: which way it grows. lean: the skin's own direction, so that fur shades as one soft mass"""
    d = unit(to); side = np.cross(d, up); side = unit(side) if np.linalg.norm(side) > 1e-3 else np.array([1., 0, 0]); nrm = np.cross(d, side); v, t = [], []
    for i in range(n + 1):
        k = i / n; w = r * (math.sin(min(1, k * 1.55 + .42) * math.pi / 2) if k < .38 else (1 - (k - .38) / .62) ** .85) + tipr * r * (1 - k)
        c = np.asarray(at, float) + d * length * k - np.array([0, 1, 0]) * sag * length * k * k - nrm * curl * length * k * k + side * curl * .4 * length * k * k
        for j in range(seg): a = j / seg * 2 * math.pi; v.append(c + side * math.cos(a) * w + nrm * math.sin(a) * w * flat); t.append(k)
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n) for j in range(seg)]
    s = Shape(v, f, t)
    if lean is not None: s.lean = np.tile(unit(lean), (len(s.v), 1))
    return s


def shell(fn, nu=16, nv=10, th=.02, wrap=False, bevel=.35, rim=True):
    """a sheet with thickness. fn(u, v) -> point, u and v from 0 to 1. wrap: u runs all the way round"""
    U = nu if wrap else nu + 1; P = np.array([[fn(i / nu, j / nv) for i in range(U)] for j in range(nv + 1)], float)
    du = np.roll(P, -1, 1) - np.roll(P, 1, 1) if wrap else np.gradient(P, axis=1); dv = np.gradient(P, axis=0); N = np.cross(du, dv); N /= np.maximum(1e-9, np.linalg.norm(N, axis=2, keepdims=True))
    O = P + N * th * .5; I = P - N * th * .5; uv = np.array([[(i / nu, j / nv) for i in range(U)] for j in range(nv + 1)]).reshape(-1, 2); n = U * (nv + 1)
    idx = lambda j, i, o=0: o + j * U + (i % U)
    f = [(idx(j, i), idx(j, i + 1), idx(j + 1, i + 1), idx(j + 1, i)) for j in range(nv) for i in range(nu)]; g = [(c + n, b + n, a + n, d + n)[0:0] or (a + n, d + n, c + n, b + n) for a, b, c, d in f]
    edge = [] if wrap else []
    loops = []
    if wrap: loops = [[(0, i) for i in range(U)][::-1], [(nv, i) for i in range(U)]]
    else: loops = [[(0, i) for i in range(U)][::-1] + [(j, 0) for j in range(1, nv + 1)] + [(nv, i) for i in range(1, U)] + [(j, U - 1) for j in range(nv - 1, 0, -1)]]
    v = [O.reshape(-1, 3), I.reshape(-1, 3)]; gg = [np.zeros(n, int), np.full(n, 2)]; uvs = [uv, uv]; faces = f + g; base = 2 * n
    if rim:
        for lp in loops: # the rim: a rounded edge of three rows
            m = len(lp); cen = P.reshape(-1, 3).mean(0); a = np.array([O[q] for q in lp]); b = np.array([I[q] for q in lp]); c = (a + b) / 2; mid = np.array([P[q] for q in lp])
            inn = []
            for q in lp:
                j, i = q; w = np.zeros(3)
                if not wrap and i == 0: w -= du[j, i]
                if not wrap and i == U - 1: w += du[j, i]
                if j == 0: w -= dv[j, i]
                if j == nv: w += dv[j, i]
                inn.append(unit(w))
            c = c + np.array(inn) * th * bevel; v += [a, c, b]; gg.append(np.ones(3 * m, int)); uvs.append(np.tile([uv[q[0] * U + q[1]] for q in lp], (3, 1)))
            for r in (0, 1):
                for k in range(m): x, y = base + r * m + k, base + r * m + (k + 1) % m; faces.append((x, x + m, y + m, y))
            base += 3 * m
    s = Shape(np.concatenate(v), faces, None, np.concatenate(uvs)); s.g = np.concatenate(gg); s.t = s.uv[:, 1].copy(); return s


def ring(at, R, r, m=None, seg=28, sec=8, flat=1., ry=None):
    """a hoop round y"""
    ry = R if ry is None else ry; v, f = [], []
    for i in range(seg):
        a = i / seg * 2 * math.pi
        for j in range(sec): b = j / sec * 2 * math.pi; k = r * math.cos(b); v.append(((R + k) * math.cos(a), r * flat * math.sin(b), (ry + k) * math.sin(a)))
    for i in range(seg):
        for j in range(sec): a, b = i * sec + j, i * sec + (j + 1) % sec; c, d = ((i + 1) % seg) * sec + j, ((i + 1) % seg) * sec + (j + 1) % sec; f.append((a, b, d, c))
    s = Shape(v, f)
    if m is not None: s.turned(m)
    return s.moved(at)


def prism(outline, depth, bevel=.012, at=(0, 0, 0), m=None, edge=None):
    """a flat outline (x, y) given a thickness along z and a bevelled edge. edge: outline narrows to a cutting edge instead"""
    P = np.array(outline, float); n = len(P); c = P.mean(0); a = np.roll(P, 1, 0); b = np.roll(P, -1, 0); d = b - a; nr = np.stack([d[:, 1], -d[:, 0]], 1); nr /= np.maximum(1e-9, np.linalg.norm(nr, axis=1, keepdims=True))
    if np.sum((P - c) * nr) < 0: nr = -nr
    q = P - nr * (bevel if edge is None else edge); h = depth / 2
    rows = [(q, h), (P, h - bevel if edge is None else 0.), (P, -h + bevel if edge is None else -0.), (q, -h)]
    v = np.concatenate([np.column_stack([r, np.full(n, z)]) for r, z in rows]); f = [tuple(range(n)), tuple(range(3 * n, 4 * n))[::-1]]
    for r in range(3):
        for i in range(n): j = (i + 1) % n; f.append((r * n + i, (r + 1) * n + i, (r + 1) * n + j, r * n + j))
    A = .5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    if A < 0: f = [t[::-1] for t in f]
    v2, f2 = [], [] # hard edges: every row of faces gets its own points
    for grp in [f[:1], f[1:2], f[2:2 + n], f[2 + n:2 + 2 * n], f[2 + 2 * n:]]:
        k = {};
        for t in grp: f2.append(tuple(k.setdefault(i, len(v2) + len(k)) for i in t))
        v2 += [v[i] for i in k]
    s = Shape(v2, f2)
    if m is not None: s.turned(m)
    return s.moved(at)


def crystal(at, to, length, r, sides=6, seed=0, taper=.72):
    """a shard of ice with flat faces"""
    g = np.random.default_rng(seed); d = unit(to); X = unit(np.cross(d, [0, 1, 0.13])); U = np.cross(d, X); off = g.random() * 6; at = np.asarray(at, float); rows = []
    for k, w in ((0, .78), (.16, 1.), (taper, .8)): rows.append([at + d * length * (k + (g.random() - .5) * .06 * (k > .5)) + (X * math.cos(off + j / sides * 2 * math.pi) + U * math.sin(off + j / sides * 2 * math.pi)) * r * w * (1 + (g.random() - .5) * .16) for j in range(sides)])
    tip = at + d * length; v, f, t = [], [], []
    for a in range(2):
        for j in range(sides): q = len(v); v += [rows[a][j], rows[a][(j + 1) % sides], rows[a + 1][(j + 1) % sides], rows[a + 1][j]]; t += [a * .5, a * .5, a * .5 + .35, a * .5 + .35]; f.append((q, q + 1, q + 2, q + 3))
    for j in range(sides): q = len(v); v += [rows[2][j], rows[2][(j + 1) % sides], tip]; t += [.8, .8, 1]; f.append((q, q + 1, q + 2))
    return Shape(v, f, t)


# ---------- Blender's part ----------
def to_mesh(v, f, name='m'):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], [tuple(q) for q in f]); me.update(); return me


def evaluated(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); return me


def pull(me):
    n = len(me.vertices); v = np.empty(n * 3); me.vertices.foreach_get('co', v); return v.reshape(-1, 3), [tuple(p.vertices) for p in me.polygons]


def modified(v, f, mods):
    me = to_mesh(v, f); ob = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(ob)
    for kind, o in mods:
        m = ob.modifiers.new(kind, kind)
        for k, val in o.items(): setattr(m, k, val)
    out = evaluated(ob); r = pull(out); bpy.data.objects.remove(ob); bpy.data.meshes.remove(out); bpy.data.meshes.remove(me); return r


def normals(v, f):
    n = np.zeros_like(v)
    for q in f:
        for k in range(1, len(q) - 1):
            a, b, c = v[q[0]], v[q[k]], v[q[k + 1]]; w = np.cross(b - a, c - a); n[q[0]] += w; n[q[k]] += w; n[q[k + 1]] += w
    return n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))


def tris(f):
    return np.array([(q[0], q[k], q[k + 1]) for q in f for k in range(1, len(q) - 1)], int).reshape(-1, 3)


class Part:
    def __init__(s, name, at): s.name = name; s.at = np.asarray(at, float); s.v, s.n, s.c, s.k, s.f, s.ink = [], [], [], [], [], []; s.count = 0

    def put(s, v, f, n, c, kind, ink=1.):
        c = np.broadcast_to(np.asarray(c, float), (len(v), 3)); s.v.append(v); s.n.append(n); s.c.append(np.clip(c, 0, 1)); s.k.append(np.broadcast_to(np.asarray(kind, float), (len(v),))); s.ink.append(np.broadcast_to(np.asarray(ink, float), (len(v),))); t = tris(f); s.f.append(t + s.count); s.count += len(v)

    def add(s, shape, kind=CLOTH, paint=(.5, .5, .5), ink=1., lean=.0):
        """paint: a colour, or fn(points, normals, shape) -> colours"""
        for q in (shape if isinstance(shape, (list, tuple)) else [shape]):
            n = normals(q.v, q.f)
            if q.lean is not None: n = n * (1 - lean) + q.lean * lean; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
            s.put(q.v, q.f, n, paint(q.v, n, q) if callable(paint) else paint, kind, ink)
        return s

    def organic(s, shapes, voxel=.02, kind=SKIN, paint=(.5, .5, .5), soften=6, push=None, keep=None, ink=1.):
        """melts shapes into one skin. push(points, normals) -> how far to move each point outwards"""
        q = join(*shapes); v, f = modified(q.v, q.f, [('REMESH', dict(mode='VOXEL', voxel_size=voxel, adaptivity=0)), ('SMOOTH', dict(factor=.5, iterations=soften))])
        if push: v = v + normals(v, f) * np.asarray(push(v, normals(v, f)))[:, None]
        if keep: v, f = modified(v, f, [('DECIMATE', dict(ratio=keep))])
        n = normals(v, f); o = Shape(v, f); s.put(v, f, n, paint(v, n, o) if callable(paint) else paint, kind(v, n, o) if callable(kind) else kind, ink); return o

    def done(s): return [np.concatenate(a) for a in (s.v, s.n, s.c, s.k, s.ink)] + [np.concatenate(s.f)]


def surface(part_shape):
    """(finder) nearest point and normal on a skin, for planting tufts and plates on it"""
    t = BVHTree.FromPolygons([tuple(p) for p in part_shape.v], [tuple(q) for q in part_shape.f])
    def find(p, d=None):
        if d is not None:
            h = t.ray_cast(Vector(p), Vector(unit(d)))
            if h[0] is not None: return np.array(h[0]), np.array(h[1])
        h = t.find_nearest(Vector(p)); return np.array(h[0]), np.array(h[1])
    return find


def _rays(n=40):
    i = np.arange(n) + .5; z = np.sqrt(1 - i / n); a = math.pi * (1 + 5 ** .5) * i; r = np.sqrt(1 - z * z); return np.stack([np.cos(a) * r, np.sin(a) * r, z], 1)


def decimated(v, f, ratio): return modified(v, [tuple(t) for t in f], [('DECIMATE', dict(ratio=ratio))])


class Model:
    def __init__(s, name, joints, reach=.5): s.name = name; s.parts = {k: Part(k, at) for k, at in joints.items()}; s.reach = reach

    def part(s, k): return s.parts[k]

    def write(s, path, far=.16, rays=40):
        done = {k: p.done() for k, p in s.parts.items() if p.count}; av, af, n = [], [], 0
        for k, d in done.items(): av.append(d[0] + s.parts[k].at); af.append(d[5] + n); n += len(d[0])
        bvh = BVHTree.FromPolygons([tuple(p) for p in np.concatenate(av)], [tuple(map(int, t)) for t in np.concatenate(af)]); R = _rays(rays); out = {}; total = 0
        for k, (v, nr, c, kd, ink, f) in done.items():
            ao = np.empty(len(v)); w = v + s.parts[k].at; e = s.reach * .006
            for i in range(len(v)):
                z = nr[i]; x = unit(np.cross(z, [0, 1, 0] if abs(z[1]) < .9 else [1, 0, 0])); y = np.cross(z, x); o = Vector(w[i] + z * e * 2.5); hit = 0.
                for r in R:
                    h = bvh.ray_cast(o, Vector(x * r[0] + y * r[1] + z * r[2]), s.reach)
                    if h[0] is not None: hit += 1 - (h[3] / s.reach) ** 1.5
                ao[i] = 1 - hit / rays
            g = {'near': pack(v, nr, c, kd, ao, ink, f)}; total += len(f)
            if far:
                fv, ff = decimated(v, f, far); tr = KDTree(len(v)); [tr.insert(p, i) for i, p in enumerate(v)]; tr.balance(); q = np.array([tr.find(p)[1] for p in fv]); g['far'] = pack(fv, nr[q], c[q], kd[q], ao[q], ink[q], tris(ff))
            out[k] = g; print(f'  {s.name}.{k}: {len(v)} points, {len(f)} triangles', flush=True)
        print(f'{s.name}: {total} triangles'); open(path, 'w').write(json.dumps(out, separators=(',', ':')))


def pack(v, n, c, kd, ao, ink, f):
    """12 + 4 + 4 bytes a point: place (3 x int16), kind and ink, direction (3 x int8), shade, colour (3 x uint8, square root of linear light), spare"""
    # points that are the same in every way are stored once
    lo = float(np.abs(v).max()); P = np.round(v / lo * 32767).astype('<i2'); N = np.round(n * 127).astype('i1'); C = np.round(np.sqrt(np.clip(c, 0, 1)) * 255).astype('u1'); A = np.round(np.clip(ao, 0, 1) * 255).astype('u1'); K = (np.round(kd) * 16 + np.round(np.clip(ink, 0, 1) * 15)).astype('u1')
    raw = np.zeros((len(v), 14), 'u1'); raw[:, 0:6] = P.view('u1').reshape(-1, 6); raw[:, 6:9] = N.view('u1').reshape(-1, 3); raw[:, 9] = A; raw[:, 10:13] = C; raw[:, 13] = K
    u, inv = np.unique(raw, axis=0, return_inverse=True); f = inv.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
    # keep neighbours together for the card's cache
    order = np.full(len(u), -1); k = 0
    for i in f.reshape(-1):
        if order[i] < 0: order[i] = k; k += 1
    used = order >= 0; r = np.empty((k, 14), 'u1'); r[order[used]] = u[used]; f = order[f]; assert k < 65536, k
    return {'s': round(lo, 5), 'n': k, 'v': base64.b64encode(r.tobytes()).decode(), 'i': base64.b64encode(f.astype('<u2').tobytes()).decode()}
