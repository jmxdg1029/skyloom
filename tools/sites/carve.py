"""Carves the statues for site-art.js.   nice python3 carve.py <site-art.js, or - for pictures only> [picture dir]
A statue is a soft union of rounded limbs and folds on a grid (signed distance), weathered with noise and cracks, turned into a mesh, then thinned in Blender to a fine and a plain version.
Stored: corners as Int16, normals Int8, the side its picture is laid on, triangles. Front is +z, foot at y 0."""
import sys, os, json, base64, math
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
import bpy
OUT = sys.argv[1]; rng = np.random.default_rng(7)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
class Clay:
    def __init__(s, lo, hi, step): s.lo = np.array(lo, float); s.step = step; n = [int((h - l) / step) + 1 for l, h in zip(lo, hi)]; s.X, s.Y, s.Z = np.meshgrid(*[np.arange(k) * step + l for k, l in zip(n, lo)], indexing='ij'); s.X, s.Y, s.Z = [a.astype(np.float32) for a in (s.X, s.Y, s.Z)]; s.d = np.full(s.X.shape, 9., np.float32)
    def limb(s, a, b, ra, rb): a, b = np.array(a, float), np.array(b, float); u = b - a; t = np.clip(((s.X - a[0]) * u[0] + (s.Y - a[1]) * u[1] + (s.Z - a[2]) * u[2]) / max(u @ u, 1e-9), 0, 1); return np.sqrt((s.X - a[0] - t * u[0]) ** 2 + (s.Y - a[1] - t * u[1]) ** 2 + (s.Z - a[2] - t * u[2]) ** 2) - (ra + (rb - ra) * t)
    def egg(s, c, r, turn=(0, 0)):
        x, y, z = s.X - c[0], s.Y - c[1], s.Z - c[2]; ca, sa = math.cos(turn[0]), math.sin(turn[0]); y, z = y * ca - z * sa, y * sa + z * ca; ca, sa = math.cos(turn[1]), math.sin(turn[1]); x, y = x * ca - y * sa, x * sa + y * ca
        q = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); return (q - 1) * min(r)
    def block(s, c, h, k=.05): q = [np.abs(a - o) - b + k for a, o, b in zip((s.X, s.Y, s.Z), c, h)]; return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - k
    def add(s, d, k=.05): s.d = smin(s.d, d, k)
    def cut(s, d, k=.03): s.d = smax(s.d, -d, k)
    def noise(s, size, seed): r = np.random.default_rng(seed); n = [max(4, int(k * s.step / size) + 4) for k in s.d.shape]; g = r.normal(size=n).astype(np.float32); z = zoom(g, [k / (m - 3) for k, m in zip(s.d.shape, n)], order=3)[tuple(slice(0, k) for k in s.d.shape)]; p = [(0, max(0, a - b)) for a, b in zip(s.d.shape, z.shape)]; return np.pad(z, p, mode='edge')
    def mesh(s):  # surface nets: one corner in every cell the surface passes through
        d = s.d; inn = d < 0; c = np.zeros([k - 1 for k in d.shape], np.int8); cut = np.zeros(c.shape + (3,), np.float32); cnt = np.zeros(c.shape, np.float32)
        for ax in range(3):
            o = [i for i in range(3) if i != ax]
            for a in (0, 1):
                for b in (0, 1):
                    s0 = [slice(0, k - 1) for k in d.shape]; s0[o[0]] = slice(a, d.shape[o[0]] - 1 + a); s0[o[1]] = slice(b, d.shape[o[1]] - 1 + b); s1 = list(s0); s1[ax] = slice(1, d.shape[ax]); p, q = d[tuple(s0)], d[tuple(s1)]; x = (p < 0) != (q < 0); t = np.where(x, p / np.where(x, p - q, 1), 0); cnt += x; v = np.zeros(cut.shape, np.float32); v[..., ax] = t; v[..., o[0]] = a; v[..., o[1]] = b; cut += v * x[..., None]
        on = cnt > 0; idx = -np.ones(c.shape, int); idx[on] = np.arange(on.sum()); g = np.argwhere(on); V = (g + cut[on] / cnt[on][:, None]) * s.step + s.lo; F = []
        for ax in range(3):
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[ax] = slice(0, -1); s1[ax] = slice(1, None); x = inn[tuple(s0)] != inn[tuple(s1)]; e = np.argwhere(x); e = e[(e[:, o1] > 0) & (e[:, o2] > 0) & (e[:, o1] < d.shape[o1] - 1) & (e[:, o2] < d.shape[o2] - 1)]; u = np.eye(3, dtype=int); I = lambda q: idx[tuple(q.T)]; A, B, C, D = I(e - u[o1] - u[o2]), I(e - u[o2]), I(e), I(e - u[o1]); flip = inn[tuple(e.T)]; F += [np.where(flip[:, None], np.stack([A, B, C, D], 1), np.stack([D, C, B, A], 1))]
        return V, np.concatenate(F)
