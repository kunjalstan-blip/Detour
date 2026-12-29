"""Takes haze off the raw pictures and balances them, so every town looks like part of the same trip. python maps/grade.py <raw folder> <out folder> [areas]"""
import json, os, shutil, sys, cv2, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; src, out = sys.argv[1:3]; only = sys.argv[3:]
SET = {'base': (.45, 150, .36), 'dali': (.55, 90, .40), 'kunming': (.5, 90, .40), 'kmcity': (.4, 90, .43), 'banna': (.75, 90, .40), 'chengdu': (.6, 120, .36), 'sydney': (.4, 90, .42), 'dali2': (.55, 110, .38), 'kunming2': (.5, 110, .38), 'banna2': (.75, 110, .38), 'chengdu2': (.6, 130, .36), 'sydney2': (.4, 110, .38), 'brisbane': (.4, 90, .42), 'coast': (.45, 150, .36)}
if only: SET = {k: v for k, v in SET.items() if k in only}
for n, (k, cell, aim) in SET.items():
    a = np.asarray(Image.open(f'{src}/{n}.webp').convert('RGB'), np.float32) / 255; h, w = a.shape[:2]; gh, gw = max(4, h // cell), max(4, w // cell); veil = np.zeros((gh, gw, 3), np.float32)
    for y in range(gh):
        for x in range(gw): veil[y, x] = np.percentile(a[y * h // gh:(y + 1) * h // gh, x * w // gw:(x + 1) * w // gw].reshape(-1, 3)[::7], 4, axis=0)
    veil = cv2.medianBlur(veil, 3) if n != 'base' else veil; veil = cv2.resize(cv2.GaussianBlur(veil, (0, 0), 1.3), (w, h), interpolation=cv2.INTER_CUBIC); a = np.clip((a - veil * k + .015) / np.clip(1 - veil * k, .25, 1), 0, 1)
    l = a @ np.array([.3, .59, .11], np.float32); g = np.log(aim * .78) / np.log(max(.02, np.percentile(l, 62))); a = a ** np.clip(g, .45, 1.1); m = a.mean((0, 1)); a = np.clip(a * (m.mean() / m) ** .18, 0, 1)
    l = (a @ np.array([.3, .59, .11], np.float32))[..., None]; grn = np.clip((a[..., 1:2] - np.maximum(a[..., :1], a[..., 2:])) * 5 - .12, 0, 1); a = l + (a - l) * (1.12 - .62 * grn); a = np.clip(a, 0, 1); a = a - .06 * np.sin(2 * np.pi * a)
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{out}/{n}.webp', quality=80, method=5); shutil.copy(f'{src}/{n}.hgt', out); print(n, flush=True)
old = json.load(open(f'{out}/maps.json')) if os.path.exists(f'{out}/maps.json') else {}; raw = json.load(open(f'{src}/maps.json')); json.dump({**old, **{k: v for k, v in raw.items() if k in SET}}, open(f'{out}/maps.json', 'w'))
if 'base' not in SET: sys.exit()
# The wide picture takes its colours from the close ones, so there's no jump where they meet.
I = json.load(open(f'{src}/maps.json')); b = np.asarray(Image.open(f'{out}/base.webp').convert('RGB'), np.float32); H, W = b.shape[:2]; w, s, e, n = I['base']['box']; X, Y = [], []
for q in ('dali', 'kunming', 'banna'):
    im = Image.open(f'{out}/{q}.webp').convert('RGB'); u = I[q]['box']; x0, x1, y0, y1 = [round(v) for v in ((u[0] - w) / (e - w) * W, (u[2] - w) / (e - w) * W, (n - u[3]) / (n - s) * H, (n - u[1]) / (n - s) * H)]; a = np.asarray(im.resize((x1 - x0, y1 - y0), Image.LANCZOS), np.float32); X.append(cv2.GaussianBlur(b[y0:y1, x0:x1], (0, 0), 2).reshape(-1, 3)); Y.append(cv2.GaussianBlur(a, (0, 0), 2).reshape(-1, 3))
X, Y = np.concatenate(X), np.concatenate(Y); M, *_ = np.linalg.lstsq(np.c_[X, np.ones(len(X))], Y, rcond=None); d = X.std(0), Y.std(0); f = (b @ M[:3] + M[3]) * .45 + b * .55; m = f.mean((0, 1)); f = (f - m) * 1.12 + m; snow = np.clip((b.min(2) - 135) / 70, 0, 1)[..., None]; f = f * (1 - snow) + b * snow; f = np.clip(f, 4, 252)
Image.fromarray(f.astype(np.uint8)).save(f'{out}/base.webp', quality=80, method=5); print('base matched')
