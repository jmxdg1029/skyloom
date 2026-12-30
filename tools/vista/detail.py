"""Two pictures for vista.js. detail.webp: a tile of broken mountain rock and a tile of tree tops seen from above (grey: rock height left, tree tops right).
trees.webp: eight trees drawn from thousands of needles and leaves. Four quarters: bend x, bend y, light and dark, outline."""
import numpy as np, ctypes
from scipy import ndimage as nd
from PIL import Image
from terrain import W, L, A
rng = np.random.default_rng(5)
def tile(N, waves, seed, ridge):
    r = np.random.default_rng(seed); o = np.zeros((N, N)); amp = 1; w = 1.
    for n in waves:
        t = r.normal(size=(n, n)); g = np.arange(N) * n / N; Z, X = np.meshgrid(g, g, indexing='ij'); v = nd.map_coordinates(t, [Z, X], order=3, mode='grid-wrap')
        if ridge: v = np.clip(1 - np.abs(v) * 1.1, 0, 1) ** 2; o += v * amp * w; w = np.clip(v * 1.7, 0, 1)
        else: o += v * amp
        amp *= .52
    return o
def rock(N=1024):
    """480 m of crag, worn by drops of rain. It repeats without a seam"""
    dx = 480 / N; r = np.random.default_rng(31); h = tile(N, (4, 8, 16, 32, 64, 128, 256), 3, False) * 13
    from scipy.spatial import cKDTree
    g = (np.arange(N) + .5) / N; Z, X = np.meshgrid(g, g, indexing='ij'); wx, wz = tile(N, (6, 12, 24, 48), 4, False) * .022, tile(N, (6, 12, 24, 48), 5, False) * .022
    for n, k in ((60, 1.), (420, .62), (2600, .36), (15000, .2)): # broken faces: every block leans its own way
        c = r.random((n, 2)); q = np.concatenate([c + (i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)]); t = cKDTree(q); _, id = t.query(np.stack([(X + wx * k), (Z + wz * k) * .72], -1).reshape(-1, 2) * (1, 1 / .72)); id = id.reshape(N, N); m = id % n; lean = r.normal(size=(n, 2)) * .62; up = r.normal(size=n); s = 480 / np.sqrt(n)
        h += (((X + wx * k - q[id, 0]) * lean[m, 0] + (Z + wz * k - q[id, 1]) * lean[m, 1]) * 480 + up[m] * s * .16)
    h = nd.gaussian_filter(h, .8, mode='wrap')
    P = 96; b = A(np.pad(h, P, mode='wrap') / dx); M = N + 2 * P; cut = np.zeros((M, M), np.float32); lay = cut.copy(); hard = A(np.clip(np.pad(tile(N, (8, 16, 32), 8, False), P, mode='wrap') * .3 + .3, 0, .85))
    L.drops(b, cut, lay, hard, M, int(M * M * .25), 40, .05, 3., .2, .2, .02, .02, 77, 2); L.slide(b, A(np.full((M, M), 1.5)), lay, M, 1., 20, 1.); c = b[P:-P, P:-P] * dx
    k = np.minimum(np.arange(N), N - np.arange(N)) / 40.; k = np.clip(k, 0, 1); k = k * k * (3 - 2 * k); wr = b[P:-P, P:-P] * 0
    # the seam: melt into the uncut copy near the rim, which fits itself
    m = np.minimum(k[:, None], k[None]); c = c * m + (h + (c - h).mean()) * (1 - m); c -= nd.gaussian_filter(c, 42, mode='wrap'); return c
def tops(N=1024, metres=180):
    """crowns of trees from above, big and small, packed until they touch"""
    h = np.zeros((N, N)); dx = metres / N; n = 0
    for R, cnt in ((5.2, 420), (4, 900), (2.9, 1500)):
        for _ in range(cnt):
            r = R * rng.uniform(.8, 1.2) / dx; x, y = rng.random(2) * N; k = int(r) + 1; j = np.arange(-k, k + 1); X, Y = np.meshgrid(j, j); X = X + int(x) - x; Y = Y + int(y) - y; an = np.arctan2(Y, X); q = np.hypot(X, Y) / (r * (1 + .1 * np.sin(an * 7 + n) + .06 * np.sin(an * 13 + n * 3))); v = np.clip(1 - q, 0, 1) ** .7 * r * dx * 1.9 + (q < 1) * rng.uniform(0, 3); iy, ix = (j + int(y)) % N, (j + int(x)) % N; S = np.ix_(iy, ix); h[S] = np.maximum(h[S], v); n += 1
    return nd.gaussian_filter(h + rng.normal(size=(N, N)) * .5, .8, mode='wrap')
def sheet(P, C, NRM, shade, size, w, h, scale):
    """draws blobs, nearest on top: P points in metres, NRM their light direction, size in metres"""
    S = 3; im = np.zeros((h * S, w * S, 4)); z = np.full((h * S, w * S), -1e9); o = np.argsort(P[:, 2])
    for p, n, s, r in zip(P[o], NRM[o], shade[o], size[o]):
        cx, cy = (p[0] * scale + w / 2) * S, (h - 2 - p[1] * scale) * S; a, b = r[0] * scale * S, r[1] * scale * S; t = r[2]; k = int(max(a, b)) + 1; x0, y0 = int(cx) - k, int(cy) - k
        x = np.arange(max(x0, 0), min(x0 + 2 * k + 2, w * S)); y = np.arange(max(y0, 0), min(y0 + 2 * k + 2, h * S))
        if not len(x) or not len(y): continue
        X, Y = np.meshgrid(x - cx, y - cy); u, v = X * np.cos(t) + Y * np.sin(t), -X * np.sin(t) + Y * np.cos(t); m = (u / a) ** 2 + (v / b) ** 2 < 1; V = im[y[0]:y[-1] + 1, x[0]:x[-1] + 1]; V[m] = (n[0], n[1], s, 1)
    return im.reshape(h, S, w, S, 4).mean((1, 3))
