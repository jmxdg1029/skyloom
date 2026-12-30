"""Shows surfaces lit from the side, two by two, as they would look in the game.  python3 look.py out.jpg cols name name ...  ZOOM=1 one sheet at full size"""
import sys, os, numpy as np
from PIL import Image, ImageDraw
D = '/root/work/surfaces/'; out, cols, *names = sys.argv[1:]; cols = int(cols); zoom = os.environ.get('ZOOM'); S = int(os.environ.get('S', 640)); ims = []
for n in names:
    z = np.load(D + n + '.npz'); c = z['col'].astype(np.float32) ** 2.2; nx, ny, h, r, ao = [z[k].astype(np.float32) for k in ('nx', 'ny', 'h', 'rough', 'ao')]; nz = np.sqrt(np.maximum(0, 1 - nx * nx - ny * ny)); L = np.array([-.6, .5, .62]); L /= np.linalg.norm(L); d = np.maximum(0, nx * L[0] + ny * L[1] + nz * L[2]); H = L + np.array([0, -.35, .93]); H /= np.linalg.norm(H); nh = np.maximum(0, nx * H[0] + ny * H[1] + nz * H[2]); a2 = r ** 4; D_ = a2 / ((nh * nh * (a2 - 1) + 1) ** 2 + 1e-6) / 3.14
    o = c * (d[..., None] * np.array([1.0, .93, .8]) * 2.3 + ao[..., None] * np.array([.42, .5, .62]) * .9) + (.04 * D_ * d * .8)[..., None]; o = o / (1 + o * .35); o = np.clip(o, 0, 1) ** (1 / 2.2); im = Image.fromarray((o * 255).astype(np.uint8))
    if zoom: im = im.crop((0, 0, S, S)) if zoom == '1' else im.resize((S, S), Image.LANCZOS)
    else: t = Image.new('RGB', (2048, 2048)); [t.paste(im, (i * 1024, j * 1024)) for i in range(2) for j in range(2)]; im = t.resize((S, S), Image.LANCZOS)
    ImageDraw.Draw(im).text((5, 5), n, fill=(255, 255, 0)); ims.append(im)
R = (len(ims) + cols - 1) // cols; W = Image.new('RGB', (cols * (S + 4), R * (S + 4)))
for i, im in enumerate(ims): W.paste(im, (i % cols * (S + 4), i // cols * (S + 4)))
W.save(out, quality=90)
