"""Fills a hole where no clear picture was found: python maps/fill.py <raw> <out>. Kunming's surroundings borrow from the wide picture."""
import json, sys, cv2, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; I = json.load(open(f'{out}/maps.json'))
def holes(n, least, straight):
    a = np.asarray(Image.open(f'{src}/{n}.webp').convert('RGB')).max(2) < 5; c, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5)))); m = np.zeros(a.shape, bool)
    for i in range(1, c):
        if st[i][4] < least: continue
        q = lab == i; cnt = max(cv2.findContours(q.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len); hull = cv2.contourArea(cv2.convexHull(cnt)); print(n, st[i], round(st[i][4] / hull, 2))
        if st[i][4] / hull > straight: m |= q
    return cv2.dilate(m.astype(np.uint8), np.ones((15, 15))).astype(np.float32)
def put(n, m, f):
    a = np.asarray(Image.open(f'{out}/{n}.webp').convert('RGB'), np.float32); k = cv2.GaussianBlur(m, (0, 0), 6); k = np.clip(k * 2, 0, 1)[..., None]; near = (cv2.dilate(m, np.ones((121, 121))) > 0) & (cv2.dilate(m, np.ones((21, 21))) == 0)
    f = (f - f[near].mean(0)) * (a[near].std(0) / f[near].std(0)).clip(.6, 1.6) + a[near].mean(0)
    Image.fromarray(np.clip(a * (1 - k) + f * k, 0, 255).astype(np.uint8)).save(f'{out}/{n}.webp', quality=80, method=5)
b, u = I['base']['box'], I['kunming2']['box']; im = Image.open(f'{out}/base.webp').convert('RGB'); W, H = im.size; w, h = I['kunming2']['px']
crop = im.resize((w, h), Image.BICUBIC, box=((u[0] - b[0]) / (b[2] - b[0]) * W, (b[3] - u[3]) / (b[3] - b[1]) * H, (u[2] - b[0]) / (b[2] - b[0]) * W, (b[3] - u[1]) / (b[3] - b[1]) * H))
put('kunming2', holes('kunming2', 40000, .93), np.asarray(crop, np.float32))
