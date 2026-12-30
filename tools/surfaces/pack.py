"""Turns finished surface maps into surf-art.js.   python3 pack.py <dir with NAME.npz> <surf-art.js> [KB for each colour picture] [KB for each relief picture]
Each NAME.npz (1024x1024, all tile): col (sRGB 0..1), h (height 0..1), rough, ao (0..1), nx, ny (bend to the right and up, -1..1). Older files without ao, nx, ny work too.
Relief sheet, grey: bend x | bend y, below: height | roughness and shade at half size."""
import sys, io, os, json, base64
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
D, OUT = sys.argv[1:3]; KC, KD = [int(a) for a in (sys.argv[3:5] or (150, 130))]; S = 1024
def enc(im, q): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=3); return b.getvalue()
def fit(im, kb, lo, hi, first=None):  # close to the best quality that stays under the size, in a few tries
    b = first or enc(im, lo); best = (lo, b); top = hi
    if len(b) > kb * 1024: return best
    for _ in range(4):
        if top - best[0] < 4: break
        q = int(min(top - 1, max(best[0] + 2, best[0] + (top - best[0]) * .5))); b = enc(im, q)
        if len(b) <= kb * 1024: best = (q, b)
        else: top = q
    return best
u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
half = lambda a: a.reshape(S // 2, 2, S // 2, 2).mean((1, 3))
WEIGHT = {'sand': .5, 'snow': .5, 'plaster': .6, 'soil': 1.0, 'path': 1.05, 'turf': 1.25, 'meadow': 1.25, 'litter': 1.3, 'autumn': 1.3, 'moss': 1., 'cliff': 1.2}
def one(f):  # remembers what it packed
    src = os.path.join(D, f); keep = os.path.join(D, 'cache', f[:-4] + '.json'); key = f'{os.path.getmtime(src)}|{KC}|{KD}|2'
    if os.path.exists(keep):
        k = json.load(open(keep))
        if k[0] == key: return k[1]
    r = pack(f); os.makedirs(os.path.dirname(keep), exist_ok=True); json.dump([key, r], open(keep, 'w')); return r
def pack(f):
    z = np.load(os.path.join(D, f)); n = f[:-4]; c, h, r = [z[k].astype(np.float32) for k in ('col', 'h', 'rough')]
    if 'nx' in z: nx, ny, ao = [z[k].astype(np.float32) for k in ('nx', 'ny', 'ao')]
    else: gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 18; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 18; l = np.sqrt(gx * gx + gy * gy + 1); nx, ny, ao = -gx / l, gy / l, np.clip(h * 2 + .2, 0, 1)
    low = np.full((S, S), .5, np.float32); low[:S // 2, :S // 2] = half(r); low[:S // 2, S // 2:] = half(ao)
    lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).reshape(-1, 3).mean(0); w = WEIGHT.get(n, 1.)
    for soft in (0, .8, 1.2, 1.8, 2.6):  # grass and leaves are too busy to store every dot of their relief: smooth it a little until it fits
        g = (lambda a: gaussian_filter(a, soft, mode='wrap', truncate=3) * (1 + soft * .12)) if soft else (lambda a: a); im = Image.fromarray(u8(np.block([[g(nx) * .5 + .5, g(ny) * .5 + .5], [gaussian_filter(h, soft * .6, mode='wrap', truncate=3) if soft else h, low]]))); first = enc(im, 34)
        if len(first) <= KD * w * 1024: break
    qd, bd = fit(im, KD * w, 34, 84, first); qc, bc = fit(Image.fromarray(u8(c)), KC * w, 34, 92); e = lambda b: 'data:image/webp;base64,' + base64.b64encode(b).decode()
    return n, {'c': e(bc), 'd': e(bd), 'mean': [round(float(v), 4) for v in lin]}, f'{n:9} colour q{qc} {len(bc) // 1024} KB, relief q{qd} soft {soft} {len(bd) // 1024} KB, mean {np.round(lin, 3)}'
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(3) as p: R = p.map(one, sorted(f for f in os.listdir(D) if f.endswith('.npz')), 1)
    for r in R: print(r[2])
    s = '/* Pictures of the surfaces in surf.js, made by tools/surfaces/. Do not edit by hand. */\nwindow.SURF_ART = ' + json.dumps({r[0]: r[1] for r in R}, separators=(',', ':')) + ';\n'; open(OUT, 'w').write(s); print('total', len(s) // 1024, 'KB')
