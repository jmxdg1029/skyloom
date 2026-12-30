# Turns the three photographs of atlas.py into plant-art.js:  python3 pack.py INDIR ../../plant-art.js [quality]
# Colour runs on past the edges of the leaves, so that no dark rims show. Alpha fades out over a few points outside the leaf, which keeps thin needles alive when the picture is seen small.
import sys, json, base64, io
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
Image.MAX_IMAGE_PIXELS = None
D, OUT = sys.argv[1:3]; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 80
rd = lambda n: np.asarray(Image.open(f'{D}/{n}.png').convert('RGBA'))
c, n, d = rd('colour'), rd('normal'), rd('data'); a = c[..., 3].astype(np.float32) / 255; H, W = a.shape
solid = a > .55; dist, (iy, ix) = edt(~solid, return_indices=True)
bleed = lambda im: im[iy, ix]
col = bleed(c[..., :3]).astype(np.float32); far = np.clip((dist - 6) / 40, 0, 1)[..., None]; blur = np.stack([gaussian_filter(col[..., k], 14) for k in range(3)], -1); col = col * (1 - far) + blur * far
halo = np.where(a > .5, a, np.maximum(a, np.clip(.40 - (dist - 1) * .065, 0, 1) * (dist < 7)))
half = lambda x: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('u1')).resize((W // 2, H // 2), Image.BOX))
nn, dd = bleed(n[..., :3]), bleed(d[..., :3]); ao = 255 * (.0 + 1.0 * (dd[..., 2] / 255.) ** .8)
sheet = np.block([[half(nn[..., 0]), half(nn[..., 1])], [half(ao), half(dd[..., 0])]])
def webp(x, q): b = io.BytesIO(); Image.fromarray(np.clip(x, 0, 255).astype('u1')).save(b, 'WEBP', quality=q, method=5); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
A = {'c': webp(col, Q), 'a': webp(halo * 255, 78), 'd': webp(sheet, 76), 'cells': json.load(open(f'{D}/cells.json'))}
print({k: len(v) // 1024 for k, v in A.items() if k != 'cells'})
open(OUT, 'w').write('// Leaves, twigs, needles, grasses and flowers, modelled and photographed by tools/plants/. c: colour, a: outline, d: four grey quarters: bend x, bend y, shade, what takes the plant\'s own colour\nwindow.PLANT_ART = ' + json.dumps(A) + ';\n')
