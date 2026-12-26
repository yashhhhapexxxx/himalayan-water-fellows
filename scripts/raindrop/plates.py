"""plates.py [name...] : brighten the renders, work out where water goes and when, and write public/raindrop/ and places.json."""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ni
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(os.environ.get("SITE_ROOT", HERE + "/../.."), ""); SITE = ROOT + "public/raindrop/"; PLACES = ROOT + "components/module/raindrop/places.json"; os.makedirs(SITE, exist_ok=True)
SMALL = 1100   # width of the pictures for phones
steps = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
smooth = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(steps(a, lo, hi))
load = lambda n: np.asarray(Image.open(f"{HERE}/out/{n}.png").convert("RGB"), np.float64) / 255
where = lambda n: (lambda f: tuple(np.stack([next(v.pixels for k, v in f.items() if k.endswith(f"{p}.{a}")) for a in "XYZ"], -1).astype(np.float64) for p in ("Position", "Normal")))(
    {k: v for p in __import__("OpenEXR").File(f"{HERE}/out/{n}-where.exr", separate_channels=True).parts for k, v in p.channels.items()})

def bright(I, gain=1.0, lift=.0, contrast=1.0, sat=1.0, warm=0.0):
    """Morning light: open the shadows, keep the highlights, let the colours be themselves."""
    l = (I @ [.2126, .7152, .0722])[..., None]; I = l + (I - l) * sat; I = np.clip(I, 0, None) * gain
    I = 1 - (1 - np.clip(I, 0, 1)) ** (1 + lift); I = np.clip(.5 + (I - .5) * contrast, 0, 1); return np.clip(I * [1 + warm, 1, 1 - warm], 0, 1)

def pic(name, a, q=60, small=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + np.random.default_rng(1).random(a.shape)).clip(0, 255).astype(np.uint8), "RGBA" if a.shape[-1] == 4 else "RGB")
    for tag, w in (("", im.width), ("-s", small or SMALL)):
        i = im if w >= im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        i.save(f"{SITE}{name}{tag}.avif", quality=q, speed=4); i.save(f"{SITE}{name}{tag}.webp", quality=q + 12, method=5)

def data(name, w=960, **planes):
    """Grey pictures one above the other: near, arrive, film, along, extra, inside. See `facts` in shaders.ts"""
    any_ = next(iter(planes.values())); h = round(any_.shape[0] / any_.shape[1] * w); out = []
    for k in ("near", "arrive", "film", "along", "extra", "inside"):
        a = planes.get(k, np.zeros_like(any_)); out.append(np.asarray(Image.fromarray(np.clip(a, 0, 1).astype(np.float32)).resize((w, h), Image.BOX if w < a.shape[1] else Image.BICUBIC)))
    Image.fromarray((np.concatenate(out) * 255).round().clip(0, 255).astype(np.uint8), "L").save(f"{SITE}{name}-data.webp", quality=90, method=6)

def plane(mask, across, along):
    """How a flat surface lies in the picture: turns a place on screen into metres across and along the flow (3 x 3 numbers), so ripples follow the surface without steps."""
    h, w = mask.shape; j, i = np.nonzero(mask); k = np.random.default_rng(0).choice(len(j), min(4000, len(j)), replace=False); j, i = j[k], i[k]; u, v = (i + .5) / w, (j + .5) / h; X, Y = across[j, i], along[j, i]; o, z = np.ones_like(u), np.zeros_like(u)
    a = np.concatenate([np.stack([u, v, o, z, z, z, -u * X, -v * X], -1), np.stack([z, z, z, u, v, o, -u * Y, -v * Y], -1)]); q = np.linalg.lstsq(a, np.concatenate([X, Y]), rcond=None)[0]; return [round(float(c), 5) for c in [*q, 1]]

def places(name, d):
    J = json.load(open(PLACES)) if os.path.exists(PLACES) else {}
    J[name] = d; json.dump(J, open(PLACES, "w"), separators=(",", ":"))

def noise(shape, s, seed=0):
    r = np.random.default_rng(seed); out = 0
    for k, a in ((1, .6), (.4, .28), (.16, .12)):
        q = ni.gaussian_filter(r.random(shape), s * k, mode="wrap"); out = out + a * steps(q, np.percentile(q, 1), np.percentile(q, 99))
    return out

def fit(a, h, w): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BILINEAR), np.float64)

