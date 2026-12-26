"""rock.py scale spp : soil on top of broken, weathered rock. The cracks are wide where the rock is most weathered and close up lower down."""
from rl import *
from scipy.spatial import cKDTree
scale, spp = float(sys.argv[1]), int(sys.argv[2]); rnd = random.Random(9); random.seed(9); g = np.random.default_rng(12)
W, Hh, TOPZ = 16.0, 10.0, 4.0; MID = TOPZ - Hh / 2
s = start(1920, 1200, scale, spp, "kloofendal_overcast_puresky", .9, 0)
surf = lambda x: 3.05 - .035 * x + .08 * np.sin(x * .8 + 1); base = lambda x: 1.15 + .28 * np.sin(x * .7 + 2) + .16 * np.sin(x * 1.9)
# One solid body of rock with thin, uneven joints. A few steep ones start at the top; short ones branch off along the gently dipping beds.
# More of them, and wider, near the top; tighter below. Some are closed or end inside the rock, and stay dry.
def joint(x, z, dx, dz, long, w0, w1, bend=.22, seed=0):
    r = random.Random(seed); pts = [(x, z)]; ax, az = dx, dz; n = max(4, int(long / .16))
    for k in range(n): ax += r.gauss(0, bend) + (dx - ax) * .35; az += r.gauss(0, bend * .5) + (dz - az) * .35; q = math.hypot(ax, az); x += ax / q * .16; z += az / q * .16; pts.append((x, z))
    w = [w0 + (w1 - w0) * k / n for k in range(n + 1)]; w = [q * r.uniform(.55, 1.35) for q in w]; w[-1] = .001; return pts, w
MAIN = [joint(-3.1, float(base(-3.1)) + .1, .10, -1, 6.9, .075, .020, seed=1), joint(.55, float(base(.55)) + .1, .13, -1, 6.6, .085, .022, seed=2), joint(4.6, float(base(4.6)) + .1, -.10, -1, 3.9, .070, .012, seed=3)]
side = []
def off(m, at, dx, dz, long, w, seed): p = MAIN[m][0][at]; side.append(joint(*p, dx, dz, long, w, .006, .16, seed))
off(0, 9, 1, -.22, 1.9, .034, 11); off(0, 19, -1, .10, 1.7, .030, 12); off(0, 30, 1, -.28, 1.5, .024, 13); off(1, 7, -1, .20, 1.3, .038, 14); off(1, 15, 1, -.24, 2.1, .034, 15); off(1, 27, -1, .16, 1.6, .024, 16); off(2, 8, 1, -.2, 1.7, .032, 17); off(2, 17, -1, .22, 1.2, .024, 18)
for k, (x, d, l) in enumerate(((-6.0, .02, 1.5), (-5.0, .3, .8), (-1.6, -.2, 1.1), (1.8, .25, .9), (2.5, -.3, .7), (5.3, .1, 1.6), (6.6, -.2, 1.0), (-7.3, .2, .9), (-2.2, .4, .6), (4.4, .3, .8))): side.append(joint(x, float(base(x)) + .1, d, -1, l, .045, .008, .3, 30 + k))   # the broken top
dry = [joint(x, z, dx, dz, l, .016, .004, .12, 60 + k) for k, (x, z, dx, dz, l) in enumerate(((-7.2, -2.2, 1, -.2, 1.8), (-1.6, -3.0, 1, -.25, 1.2), (5.6, -1.6, -.3, -1, 1.5), (2.2, -4.0, 1, -.2, 2.2), (-5.4, -4.2, .15, -1, 1.2), (6.6, -3.6, 1, -.2, 1.0)))]
dots = np.array([(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, u + (v - u) * t) for pts, w in MAIN + side + dry for a, b, u, v in zip(pts, pts[1:], w, w[1:]) for t in np.arange(0, 1, .1)]); tree = cKDTree(dots[:, :2])
def cracks(X, Z):
    """How far each point is from the nearest crack wall; below 0 it is inside a crack."""
    x = X + .035 * fbm(X, Z, 2.4, 4) + .02 * fbm(X, Z, 7, 5); z = Z + .035 * fbm(X, Z, 2.4, 6) + .02 * fbm(X, Z, 7, 7); d, i = tree.query(np.stack([x.ravel(), z.ravel()], -1), k=6); return (d - dots[i, 2]).min(1).reshape(X.shape)
