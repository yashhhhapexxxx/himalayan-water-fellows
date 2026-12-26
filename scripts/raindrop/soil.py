"""soil.py scale spp [wet] : inside the ground, like a museum cutaway. One front layer of crumbs, grains and stones with real gaps between."""
from rl import *
from scipy import ndimage as ni
scale, spp = float(sys.argv[1]), int(sys.argv[2]); rnd = random.Random(7); random.seed(7)
W, Hh, TOPZ = 16.0, 14.4, 3.2; MID = TOPZ - Hh / 2
s = start(2240, 2016, scale, spp, "kloofendal_overcast_puresky", .9, 0)
surf = lambda x: -.045 * x + .10 * np.sin(x * .8 + 1) + .05 * np.sin(x * 2.1)   # the ground falls gently to the right
HOLE = [(1.75, .4), (1.8, -.9), (1.45, -2.3), (1.85, -3.8), (2.2, -5.2), (1.9, -6.7), (2.25, -8.3)]
hx = lambda z: np.interp(-z, [-p[1] for p in HOLE], [p[0] for p in HOLE]); hr = lambda z: .40 * np.clip((z + 8.9) / 1.2, 0, 1)
ROOT = [(-3.3, .1, 6), (-3.25, .05, 1.2), (-3.1, 0, .3), (-2.95, -.1, -1.0), (-2.7, -.12, -2.4), (-2.95, -.12, -3.9), (-2.55, -.1, -5.4), (-2.75, -.05, -6.9), (-2.4, 0, -8.6)]
rx = lambda z: np.interp(-z, [-p[2] for p in ROOT], [p[0] for p in ROOT]); rr = lambda z: np.interp(-z, [-1, 0, 4, 8.6, 8.7], [.42, .34, .2, .07, 0])
# Pack the front layer: largest first, each in the space that is left, always leaving a gap
q = .025; X, Z = np.meshgrid(np.arange(-9, 9, q), np.arange(-12.4, .9, q)); free = np.minimum(surf(X) - Z, 9.0)
free = np.minimum(free, np.where(Z > -9, np.abs(X - hx(Z)) - hr(Z), 9)); free = np.minimum(free, np.abs(X - rx(Z)) - rr(Z))
g = np.random.default_rng(3); grains = []
def fill(r0, r1, n, gap):
    global free
    for _ in range(n):
        want = g.uniform(r0, r1); ok = np.flatnonzero(free.ravel() > want + gap)
        if not len(ok): continue
        k = ok[g.integers(len(ok))]; x, z = X.flat[k], Z.flat[k]; room = free.flat[k]; r = min(room - gap, r1, max(want, (room - gap) * g.uniform(.62, 1)))
        grains.append((x, z, r)); free = np.minimum(free, np.hypot(X - x, Z - z) - r)
fill(.95, 1.2, 4, .09); fill(.6, .85, 22, .08); fill(.38, .6, 120, .07); fill(.24, .38, 600, .06); fill(.14, .24, 1800, .05); fill(.08, .14, 4200, .035); fill(.045, .085, 9000, .028)
print("grains", len(grains))
earth = pbr("brown_mud_02", 1.7, 1.5, (1.75, 1.22, .86), 1.0); rust = pbr("farm_soil", 1.5, 1.3, (1.55, 1.2, .95), .82); ochre = pbr("excavated_soil_wall", 2.2, 1.2, (1.25, 1.05, .8), .9)
grit = pbr("rock_face_03", 1.6, .8, (.95, .78, .60), .7); quartz = pbr("rock_face_03", 2.4, .5, (1.15, 1.0, .82), .6, rough=.35); stone = pbr("rock_boulder_cracked", 3.2, .8, (.27, .215, .165), .7); stone2 = pbr("rock_face_03", 2.6, 1.0, (.62, .55, .46), .5)
dark = pbr("farm_soil", 1.2, 1.4, (1.35, .98, .70), .9)
lump = [crumb(i, m, 5, .30 + .07 * (i % 4), .72) for i, m in enumerate([earth, rust, ochre, earth, rust, earth, ochre, rust, earth, earth, rust, earth, ochre, earth])]; grain = [crumb(40 + i, m, 4, .22, .8) for i, m in enumerate([grit, quartz, grit, stone2, earth, grit])]; big = [crumb(60 + i, m, 6, .24, .85) for i, m in enumerate([stone, stone2, stone])]
for x, z, r in grains:
    if r > .92: o = rnd.choice(big)
    elif r > .3: o = rnd.choice(lump) if rnd.random() < .95 else rnd.choice(big)
    else: o = rnd.choice(lump) if rnd.random() < .9 else rnd.choice(grain)
    put(o, (x, rnd.uniform(-.06, .06), z), (r * rnd.uniform(.98, 1.16), r * .8, r * rnd.uniform(.9, 1.1)), (rnd.uniform(-.4, .4), rnd.random() * 6, rnd.uniform(-.4, .4)))
grid(-10, 10, -13.5, 1.2, 420, 330, lambda X, Y: (X, 1.02 + .08 * fbm(X, Y, 1.6, 4) + .9 * ss(Y - surf(X), -.05, .1), np.minimum(Y, surf(X) - .02)), dark, name="behind")
# Behind the front layer the ground goes on: smaller crumbs in half shade
for _ in range(15000):
    x, z = rnd.uniform(-8.6, 8.6), rnd.uniform(-12, .2); r = rnd.uniform(.06, .22)
    if z + r > surf(x) - .02 or (z > -8.9 and abs(x - hx(z)) < hr(z) + r + .02): continue
    put(rnd.choice(lump), (x, .66 + rnd.uniform(-.12, .16), z), r, (rnd.random() * 6, rnd.random() * 6, 0))
