"""Packs the finished land into vista-art.js: python3 pack.py. Needs land0..3.npz from terrain.py, detail.webp and trees.webp from detail.py.
h: heights in steps of STEP metres. Each cell holds only how far it is from what its neighbours suggest, low part in green, high part in red, lossless.
m: a grey sheet of four quarters, 768 each: water (distance to the shore), forest, how much water runs there, open sky (shade in the valleys)."""
import base64, io, json, os, numpy as np
from scipy import ndimage as nd
from PIL import Image
from terrain import W, SIZE, noise, sm, slope, FLOOR
STEP = .25; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'vista-art.js')
def b64(im, **k): b = io.BytesIO(); im.save(b, 'WEBP', **k); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
def openness(h, dx):
    """how much of the sky each place sees: the horizon in 16 directions"""
    q = h[::2, ::2].astype(np.float32); d = dx * 2; o = np.zeros_like(q)
    for k in range(16):
        a = k * np.pi / 8; t = np.zeros_like(q)
        for s in (1, 2, 4, 7, 12, 20, 34, 56, 90):
            v = nd.shift(q, (np.sin(a) * s, np.cos(a) * s), order=1, mode='nearest'); t = np.maximum(t, (v - q) / (s * d))
        o += 1 - t / np.sqrt(1 + t * t)
    return o / 16
def forest(i, d):
    h, w = d['h'], d['water']; N = len(h); dx = SIZE / N; st = nd.gaussian_filter(slope(h, dx), 2); y = h - FLOOR[i]['low']; big = noise(N, 1300, 70 + i, 5); small = noise(N, 330, 80 + i, 4); top = {0: 300, 1: 190, 2: 230, 3: 260}[i]
    f = sm(-.12, .32, big + small * .6 + .22 * sm(.1, .45, st) + {0: .08, 1: -.1, 2: .06, 3: -.05}[i]) * sm(.95, .55, st) * sm(top + 90, top - 60, y + small * 90) * sm(10, 45, w); return f * sm(0, 60, d['r'])
if __name__ == '__main__':
    A = {}
    for i in range(4):
        if not os.path.exists(W + f'land{i}.npz'): continue
        d = dict(np.load(W + f'land{i}.npz')); h = d['h']; N = len(h); X = (np.arange(N) + .5) / N * SIZE - SIZE / 2; rr = np.hypot(X, X[:, None]); k = sm(3000, 5200, rr); h = h * (1 - k) + nd.gaussian_filter(h, .85) * k; h = np.where(rr > 6170, FLOOR[i]['low'], h); q = np.round((h - FLOOR[i]['low']) / STEP).astype(np.int32) + 40; q = np.clip(q, 0, 65535); p = np.zeros_like(q); p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; p[0, 1:] = q[0, :-1]; p[1:, 0] = q[:-1, 0]; e = q - p; z = np.where(e >= 0, e * 2, -e * 2 - 1); print(i, 'biggest jump', z.max())
        hi = b64(Image.fromarray(np.stack([z >> 8, z & 255, z * 0], -1).astype(np.uint8)), lossless=True, quality=80, method=5)
        half = lambda x: np.clip(nd.zoom(nd.uniform_filter(x.astype(np.float32), 2), .5, order=1), 0, 1); fl = np.log2(np.maximum(d['area'], 1)) / 16; ao = openness(h, SIZE / N); ao = ao[:768, :768] if ao.shape[0] >= 768 else nd.zoom(ao, 768 / ao.shape[0])
        sheet = np.vstack([np.hstack([half(d['water'] / 256 + .5), half(forest(i, d))]), np.hstack([half(nd.gaussian_filter(fl, .7)), np.clip(ao, 0, 1)])]); m = b64(Image.fromarray((sheet * 255 + .5).astype(np.uint8)).convert('RGB'), quality=62, method=6)
        print(i, 'height', len(hi) // 1024, 'KB  masks', len(m) // 1024, 'KB', flush=True); A[str(i)] = dict(h=hi, m=m, low=float(FLOOR[i]['low']) - 40 * STEP, top=float(h.max()), cz=240 if i == 0 else 0)
    out = dict(floors=A, step=STEP, size=SIZE)
    for k in ('detail', 'trees'):
        with open(W + k + '.webp', 'rb') as f: out[k] = 'data:image/webp;base64,' + base64.b64encode(f.read()).decode(); print(k, len(out[k]) // 1024, 'KB')
    with open(OUT, 'w') as f: f.write('// The land beyond the edge of each floor, made by tools/vista/ (terrain.py, detail.py, pack.py). Not written by hand\nwindow.VISTA_ART = ' + json.dumps(out, separators=(',', ':')) + ';\n')
    print('vista-art.js', os.path.getsize(OUT) / 1e6, 'MB')