def wall(U, V):
    X = -9 + 18 * U; Z = base(X) + .12 - V * 8.2; e = cracks(X, Z); beds = Z + .22 * X
    return X, np.where(e > 0, -.13 + .05 * np.exp(-e / .05) - .09 * fbm(X, Z, .55, 11) - .035 * fbm(beds * 2, X * .4, 1.3, 12) - .03 * fbm(X, Z, 3, 13), np.minimum(.45, -.08 - e * 16)), Z
stone_ = pbr("rock_face_03", 4.6, 2.0, (1.12, 1.02, .88), .65, wide=True); inner = pbr("brown_mud_02", 1.0, 1.0, (.80, .58, .42), .9); nx, ny = (1500, 700) if scale > .5 else (900, 420); o = grid(0, 1, 0, 1, nx, ny, wall, stone_, name="rock"); o.data.materials.append(inner)
U, V = np.meshgrid((np.arange(nx - 1) + .5) / (nx - 1), (np.arange(ny - 1) + .5) / (ny - 1)); X = -9 + 18 * U; Z = base(X) + .12 - V * 8.2; o.data.polygons.foreach_set("material_index", (cracks(X, Z) < -.006).ravel().astype(int))
# Soil above
earth = pbr("brown_mud_02", 1.7, 1.5, (1.85, 1.28, .9), 1.0); rust = pbr("farm_soil", 1.5, 1.3, (1.55, 1.2, .95), .82); ochre = pbr("excavated_soil_wall", 2.2, 1.2, (1.25, 1.05, .8), .9); st = pbr("rock_face_03", 1.6, .9, (.98, .88, .74), .6)
lump = [crumb(k, m, 4, .30 + .07 * (k % 4), .72) for k, m in enumerate([earth, rust, ochre, earth, rust, earth])]; stone = [crumb(30 + k, st, 5, .3, .7) for k in range(4)]
grid(-9, 9, 0, 1, 300, 60, lambda X, V: (X, .42 + .08 * fbm(X, V * 2, 1.6, 4), base(X) - .1 + V * (surf(X) - base(X) + .06)), rust, name="behind")
for _ in range(5200):
    x = rnd.uniform(-8.6, 8.6); u = rnd.random(); z = base(x) + u * (surf(x) - base(x)); r = rnd.uniform(.05, .17) if rnd.random() < .9 else rnd.uniform(.18, .34)
    if z + r > surf(x) or z - r * .4 < base(x): continue
    put(rnd.choice(stone) if r > .16 and u < .35 else rnd.choice(lump), (x, .10 + rnd.uniform(-.08, .22), z), (r * rnd.uniform(1, 1.2), r * .8, r), (rnd.uniform(-.4, .4), rnd.random() * 6, rnd.uniform(-.4, .4)))
grid(-9, 9, .2, 5, 200, 60, lambda X, Y: surf(X) + .04 * fbm(X, Y, 2, 3), rust, name="floor"); gr = model("grass_medium_02"); tint("grass_medium_02", (.95, 1.35, .60), 1.45); m = model("moss_01"); ferns = model("fern_02")
for k in range(190): x, y = rnd.uniform(-8.4, 8.4), rnd.uniform(.1, 2.6); q = rnd.choice(gr); put(q, (x, y, float(surf(x)) - .04), rnd.uniform(.45, 1.1) / q["size"][2], (0, 0, rnd.random() * 6))
for k in range(70): x = rnd.uniform(-8, 8); q = rnd.choice(m); put(q, (x, rnd.uniform(-.1, 1), float(surf(x)) - .05), rnd.uniform(.3, .6) / q["size"][2], (0, 0, rnd.random() * 6))
backdrop((0, 14, 4), (60, 26), ((0, (.30, .42, .12)), (.42, (.52, .72, .26)), (.52, (.80, .95, .58)), (.66, (1.1, 1.18, 1.05)), (1, (1.3, 1.34, 1.36))), 4, 1.5, 1.6)
light("AREA", (-7, -12, 11), (0, 0, -1), 4600, 4, (1, .95, .86)); light("AREA", (9, -14, 2), (0, 0, -2), 1100, 7, (.88, .95, 1)); light("AREA", (0, -15, -9), (0, 0, -4), 800, 8, (1, .95, .88))
camera((0, -34, MID), (0, 0, MID), 36 * 34 / W, 1.6, (0, -.1, MID)); at = lambda x, z: [round(x / W + .5, 4), round((TOPZ - z) / Hh, 4)]; note("rock", {"size": [W, Hh, TOPZ], "joints": [[at(*p) for p in pts] for pts, w in MAIN + side]}); where("rock"); shoot("rock-dry")