def weather(c, big=.05, fine=.015, cracks=0, seed=1):
    c.d += (c.noise(.55, seed) * big + c.noise(.16, seed + 1) * fine) * 1.
    if cracks: n = c.noise(1.7, seed + 5); m = c.noise(1.1, seed + 6); c.d += np.maximum(0, .035 - np.abs(n) * .16) * cracks * (m > -.2)
def finish(c, big, fine, cracks, seed):  # weathering, then only the largest piece is kept, so that nothing floats
    from scipy.ndimage import label
    weather(c, big, fine, cracks, seed); l, n = label(c.d < 0)
    if n > 1: k = np.bincount(l.ravel()); k[0] = 0; c.d = np.where((l > 0) & (l != k.argmax()), .02, c.d)
    if len(sys.argv) > 2: look(c, os.path.join(sys.argv[2], 'carve-%d.png' % seed))
    return c
def look(c, f):  # a quick picture from the front and from the side
    from PIL import Image; out = []
    for d in (c.d, np.swapaxes(c.d, 0, 2)[::-1, :, :]):
        ins = d < 0; hit = ins.any(2); k = d.shape[2] - 1 - ins[:, :, ::-1].argmax(2); g = np.stack(np.gradient(gaussian_filter(d, .7)), -1); I, J = np.indices(hit.shape); n = g[I, J, k]; n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9; sh = np.clip(n @ np.array((-.5, .6, .62)), 0, 1) * .8 + .15 + .1 * n[..., 1]; out.append(np.where(hit, np.clip(sh, 0, 1), .3).T[::-1])
    h = max(a.shape[0] for a in out); im = np.concatenate([np.pad(a, ((h - a.shape[0], 0), (0, 4))) for a in out], 1); im = Image.fromarray((im * 255).astype('u1')); im.resize((im.width * 4, im.height * 4), 3).save(f)
def bones(P, rad): return list(zip(P[:-1], P[1:], rad[:-1], rad[1:]))

def hand():  # a stone hand taller than a house, open to the sky, rising out of the ground: wrist, palm, bent fingers with joints and nails, a broken bracelet
    c = Clay((-2.9, -1, -2.0), (3.3, 7.6, 2.6), .05); c.add(c.limb((0, -1.6, -.1), (.02, 1.5, -.02), .98, .8) , .1)
    palm = c.block((0, 2.95, -.02), (1.22, 1.35, .5), .42); c.add(palm, .5); c.add(c.egg((.78, 2.45, .28), (.62, 1.05, .46), (.15, -.35)), .22); c.add(c.egg((-.85, 2.5, .22), (.42, 1.0, .4)), .22); c.add(c.egg((-.02, 4.0, .16), (1.2, .3, .42)), .2); c.cut(c.egg((-.02, 3.05, .88), (.62, .8, .42)), .3)
    F = [[(-1.0, 3.95, 0), (-1.27, 4.95, -.04), (-1.36, 5.55, .22), (-1.36, 5.9, .62)], [(-.36, 4.15, 0), (-.47, 5.45, -.08), (-.5, 6.25, .12), (-.5, 6.75, .5)], [(.3, 4.15, 0), (.38, 5.3, .06), (.4, 5.85, .6), (.39, 5.8, 1.2)], [(.95, 3.9, 0), (1.2, 4.85, .06), (1.26, 5.3, .5), (1.24, 5.3, 1.05)]]; R = [.33, .37, .36, .31]
    for P, r in zip(F, R):
        for k, (a, b, ra, rb) in enumerate(bones(P, [r * 1.06, r * .98, r * .9, r * .74])): c.add(c.limb(a, b, ra, rb), .05)
        for q in P[1:3]: c.add(c.egg(q, (r * 1.03, r * .62, r * 1.05)), .12)
        a, b = np.array(P[2]), np.array(P[3]); t = (b - a) / np.linalg.norm(b - a); back = np.array((0, 1, 0)) - t * t[1] if t[2] > .7 else np.array((0, 0, -1)) + t * t[2]; back = back / np.linalg.norm(back); m = b + back * r * .7 - t * .02; c.cut(c.limb(m - t * r * .5 + back * r * .22, m + t * r * .4 + back * r * .22, r * .42, r * .42), .02)
        for k in (1, 2): q = np.array(P[k]); f = np.array((0, -.25, 1.)); f = f / np.linalg.norm(f) * r * 1.0; c.cut(c.limb(q + f - (r * .8, 0, 0), q + f + (r * .8, 0, 0), .03, .03), .05)
    T = [(.75, 1.75, .12), (1.62, 2.75, .42), (2.12, 3.62, .62), (2.28, 4.35, .66)]
    for a, b, ra, rb in bones(T, [.6, .46, .4, .3]): c.add(c.limb(a, b, ra, rb), .12)
    c.add(c.egg(T[2], (.43, .36, .43)), .08)
    for a, b in [((-1.0, 3.6, .5), (.15, 3.85, .62)), ((-.85, 3.05, .42), (.7, 3.45, .5)), ((.28, 1.75, .56), (.05, 3.45, .45))]: c.cut(c.limb(a, b, .04, .04), .1)
    ring = np.abs(np.sqrt((c.X / .97) ** 2 + ((c.Z + .06) / .95) ** 2) - 1.02) - .12; band = smax(ring, np.abs(c.Y - .95) - .3, .04); rim = smax(np.abs(np.sqrt((c.X / .97) ** 2 + ((c.Z + .06) / .95) ** 2) - 1.12) - .08, np.abs(np.abs(c.Y - .95) - .3) - .07, .03); band = smin(band, rim, .03); band = smax(band, -c.block((.78, 1.0, .8), (.35, .6, .5)), .03); c.add(band, .02)
    for a in np.arange(0, 6.28, .449): c.cut(c.egg((math.cos(a) * 1.14, .95, math.sin(a) * 1.12 - .06), (.13, .16, .13)), .02)
    c.cut(c.block((-.5, 6.9, .6), (.5, .3, .6), .02) + c.noise(.3, 4) * .04, .02); return finish(c, .018, .007, 1.2, 3), 7000, 900, 0

