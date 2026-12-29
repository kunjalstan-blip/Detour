"""Builds Detour's map pictures from open data: Sentinel-2 satellite images and the Copernicus 30 m height model.
Runs on GitHub, by hand, once. Contains modified Copernicus Sentinel data. Heights: (c) DLR 2010-2014 and Airbus 2014-2018, provided under Copernicus by the EU and ESA."""
import json, math, os, subprocess, sys, urllib.request, zlib
from collections import defaultdict
import numpy as np
from PIL import Image
# west, south, east, north, metres per pixel, metres per height sample, how many years back
AREAS = {
  'base': (98.6, 21.2, 105.0, 31.4, 260, 900, 3), 'dali': (99.97, 25.54, 100.39, 25.96, 11.5, 60, 3), 'kunming': (102.56, 24.70, 103.42, 25.20, 22, 90, 3), 'kmcity': (102.60, 24.84, 102.92, 25.12, 10, 60, 3),
  'banna': (100.53, 21.80, 101.30, 22.16, 19.5, 80, 3), 'chengdu': (103.90, 30.28, 104.50, 30.78, 15, 90, 5), 'sydney': (151.00, -34.02, 151.34, -33.74, 10, 60, 3),
  'coast': (149.40, -35.40, 154.20, -26.40, 250, 900, 3),
  'dali2': (99.35, 24.95, 101.05, 26.55, 60, 200, 3), 'kunming2': (101.90, 24.20, 103.60, 25.80, 60, 200, 3), 'banna2': (100.00, 21.25, 101.75, 22.85, 60, 200, 3), 'chengdu2': (103.20, 29.90, 104.95, 31.35, 60, 200, 4), 'sydney2': (150.35, -34.55, 151.75, -33.20, 50, 200, 3), 'brisbane': (152.60, -28.10, 153.60, -27.00, 32, 140, 3),
}
WIDE = ('base', 'coast')
ENV = {**os.environ, 'AWS_NO_SIGN_REQUEST': 'YES', 'GDAL_DISABLE_READDIR_ON_OPEN': 'EMPTY_DIR', 'CPL_VSIL_CURL_ALLOWED_EXTENSIONS': '.tif', 'GDAL_HTTP_MAX_RETRY': '6', 'GDAL_HTTP_RETRY_DELAY': '3', 'GDAL_CACHEMAX': '1500', 'VSI_CACHE': 'TRUE'}
def run(*a):
    r = subprocess.run([str(x) for x in a], env=ENV, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(f'exit {r.returncode}: {(r.stderr + r.stdout)[-400:]}')
def search(box, years, cloud):
    out, body = [], {'collections': ['sentinel-2-l2a'], 'bbox': box, 'limit': 200, 'datetime': f'{2026 - years}-01-01T00:00:00Z/2026-12-20T00:00:00Z', 'query': {'eo:cloud_cover': {'lt': cloud}, 's2:nodata_pixel_percentage': {'lt': 90}}, 'fields': {'include': ['id', 'properties.eo:cloud_cover', 'properties.datetime', 'properties.grid:code', 'assets.visual.href', 'geometry']}}
    url = 'https://earth-search.aws.element84.com/v1/search'
    while url and len(out) < 6000:
        r = json.load(urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode(), {'content-type': 'application/json'}), timeout=90)); out += r['features']
        n = next((l for l in r.get('links', []) if l['rel'] == 'next'), None); url = n and n['href']; body = n.get('body', body) if n else None
    return out
def inside(x, y, ring):
    c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
