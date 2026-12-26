"""cloud.py puffs|sky [scale] : cloud drawn by following light through real 3D density, lit by a sun behind it.
Own work, no outside pictures. Writes out/puff-N.png (cut out, for flying through) and out/sky.png (the far cloudscape)."""
import sys, math, os
import numpy as np
from numba import njit, prange
from PIL import Image
OUT = os.path.dirname(os.path.abspath(__file__)) + "/out/"

@njit(fastmath=True)
def h3(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 1274126177 + s * 974711) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 16777215.0

@njit(fastmath=True)
def vnoise(x, y, z, s):
    i, j, k = math.floor(x), math.floor(y), math.floor(z); u, v, w = x - i, y - j, z - k
    u, v, w = u * u * (3 - 2 * u), v * v * (3 - 2 * v), w * w * (3 - 2 * w); r = 0.0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                r += h3(i + a, j + b, k + c, s) * (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
    return r

@njit(fastmath=True)
def worley(x, y, z, s):
    i, j, k = math.floor(x), math.floor(y), math.floor(z); m = 9.0
    for a in range(-1, 2):
        for b in range(-1, 2):
            for c in range(-1, 2):
                p, q, r = i + a, j + b, k + c
                d = (p + h3(p, q, r, s) - x) ** 2 + (q + h3(p, q, r, s + 7) - y) ** 2 + (r + h3(p, q, r, s + 13) - z) ** 2
                if d < m: m = d
    return min(1.0, math.sqrt(m))

@njit(parallel=True, fastmath=True)
def fill(n, lo, size, balls, seed, billow, hard=5.5):
    """Rounded heaps (balls), folded into cauliflower shapes by three sizes of cells, frayed at the edge."""
    nx, ny, nz = n; g = np.zeros((nx, ny, nz), np.float32)
    for i in prange(nx):
        x = lo[0] + (i + .5) / nx * size[0]
        for j in range(ny):
            y = lo[1] + (j + .5) / ny * size[1]
            for k in range(nz):
                z = lo[2] + (k + .5) / nz * size[2]; d = 1e9
                wx = x + .34 * (vnoise(x * 1.7, y * 1.7, z * 1.7, seed) - .5) + .12 * (vnoise(x * 5.1, y * 5.1, z * 5.1, seed + 8) - .5); wy = y + .30 * (vnoise(x * 1.7, y * 1.7, z * 1.7, seed + 3) - .5) + .10 * (vnoise(x * 5.1, y * 5.1, z * 5.1, seed + 9) - .5)
                for b in range(balls.shape[0]):
                    q = math.sqrt((wx - balls[b, 0]) ** 2 + ((wy - balls[b, 1]) * (1.0 if wy > balls[b, 1] else balls[b, 4])) ** 2 + (z - balls[b, 2]) ** 2) - balls[b, 3]
                    hh = max(0.0, .18 - abs(d - q)) / .18; d = min(d, q) - hh * hh * .18 * .25
                if d > .45: continue
                c = worley(x * 2.1, y * 2.1, z * 2.1, seed) * .55 + worley(x * 4.7, y * 4.7, z * 4.7, seed + 1) * .30 + worley(x * 9.3, y * 9.3, z * 9.3, seed + 2) * .15
                f = vnoise(x * 7, y * 7, z * 7, seed + 5) * .6 + vnoise(x * 16, y * 16, z * 16, seed + 6) * .4
                e = -d - billow * (c - .32) - .20 * (f - .5)
                if e > 0: g[i, j, k] = min(1.0, e * hard)
    return g

@njit(fastmath=True)
def tap(g, x, y, z):
    nx, ny, nz = g.shape; x -= .5; y -= .5; z -= .5; i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
    if i < 0 or j < 0 or k < 0 or i >= nx - 1 or j >= ny - 1 or k >= nz - 1: return 0.0
    u, v, w = x - i, y - j, z - k
    a = (g[i, j, k] * (1 - u) + g[i + 1, j, k] * u) * (1 - v) + (g[i, j + 1, k] * (1 - u) + g[i + 1, j + 1, k] * u) * v
    b = (g[i, j, k + 1] * (1 - u) + g[i + 1, j, k + 1] * u) * (1 - v) + (g[i, j + 1, k + 1] * (1 - u) + g[i + 1, j + 1, k + 1] * u) * v
    return a * (1 - w) + b * w

@njit(parallel=True, fastmath=True)
def depth(g, vox, d, reach, steps):
    """How much cloud lies between each point and the light, on a grid of half the detail."""
    nx, ny, nz = g.shape; o = np.zeros((nx // 2, ny // 2, nz // 2), np.float32)
    for i in prange(nx // 2):
        for j in range(ny // 2):
            for k in range(nz // 2):
                t, s = 0.0, reach / steps
                for a in range(steps):
                    p = (a + .5) * s; t += tap(g, i * 2 + 1 + d[0] * p / vox[0], j * 2 + 1 + d[1] * p / vox[1], k * 2 + 1 + d[2] * p / vox[2]) * s
                o[i, j, k] = t
    return o

@njit(parallel=True, fastmath=True)
def march(g, sun, sky, lo, size, W, H, eye, half, far, steps, ext, sd, SUN, SKY, LOW, fine, seed, HAZE):
    nx, ny, nz = g.shape; out = np.zeros((H, W, 4), np.float32); a = H / W
    for py in prange(H):
        for px in range(W):
            dx, dy = ((px + .5) / W * 2 - 1) * half, -((py + .5) / H * 2 - 1) * half * a; L = math.sqrt(dx * dx + dy * dy + 1); dx /= L; dy /= L; dz = 1 / L
            t0, t1 = max(0.0, (lo[2] - eye[2]) / dz), min(far, (lo[2] + size[2] - eye[2]) / dz); s = (t1 - t0) / steps; t = t0 + s * h3(px, py, 3, 1); T = 1.0; r0 = r1 = r2 = 0.0
            c = dx * sd[0] + dy * sd[1] + dz * sd[2]
            hg = lambda e, m: (1 - m * m) / (1 + m * m - 2 * m * e) ** 1.5
            while t < t1 and T > .004:
                x, y, z = (eye[0] + dx * t - lo[0]) / size[0], (eye[1] + dy * t - lo[1]) / size[1], (eye[2] + dz * t - lo[2]) / size[2]
                if y < 0 or y > 1 or x < 0 or x > 1: t += s; continue
                d = tap(g, x * nx, y * ny, z * nz)
                if d > .001:
                    if d < .8 and fine > 0:
                        q = fine; X, Y, Z = x * size[0] * q, y * size[1] * q, z * size[2] * q
                        d = max(0.0, d - (.8 - d) * .8 * (vnoise(X, Y, Z, seed) * .5 + vnoise(X * 2.17, Y * 2.31, Z * 2.23, seed + 1) * .3 + vnoise(X * 4.7, Y * 4.9, Z * 4.6, seed + 2) * .2 + (vnoise(X * 11.3, Y * 11.9, Z * 11.1, seed + 3) - .5) * .22))
                    od = tap(sun, x * nx / 2, y * ny / 2, z * nz / 2) * ext; up = tap(sky, x * nx / 2, y * ny / 2, z * nz / 2) * ext
                    lit, k, e = 0.0, 1.0, 1.0
                    for o in range(5):   # light that has bounced many times travels further and spreads evenly
                        lit += k * math.exp(-od * e) * (.42 * hg(c, .74 * e) + .58 * hg(c, .10 * e)); k *= .56; e *= .34
                    am = .50 + .50 * math.exp(-up * .20); b = math.exp(-d * ext * s); q = T * (1 - b); lowl = 1 - y; hz = 1 - math.exp(-t * HAZE); lit *= 1 - hz * .5; am += hz * .75
                    r0 += q * (SUN[0] * lit + SKY[0] * am + LOW[0] * lowl); r1 += q * (SUN[1] * lit + SKY[1] * am + LOW[1] * lowl); r2 += q * (SUN[2] * lit + SKY[2] * am + LOW[2] * lowl); T *= b
                t += s
            out[py, px, 0], out[py, px, 1], out[py, px, 2], out[py, px, 3] = r0, r1, r2, 1 - T
    return out

tone = lambda x: np.where(x < .7, x, .7 + .3 * (1 - np.exp(-(np.maximum(x, .7) - .7) / .42)))   # soft shoulder: bright, never flat white
def save(name, a, premult=True):
    al = np.clip(a[..., 3:4], 0, 1); c = tone(a[..., :3] / np.maximum(al, 1e-3)); Image.fromarray((np.concatenate([c, al], -1) * 255 + np.random.default_rng(0).random(a.shape)).clip(0, 255).astype(np.uint8), "RGBA").save(OUT + name + ".png")

def heap(r, n, w, h, base):
    """Small round heaps piled on larger ones, flat underneath."""
    b = []
    for _ in range(n):
        x = r.normal(0, w * .42); top = h * max(.10, 1 - (x / w) ** 2) * r.uniform(.35, 1); q = r.uniform(.16, .34) * (1.25 - .5 * top / h)
        b.append((x, base + q * .55 + top * .62 * r.random() ** .6, r.normal(0, w * .28), q, 1.9))
    return np.array(b, np.float64)

SD = np.array([.12, .60, .79]); SD /= np.linalg.norm(SD); SUN, SKY, LOW = np.array([1.18, 1.10, .98]) * .72, np.array([.58, .69, .82]) * .52, np.array([.10, .12, .13])
def puff(i, W):
    r = np.random.default_rng(100 + i); lo, size, n = np.array([-1.5, -.95, -1.2]), np.array([3.0, 1.9, 2.4]), (330, 209, 264)
    g = fill(n, lo, size, np.concatenate([heap(r, 70, 1.0, 1.0 + .2 * (i % 2), -.5), heap(r, 24, .6, .7, -.42) * np.array([1, 1, 1, 1.35, 1])]), 10 * i + 3, .46); vox = size / np.array(n)
    a = march(g, depth(g, vox, SD, 1.8, 36), depth(g, vox, np.array([0., 1, 0]), 1.2, 16), lo, size, W, round(W * .64), np.array([0., 0, -4.6]), .31, 9., 260, 13., SD, SUN, SKY, LOW, 17., i, 0.); save(f"puff-{i}", a)

def sky(W):
    """A monsoon sky from among the clouds: heaps lit from behind and above, soft grey underneath, haze between them."""
    r = np.random.default_rng(12); lo, size, n = np.array([-6.5, -2.0, 0]), np.array([13., 5.4, 12.]), (800, 332, 560); b = []
    for _ in range(120): z = r.uniform(1.2, 11.5); x = r.uniform(-6.6, 6.6); b.append((x, -1.55 + .3 * r.random(), z, r.uniform(.6, 1.05), 1.4))
    for cx, cz, hh, w, k in ((-3.6, 5.6, 3.4, 1.5, 40), (3.9, 5.0, 3.2, 1.5, 40), (.5, 10, 3.0, 2.7, 95), (6., 8.6, 4.4, 1.6, 18), (-6.2, 9.0, 4.6, 1.8, 20)):
        for _ in range(k):
            x = r.normal(0, w * .5); y = r.random() ** .8 * hh * max(.15, 1 - (x / (w * 1.5)) ** 2); b.append((cx + x, -1.5 + y, cz + r.normal(0, .5), r.uniform(.5, .85) * (1.15 - .45 * y / hh), 1.2))
    g = fill(n, lo, size, np.array(b), 77, .62, 9.0); vox = size / np.array(n); eye = np.array([0., .35, -.8])
    a = march(g, depth(g, vox, SD, 3.4, 44) * .55, depth(g, vox, np.array([0., 1, 0]), 1.8, 18) * .5, lo, size, W, round(W * .625), eye, .62, 15., 620, 17., SD, SUN * 1.12, SKY, LOW, 9., 9, .05)
    H = a.shape[0]; v, u = np.mgrid[0:H, 0:W]; u = u / W * 2 - 1; v = v / H; t = np.clip(v / .7, 0, 1)[..., None]
    back = np.array([.60, .75, .87]) * (1 - t) + np.array([.90, .94, .955]) * t; glow = np.exp(-((u - .12) ** 2 * 2.4 + (v - .12) ** 2 * 5))[..., None]; back = back + (np.array([1.0, .985, .94]) - back) * glow * .9
    z = 1 - a[..., 3:4]; c = tone(a[..., :3] / np.maximum(a[..., 3:4], 1e-3)); im = np.clip(c * a[..., 3:4] + back * z, 0, 1); im = im + (1 - im) * .10
    Image.fromarray((im * 255 + r.random(im.shape)).clip(0, 255).astype(np.uint8)).save(OUT + "sky.png")

if __name__ == "__main__":
    k = float(sys.argv[2]) if len(sys.argv) > 2 else 1
    if sys.argv[1] == "puffs":
        for i in ([int(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else range(6)): puff(i, round(1024 * k)); print(i, flush=True)
    else: sky(round(1920 * k))