def seep(cost, starts):
    """The soonest water can reach each point when it has to go round the grains (Dijkstra), and the way it came."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    H, W = cost.shape; idx = np.arange(H * W).reshape(H, W); I, J, V = [], [], []
    for dy, dx, l in ((0, 1, 1.25), (1, 0, 1), (1, 1, 1.41), (1, -1, 1.41)):
        a = idx[:H - dy, max(0, -dx):W - max(0, dx)]; b = a + dy * W + dx; v = l * (cost.ravel()[a] + cost.ravel()[b]) / 2; up = 2.2 if dy else 1
        I += [a.ravel(), b.ravel()]; J += [b.ravel(), a.ravel()]; V += [v.ravel(), v.ravel() * up]
    g = coo_matrix(tuple([np.concatenate(V), (np.concatenate(I), np.concatenate(J))]), shape=(H * W, H * W)).tocsr()
    d, pre, _ = dijkstra(g, indices=[idx[s] for s in starts], return_predecessors=True, min_only=True); return d.reshape(H, W), pre

def way(pre, W, to, n=30):
    p = to[0] * W + to[1]; path = []
    while p >= 0: path.append((p % W, p // W)); p = pre[p]
    path = np.array(path[::-1], float); path = np.stack([ni.gaussian_filter1d(path[:, c], 1.2, mode="nearest") for c in (0, 1)], -1)
    return path[np.linspace(0, len(path) - 1, min(n, len(path))).round().astype(int)]

def cloud():
    pic("sky", load("sky"), 80); first()
    for i in range(4):
        a = np.asarray(Image.open(f"{HERE}/out/puff-{i}.png"), np.float64) / 255; b = ni.zoom(a, (640 / a.shape[1],) * 2 + (1,), order=1); pic(f"puff-{i}", b, 60, 400); [os.remove(f"{SITE}puff-{i}.{t}") for t in ("avif", "webp")]   # they fly past, so the small size is enough

def wetted(d, dark=.78, sat=1.16, gloss=.30):
    """Wet earth is darker and richer, and its small bumps catch the light."""
    l = (d @ [.2126, .7152, .0722])[..., None]; c = np.clip(l + (d - l) * sat, 0, 1) ** 1.12 * dark; k = d.shape[1] / 1800
    bump = ni.gaussian_filter(l[..., 0], .7 * k) - ni.gaussian_filter(l[..., 0], 3.5 * k); return np.clip(c + (np.clip(bump - .02, 0, None) * gloss * 3)[..., None] * [.95, 1, 1.05], 0, 1)

def water(d, open_, W):
    """Clear water standing in the gaps, worked out from how far each point is from the nearest grain: what lies behind shows through,
    bent; it is bluer where the water is thick; it climbs a little up each grain, so every pool has a bright rim and a few sharp lights."""
    h, w = open_.shape; px = W / w; room = ni.distance_transform_edt(open_) * px; swell = ni.gaussian_filter(1 - np.exp(-room / .045), .02 / px) + .22 * (noise((h, w), .11 / px, 3) - .5) + .07 * (noise((h, w), .035 / px, 5) - .5)
    gy, gx = np.gradient(swell, px); v, u = np.mgrid[0:h, 0:w].astype(float); bend = .022 / px
    c = np.stack([ni.map_coordinates(d[..., i], [v + gy * bend * .35, u + gx * bend * .35], order=1, mode="nearest") for i in range(3)], -1)
    n = np.stack([-gx * .16, gy * .16, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    shine = lambda l, p: np.clip(n @ (np.array(l) / np.linalg.norm(l)), 0, 1) ** p
    thick = 1 - np.exp(-room / .10); lit = np.clip(.5 + .55 * (n @ [-.45, .75, 0.]), 0, 1); deep = np.array([.27, .60, .79]); pale = np.array([.74, .92, .99])
    body = deep + (pale - deep) * (np.clip(.52 + .45 * lit + .35 * (noise((h, w), .45 / px, 8) - .5) - .22 * thick, 0, 1))[..., None]
    # The crumbs behind show through the water, tinted by it
    l = c @ [.2126, .7152, .0722]; see = np.clip(l / np.maximum(ni.gaussian_filter(l, .5 / px), .02), .72, 1.8) - 1; body = body * (1 + see * (.62 - .46 * thick))[..., None]
    c = c * [.86, 1.0, 1.08]; c = c + (np.clip(body, 0, 1) - c) * (.58 + .16 * thick)[..., None]; c = c * (1 - .30 * np.exp(-room / .02))[..., None]
    rim = np.exp(-((room - .020) / .013) ** 2); c = c + (1 - c) * (rim * (.10 + .60 * np.clip(n @ [-1.2, 1.8, 0.], 0, 1) ** 1.3))[..., None]
    c = c + (1 - c) * np.clip(shine((-.42, .62, .85), 90) * .75 + shine((.34, .30, .95), 200) * .30, 0, 1)[..., None]; return ni.gaussian_filter(np.clip(c, 0, 1), (.45, .45, 0))

def soil():
    d = load("soil-dry"); P, N = where("soil"); s = P.shape[:2]; J = json.load(open(HERE + "/out/soil.json")); W, H, TOP = J["size"]
    W2 = 560; H2 = round(W2 * s[0] / s[1]); u = (np.arange(s[1]) + .5) / s[1]; x = (u - .5) * W; z = TOP - (np.arange(s[0]) + .5) / s[0] * H
    surf = -.045 * x + .10 * np.sin(x * .8 + 1) + .05 * np.sin(x * 2.1); under = z[:, None] < surf[None] - .02
    y = np.where(np.abs(P).sum(-1) < 1e-9, 9, P[..., 1]); gap = ni.gaussian_filter((y > .30).astype(float), 1.2 * s[1] / 1600) > .5
    hole = np.array(J["hole"]); hx = (np.interp(z, hole[::-1, 1] * -H + TOP, hole[::-1, 0]) - .5) * W; inhole = (np.abs(x[None] - hx[:, None]) < .42) & (z[:, None] > -8.4) & under
    # Water runs easily through gaps, very easily down the old root hole, and hardly at all through a grain
    g2 = fit((gap & under).astype(float), H2, W2); h2 = fit(inhole.astype(float), H2, W2); u2 = fit(under.astype(float), H2, W2); cost = 1 / (.045 + .9 * g2 ** 1.5 + 5.5 * h2); cost[u2 < .5] = 60
    entry = (-.25 / W + .5); row = int(np.argmax(u2[:, int(entry * W2)] > .5)) + 1; mouth = int((1.78 / W + .5) * W2); row2 = int(np.argmax(u2[:, mouth] > .5)) + 1
    t, pre = seep(cost, [(row, int(entry * W2)), (row2, mouth)]); barred = cost.copy(); barred[h2 > .1] = 60; t0, pre0 = seep(barred, [(row, int(entry * W2))])   # the drop's own water stays near it
    # The film's clock for wetting: 0 to .3 is the drop's own water near the surface, .3 to 1 the wet zone moving down
    v2 = np.arange(H2) / H2; far = np.percentile(t[(u2 > .5) & (v2[:, None] < .92)], 92); near0 = t0 / np.percentile(t0[(u2 > .5) & (np.abs((np.arange(W2) / W2 - entry)[None] * W) < 2.6) & (v2[:, None] < .40)], 80)
    near0 = .45 * near0 + .55 * np.hypot((np.arange(W2)[None] / W2 - entry) * W / 2.6, (np.arange(H2)[:, None] - row) / H2 * H / 2.9); a = np.minimum(.30 * near0, .30 + .68 * (t / far) ** .92); a = ni.gaussian_filter(a, .8); a = np.clip(a, .004, 1); A = fit(a, *s)
    # The wet zone moves down as a front, at any one time deepest in the old root hole; the hole waits until the drop has spread among the grains
    down = np.clip((np.arange(H2)[:, None] - np.array([np.argmax(u2[:, c] > .5) for c in range(W2)])[None]) / (.50 * H2), 0, 2); late = a > .30
    a = np.where(late, np.minimum(a, 1) * .16 + .84 * (.30 + .64 * down), a); a = np.where(h2 > .3, .30 + .27 * down, a); a = ni.gaussian_filter(a, .8); a = np.clip(a, .004, 1); A = fit(a, *s)
    # A grain gets wet just after the gap beside it
    lag = ni.distance_transform_edt(~gap) / s[1] * W; A = np.where(under, np.clip(A * .97 + np.minimum(lag, .5) * .05, 0, 1), 1)
    room = ni.distance_transform_edt(gap) / s[1] * W; hold = np.clip(1 - room / .12, 0, 1) * (1 - .92 * ni.gaussian_filter(inhole.astype(float), 4)); above = np.clip((z[:, None] - surf[None]) / .8 + .1, 0, 1)
    d = bright(d, 1.16, .36, 1.0, 1.0); on = ni.gaussian_filter((gap & under).astype(float), .7)[..., None]; w = np.where(under[..., None], wetted(d, .70, 1.22), d); w = w * (1 - on) + water(d, gap & under, W) * on
    pic("soil-dry", d, 58); pic("soil-wet", w, 58)
    data("soil", 1240, near=np.clip((1.2 - y) / 2, 0, 1), arrive=A, film=ni.gaussian_filter((gap & under).astype(float), .7), along=A, extra=np.where(under, hold, above), inside=under.astype(float))
    rng = np.random.default_rng(4); routes = []
    for tx, tz in [(-1.1, -1.5), (.5, -1.7), (-.4, -2.3), (1.1, -1.2), (-1.7, -2.6), (.2, -3.2), (-.9, -4.0), (.9, -4.6), (-1.5, -5.2), (.1, -5.8), (-.6, -6.8), (1.0, -7.2), (-2.0, -3.6), (2.9, -4.2), (3.3, -6.0), (2.8, -7.6)]:
        j, i = int((TOP - tz) / H * H2), int((tx / W + .5) * W2); k = 9; win = g2[j - k:j + k, i - k:i + k]; m = np.unravel_index(np.argmax(ni.gaussian_filter(win, 1.5)), win.shape); q = way(pre0 if tx < 1.6 else pre, W2, (j - k + m[0], i - k + m[1])); routes.append([[round((c + .5) / W2, 4), round((r + .5) / H2, 4), round(float(a[min(H2 - 1, int(r)), int(c)]), 4)] for c, r in q])
    # Places where a thin film stays between two grains, away from the root and the old root hole
    fa = ni.gaussian_filter(np.where(gap & under & ~inhole, hold, 0), 5 * s[1] / 1600); films = []
    big = ni.maximum_filter(np.where(gap & under & ~inhole, room, 0)[::4, ::4], 13); fa = fa * fit(smooth(big, .05, .13), *s); fa[:, (x < -2.0) | (x > 3.6)] = 0; fa[(z > -3.2) | (z < -7.6)] = 0
    fa = np.where(gap & under & (room > .010) & (room < .035), fa, 0)
    for _ in range(16): j, i = np.unravel_index(np.argmax(fa), fa.shape); films.append([round(i / s[1], 4), round(j / s[0], 4)]); fa[(np.hypot(x[None] - x[i], z[:, None] - z[j]) < .75)] = 0
    print("films", films[:3], "room", np.percentile(room[gap & under & ~inhole], [50, 80, 95, 99]).round(3)); c = np.median(np.array(films), 0); films.sort(key=lambda f: np.hypot(f[0] - c[0], f[1] - c[1])); films = [films[0], *sorted(films[1:], key=lambda f: abs(f[1] - .34) + abs(f[0] - .5))[:1], *films[1:]]
    places("soil", {"films": films, "shape": round(s[1] / s[0], 4), "entry": [round(entry, 4), round((row - 1) / H2, 4)], "surface": [[round(q, 4), round(float((TOP - np.interp((q - .5) * W, x, surf)) / H), 4)] for q in np.linspace(0, 1, 33)], "hole": J["hole"], "root": J["root"], "routes": routes,
        "grains": sorted([q for q in J["grains"] if q[2] > .02 and .25 < q[0] < .75 and q[1] > .3], key=lambda q: -q[2])[:60]})

def first():
    """The very first picture, small enough to come with the page: sky only, so the moving film takes over without a jump."""
    im = Image.fromarray((load("sky") * 255).astype(np.uint8)); w, h = im.size
    for tag, part, size in (("wide", (.04, .96), (960, 600)), ("tall", (.28, .72), (420, 600))): im.crop((int(part[0] * w), 0, int(part[1] * w), h)).resize(size, Image.LANCZOS).save(f"{SITE}first-{tag}.webp", quality=62, method=6)

# ---------- The four slices, the plant, the cracked rock and the hillside ----------
def spotty(shape, n, seed, r):
    """Separate rain spots that grow until they meet."""
    g = np.random.default_rng(seed); m = np.ones(shape); m[(g.random(n) * shape[0]).astype(int), (g.random(n) * shape[1]).astype(int)] = 0; return np.clip(ni.distance_transform_edt(m) / r, 0, 1)

GRADE = (1.06, .22, 1.0, 1.06)
def slice_(kind, sink, near_=(3.0, 8.0)):
    """What every slice shares: the cut front, how far below the surface each point is, and when water gets there."""
    d = bright(load(f"{kind}-dry"), *GRADE); P, N = where(kind); s = d.shape[:2]; J = json.load(open(f"{HERE}/out/{kind}.json"))
    line = np.array(J["surface"]); u = (np.arange(s[1]) + .5) / s[1]; top = np.interp(u, line[:, 0], line[:, 1]) * s[0]; m = float(np.median(line[:, 2])) * s[0]
    deep = (np.arange(s[0])[:, None] - top[None]) / m; sky = np.abs(P).sum(-1) < 1e-9; face = ni.binary_closing((np.abs(P[..., 1]) < .045) & (deep > .004) & ~sky, iterations=2)
    n = noise(s, .06 * m, 5) - .5; reach = sink(u) if callable(sink) else np.full(s[1], sink); under = np.where(reach[None] > .02, .16 + .78 * deep / np.maximum(reach[None], .02) + .18 * n, 1); under = np.clip(np.where(deep > reach[None] * 1.35, 1, under), .05, 1)
    far = np.where(sky, 99, np.linalg.norm(P - np.array([0, -3.4, 1.02]), axis=-1)); near = np.clip((1 / far - 1 / near_[1]) / (1 / near_[0] - 1 / near_[1]), 0, 1); return d, P, N, J, face, deep, under, near, s, u
def ways(J, reach):
    """Small paths for water in the soil: down from the surface, round every stone in the way."""
    st = [(q[0] * 1.6, q[1], q[3] * q[2] * 1.12) for q in J.pop("stones")]; g = np.random.default_rng(8); all_ = []
    for x0, y0, m, _ in J["soak"]:
        for side in (-.055, .0, .06):
            x, y = (x0 + side * .6 * g.uniform(.7, 1.3)) * 1.6, y0; line = []; drift = g.normal(0, .15)
            for k in range(26):
                line.append([round(x / 1.6, 4), round(y, 4), m, 3.4]); drift = drift * .8 + g.normal(0, .16); y += reach(x / 1.6) * m / 25; x += drift * reach(x / 1.6) * m / 25
                for a, b, q in st:
                    d = np.hypot(x - a, y - b); q = q + .006 * m
                    if d < q: x, y = a + (x - a if abs(x - a) > .2 * q else np.sign(x - a + 1e-6) * .2 * q) / max(d, 1e-6) * q, b + (y - b) / max(d, 1e-6) * q
            all_.append(line)
    J["ways"] = [[[round(float(c), 4) for c in p] for p in l] for l in all_]
def out(kind, J, hit, d, w, reach=None, **facts):
    away = where(kind)[0][..., 1] > 7.2; w = np.where(away[..., None], d, w); facts["arrive"] = np.where(away, 1, facts["arrive"])   # the far valley doesn't get spots of rain
    ways(J, reach) if reach else J.pop("stones", 0)
    pic(f"{kind}-dry", d, 58); pic(f"{kind}-wet", w, 58); data(kind, 1100, **facts); places(kind, {**J, "hit": hit})
    if os.path.exists(f"{HERE}/out/{kind}-sun.png"): pic(f"{kind}-sun", bright(load(f"{kind}-sun"), 1.02, .16, 1.02, 1.08, .02), 58)
damp = lambda w, d, face: np.where(face[..., None], wetted(d, .62, 1.18, .30), w)   # wet soil is darker and richer, wherever it is

def forest():
    d, P, N, J, face, deep, under, near, s, u = slice_("forest", .52); w = damp(wetted(d, .84, 1.12, .5), d, face); a = np.where(face, under, .05 + .8 * spotty(s, 900, 4, s[1] / 26) * (.5 + .5 * noise(s, s[1] / 40)))
    J["litter"] = min(J["ground"], key=lambda p: abs(p[0] - .40) + 2 * abs(p[1] - .50)); J["run"] = J["surface"][24:]; out("forest", J, J["leaf"][4], d, w, reach=lambda u: .50, near=near, arrive=a, inside=face.astype(float))
def field():
    d, P, N, J, face, deep, under, near, s, u = slice_("field", lambda u: .38 * (1 - smooth(u, .66, .70)) + .10); w = damp(bright(load("field-wet"), *GRADE), d, face)
    pool = (P[..., 2] < -.008) & (P[..., 0] < .47) & (P[..., 1] < 1.6) & ~face & (P[..., 2] > -.2); a = .45 * spotty(s, 1000, 1, s[1] / 30) * (.5 + .5 * noise(s, s[1] / 60)); a = np.where(pool, .80 - .40 * np.clip(-P[..., 2] / .05, 0, 1), a); a = np.where(face, under, a)
    # Brown water slides over the edge and down the wall: its shape comes from the render, its timing from the path
    run = np.array(J["spill"]); yy, xx = np.mgrid[0:s[0], 0:s[1]] / np.array(s, float)[:, None, None]; far = [np.hypot((xx - (p[0] + (q[0] - p[0]) * k)) * 1.6, yy - (p[1] + (q[1] - p[1]) * k)) for p, q in zip(run[1:], run[2:]) for k in np.linspace(0, 1, 8)]; t = np.min(far, 0); at = np.argmin(far, 0) / len(far)
    spill = (np.abs(bright(load("field-wet"), *GRADE) - d).sum(-1) > .12) & (t < .035) & (xx > run[2][0] - .02); spill = ni.gaussian_filter(ni.binary_opening(ni.binary_closing(spill, iterations=3), iterations=2).astype(float), 1.2); w = w + (bright(load("field-wet"), *GRADE) - w) * spill[..., None]; a = np.where(spill > .3, .60 + .28 * at, a); film = np.clip(ni.gaussian_filter(np.where(pool, .35, 0), 2) + spill, 0, 1); face = face & (spill < .3)
    J["flow"] = [plane(pool, P[..., 1], P[..., 0]), plane(spill > .5, (xx - run[2][0]) * 1.6 * .5, at * 2.2)]
    J["run"] = J.pop("spill"); out("field", J, J["pool"][0], d, w, reach=lambda u: .42, near=near, arrive=a, film=film, along=(spill > .3).astype(float), extra=np.clip(P[..., 1] / 4 + .2, 0, 1), inside=face.astype(float))
def road():
    d, P, N, J, face, deep, under, near, s, u = slice_("road", lambda u: np.where(u > .84, .16, 0)); verge = u[None] > .84; w = np.where((face & ~verge)[..., None], d, damp(bright(load("road-wet"), *GRADE), d, face & verge))
    x = P[..., 0]; tar = (x < .40) & ~face & (np.abs(P).sum(-1) > 0) & (P[..., 2] > -.06) & (P[..., 2] < .2); drain = (x > .44) & (x < .77) & (P[..., 2] < -.10) & (P[..., 2] > -.225); a = .5 * spotty(s, 1300, 6, s[1] / 34) * (.5 + .5 * noise(s, s[1] / 60)); a = np.where(drain, np.clip(.65 + P[..., 1] / 7 * .06, .65, .71), np.where(face, under, a))
    film = ni.gaussian_filter(np.where(tar, .45 + .45 * smooth(x, -1.0, .35), 0) + np.where(drain, 1, 0), 2); J["flow"] = [plane(tar, P[..., 1], x), plane(drain, x, -P[..., 1])]; out("road", J, min(J["ground"], key=lambda p: abs(p[0] - .42) + 2 * abs(p[1] - .53)), d, w, near=near, arrive=a, film=film, along=drain.astype(float), extra=np.where(drain, x, P[..., 1] / 4 + .2), inside=(face & ~drain).astype(float))
def roof():
    d, P, N, J, face, deep, under, near, s, u = slice_("roof", lambda u: .30 * np.exp(-((u - .50) / .15) ** 2) + .05); w = damp(bright(load("roof-wet"), *GRADE), d, face); x = P[..., 0]; slope = (P[..., 2] > .30) & (x < -.05) & (N[..., 2] > .5); strip = (np.abs(x + .07) < .10) & (P[..., 2] < .02) & ~face
    a = np.where(slope, .55, .6) * spotty(s, 1000, 7, s[1] / 30) * (.5 + .5 * noise(s, s[1] / 60)); a = np.where(face, under, np.where(strip, .25, a)); film = ni.gaussian_filter(np.where(slope, .85, 0) + np.where(strip | ((x > -.1) & (x < 1.15) & (P[..., 1] < .20) & ~face & (P[..., 2] < .05)), .7, 0), 2)
    yard = strip | ((x > -.1) & (x < 1.15) & (P[..., 1] < .20) & ~face & (P[..., 2] < .05)); J["flow"] = [plane(slope, P[..., 1], x * 1.09), plane(yard, P[..., 1], x)]
    out("roof", J, J["run"][1], d, w, reach=lambda u: .27, near=near, arrive=a, film=film, along=(~slope).astype(float), extra=np.clip(P[..., 1] / 4 + .2, 0, 1), inside=face.astype(float))
def tree():
    pic("tree-dry", bright(load("tree-sun"), 1.02, .16, 1.02, 1.08, .02), 58); J = json.load(open(HERE + "/out/tree.json")); places("tree", {k: J[k] for k in ("stem", "roots", "leaves")})

def rock():
    d = bright(load("rock-dry"), 1.10, .28, 1.0, 1.04); P, N = where("rock"); s = d.shape[:2]; W, H, TOP = json.load(open(HERE + "/out/rock.json"))["size"]; u = (np.arange(s[1]) + .5) / s[1]; v = (np.arange(s[0]) + .5) / s[0]; x = (u - .5) * W; z = TOP - v * H
    J = json.load(open(HERE + "/out/rock.json")); surf = 3.05 - .035 * x + .08 * np.sin(x * .8 + 1); base = 1.15 + .28 * np.sin(x * .7 + 2) + .16 * np.sin(x * 1.9); inrock = z[:, None] < base[None] + .11; soil_ = (z[:, None] < surf[None] - .02) & ~inrock; y = np.where(np.abs(P).sum(-1) < 1e-9, 9, P[..., 1])
    gap = (ni.gaussian_filter((y > .02).astype(float), .8 * s[1] / 1600) > .5) & inrock; W2 = 640; H2 = round(W2 * s[0] / s[1]); g2, i2, s2 = (fit(q.astype(float), H2, W2) for q in (gap, inrock, soil_)); cost = 1 / (.02 + 1.4 * g2 ** 1.5 + .5 * s2); cost[(i2 + s2) < .5] = 60
    row = [int(np.argmax((s2 + i2)[:, c] > .5)) + 1 for c in range(W2)]; t, pre = seep(cost, [(row[c], c) for c in range(20, W2 - 20, 8)]); a = np.clip(ni.gaussian_filter(t / np.percentile(t[(i2 > .5) & (g2 > .5)], 88), .7) * .94, .004, 1); under = soil_ | inrock; A = np.where(under, fit(a, *s), 1); A = np.where(inrock & (ni.distance_transform_edt(~gap) / s[1] * W > .05), 1, A)   # solid rock stays dry
   
    on = ni.gaussian_filter(gap.astype(float), .7)[..., None]; w = np.where(under[..., None], wetted(d, .80), d); w = w * (1 - on) + water(d, gap, W) * on
    # Nobody has seen what lies further down: the picture itself fades out there
    fade = smooth(v, .74, .99)[:, None, None] * .86; d, w = (i * (1 - fade) + np.array([.86, .85, .82]) * fade for i in (d, w)); pic("rock-dry", d, 58); pic("rock-wet", w, 58)
    data("rock", 1240, near=np.clip((1.2 - y) / 2, 0, 1), arrive=A, film=ni.gaussian_filter(gap.astype(float), .7) * (1 - fade[..., 0]), along=A, inside=under.astype(float)); routes = []
    # The water we follow goes down through the soil and along the joints, never through solid rock
    for n, line in enumerate(J["joints"][:9]):
        if n > 2 and n not in (3, 6, 7): continue
        q = np.array(line); top = [[q[0, 0] + d, float((TOP - np.interp((q[0, 0] + d - .5) * W, x, surf)) / H) + e] for d, e in ((-.012, .01), (.004, .05), (-.004, .09))]
        if n > 2: m = 0 if n < 6 else 1; big = np.array(J["joints"][m]); k = int(np.argmin(np.hypot(*(big - q[0]).T))); top = [[big[0, 0], float((TOP - np.interp((big[0, 0] - .5) * W, x, surf)) / H) + .02]] + big[:k].tolist()
        q = np.concatenate([[p for p in top if p[1] < q[0, 1]] if n < 3 else top, q]); routes.append([[round(float(u_), 4), round(float(v_), 4), round(float(a[min(H2 - 1, int(v_ * H2)), min(W2 - 1, int(u_ * W2))]), 4)] for u_, v_ in q])
    places("rock", {"routes": routes})

def joints(im, lines, m, seed=0):
    """Thin uneven joints in the rock of the opened hillside, dark inside with one lit edge."""
    from PIL import ImageDraw
    h, w = im.shape[:2]; r = np.random.default_rng(seed); dark, lit = (Image.new("L", (w * 2, h * 2)) for _ in range(2)); D, L = ImageDraw.Draw(dark), ImageDraw.Draw(lit)
    for line in lines:
        q = np.array(line)[:, :2] * [w * 2, h * 2]; t = np.linspace(0, len(q) - 1, len(q) * 6); q = np.stack([np.interp(t, np.arange(len(q)), q[:, c]) for c in (0, 1)], -1) + ni.gaussian_filter1d(r.normal(0, .5 * m, (len(t), 2)), 1, axis=0)
        for k in range(len(q) - 1):
            z = m * (.30 * (1 - k / len(q)) + .05) * r.uniform(.6, 1.4); D.line([*q[k], *q[k + 1]], fill=235, width=max(1, round(z))); L.line([q[k][0] + z * .6 + 1, q[k][1] + z * .3 + 1, q[k + 1][0] + z * .6 + 1, q[k + 1][1] + z * .3 + 1], fill=90, width=max(1, round(z * .5)))
    g = lambda i: np.asarray(i.resize((w, h), Image.LANCZOS), float)[..., None] / 255; im = im + (np.array([.95, .90, .82]) - im) * g(lit); return im + (np.array([.13, .10, .08]) - im) * g(dark)

def haze(I, P, cam, start, thick, colour):
    d = np.linalg.norm(P - np.array(cam), axis=-1); a = 1 - np.exp(-np.maximum(d - start, 0) / thick); a = ni.gaussian_filter(np.where(np.abs(P).sum(-1) < 1e-9, 1, a), I.shape[1] / 1600)[..., None]; return I * (1 - a) + np.array(colour) * a
def closeness(P, cam, lo, hi): far = np.where(np.abs(P).sum(-1) < 1e-9, 999, np.linalg.norm(P - np.array(cam), axis=-1)); return np.clip((1 / far - 1 / hi) / (1 / lo - 1 / hi), 0, 1)
def cut():
    I = {k: bright(load("cut-" + k), 1.05, .24, 1.0, 1.08) for k in ("dry", "wet", "sun")}; P, N = where("cut"); s = I["dry"].shape[:2]; cam = (8, -84, 56); J = json.load(open(HERE + "/out/cut.json")); face = (np.abs(P[..., 1]) < .7) & (N[..., 1] < -.3)
    xb = np.clip(((P[..., 0] + 80) / .5).astype(int), 0, 330); top = np.full(331, -99.); np.maximum.at(top, xb[face], P[..., 2][face]); dep = np.where(face, top[xb] - P[..., 2], 0)
    soak = np.interp(P[..., 0], [-60, -23, -21, -9, -6, 3, 6, 10, 13, 19], [3.1, 3.0, .5, 2.4, 2.6, 2.4, .5, .7, 2.3, 2.6])
    a = np.where(face & (dep > 0), .12 + .8 * dep / soak + .22 * (noise(s, s[1] / 80, 5) - .5), .1 + .3 * noise(s, s[1] / 32, 8)); a = np.where(face & (dep > soak * 1.15), 1, a); I["sun"] = np.where((face & (dep < soak))[..., None], I["sun"] * .5 + I["wet"] * .5, I["sun"])
    for k in I: I[k] = joints(I[k], [l[1:] for l in J["deep"]] + J["dry"], s[1] / 66 * .5)
    low = (np.abs(P).sum(-1) < 1e-9) & (np.arange(s[0])[:, None] > .55 * s[0]); near_ = ni.distance_transform_edt(low, return_distances=False, return_indices=True)   # the opened ground goes on to the edge of the picture
    P = P[tuple(near_)]; I = {k: v[tuple(near_)] for k, v in I.items()}
    for k in I: pic("cut-" + k, haze(I[k], P, cam, 120, 170 if k != "sun" else 260, (.88, .92, .94) if k != "sun" else (.80, .89, .96)), 62)
    stream = (P[..., 2] < 1.1) & (P[..., 0] > 18) & (P[..., 0] < 30.5) & (P[..., 1] > .1); J["flow"] = [plane(stream, P[..., 0] / 9, -P[..., 1] / 9)] * 2; data("cut", 1100, near=closeness(P, cam, 94, 200), arrive=a, film=stream.astype(float), extra=np.clip(P[..., 0] / 60 + .5, 0, 1), inside=ni.gaussian_filter(face.astype(float), 1)); places("cut", {k: v for k, v in J.items() if k not in ("surface", "roots", "crowns", "dry")})
def land():
    P, N = where("land"); cam = (40, 2, 44); pic("land-dry", haze(bright(load("land-wet"), 1.08, .22, 1.08, 1.08), P, cam, 75, 190, (.88, .93, .95)), 62)
    stream = (P[..., 2] < 1.1) & (P[..., 0] > 5) & (P[..., 0] < 36); places("land", {"flow": [plane(stream, P[..., 0] / 9, -P[..., 1] / 9)] * 2})
    data("land", 900, near=closeness(P, cam, 30, 140), film=stream.astype(float), extra=np.clip(P[..., 0] / 60 + .5, 0, 1))

if __name__ == "__main__":
    for n in sys.argv[1:]: globals()[n](); print(n, "done", flush=True)
