"""Makes the Home photographs: separates near trees from what is behind them, grades both, and crops them.

    python3 scripts/home-photos.py <folder> [separate|export]     (needs numpy, scipy, pillow, onnxruntime)

<folder> holds tirthan-hill.jpg and deodar-stand.jpg (credits: content/photo-credits.ts) and two free models:
depth.onnx (Depth Anything V2 small, huggingface.co/onnx-community/depth-anything-v2-small)
and lama.onnx (LaMa, github.com/advimman/lama, from huggingface.co/Carve/LaMa-ONNX), which fills in what the near
trees hide and where cables and a lamp pole were removed. The colour grade itself lives in theme/grade.json.
"""
import json, shutil, sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageDraw
from scipy import ndimage as ni

DIR = Path(sys.argv[1]); WORK = DIR / "work"; WORK.mkdir(exist_ok=True)
ROOT = Path(__file__).resolve().parent.parent; SITE = ROOT / "public/home"; OUT = ROOT / ".home-photos-new"
LUMA = np.array([.2126, .7152, .0722])
save = lambda name, a: np.save(WORK / f"{name}.npy", a.astype(np.float32))
read = lambda name: np.load(WORK / f"{name}.npy")  # single precision: half the memory
blur = lambda a, s: np.stack([ni.gaussian_filter(a[..., c], s) for c in range(a.shape[-1])], -1)
steps = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)


def photo(name, w):
    i = Image.open(DIR / name).convert("RGB")
    return np.asarray(i.resize((w, round(i.height / i.width * w)), Image.LANCZOS), np.float64) / 255


def resize(a, w, h):
    if a.dtype == bool:
        return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)) > 20
    one = lambda c: np.asarray(Image.fromarray(c.astype(np.float32)).resize((w, h), Image.LANCZOS))
    return one(a) if a.ndim == 2 else np.stack([one(a[..., c]) for c in range(a.shape[-1])], -1)


# ---------- 1. Separate ----------

