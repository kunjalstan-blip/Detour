"""The long way there: NASA Blue Marble from the app's own flight pictures, for the legs between Australia and China."""
import json, zlib, cv2, numpy as np
from PIL import Image, ImageDraw
A = 'src/assets/earth/'; BOX = [[135.8, -36, 158.2, -24.5], [128.8, -24.5, 151.2, -13], [120.8, -13, 143.2, -1.5], [112.8, -1.5, 135.2, 10], [104.8, 10, 127.2, 21.5], [96.8, 21.5, 119.2, 33], [98, 28, 106, 32.1], [98, 23.9, 106, 28], [98, 19.8, 106, 23.9], [148, -31.1, 156, -27], [148, -35.2, 156, -31.1]]
w, s, e, n = 84., -58., 176., 62.; W, H = 3140, 4096; X = lambda lo: (lo - w) / (e - w) * W; Y = lambda la: (n - la) / (n - s) * H; rd = lambda f: np.asarray(Image.open(A + f).convert('RGB'))
day = rd('day.webp'); h0, w0 = day.shape[:2]; mx, my = np.meshgrid(((w + (np.arange(W) + .5) / W * (e - w) + 180) / 360 * w0 - .5).astype(np.float32), ((90 - (n - (np.arange(H) + .5) / H * (n - s))) / 180 * h0 - .5).astype(np.float32)); out = cv2.remap(day, mx, my, cv2.INTER_CUBIC).astype(np.float32)
for i, (bw, bs, be, bn) in enumerate(BOX):
    x0, x1, y0, y1 = round(X(bw)), round(X(be)), round(Y(bn)), round(Y(bs)); im = cv2.resize(rd(f'd{i}.webp'), (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA).astype(np.float32); m = np.zeros((y1 - y0 + 2, x1 - x0 + 2), np.uint8); m[1:-1, 1:-1] = 1; a = np.clip(cv2.distanceTransform(m, cv2.DIST_L2, 5)[1:-1, 1:-1] / 90, 0, 1)[..., None]
    c0, r0, c1, r1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1); q = np.s_[r0 - y0:r1 - y0, c0 - x0:c1 - x0]; out[r0:r1, c0:c1] = out[r0:r1, c0:c1] * (1 - a[q]) + im[q] * a[q]
t = json.load(open('node_modules/world-atlas/land-10m.json')); (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']; arcs = [np.cumsum(np.array(a), 0) * [sx, sy] + [tx, ty] for a in t['arcs']]
hw, hh = 785, 1024; land = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(land)
ring = lambda r: np.concatenate([(arcs[i] if i >= 0 else arcs[~i][::-1]) for i in r])
for g in t['objects']['land']['geometries']:
    for poly in (g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]):
        if (np.ptp(ring(poly[0]), 0) * [1, -1] > [200, -6]).all(): continue  # rings that wrap round the date line draw a stripe across the sea
        for k, r in enumerate(poly): dr.polygon([(float(X(a)), float(Y(b))) for a, b in ring(r)], fill=0 if k else 255)
L = cv2.morphologyEx(np.asarray(land), cv2.MORPH_OPEN, np.ones((4, 1), np.uint8)); lf = cv2.GaussianBlur(L, (0, 0), 1.2).astype(np.float32)[..., None] / 255; f = out / 255; g = f @ np.array([.3, .59, .11], np.float32); f = np.clip(g[..., None] + (f - g[..., None]) * .92, 0, 1) ** .92; shelf = cv2.GaussianBlur(np.clip(g * 2.2, 0, 1), (0, 0), 1.5)[..., None]; sea = np.array([.022, .085, .15], np.float32) * (1 - shelf) + np.array([.085, .30, .37], np.float32) * shelf; f = f * lf + sea * (1 - lf)
Image.fromarray((f * 255).astype(np.uint8)).save('public/maps/world.webp', quality=82, method=5)
I = json.load(open('public/maps/maps.json')); b = I['base']; u = np.frombuffer(zlib.decompress(open('public/maps/base.hgt', 'rb').read()), np.uint8); bw, bh = b['h']; z = np.cumsum((u[:bw * bh].astype(np.int32) | (u[bw * bh:].astype(np.int32) << 8)).astype(np.uint16).astype(np.int16).reshape(bh, bw), 1).astype(np.int16) / 2.
hl = cv2.resize(L, (hw, hh), interpolation=cv2.INTER_AREA) > 110; rng = np.random.default_rng(1); hgt = np.where(hl, 30 + rng.integers(0, 5, (hh, hw)), 0).astype(np.float32)
c0, c1, r0, r1 = [round(v) for v in ((b['box'][0] - w) / (e - w) * hw, (b['box'][2] - w) / (e - w) * hw, (n - b['box'][3]) / (n - s) * hh, (n - b['box'][1]) / (n - s) * hh)]; hgt[r0:r1, c0:c1] = np.maximum(31, cv2.resize(z.astype(np.float32), (c1 - c0, r1 - r0), interpolation=cv2.INTER_AREA))
q = np.round(hgt * 2).astype(np.int16); d = np.diff(q, axis=1, prepend=np.int16(0)).astype('<i2').tobytes(); open('public/maps/world.hgt', 'wb').write(zlib.compress(np.frombuffer(d, np.uint8).reshape(-1, 2).T.tobytes(), 9)); I['world'] = {'box': [w, s, e, n], 'px': [W, H], 'h': [hw, hh], 'range': [float(hgt.min()), float(hgt.max())]}; json.dump(I, open('public/maps/maps.json', 'w'))