def picture(name, w, s, e, n, res, years):
    k = math.cos(math.radians((s + n) / 2)); W, H = round((e - w) * 111320 * k / res), round((n - s) * 110950 / res); G = 26 if name in WIDE else 14
    f = search([w, s, e, n], years, 6 if name in WIDE else 12); days = defaultdict(list)
    f = [x for x in f if x['assets']['visual']['href'].startswith('https://')]
    for x in f: days[x['properties']['datetime'][:10]].append(x)
    pts = [(w + (e - w) * (i + .5) / G, s + (n - s) * (j + .5) / G) for i in range(G) for j in range(G)]; score = []
    for d, l in days.items():
        cov = {}
        for x in l:
            g = x['geometry']; rings = [g['coordinates'][0]] if g['type'] == 'Polygon' else [q[0] for q in g['coordinates']]
            for i, p in enumerate(pts):
                if any(inside(*p, r) for r in rings): cov[i] = min(cov.get(i, 99), x['properties']['eo:cloud_cover'])
        m = int(d[5:7]); dry = 0 if m in (11, 12, 1, 2) else 1.5 if m in (3, 10) else 4  # January is dry and gold in Yunnan; other months look like another place
        if name in ('sydney', 'sydney2', 'brisbane', 'coast', 'chengdu'): dry *= .4
        score.append((d, cov, dry))
    left, pick = set(range(len(pts))), []
    while left and len(pick) < (16 if name in WIDE else 6):
        best = max(score, key=lambda q: sum(max(0, 9 - q[1][i] - q[2]) for i in q[1] if i in left), default=None)
        if not best or not (left & set(best[1])): break
        pick.append(best[0]); left -= set(best[1])
    # A spare day or two, to fill what the outlines promised and the pictures didn't have.
    pick += [q[0] for q in sorted(score, key=lambda q: -sum(max(0, 9 - c - q[2]) for c in q[1].values())) if q[0] not in pick][:4 if name in WIDE else 2]
    print(name, W, H, len(f), 'images;', pick, flush=True); base = np.zeros((H, W, 3), np.float32); have = np.zeros((H, W), np.float32)
    for d in pick:
        if have.min() > .99: break
        src = ['/vsicurl/' + x['assets']['visual']['href'] for x in sorted(days[d], key=lambda x: -x['properties']['eo:cloud_cover'])]; t = f'/tmp/{name}-{d}.tif'
        def warp(l): run('gdalwarp', '-q', '-overwrite', '-t_srs', 'EPSG:4326', '-te', w, s, e, n, '-ts', W, H, '-r', 'average' if name in WIDE else 'cubic', '-srcnodata', '0', '-dstnodata', '0', '-multi', '-wo', 'NUM_THREADS=ALL_CPUS', '-wm', '1000', *l, t)
        try: warp(src)
        except RuntimeError as x:
            print(name, d, 'one by one:', str(x)[:160], flush=True); os.path.exists(t) and os.remove(t); fine = []
            for q in src:
                if subprocess.run(['gdalinfo', q], env=ENV, capture_output=True).returncode == 0: fine.append(q)
            try: warp(fine)
            except RuntimeError as y: print(name, d, 'skipped', str(y)[:160], flush=True); continue
        a = np.asarray(Image.open(t).convert('RGB'), np.float32); os.remove(t); ok = (a.min(axis=2) > 0).astype(np.float32)
        # Match this day's light to what's already there, then feather the join.
        both = (ok > 0) & (have > .99)
        if both.sum() > 5000:
            for c in range(3):
                x, y = a[..., c][both], base[..., c][both]; g = np.clip(y.std() / max(x.std(), 1), .6, 1.6); a[..., c] = np.clip((a[..., c] - x.mean()) * g + y.mean(), 1, 255)
        import cv2
        edge = np.clip(cv2.distanceTransform((ok > 0).astype(np.uint8), cv2.DIST_L2, 5) / 60, 0, 1) if have.max() > 0 else ok
        alpha = ok * np.where(have > .99, 0, 1); soft = cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), 14); alpha = np.where(have > .99, soft * edge * .98 * (soft > .02), alpha)
        base = base * (1 - alpha[..., None]) + a * alpha[..., None]; have = np.maximum(have, ok)
    print(name, 'covered', round(float((have > 0).mean()) * 100, 1), '%', flush=True)
    Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save(f'out/{name}.webp', quality=90, method=5); return W, H
def one(a):
    q, te, W, H, t = a
    try: run('gdalwarp', '-q', '-overwrite', '-t_srs', 'EPSG:4326', '-te', *te, '-ts', W, H, '-r', 'average', '-srcnodata', '0', '-dstnodata', '0', '-wm', '300', q, t); return np.asarray(Image.open(t).convert('RGB'))
    except Exception as x: print('  skipped', str(x)[-120:], flush=True); return None
    finally: os.path.exists(t) and os.remove(t)