# The old root hole: a crumbly channel, open at the top, wider at its mouth, its back wall made of the same earth
def channel(U, V): zc = np.interp(V, [0, 1], [.35, -8.9]); a = U * math.pi; h = hr(zc) * (1 + .55 * np.exp(-(surf(hx(zc)) - zc).clip(0) / .22)); x = hx(zc) + h * 1.08 * np.cos(a) + .05 * fbm(U * 5, V * 38, 1, 5); return x, .12 + h * 1.75 * np.sin(a) + .05 * fbm(U * 9, V * 70, 1, 6), np.minimum(zc, surf(x) - .01)
grid(0, 1, 0, 1, 60, 380, channel, pbr("brown_mud_02", 1.2, 1.6, (1.15, .78, .52), 1.0), name="old root hole")
for _ in range(1500):
    v, a = rnd.random(), rnd.uniform(.12, .88) * math.pi; z = -.05 - v * 8.5; h = float(hr(z)); r = rnd.uniform(.025, .075)
    if z + r < surf(hx(z)) - .05: put(rnd.choice(lump), (float(hx(z)) + h * 1.0 * math.cos(a), .12 + h * 1.65 * math.sin(a), z), r, (rnd.random() * 6, rnd.random() * 6, 0))
bark = pbr("bark_willow", .8, .9, (2.0, 1.5, 1.1), .9); pale = pbr("bark_willow", .5, .6, (4.2, 3.1, 2.1), .9)
tube(ROOT, [.5, .44, .40, .32, .27, .22, .16, .1, .05], bark)
def branch(p, d, r, steps, depth):
    pts = wander(p, d, steps, .22, .26, rnd, (0, .0 if p[1] > -.5 else .05, -.05)); pts = [q for q in pts if abs(q[0] - hx(q[2])) > .6 and q[2] < surf(q[0]) - .2]
    if len(pts) < 4: return
    tube(pts, r, pale)
    if depth:
        for q in pts[2::2]: branch(q, (rnd.uniform(-1, 1), rnd.uniform(-.2, .2), rnd.uniform(-.8, .3)), r * .45, rnd.randint(5, 9), depth - 1)
for z, d in ((-.9, -1), (-1.7, 1), (-2.8, -1), (-3.7, 1), (-4.9, -1), (-5.9, 1), (-7.2, -1)): branch((float(rx(z)), -.45, z), (d, -.12, -.45), .075, 11, 2)
# On top: thin litter, moss and a few seedlings, open where the drop will land
dry = leaf_mat("litter", (.14, .06, .025), (.52, .27, .11), .5, .15); L = leaves(18, dry, 1.25, 3)
for k in range(300):
    x, y = rnd.uniform(-8.6, 8.6), rnd.uniform(-.7, 3.2)
    if y < .9 and (abs(x - 1.75) < .75 or abs(x + .25) < .75): continue
    put(rnd.choice(L), (x, y, float(surf(x)) + .05 + rnd.random() ** 2 * .22), rnd.uniform(.6, 1.0), (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.random() * 6))
grid(-10, 10, .3, 6, 200, 60, lambda X, Y: surf(X) + .04 * fbm(X, Y, 2, 3), rust, name="floor")
m = model("moss_01"); ferns = model("fern_02")
for k in range(70):
    x = rnd.uniform(-8, 8)
    if abs(x - 1.75) < .8 or abs(x + .25) < .8: continue
    o = rnd.choice(m); put(o, (x, rnd.uniform(-.4, 1), float(surf(x)) - .05), rnd.uniform(.45, .95) / o["size"][2], (0, 0, rnd.random() * 6))
for x, y, k in ((-6.4, 1.6, 3.0), (5.6, 1.8, 3.2), (7.4, 1.2, 2.6), (-4.9, 2.6, 2.6), (3.9, 2.7, 2.4)): put(rnd.choice(ferns), (x, y, float(surf(x))), k, (0, 0, rnd.random() * 6))
backdrop((0, 14, 4), (60, 26), ((0, (.30, .42, .12)), (.42, (.52, .72, .26)), (.52, (.80, .95, .58)), (.66, (1.1, 1.18, 1.05)), (1, (1.3, 1.34, 1.36))), 4, 1.5, 1.6)
light("AREA", (-7, -12, 11), (0, 0, -2), 4200, 5, (1, .95, .86)); light("AREA", (9, -14, 2), (0, 0, -4), 1100, 7, (.88, .95, 1)); light("AREA", (0, -15, -12), (0, 0, -8), 900, 8, (1, .93, .85))
camera((0, -34, MID), (0, 0, MID), 36 * 34 / W, 1.6, (0, -.35, MID))
def spot2(P): return [[round(p[0] / W + .5, 4), round((TOPZ - p[1]) / Hh, 4)] for p in P]
note("soil", {"size": [W, Hh, TOPZ], "hole": spot2(HOLE), "root": spot2([(p[0], p[2]) for p in ROOT]), "grains": [[*spot2([(x, z)])[0], round(r / W, 4)] for x, z, r in grains]})
where("soil"); shoot("soil-dry")