def head():  # a hooded face with closed eyes, half sunk, part of the hood broken away
    c = Clay((-2.6, -1.4, -2.6), (2.6, 4.4, 2.7), .045); c.add(c.egg((0, 1.45, .1), (1.28, 1.8, 1.45)), .1); c.add(c.egg((0, .5, .55), (.9, 1.0, .92)), .3); c.add(c.egg((0, -.12, 1.0), (.5, .42, .5)), .3); c.add(c.limb((0, -1.4, -.2), (0, .4, -.1), .95, .8), .3)
    s0 = c.egg((0, 1.75, -.15), (1.95, 2.35, 2.05)); hood = smax(s0, -c.egg((0, 1.35, .75), (1.38, 1.98, 1.9)), .06); hood = smax(hood, c.Z - 1.15 + .12 * (c.Y - 1.2), .06); c.add(hood, .05)
    for q in (.0, .28): c.add(smax(np.abs(s0 - .03) - .075, np.abs(c.Z - 1.02 + q + .12 * (c.Y - 1.2)) - .075, .03), .02)
    # brow, nose, closed lids, cheeks, mouth, chin
    for s in (-1, 1): c.cut(c.egg((s * .5, 1.62, 1.62), (.42, .24, .26)), .14)
    for s in (-1, 1): c.add(c.limb((s * .14, 1.92, 1.53), (s * .62, 2.0, 1.36), .075, .07), .07); c.add(c.limb((s * .62, 2.0, 1.36), (s * .98, 1.86, 1.02), .07, .05), .07)
    c.add(c.limb((0, 1.92, 1.4), (0, 1.22, 1.62), .1, .16), .13); c.add(c.egg((0, 1.14, 1.64), (.15, .12, .14)), .06); c.add(c.egg((0, .74, 1.2), (.52, .42, .34)), .22)
    for s in (-1, 1): c.add(c.egg((s * .16, 1.1, 1.52), (.11, .09, .14)), .05); c.add(c.egg((s * .5, 1.58, 1.3), (.31, .19, .2)), .02); c.cut(c.limb((s * .23, 1.5, 1.52), (s * .5, 1.44, 1.53), .016, .018), .02); c.cut(c.limb((s * .5, 1.44, 1.53), (s * .8, 1.5, 1.34), .018, .014), .02); c.add(c.egg((s * .68, 1.02, 1.12), (.34, .4, .36)), .2); c.cut(c.limb((s * .24, 1.08, 1.68), (s * .46, .62, 1.52), .012, .012), .07)
    c.add(c.limb((-.27, .735, 1.46), (-.05, .775, 1.55), .05, .06), .05); c.add(c.limb((.27, .735, 1.46), (.05, .775, 1.55), .05, .06), .05); c.add(c.limb((-.19, .6, 1.47), (.19, .6, 1.47), .075, .075), .05); c.cut(c.limb((-.36, .67, 1.44), (0, .69, 1.6), .018, .018), .02); c.cut(c.limb((.36, .67, 1.44), (0, .69, 1.6), .018, .018), .02); c.add(c.egg((0, .28, 1.28), (.3, .22, .24)), .14)
    c.cut(smax(c.egg((-1.7, 3.6, .9), (1.5, 1.5, 1.7)) + c.noise(.5, 9) * .1, c.block((-1.5, 3.3, .8), (1.4, 1.2, 1.6), .02), .02), .02)
    return finish(c, .018, .006, 1.4, 11), 7000, 900, 0

