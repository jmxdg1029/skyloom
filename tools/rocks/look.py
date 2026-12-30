"""python3 look.py out.png lod name [turn] [name turn ...]: a quick picture of finished pieces, lit from the side, shade included (no Blender needed)"""
import sys, numpy as np
from PIL import Image
def draw(name, lod, turn=0., W=900, H=700, view=None):
    z = np.load(f'/root/work/stone/{name}.npz'); lod = min(lod, int(z['lods']) - 1); v, t, ao, cav = z[f'v{lod}'], z[f't{lod}'], z[f'ao{lod}'], z[f'cav{lod}']; c, s = np.cos(turn), np.sin(turn); v = np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1); p = .22; v = np.stack([v[:, 0], v[:, 1] * np.cos(p) - v[:, 2] * np.sin(p), v[:, 1] * np.sin(p) + v[:, 2] * np.cos(p)], 1)
    if view: m = (v[t][:, :, 0].min(1) > view[0]) & (v[t][:, :, 0].max(1) < view[1]); t = t[m]
    q = v[t]; lo = q.reshape(-1, 3).min(0); hi = q.reshape(-1, 3).max(0); k = min((W - 20) / (hi[0] - lo[0]), (H - 20) / (hi[1] - lo[1])); X = (q[:, :, 0] - lo[0]) * k + 10; Y = H - 10 - (q[:, :, 1] - lo[1]) * k; Z = q[:, :, 2]; n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    L = np.array([-.55, .6, .58]); lit = np.maximum(n @ L, 0) * 1.0 + .28 + .12 * n[:, 1]; im = np.full((H, W, 3), 40.); zb = np.full((H, W), -1e9)
    for i in range(len(q)):
        if n[i, 2] < 0: continue
        x0, x1 = int(X[i].min()), int(X[i].max()) + 1; y0, y1 = int(Y[i].min()), int(Y[i].max()) + 1; xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1 + 1, W)), np.arange(max(y0, 0), min(y1 + 1, H)))
        a, b, c_ = [(X[i][j], Y[i][j]) for j in range(3)]; d = (b[0] - a[0]) * (c_[1] - a[1]) - (c_[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        w1 = ((xs - a[0]) * (c_[1] - a[1]) - (c_[0] - a[0]) * (ys - a[1])) / d; w2 = ((b[0] - a[0]) * (ys - a[1]) - (xs - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2; e = -.001; m = (w0 >= e) & (w1 >= e) & (w2 >= e); zz = w0 * Z[i, 0] + w1 * Z[i, 1] + w2 * Z[i, 2]; ys, xs, zz, w0, w1, w2 = ys[m], xs[m], zz[m], w0[m], w1[m], w2[m]; k2 = zz > zb[ys, xs]; ys, xs = ys[k2], xs[k2]; zb[ys, xs] = zz[k2]; A = w0[k2] * ao[t[i, 0]] + w1[k2] * ao[t[i, 1]] + w2[k2] * ao[t[i, 2]]; C = w0[k2] * cav[t[i, 0]] + w1[k2] * cav[t[i, 1]] + w2[k2] * cav[t[i, 2]]; im[ys, xs] = (lit[i] * A * (.75 + .5 * C) * 200)[:, None] * np.array([1, .96, .9])
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))
if __name__ == '__main__':
    o, lod, *r = sys.argv[1:]; L = []; W, H = (900, 700)
    for a in r:
        n, *q = a.split(':'); L.append(draw(n, int(lod), float(q[0]) if q else 0, view=(float(q[1]), float(q[2])) if len(q) > 2 else None))
    c = min(len(L), 4) if len(L) > 1 else 1; S = Image.new('RGB', (W * c, H * -(-len(L) // c))); [S.paste(x, (i % c * W, i // c * H)) for i, x in enumerate(L)]; S.thumbnail((1900, 1900)); S.save(o)