def stacked(name, w, s, e, n, res, years, deep):
    """For hazy places: many days per square, keeping the clearer-than-usual value of every pixel, so clouds drop out."""
    from concurrent.futures import ThreadPoolExecutor
    import cv2
    k = math.cos(math.radians((s + n) / 2)); W, H = round((e - w) * 111320 * k / res), round((n - s) * 110950 / res); tiles = defaultdict(list)
    boxes = [[w, a, e, min(n, a + 2.6)] for a in np.arange(s, n, 2.6)]; seen = set()
    for b in boxes:
        for x in search([float(v) for v in b], years, 25):
            if x['id'] in seen or not x['assets']['visual']['href'].startswith('https://'): continue
            seen.add(x['id']); tiles[x['properties']['grid:code']].append(x)
    print(name, W, H, len(tiles), 'squares', flush=True); acc, wt = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
    for c, l in tiles.items():
        xs = [p for x in l for r in ([x['geometry']['coordinates'][0]] if x['geometry']['type'] == 'Polygon' else [q[0] for q in x['geometry']['coordinates']]) for p in r]; x0, x1 = [round((v - w) / (e - w) * W) for v in (min(p[0] for p in xs), max(p[0] for p in xs))]; y0, y1 = [round((n - v) / (n - s) * H) for v in (max(p[1] for p in xs), min(p[1] for p in xs))]; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
        if x1 - x0 < 3 or y1 - y0 < 3: continue
        m = lambda x: int(x['properties']['datetime'][5:7]); cost = lambda x: x['properties']['eo:cloud_cover'] + (0 if m(x) in (11, 12, 1, 2) else 5 if m(x) in (3, 10) else 14); pick = sorted(l, key=cost)[:deep]; te = [w + (e - w) * x0 / W, n - (n - s) * y1 / H, w + (e - w) * x1 / W, n - (n - s) * y0 / H]
        with ThreadPoolExecutor(4) as ex: im = [a for a in ex.map(one, [(('/vsicurl/' + x['assets']['visual']['href']), te, x1 - x0, y1 - y0, f'/tmp/{name}-{c}-{i}.tif') for i, x in enumerate(pick)]) if a is not None]
        if not im: continue
        a = np.stack(im); lum = a.astype(np.float32).sum(3); lum[a.min(3) == 0] = 1e6; cnt = (lum < 1e5).sum(0); o = np.argsort(lum, 0); r = np.clip((cnt - 1) * .3, 0, None).astype(int); ix = np.take_along_axis(o, r[None], 0); v = np.take_along_axis(a, ix[..., None], 0)[0].astype(np.float32); ok = (cnt > 0).astype(np.uint8); g = np.clip(cv2.distanceTransform(cv2.copyMakeBorder(ok, 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1] / max(8, min(ok.shape) * .1), .002, 1) * ok
        acc[y0:y1, x0:x1] += v * g[..., None]; wt[y0:y1, x0:x1] += g
    print(name, 'covered', round(float((wt > 0).mean()) * 100, 1), '%', flush=True); Image.fromarray(np.clip(acc / np.maximum(wt, 1e-6)[..., None], 0, 255).astype(np.uint8)).save(f'out/{name}.webp', quality=90, method=5); return W, H
def heights(name, w, s, e, n, res):
    k = math.cos(math.radians((s + n) / 2)); W, H = round((e - w) * 111320 * k / res), round((n - s) * 110950 / res); src = []
    for la in range(math.floor(s), math.ceil(n)):
        for lo in range(math.floor(w), math.ceil(e)):
            q = f"Copernicus_DSM_COG_10_{'N' if la >= 0 else 'S'}{abs(la):02d}_00_{'E' if lo >= 0 else 'W'}{abs(lo):03d}_00_DEM"; u = f'https://copernicus-dem-30m.s3.amazonaws.com/{q}/{q}.tif'
            try: urllib.request.urlopen(urllib.request.Request(u, method='HEAD'), timeout=30); src.append('/vsicurl/' + u)
            except Exception: pass
    run('gdalwarp', '-q', '-overwrite', '-t_srs', 'EPSG:4326', '-te', w, s, e, n, '-ts', W, H, '-r', 'average', '-ot', 'Float32', '-dstnodata', '-9999', *src, '/tmp/h.tif')
    import rasterio
    with rasterio.open('/tmp/h.tif') as t: h = t.read(1).astype(np.float32)
    h[h < -500] = 0; print(name, 'heights', h.shape, float(h.min()), float(h.max()), flush=True); q = np.clip(np.round(np.nan_to_num(h) * 2), -200, 32000).astype(np.int16); d = np.diff(q, axis=1, prepend=np.int16(0)).astype('<i2').tobytes(); b = np.frombuffer(d, np.uint8).reshape(-1, 2).T.tobytes()
    open(f'out/{name}.hgt', 'wb').write(zlib.compress(b, 9)); return W, H, float(h.min()), float(h.max())
os.makedirs('out', exist_ok=True); info = {}
for name in (sys.argv[1:] or AREAS):
    w, s, e, n, res, hres, years = AREAS[name]
    try: Hh = heights(name, w, s, e, n, hres); P = stacked(name, w, s, e, n, res, years, 7 if name in WIDE else 9) if name in ('base', 'chengdu') or name.endswith('2') else picture(name, w, s, e, n, res, years); info[name] = {'box': [w, s, e, n], 'px': P, 'h': Hh[:2], 'range': Hh[2:]}
    except Exception as x: print('FAILED', name, repr(x), flush=True)
json.dump(info, open('out/maps.json', 'w')); print(json.dumps(info))