def conifer(sd, H=16., W0=3.3, gap=.55):
    r = np.random.default_rng(sd); P, NN, sh, sz = [], [], [], []
    y = 1.4 + r.random() * .6
    while y < H:
        f = 1 - (y - 1.2) / (H - 1.0); L0 = W0 * f ** .85 * r.uniform(.8, 1.12) + .12
        for k in range(int(5 + 8 * f)):
            a = r.uniform(0, 2 * np.pi); l = L0 * r.uniform(.7, 1.1); m = max(3, int(l * 9))
            for q in np.linspace(.12, 1, m):
                for side in (-1, 0, 1):
                    d = l * q; off = side * (1 - q) * l * .22 * r.uniform(.5, 1.2); dy = -d * .34 + d * d * .035 + r.normal() * .05; x, z = np.cos(a) * d - np.sin(a) * off, np.sin(a) * d + np.cos(a) * off
                    P.append((x, y + dy, z)); n = np.array([np.cos(a) * .75, .62 + .2 * q, 0]); NN.append((n[0], n[1])); sh.append(np.clip(.28 + .62 * q + r.normal() * .09 + .12 * (1 - f), .1, 1)); sz.append((.24, .085, a if abs(np.cos(a)) < 2 else 0)); sz[-1] = (.10 + .16 * abs(np.cos(a)), .085, .35 * np.sign(np.cos(a)))
        y += gap * (.45 + .75 * f) * r.uniform(.8, 1.2)
    for t in np.arange(0, 2.2, .1): P.append((r.normal() * .02, t, -3)); NN.append((0, .2)); sh.append(.25); sz.append((.2, .12, 0))
    return map(np.array, (P, NN, sh, sz))
def broad(sd, H=12., R=4.4, clumps=26):
    r = np.random.default_rng(sd); P, NN, sh, sz = [], [], [], []; C = []
    for k in range(clumps):
        a = r.uniform(0, 2 * np.pi); e = r.uniform(-.35, 1) ; q = r.uniform(.45, 1); c = np.array([np.cos(a) * np.sqrt(max(0, 1 - e * e)) * R * q, H * .62 + e * H * .32 * q, np.sin(a) * np.sqrt(max(0, 1 - e * e)) * R * q]); C.append((c, r.uniform(.24, .4) * R))
    for c, s in C:
        for _ in range(int(150 * (s / 1.4) ** 2)):
            v = r.normal(size=3); v /= np.linalg.norm(v); p = c + v * s * r.uniform(.75, 1.05) * (1, .8, 1); n = v * .7 + (p - (0, H * .55, 0)) / R * .5; n /= np.linalg.norm(n); P.append(p); NN.append(n[:2]); sh.append(np.clip(.42 + .34 * v[1] + .22 * (p[1] - H * .5) / (H * .4) + r.normal() * .1, .08, 1)); sz.append((.2, .13, r.uniform(0, 3)))
    for t in np.arange(0, H * .6, .12): P.append((np.sin(t * .8 + sd) * .12, t, -1)); NN.append((0, .1)); sh.append(.2); sz.append((.24 * (1 - t / H), .14, 0))
    return map(np.array, (P, NN, sh, sz))
def trees():
    w, h = 128, 256; sc = 15.2; o = []; big = [dict(sd=1), dict(sd=2, W0=2.7, H=16.4), dict(sd=3, W0=3.8, H=15), dict(sd=4, W0=2.2, H=13, gap=.7)]
    for q in big: P, n, s, z = conifer(**q); o.append(sheet(P, None, n, s, z, w, h, sc))
    for q in (dict(sd=11, R=3.6), dict(sd=12, H=14.5, R=3.4, clumps=30), dict(sd=13, H=10, R=3.7, clumps=22), dict(sd=14, H=16, R=2.4, clumps=26)): P, n, s, z = broad(**q); o.append(sheet(P, None, n, s, z, w, h, sc))
    T = np.hstack(o); a = T[..., 3:]; C = np.where(a > 0, T[..., :3] / np.maximum(a, 1e-3), 0)
    for _ in range(12): # colours reach a little past the outline, so that no dark rim shows
        m = a[..., 0] > 0; idx = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    C = C[idx[0], idx[1]]; al = np.clip(a[..., 0] * 1.15, 0, 1); C[..., :2] = C[..., :2] * .5 + .5; return np.vstack([np.hstack([C[..., 0], C[..., 1]]), np.hstack([C[..., 2], al])])
if __name__ == '__main__':
    r = rock(); t = tops(); n = lambda x: np.clip((x - np.percentile(x, .2)) / (np.percentile(x, 99.8) - np.percentile(x, .2)), 0, 1); print('rock rms slope', np.hypot(*np.gradient(r, 480 / 1024)).mean(), 'rock', np.percentile(r, [.2, 99.8]), 'tops', np.percentile(t, [.2, 99.8]))
    Image.fromarray((np.hstack([n(r), n(t)]) * 255).astype(np.uint8)).convert('RGB').save(W + 'detail.webp', quality=82, method=6); T = trees(); Image.fromarray((T * 255 + .5).astype(np.uint8)).convert('RGB').save(W + 'trees.webp', quality=82, method=6); Image.open(W + 'detail.webp').save(W + 'detail.png'); Image.open(W + 'trees.webp').save(W + 'trees.png')