def figure():  # a small robed figure with folded hands, for shrines
    c = Clay((-.75, -.06, -.6), (.75, 2.2, .75), .0165); c.add(c.limb((0, .0, 0), (0, 1.3, 0), .48, .3), .1); c.add(c.egg((0, 1.35, 0), (.42, .3, .28)), .12); c.add(c.egg((0, 1.78, .02), (.2, .25, .22)), .06)
    hood = smax(c.egg((0, 1.8, -.04), (.29, .36, .31)), -c.egg((0, 1.74, .24), (.19, .27, .28)), .03); c.add(hood, .03); c.add(c.limb((0, 1.82, .22), (0, 1.73, .26), .022, .032), .03)
    for s in (-1, 1): c.add(c.limb((s * .38, 1.36, 0), (s * .42, 1.0, .12), .15, .14), .08); c.add(c.limb((s * .42, 1.0, .12), (s * .06, 1.08, .36), .13, .1), .06); c.cut(c.egg((s * .075, 1.8, .22), (.045, .02, .03)), .015); c.add(c.limb((s * .3, 1.05, .28), (s * .34, .62, .32), .12, .04), .06)
    c.add(c.egg((0, 1.12, .4), (.07, .15, .06)), .03)
    for i in range(11): a = i / 11 * 6.283 + .2; c.cut(c.limb((math.cos(a) * .53, -.05, math.sin(a) * .53), (math.cos(a + .1) * .36, 1.0, math.sin(a + .1) * .36), .055, .01), .05)
    c.add(c.block((0, .02, 0), (.56, .09, .5), .03), .02); return finish(c, .006, .003, .3, 21), 1500, 260, 0

def thin(V, F, want):  # Blender's own mesh thinning keeps the silhouette
    bpy.ops.wm.read_factory_settings(use_empty=True); m = bpy.data.meshes.new('m'); m.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, want / (len(F) * 2)); d.use_collapse_triangulate = True; o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m = o.data; m.calc_loop_triangles(); P = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', P); T = np.zeros(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T); return P.reshape(-1, 3), T.reshape(-1, 3)
def pack(P, T, N0):  # corners are doubled where the picture changes its side, so that it never smears
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); side = np.abs(fn).argmax(1); key = {}; VP, VN, VT, I = [], [], [], []
    for t, s in zip(T, side):
        for v in t:
            k = (int(v), int(s)); i = key.get(k)
            if i is None: i = key[k] = len(VP); VP.append(P[v]); VN.append(N0[v]); VT.append(s)
            I.append(i)
    VP = np.array(VP); sc = float(np.abs(VP).max() / 32000); b = lambda a, t: base64.b64encode(np.asarray(a, t).tobytes()).decode(); return {'s': sc, 'p': b(np.round(VP / sc), '<i2'), 'n': b(np.round(np.array(VN) * 127), 'i1'), 't': b(VT, 'u1'), 'i': b(I, '<u2')}, len(VP)
def normals(c, P):  # from the clay itself, so that the thin mesh still shades like the fine one
    from scipy.ndimage import map_coordinates; g = np.stack([map_coordinates(gaussian_filter(a, .8), ((P - c.lo) / c.step).T, order=1, mode='nearest') for a in np.gradient(c.d)], 1); return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
A = {}
for name, f in (('hand', hand), ('head', head), ('figure', figure)):
    if OUT == '-': f(); continue
    c, fine, plain, _ = f(); V, F = c.mesh(); r = {}
    for k, want in (('a', fine), ('b', plain)): P, T = thin(V, F, want); r[k], n = pack(P, T, normals(c, P)); print(name, k, 'corners', n, 'triangles', len(T), 'box', P.min(0).round(2), P.max(0).round(2))
    A[name] = r
if OUT == '-': sys.exit()
s = '/* Carved statues for sites.js, made by tools/sites/carve.py. Do not edit by hand. */\nwindow.SITE_ART = ' + json.dumps(A, separators=(',', ':')) + ';\n'; open(OUT, 'w').write(s); print(len(s) // 1024, 'KB')
