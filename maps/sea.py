"""One calm sea off the Australian coast, instead of a patchwork of different days. python maps/sea.py"""
import json, cv2, numpy as np
from PIL import Image, ImageDraw
P = 'public/maps/'; I = json.load(open(P + 'maps.json')); t = json.load(open('node_modules/world-atlas/land-10m.json')); (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']; arcs = [np.cumsum(np.array(a), 0) * [sx, sy] + [tx, ty] for a in t['arcs']]
ring = lambda r: np.concatenate([(arcs[i] if i >= 0 else arcs[~i][::-1]) for i in r]); wm = Image.open(P + 'world.webp').convert('RGB'); b = I['world']['box']
for n, keep in (('coast', 5), ('sydney2', 45), ('brisbane', 40)):
    w, s, e, n_ = I[n]['box']; im = Image.open(P + n + '.webp').convert('RGB'); W, H = im.size; land = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(land)
    for g in t['objects']['land']['geometries']:
        for poly in (g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]):
            for k, r in enumerate(poly):
                q = ring(r)
                if q[:, 0].max() < w or q[:, 0].min() > e or q[:, 1].max() < s or q[:, 1].min() > n_: continue
                dr.polygon([((a - w) / (e - w) * W, (n_ - c) / (n_ - s) * H) for a, c in q], fill=0 if k else 255)
    land = cv2.morphologyEx(np.asarray(land), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); d = cv2.distanceTransform((land < 128).astype(np.uint8), cv2.DIST_L2, 5); k = np.clip((d - keep) / (keep * 2.2), 0, 1)[..., None]
    if n == 'brisbane': k *= np.clip((np.arange(W) / W - .70) / .1, 0, 1)[None, :, None]
    sea = np.asarray(wm.resize((W, H), Image.BICUBIC, box=((w - b[0]) / (b[2] - b[0]) * wm.width, (b[3] - n_) / (b[3] - b[1]) * wm.height, (e - b[0]) / (b[2] - b[0]) * wm.width, (b[3] - s) / (b[3] - b[1]) * wm.height)), np.float32); far = d > keep * 4
    tone = np.median(sea[far], 0) if far.any() else np.array([8, 32, 52], np.float32); sea = np.minimum(sea, tone * 1.6); a = np.asarray(im, np.float32); Image.fromarray((a * (1 - k) + sea * k).clip(0, 255).astype(np.uint8)).save(P + n + '.webp', quality=82, method=5); print(n, tone)