def depth(I):
    h, w = I.shape[:2]; W = 14 * 74; H = round(h / w * W / 14) * 14
    x = ((resize(I, W, H) - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32)
    s = ort.InferenceSession(str(DIR / "depth.onnx")); d = s.run(None, {s.get_inputs()[0].name: x})[0][0]
    return resize((d - d.min()) / (d.max() - d.min()), w, h)


def fill(I, hole, widths):
    """Coarse to fine: each size fills tiles, seeded by the size below, so big holes stay coherent."""
    lama = ort.InferenceSession(str(DIR / "lama.onnx")); names = [i.name for i in lama.get_inputs()]
    H, W = hole.shape; prev = None
    edge = np.minimum(1, np.minimum(np.arange(512), np.arange(512)[::-1]) / 90 + .02); win = np.outer(edge, edge)
    for w in widths:
        h = max(512, round(H / W * w)); a = resize(I, w, h).clip(0, 1); m = resize(hole, w, h); base = a.copy()
        if prev is not None: base[m] = resize(prev, w, h)[m]
        total = np.zeros((h, w, 3)); weight = np.zeros((h, w))
        for y in sorted({*range(0, h - 512, 320), h - 512}):
            for x in sorted({*range(0, w - 512, 320), w - 512}):
                at = np.s_[y:y + 512, x:x + 512]; mm = m[at]; r = base[at]
                if mm.any():
                    todo = mm if prev is None else mm & (ni.distance_transform_edt(mm) < 140)
                    r = lama.run(None, {names[0]: r.clip(0, 1).transpose(2, 0, 1)[None].astype(np.float32),
                                        names[1]: todo[None, None].astype(np.float32)})[0][0].transpose(1, 2, 0)
                    r = np.where(mm[..., None], r / 255 if r.max() > 2 else r, base[at])
                total[at] += r * win[..., None]; weight[at] += win
        prev = np.where(m[..., None], total / weight[..., None], a)
    s = np.maximum(ni.gaussian_filter(hole.astype(float), 2), hole)[..., None]
    return I * (1 - s) + resize(prev, W, H).clip(0, 1) * s


def melt(B, hole, start, end, s):
    """Deep inside a filled hole there is nothing to know, so it becomes mist."""
    t = steps(ni.distance_transform_edt(hole), start, end)[..., None]
    return B * (1 - t) + blur(B, s) * t


def cut(name, I, B, core, soft, sigma, never=None):
    """Soft edges from colour: how far each pixel lies from the background towards the local tree colour."""
    sure = ni.binary_erosion(core, iterations=soft[0], border_value=1); near = ni.binary_dilation(core, iterations=soft[1])
    F = blur(I * sure[..., None], sigma) / (ni.gaussian_filter(sure.astype(float), sigma) + 1e-4)[..., None]
    d = F - B; a = ((I - B) * d).sum(-1) / ((d * d).sum(-1) + 2e-3)
    a = np.where(sure, 1, np.clip((a - .08) / .8, 0, 1) * near)
    if never is not None: a = np.where(never, 0, a)
    rgb = np.where(a[..., None] > .02, I - (1 - a[..., None]) * B, 0).clip(0, a[..., None])
    save(f"{name}-back", B); save(f"{name}-tree", np.dstack([rgb, a]))


def separate_ridge():
    I = photo("tirthan-hill.jpg", 3000); d = depth(I); save("ridge-depth", d)
    core = d > .33; hole = ni.binary_dilation(core, iterations=22)
    B = melt(fill(I, hole, [768, 1536]), hole, 20, 140, (30, 40))
    cut("ridge", I, B, core, (14, 14), 18)


def separate_forest():
    I = photo("deodar-stand.jpg", 3200); d = depth(I); save("forest-depth", d)
    H, W = d.shape; q = W / 4032; k = W / 1500
    # Cables, guy wires and a lamp pole, traced on the 4032 px original
    m = Image.new("L", (W, H)); draw = ImageDraw.Draw(m)
    for line in ([(-20, 1130), (145, 1212), (240, 1265), (390, 1350), (510, 1400), (655, 1465), (800, 1520), (1000, 1650), (1180, 1722)],
                 [(-20, 1234), (190, 1328), (400, 1415), (520, 1470)], [(1390, 1756), (1414, 1764), (1570, 1813)],
                 [(1370, 1777), (1393, 1785), (1570, 1840)], [(1655, 1830), (2010, 1916)], [(1655, 1858), (2010, 1930)]):
        draw.line([(x * q, y * q) for x, y in line], fill=255, width=round(24 * q))
    draw.rectangle([1130 * k, 735 * k, 1156 * k, 1125 * k], fill=255)
    draw.polygon([(x * k, y * k) for x, y in [(1118, 738), (1150, 762), (1174, 776), (1214, 850), (1190, 852), (1136, 782)]], fill=255)
    cable = np.asarray(m) > 0
    y, x = np.mgrid[0:H, 0:W] / k
    region = ((x > 150) & (x < 1200) & (y < 840)) | ((x > 525) & (x < 730) & (y >= 760))
    region &= ~(((x < 488) & (y > 505)) | ((x < 535) & (y > 650)) | ((x > 940) & (x < 1060) & (y > 745)))  # deodar branches
    core = (d > .5) & region
    green = ni.gaussian_filter(I.max(-1) - I.min(-1), 1.5) > .36
    core |= green & (d > .3) & region & ni.binary_dilation(core, iterations=45)
    core = ni.binary_opening(core)
    lab, n = ni.label(ni.binary_dilation(core, iterations=6)); size = ni.sum(core, lab, range(1, n + 1))
    loose = core & ~np.isin(lab, 1 + np.flatnonzero(size > 20000)); core &= ~loose
    hole = ni.binary_dilation(core | loose, iterations=18) | cable
    B = melt(fill(I, hole, [683, 1366, 2400]), ni.binary_closing(hole, iterations=12), 24, 114, (26, 12))
    px = x * k / q; trunk = ((px > 1553) & (px < 1671)) | ((px > 1857) & (px < 1957))
    cut("forest", I, B, core, (3, 9), 14, ni.binary_dilation(cable, iterations=2) & ~trunk)


# ---------- 2. Grade and export ----------

GRADE = json.loads((ROOT / "theme/grade.json").read_text())
AT = [s[0] for s in GRADE["ramp"]]; RAMP = np.array([[int(s[1][i:i + 2], 16) / 255 for i in (1, 3, 5)] for s in GRADE["ramp"]])


def grade(I, black, gamma, light):
    l = I @ LUMA; t = np.clip((l - black) / (1 - black), 0, None) ** gamma * light
    t = np.where(t > .7, .7 + .3 * (1 - np.exp(-(t - .7) / .3)), t)  # bright cloud rolls off softly, never to flat white
    tint = np.stack([np.interp(t, AT, RAMP[:, c]) for c in range(3)], -1)
    own = I * (t / np.maximum(l, 1e-3))[..., None] - t[..., None]
    return np.clip(tint + own * GRADE["keep"] * (1 - .75 * t)[..., None], 0, 1)


def across(I):
    h, w = I.shape[:2]; y, x = np.mgrid[0:h, 0:w]; return x / w, y / h


def clouds(l):
    """Relief for the sky the camera burnt out, made from this photograph's own mist, turned round and enlarged."""
    h, w = l.shape
    def piece(x0, x1, y0, y1, turn):
        p = ni.rotate(l[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)][:, ::-1], turn, reshape=False, mode="reflect", order=1)
        p = p[int(.08 * p.shape[0]):int(.92 * p.shape[0]), int(.06 * p.shape[1]):int(.94 * p.shape[1])]
        p = np.pad(resize(p, w, int(h * .62)), ((0, h - int(h * .62)), (0, 0)), mode="edge")
        lo, hi = np.percentile(p[:h // 2], (4, 96)); return steps(p, lo, hi)
    return .62 * piece(.42, 1, .03, .36, 9) + .38 * piece(.12, .62, .2, .42, -6)


def calm(P, x, y, usual, top, green):
    """A thin cloud's shade behind the headline: bright areas come down to `usual`, with their detail, and single leaves
    that still flash above `top` are softened. Light words keep their edges, and the slope stays green."""
    l = P @ LUMA; w = l.shape[1]; v = steps(y + .06 * np.sin(x * 9), .24, .47); on = v * v * (3 - 2 * v) * (1 - .55 * steps(x, .5, .68) * (1 - steps(y, .62, .76)))
    gain = np.minimum(1, usual / np.maximum(ni.gaussian_filter(l, w / 70), .02)); l = l * gain
    gain = gain * np.where(l > top, top + (l - top) * .3, l) / np.maximum(l, 1e-3)
    gain = 1 - on * (1 - gain); P = P * gain[..., None]; own = np.clip((1 - gain) * 2.2, 0, .9)[..., None]  # sunlit yellow in shade is green
    shade = np.array(green) / (np.array(green) @ LUMA) * (P @ LUMA)[..., None]
    return P * (1 - own) + shade * own


def ridge_back(I):
    x, y = across(I); l = I @ LUMA; v = y + .27 * x - .4
    burnt = steps(ni.gaussian_filter(l, l.shape[1] / 90), .62, .92); burnt = burnt * burnt * (3 - 2 * burnt)
    glow = np.exp(-((v + .07) / .2) ** 2) * (.35 + .65 * np.exp(-((x - .36) / .42) ** 2))
    light = (.98 + .14 * glow) * (1 - burnt + burnt * (.6 + .5 * clouds(l) ** 1.6))
    silver = l[..., None] * [.965, 1, 1.03]; I = I + (silver - I) * .85 * burnt[..., None]  # the camera's yellow leaves the sky
    return calm(grade(I * [1, 1, 1.06], .05, .95, light), x, y, .43, .47, [.84, .99, .9])


def ridge_tree(I):
    """The camera held these trees almost black; the leaves' own green is still there, so light is all they need."""
    x, y = across(I); l = I @ LUMA
    lit = 1 + 1.3 * np.clip(l - ni.gaussian_filter(l, l.shape[1] / 110), -.12, .25) / np.maximum(l, .05)
    sun = np.exp(-((x - .3) / .5) ** 2) * (1 - steps(y, .55, 1))
    T = grade(np.clip(I * lit[..., None], 0, 1) * [.99, 1.05, .86], .03, .74, 1.2 + .3 * sun)
    return calm(np.clip(T * (1 + steps(T @ LUMA, .28, .7)[..., None] * [.16, .08, -.22]), 0, 1), x, y, .34, .43, [.78, 1, .42])  # leaves that catch the sun turn warm


def forest(I):
    x, y = across(I)
    return grade(I, .03, .98, 1.02 + .06 * np.exp(-(((x - .6) / .3) ** 2 + ((y - .22) / .4) ** 2)))


def write(name, a, box, width, quality):
    h, w = a.shape[:2]; x0, y0, x1, y1 = box; a = a[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
    i = Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8)); i = i.resize((width, round(i.height / i.width * width)), Image.LANCZOS)
    i.save(OUT / f"{name}.avif", quality=quality, speed=4)
    if a.ndim == 3 and a.shape[-1] == 3: i.save(OUT / f"{name}.jpg", quality=72, optimize=True, progressive=True)
    else: i.save(OUT / f"{name}.webp", quality=72, alpha_quality=82, method=6)
    print(name, i.size, *(f"{p.suffix} {p.stat().st_size // 1024} KB" for p in sorted(OUT.glob(f"{name}.*"))))


def straight(tree, tone):
    a = tree[..., 3]; C = tone(np.clip(tree[..., :3] / np.maximum(a, .04)[..., None], 0, 1)); solid = (a > .5)[..., None]
    around = blur(C * solid, 9) / (blur(solid.astype(float), 9) + 1e-3)  # colour past the edge, so shrinking never adds a halo
    t = steps(a, .25, .7)[..., None]
    return np.dstack([C * t + around * (1 - t), np.where(a > .015, a, 0)])


CROPS = {"ridge": {"wide": ((0, 0, 1, 1), 2400), "tall": ((.13, 0, .6, 1), 1240)},
         "forest": {"wide": ((0, 0, 1, 1), 2560), "tall": ((.2, 0, .72, 1), 1300)}}


def export():
    shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir()  # the site's pictures stay until every new one is ready
    for name, back, tree in (("ridge", ridge_back, ridge_tree), ("forest", forest, forest)):
        B = back(read(f"{name}-back")); T = straight(read(f"{name}-tree"), tree); d = read(f"{name}-depth")
        if name == "forest":  # behind the leaves: no stray twigs or fill marks, only soft mist and trunks
            l = B @ LUMA; g = ni.gaussian_filter; hidden = steps(g((T[..., 3] > .05).astype(float), 26), .03, .2)
            twig = steps(g((g(l, 30) - l > .11).astype(float) * (hidden > .3), 5), .04, .25); keep = 1 - twig
            soft = np.dstack([g(B[..., c] * keep, 13) for c in range(3)]) / (g(keep, 13) + 1e-3)[..., None]
            wide = np.dstack([g(B[..., c] * keep, 45) for c in range(3)]) / (g(keep, 45) + 1e-3)[..., None]
            gap = steps(g(keep, 13), .1, .5)[..., None]; soft = soft * gap + wide * (1 - gap)
            B = B * (1 - hidden[..., None]) + soft * hidden[..., None]
        seen = (T[..., 3] < .05).astype(float); far = ni.gaussian_filter(d * seen, 60) / (ni.gaussian_filter(seen, 60) + 1e-3)
        both = np.dstack([ni.gaussian_filter(np.where(seen > 0, d, np.minimum(d, far)), 5), ni.gaussian_filter(d, 5), np.zeros_like(d)])
        for shape, (box, width) in CROPS[name].items():
            write(f"{name}-back-{shape}", B, box, width, 50); write(f"{name}-tree-{shape}", T, box, width, 48)
            h, w = d.shape; x0, y0, x1, y1 = box
            i = Image.fromarray((np.clip(both[:, int(x0 * w):int(x1 * w)], 0, 1) * 255).astype(np.uint8)); i.resize((320, round(i.height / i.width * 320))).save(OUT / f"{name}-depth-{shape}.webp", quality=80)
        if name == "forest":  # a leafy branch close to the camera, out of focus, for in front of the headline
            h, w = d.shape; near = T[int(.385 * h):int(.78 * h), int(.44 * w):int(.81 * w)].copy(); hh, ww = near.shape[:2]
            y, x = np.mgrid[0:hh, 0:ww]; x = x / ww; y = y / hh
            near[..., 3] *= steps(y, 0, .1) * (1 - steps(y, .93, 1))  # its other leaves, above, belong to the tree
            pre = blur(np.dstack([near[..., :3] * near[..., 3:], near[..., 3]]), 3); a = pre[..., 3:]
            write("branch", np.dstack([pre[..., :3] / np.maximum(a, 1e-3) * .95, a]), (0, 0, 1, 1), 1000, 50)
        else:  # loose mist: this photograph's own wisps as transparency
            l = read("ridge-back") @ LUMA; h, w = l.shape; p = l[int(.06 * h):int(.44 * h), int(.3 * w):w]; p = ni.rotate(p, -9, reshape=False, mode="reflect", order=1)
            hh, ww = p.shape; y, x = np.mgrid[0:hh, 0:ww]; x = x / ww; y = y / hh; p = p - ni.gaussian_filter(p, 170); p = steps(ni.gaussian_filter(p, 5), *np.percentile(p, (10, 97)))  # blurred, so no twig is left in it
            a = p * np.sin(np.pi * x) ** .8 * np.sin(np.pi * y) ** 1.1; tone = np.stack([np.interp(.8 + .2 * p, AT, RAMP[:, c]) for c in range(3)], -1)
            write("mist", np.dstack([tone, a * .95]), (0, 0, 1, 1), 1100, 40)
    r = np.random.default_rng(1).normal(.5, .2, (160, 160)); g = np.dstack([np.where(r > .5, 1., 0.)] * 3 + [np.abs(r - .5) * .34])
    Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8)).save(OUT / "grain.webp", quality=60, alpha_quality=60)
    swap()


def swap():
    new = sorted(OUT.iterdir()); empty = [p.name for p in new if not p.stat().st_size]
    if empty: sys.exit(f"Empty pictures, site left as it was: {empty}")
    SITE.mkdir(parents=True, exist_ok=True)
    for p in new: p.replace(SITE / p.name)
    for old in SITE.iterdir():
        if old.name not in {p.name for p in new}: old.unlink()
    OUT.rmdir()


todo = sys.argv[2:] or ["separate", "export"]
if "separate" in todo: separate_ridge(); separate_forest()
if "export" in todo: export()
