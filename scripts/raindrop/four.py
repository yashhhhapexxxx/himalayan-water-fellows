"""four.py forest|field|road|roof|tree scale spp data|dry|wet|sun ... : the same rain on four kinds of ground, each a slice cut from the hillside.
Same camera, same light, same size, so the difference is what the learner sees. The cut front shows what happens below."""
from rl import *
kind, scale, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); number = ("forest", "field", "road", "roof", "tree").index(kind); random.seed(11 + 7 * number); rnd = random.Random(11 + 7 * number); G = np.random.default_rng(5)
s = start(1920, 1200, scale, spp, "kloofendal_overcast_puresky", 1.0, .6); s.cycles.transparent_max_bounces = 16
one = lambda f, x, y: float(f(np.array([[float(x)]]), np.array([[float(y)]]))[0, 0])
earth = pbr("brown_mud_02", .55, 1.4, (1.9, 1.32, .92), 1.0); rust = pbr("farm_soil", .5, 1.3, (1.6, 1.22, .95), .85); ochre = pbr("excavated_soil_wall", .8, 1.2, (1.3, 1.08, .82), .9); humus = pbr("farm_soil", .4, 1.5, (1.0, .72, .52), .9)
st1 = pbr("rock_face_03", .35, .9, (.95, .90, .82), .6); st2 = pbr("rock_boulder_cracked", .5, .8, (.62, .60, .56), .5); bark = pbr("bark_willow", .3, 1.2, (2.0, 1.55, 1.15), .85); rootm = pbr("bark_willow", .2, .8, (3.6, 2.7, 1.9), .9)
lump = [crumb(i, m, 4, .30 + .07 * (i % 4), .72) for i, m in enumerate([earth, rust, earth, ochre, earth, rust])]; dark_ = [crumb(20 + i, humus, 4, .4, .75) for i in range(4)]; stones = [crumb(40 + i, m, 5, .22, .7) for i, m in enumerate([st1, st2, st1, st2, st1])]
J = {}; grass = model("grass_medium_02"); tint("grass_medium_02", (.95, 1.35, .60), 1.45); turf = model("grass_bermuda_01"); ferns = model("fern_02"); moss = model("moss_01"); mossy = model("rock_moss_set_01")
def stand(o, x, y, f, tall, lean=.12): put(o, (x, y, one(f, x, y) - .008), min(tall / o["size"][2], 1.7 * tall / max(o["size"])), (rnd.uniform(-lean, lean), rnd.uniform(-lean, lean), rnd.random() * 6.3))
def cutface(f, x0=-2.6, x1=2.6, top=lambda x: 0 * x, humus_=.10, skip=lambda x, z: False, crumbs=1500):
    """The cut front: dark soil with roots on top, warmer soil below, with crumbs and stones bedded in it."""
    def g(U, V): X = x0 + (x1 - x0) * U; Zt = f(X, 0 * X + .002) - top(X); return X, .012 + .022 * fbm(X + 3.7 * number, V * 3, 5, 8), Zt - V * 1.3
    o = grid(0, 1, 0, 1, 520, 150, g, earth, name="face"); o.data.materials.append(humus); o.data.transform(Matrix.Translation((-1.37 * number, 0, 0))); o.location.x = 1.37 * number; n = len(o.data.polygons); o.data.polygons.foreach_set("material_index", ((np.arange(n) // 519) / 149 * 1.3 < humus_ * (1 + .35 * np.sin(np.arange(n) % 519 * .067 + number * 2))).astype(int))
    for _ in range(crumbs):
        x = rnd.uniform(x0, x1); d = rnd.random() ** 1.1 * 1.0 + .012; z = one(f, x, 0) - float(top(np.array(x))) - d; r = rnd.uniform(.006, .026) if rnd.random() < .93 else rnd.uniform(.03, .055)
        if d < r * 1.1 or skip(x, z): continue
        if r > .016: J.setdefault("stones", []).append((x, 0, z, r))
        put(rnd.choice(stones) if r > .03 or rnd.random() < .10 else rnd.choice(dark_ if d < humus_ else lump), (x, .006 + rnd.uniform(-.004, .012), z), (r * rnd.uniform(1, 1.25), r * .7, r), (rnd.uniform(-.5, .5), rnd.random() * 6, rnd.uniform(-.5, .5)))
def fine_roots(f, x0, x1, n, long=9):
    for _ in range(n):
        x = rnd.uniform(x0, x1); p = wander((x, -.004, one(f, x, 0) - .02), (rnd.uniform(-.7, .7), 0, -1), rnd.randint(5, long), .035, .3, rnd, (0, 0, -.08)); tube([(q[0], -.012, q[2]) for q in p], rnd.uniform(.0016, .0042), rootm)
rocks = model("rock_07") + model("namaqualand_stones_01")
fall = lambda X: -.055 * X   # everything drains to the right
if kind in ("forest", "tree"):
    litter = pbr("dry_decay_leaves", .5, 1.3, (1.25, 1.0, .74), .9); hl = height_tex("dry_decay_leaves", .5)
    f = lambda X, Y: fall(X) + .028 * fbm(X, Y, 1.1, 2) + .02 * hl(X, Y) + .10 * np.maximum(Y - .7, 0)
    grid(-3.4, 3.4, 0, 5, 420, 320, f, litter, name="floor"); cutface(f, humus_=.19); fine_roots(f, -1.6, 1.6, 46, 13)
    dry = leaf_mat("litter", (.20, .085, .035), (.62, .33, .13), .5, .15); L = leaves(22, dry, .125, 5)
    clear = (.12, .20)
    for k in range(4600):
        x, y = rnd.uniform(-2.2, 2.2), rnd.random() ** 1.4 * 3.4 - .012
        if y < .12 and clear[0] - .05 < x < clear[1] + .03: continue
        put(rnd.choice(L), (x, y, one(f, x, y) + .004 + rnd.random() ** 1.6 * (.062 if y < .5 else .05)), rnd.uniform(.55, 1.0), (rnd.uniform(-.35, .35), rnd.uniform(-.35, .35), rnd.random() * 6.3))
    for x, y, h_ in ((-.86, .55, .34), (.72, .62, .36), (-.42, 1.05, .32), (1.12, 1.2, .42), (.28, 1.35, .34), (-1.2, 1.3, .42), (.02, 2.1, .45), (.85, 2.3, .5), (-.9, 2.5, .5)): o = rnd.choice(ferns); stand(o, x, y, f, h_, .1)
    for k in range(60): x, y = rnd.uniform(-1.3, 1.3), rnd.uniform(.0, 1.2); stand(rnd.choice(moss), x, y, f, rnd.uniform(.03, .06)) if abs(x - .16) > .12 else None
    for x, y, q in ((-.62, .34, .10), (.52, .30, .085), (1.0, .75, .14)): put(rnd.choice(mossy), (x, y, one(f, x, y) - .03), q, (0, 0, rnd.random() * 6))
    def trunk(x, y, r, lean=0):
        def t(U, V): a = U * 2 * math.pi; z = V * 5 - .1; k = r * (1 + .9 * np.exp(-z / .16) * (.6 + .4 * np.sin(a * 5 + x))) * (1 + .06 * fbm(U * 24, V * 9, 1, int(x * 9 + 50))); return x + k * np.cos(a) + lean * z, y + k * np.sin(a), z + one(f, x, y)
        grid(0, 1, 0, 1, 160, 260, t, trunkm, name="trunk")
    trunkm = pbr("bark_willow", .8, 1.6, (1.9, 1.6, 1.25), .8)
    for t_ in ((-1.02, 1.0, .10, -.02), (1.2, 1.9, .13, .03), (-.35, 2.7, .12, .01), (.55, 3.4, .12, -.02), (-1.7, 2.6, .15, .02), (2.1, 3.1, .14, 0), (.05, 4.4, .13, .02)): trunk(*t_)
    green = leaf_mat("fresh", (.045, .135, .028), (.19, .33, .065), .50, .30); GL = leaves(12, green, .20, 9, .5, .03, True)
if kind == "forest":
    twig = [(-1.35, .06, .64), (-.95, .04, .60), (-.62, .03, .55), (-.36, .02, .49), (-.10, .02, .42)]; twig = [(x, y, z - .07) for x, y, z in twig]; tube(twig, .012, bark); hold = []
    for i, (p, q, r) in enumerate((((-.11, .02, .43), 1.75, (.55, .24, -.05)), ((-.24, .02, .465), 1.6, (.75, .10, .75)), ((-.30, .0, .475), 1.6, (.45, .28, -.95)), ((-.46, .03, .515), 1.75, (.65, .05, .9)), ((-.53, .0, .53), 1.6, (.4, .3, -1.05)), ((-.72, .03, .565), 1.65, (.6, .1, 1.0)), ((-.80, .0, .58), 1.7, (.4, .25, -1.0)), ((-1.0, .03, .605), 1.7, (.6, .1, .85)))):
        o = put(GL[i], (p[0], p[1], p[2] - .07), q, r); C.view_layer.update(); hold += [tuple(o.matrix_world @ o.data.vertices[a * 13 + 6].co + Vector((0, -.003, .006))) for a in (14, 24, 33)]; tips = [tuple(o.matrix_world @ o.data.vertices[40 * 13 + 6].co)]; J.setdefault("tips", []).extend(tips)
    J["leaf"] = hold; soak = [(x, 0, one(f, x, 0)) for x in (.16, -.42, .55, -.05, .86, -.75)]; J["soak"] = soak
if kind == "tree":
    stem = [(.02, .03, one(f, .02, .03) - .03), (.0, .02, .12), (.03, .02, .25), (.01, .02, .37), (.04, .02, .48)]; tube(stem, [.024, .020, .016, .012, .006], bark)
    for i in range(17):
        z = .13 + i * .0212 + rnd.uniform(-.008, .008); side = 1 if i % 2 else -1; sx = float(np.interp(z, [p[2] for p in stem], [p[0] for p in stem])); up = .05 + .60 * (i / 16) ** 1.5 + rnd.uniform(-.38, .30); tilt = rnd.uniform(.45, 1.25); k = (1.25 - .55 * i / 16) * rnd.uniform(.72, 1.18)
        o = put(GL[i % 12], (sx, .012, z), k); o.rotation_mode = "QUATERNION"; ax = Vector((side * math.cos(up), rnd.uniform(-.30, .12), math.sin(up))).normalized(); face_ = Vector((0, -math.sin(tilt), math.cos(tilt))); yy = face_.cross(ax).normalized(); zz = ax.cross(yy).normalized(); o.rotation_quaternion = Matrix((ax, yy, zz)).transposed().to_quaternion()
        C.view_layer.update(); J.setdefault("leaves", []).append(tuple(o.matrix_world @ o.data.vertices[24 * 13 + 6].co))
    tap = [(.02, -.012, one(f, 0, 0) + .02), (.03, -.016, -.12), (.0, -.016, -.26), (.04, -.016, -.42), (.01, -.012, -.56)]; tube(tap, [.03, .022, .016, .010, .004], rootm)
    for z, d in ((-.05, -1), (-.09, 1), (-.16, -1), (-.22, 1), (-.30, -1), (-.36, 1)):
        p = wander((.02, -.014, z), (d, 0, -.45), 11, .045, .15, rnd, (0, 0, -.03)); p = [(q[0], -.014, q[2]) for q in p]; tube(p, .0095, rootm); J.setdefault("roots", []).append(p)
        for q in p[3::3]: r = wander(q, (d * .4, 0, -1), 6, .03, .3, rnd); tube([(w_[0], -.014, w_[2]) for w_ in r], .0035, rootm)
    J["stem"] = [*tap[::-1], *stem]
if kind == "field":
    E_ = .50; LOW = -.46
    lip = lambda X, Y: .035 * np.exp(-((X - E_ + .05) / .035) ** 2) * (1 - 1.0 * np.exp(-((Y - .10) / .055) ** 4))
    hs = height_tex("brown_mud_02", .5); hf = height_tex("farm_soil", .7)
    def f(X, Y): e = E_ + .03 * np.sin(Y * 2.2); z = lip(X, Y) + .024 * (hs(X, Y) - .5) + .034 * (hf(X, Y) - .5) - .036 * np.exp(-((X + .02) / .36) ** 2 - ((Y - .36) / .22) ** 2) - .030 * np.exp(-((Y - .10 - .22 * ss(-X, -.42, .02)) / .045) ** 2) * ss(X, .0, .16) + .012 * np.exp(-(Y / .035) ** 2) * (X < E_ - .02) + .008 * fbm(X, Y, 3, 1); return z + (LOW - z - .04 * (X - E_) - .022 * np.exp(-((X - .74) / .13) ** 2 - ((Y - .12) / .12) ** 2)) * ss(X - e, -.005, .055)
    grid(-3.2, 3.2, 0, 6, 620, 380, f, earth, name="bed"); cutface(f, humus_=.14, skip=lambda x, z: x > E_ - .05 and z > LOW); fine_roots(f, -1.5, .35, 24, 8)
    dst = pbr("rock_face_03", .4, 1.0, (1.0, .95, .86), .5)
    for row in range(6):   # dry-stone wall that holds the terrace up
        y = -.02
        while y < 5: w = rnd.uniform(.08, .15); o = rnd.choice(rocks); put(o, (E_ + .055 + .03 * math.sin(y * 2.2) - row * .006 + rnd.uniform(-.008, .008), y + w * .4, LOW + .035 + row * .075), (w / max(o["size"]) * 1.15,) * 3, (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.choice([0, math.pi]) + math.pi / 2 + rnd.uniform(-.4, .4)), rnd.choice([dst, dst, st2])); y += w * .8
    for row in range(13):
        for k in range(17):
            x, y = -1.6 + k * .125 + rnd.uniform(-.03, .03), .28 + row * .26 + rnd.uniform(-.03, .03)
            if x > E_ - .10 or rnd.random() < .08 or (row == 0 and -.42 < x < .2): continue
            stand(rnd.choice(grass), x, y, f, rnd.uniform(.28, .42), .08)
    for k in range(5): stand(rnd.choice(grass), -.55 - k * .16 + rnd.uniform(-.02, .02), .05 + .05 * (k % 2), f, rnd.uniform(.24, .32), .06)
    for k in range(420):
        x, y = rnd.uniform(.70, 2.8), rnd.uniform(.12, 4.5); stand(rnd.choice(grass), x, y, f, rnd.uniform(.12, .32), .1)
    for k in range(60): stand(rnd.choice(turf), E_ - rnd.uniform(.0, .07), rnd.uniform(.16, 4), f, rnd.uniform(.03, .07))
    for k in range(90): x, y = rnd.uniform(-1.4, .4), rnd.uniform(.02, 1.4); o = rnd.choice(rocks); put(o, (x, y, one(f, x, y) - .002), rnd.uniform(.008, .026) / max(o["size"]), (rnd.random() * 6,) * 3, dst)
    bush = model("shrub_04") + ferns   # the far end of the terrace, under bushes
    for k in range(70): x = rnd.uniform(-3.1, 3.1); stand(rnd.choice(bush), x, rnd.uniform(3.9, 5.6), f, rnd.uniform(.5, .95) * (1.25 if x > E_ else 1), .1)
    J.update(soak=[(x, 0, one(f, x, 0)) for x in (-.06, -.5, .22, -.8, -.28)], spill=[(.10, .26, -.006), (.28, .14, -.006), (.44, .10, -.006), (.53, .09, -.010), (.60, .07, -.06), (.645, .06, -.20), (.67, .06, -.35), (.70, .07, LOW), (.92, .10, LOW - .014), (1.3, .10, LOW - .03)], crop=[(-.71, .06, .16)], pool=[(-.02, .36, -.012)])
if kind == "road":
    tar = pbr("asphalt_02", 2.6, 1.0, (1.45, 1.47, 1.5), .5); tarcut = pbr("asphalt_02", .3, 1.4, (.62, .62, .64), .5); con = pbr("concrete_wall_008", .9, .9, (1.35, 1.32, 1.25), .5); K = .40
    cross = lambda x: -.045 * (x - K) - .0
    ht = height_tex("asphalt_02", .9)
    grid(-3.2, K, -.006, 7, 460, 460, lambda X, Y: cross(X) + .004 * (ht(X, Y) - .5), tar, name="tar"); grid(0, 1, 0, 1, 500, 24, lambda U, V: (-2.8 + (K + 2.8) * U, -.004 + .006 * fbm(U * 60, V * 3, 1, 3), cross(-2.8 + (K + 2.8) * U) - V * .075), tarcut, name="tar edge")
    f = lambda X, Y: np.where(X < .84, cross(X) - .01, .05 + .34 * ss(X, .86, 1.7) + .02 * fbm(X, Y, 3, 4) + 0 * Y)
    for _ in range(2600):   # broken stone under the tar
        x = rnd.uniform(-1.7, K - .03); z = cross(x) - .075 - rnd.uniform(.012, .15); put(rnd.choice(stones), (x, .004 + rnd.uniform(-.004, .006), z), rnd.uniform(.012, .026), (rnd.random() * 6,) * 3)
    grid(0, 1, 0, 1, 60, 10, lambda U, V: (-2.8 + (K + 2.8) * U, 0 * U + .014, cross(-2.8 + (K + 2.8) * U) - .06 - V * .2), humus, name="bed")
    under = lambda x: np.where(x < K, .235, np.where(x < .85, .31, 0.0)); cutface(f, top=under, humus_=.0, skip=lambda x, z: False); cutface(f, .85, 2.6, humus_=.08, crumbs=420); fine_roots(f, .9, 1.5, 12, 6)
    # Concrete side drain, cut across so its water shows
    prof = [(K, .0), (K + .045, .0), (K + .055, -.22), (.755, -.22), (.765, .045), (.85, .045), (.85, -.33), (K, -.33)]; m = D.meshes.new("drain"); n = len(prof); m.from_pydata([(x, y, z) for y in (-.01, 7) for x, z in prof], [], [tuple(range(n))[::-1]] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]); m.update(); m.materials.append(con); o = D.objects.new("drain", m); C.collection.objects.link(o); o.modifiers.new("b", "BEVEL").width = .006
    grid(.846, 3.4, -.004, 6, 260, 420, f, earth, name="verge")
    for k in range(240): x, y = .88 + rnd.random() ** 1.5 * 1.7, rnd.random() ** 1.3 * 5 + .02; stand(rnd.choice(grass if rnd.random() < .7 else turf), x, y, f, rnd.uniform(.08, .30))
    for k in range(16): stand(rnd.choice(ferns), rnd.uniform(1.15, 2.2), rnd.uniform(.8, 4), f, rnd.uniform(.2, .4))
    for k in range(26): stand(rnd.choice(ferns), rnd.uniform(-3, 2), rnd.uniform(6.6, 7.4), lambda X, Y: 0 * X - .15, rnd.uniform(.6, 1.0))
    for k in range(50): x, y = rnd.uniform(.9, 2), rnd.uniform(.02, 2); o = rnd.choice(rocks); put(o, (x, y, one(f, x, y)), rnd.uniform(.03, .09) / max(o["size"]), (rnd.random() * 6,) * 3)
    J.update(run=[(x, .03, float(cross(x)) + .006) for x in (-1.0, -.6, -.2, .1, .3, K)] + [(K + .05, .03, -.02), (K + .06, .03, -.12), (K + .11, .03, -.195), (.62, .03, -.195)], drain=[(.62, .03, -.195)], back=[(.6, y, -.15) for y in (.03, .5, 1.2, 2.4)])
if kind == "roof":
    slate = [pbr("rock_face_03", .5, .7, t, .3) for t in ((1.05, 1.18, 1.30), (1.30, 1.38, 1.42), (.90, 1.04, 1.18), (1.36, 1.32, 1.24))]; wood = pbr("bark_willow", .3, .6, (2.0, 1.5, 1.1), .8); wallm = pbr("stacked_stone_wall", 1.0, 1.5, (1.35, 1.3, 1.2), .5)
    EX, EZ, PI_ = -.10, .36, math.radians(24); rp = lambda d, y, up=0: (EX - d * math.cos(PI_) + up * math.sin(PI_), y, EZ + d * math.sin(PI_) + up * math.cos(PI_))
    yard_ = pbr("brown_mud_02", .56, 1.4, (2.7, 1.95, 1.38), 1.0); f = lambda X, Y: -.055 * X * (X > -.1) + .018 * fbm(X, Y, 2.4, 4) + .012 * fbm(X, Y, 8, 5) - .030 * np.exp(-((X - EX - .03) / .07) ** 2)
    grid(-3, 3.2, 0, 6, 560, 480, f, yard_, name="yard"); cutface(f, humus_=.09); fine_roots(f, .1, 1.5, 16, 7)
    def slab(w, l, th, seed):
        bpy.ops.mesh.primitive_cube_add(size=1); o = C.object; o.scale = (l, w, th); bpy.ops.object.transform_apply(scale=True); b = o.modifiers.new("s", "SUBSURF"); b.subdivision_type = "SIMPLE"; b.levels = b.render_levels = 4
        q = o.modifiers.new("d", "DISPLACE"); q.texture = D.textures.new("t", "CLOUDS"); q.texture.noise_scale = .06; q.strength = .010; q.texture_coords = "GLOBAL" if False else "LOCAL"; o.data.materials.append(slate[seed % 4]); o.hide_render = True; o["w"] = w; return o
    kinds = [slab(rnd.uniform(.15, .25), .30, rnd.uniform(.012, .018), i) for i in range(18)]
    for row in range(9):
        y = -.02
        while y < 5.5: o = rnd.choice(kinds); w = o["w"]; put(o, rp(row * .155 + .115 + rnd.uniform(-.01, .01), y + w / 2, .016 + rnd.uniform(0, .004)), 1, (rnd.uniform(-.01, .01), PI_ - .06 + rnd.uniform(-.01, .01), rnd.uniform(-.03, .03))); y += w * .985
    for y in np.arange(.03, 5.5, .45): tube([rp(-.0, y, -.035), rp(.8, y, -.035), rp(1.6, y, -.035)], .024, wood, False)
    WX = EX - .26
    def wall(U, V): return WX - 2.4 + 2.4 * U, .05 + .02 * (hw(U * 2.4, V) - .5), -.05 + V * np.minimum(1, EZ + .06 + (EX - (WX - 2.4 + 2.4 * U)) * math.tan(PI_))
    hw = height_tex("stacked_stone_wall", 1.0); grid(0, 1, 0, 1, 420, 190, wall, wallm, name="gable"); grid(0, 1, 0, 1, 400, 120, lambda U, V: (WX + .02 * (hw(U * 5, V * .5) - .5), .05 + U * 5, -.05 + V * .6), wallm, name="side wall")
    pave = [crumb(70 + i, slate[i % 4], 5, .10, .9) for i in range(5)]
    for ix in range(7):
        for iy in range(12): x, y = .30 + ix * .24 + (iy % 2) * .1, .34 + iy * .23; put(rnd.choice(pave), (x + rnd.uniform(-.02, .02), y, one(f, x, y) - .008), (.12, .11, .022), (0, 0, rnd.random() * 6))
    for k in range(80): x, y = rnd.uniform(-.3, 1.6), rnd.random() * 2 + .01; o = rnd.choice(rocks); put(o, (x, y, one(f, x, y) - .002), rnd.uniform(.01, .035) / max(o["size"]), (rnd.random() * 6,) * 3, st1)
    for k in range(46): x, y = rnd.choice([rnd.uniform(-.34, -.22), rnd.uniform(.2, 1.7)]), rnd.random() * 3 + .02; stand(rnd.choice(turf + grass), x, y, f, rnd.uniform(.04, .12))
    for k in range(26): stand(rnd.choice(ferns), rnd.uniform(.7, 2.6), rnd.uniform(3.0, 5), f, rnd.uniform(.35, .6))
    X0 = EX + .03; J.update(run=[rp(d, .04, .034) for d in (1.1, .8, .5, .25, .05, -.01)] + [(X0, .04, .30), (X0 + .008, .04, .12), (X0 + .012, .04, one(f, X0, .04) + .005)], eave=[rp(-.02, y, .02) for y in np.arange(.03, 4.5, .07)], strip=[(X0 + .01, y, one(f, X0, y)) for y in np.arange(.03, 4.5, .07)], soak=[(x, 0, one(f, x, 0)) for x in (X0, X0 + .1, X0 + .22)], after=[(x, .03, one(f, x, .03) + .006) for x in (X0 + .02, .1, .3, .55, .8, 1.1)])
# A bright valley far behind, out of focus
backdrop((0, 9, 1.6), (30, 15), ((0, (.22, .36, .10)), (.40, (.42, .64, .22)), (.55, (.66, .84, .46)), (.68, (.96, 1.05, .94)), (1, (1.18, 1.24, 1.28))), 4, 1.25, 1.6)
light("AREA", (-2.2, -2.6, 3.2), (0, .2, 0), 185, 1.4, (1, .95, .86)); light("AREA", (2.4, -3.2, .8), (0, 0, -.2), 46, 1.8, (.90, .96, 1)); light("AREA", (.6, 3.2, 2.6), (0, .5, 0), 90, 1.6, (1, .97, .90))
camera((0, -3.4, 1.02), (0, .1, .165 if kind in ("forest", "tree") else .115), 55, 5.6, (0, .02, .1))
grid2 = [(x, .002, one(f, x, 0)) for x in np.linspace(-1.15, 1.15, 41)]
if kind == "road": grid2 = [(x, .002, float(cross(x)) if x < K else (-.195 if x < .765 else .05)) for x in np.linspace(-1.15, 1.15, 41)]
r3 = random.Random(3); land = [(x, y, max(one(f, x, y), -.012 if kind == "field" and x < .45 else -9)) for x, y in ((r3.uniform(-1.05, 1.05), .02 + r3.random() ** 1.5 * 1.5) for _ in range(140))]
J["surface"], J["ground"] = grid2, land; note(kind, {k: ([spots(p) for p in v] if k == "roots" else [[*spots([p[:3]])[0][:3], round(p[3], 3)] for p in v] if k == "stones" else spots(v)) for k, v in J.items()})
if "data" in sys.argv: where(kind)
if "dry" in sys.argv: shoot(kind + "-dry")
if "sun" in sys.argv: q = light("SUN", (3, 2, 4), (0, 0, 0), 4.2, .02, (1, .93, .80)); shoot(kind + "-sun"); q.hide_render = True
if "wet" in sys.argv:
    mud = plain("puddle", (.21, .142, .085) if kind == "field" else (.10, .072, .05), .05, IOR=1.33); clean = clear("puddle2", (.80, .88, .88), .04, (14, .006)); thin = clear("puddle3", (.66, .50, .34), .12, (30, .014), 1.7)
    if kind == "field": lv = -.008; grid(-1.2, .545, .05, 1.6, 160, 110, lambda X, Y: 0 * X + lv, mud, name="water");
    if kind == "field":   # thin brown water runs off the low place in the edge, over the stones, into a puddle on the next terrace
        for q in range(11):
            y = .030 + q * .012 + rnd.uniform(-.005, .005); a = rnd.uniform(.05, .10); top = np.array([.50, y, -.006]); pts = [(.50, y, -.008), (.545, y, -.010), (.575, y, -.035)] + [(.575 + a * (d / .46) ** .5 + rnd.uniform(-.006, .006), y + rnd.uniform(-.004, .004), -.035 - d) for d in (.06, .14, .23, .32, .40)] + [(.60 + a, y, LOW - .02)]
            tube(pts, [r * rnd.uniform(.7, 1.3) for r in (.020, .020, .018, .017, .016, .015, .014, .015, .018)], thin, False)
        grid(.60, .98, .02, .34, 50, 40, lambda X, Y: 0 * X + LOW - .026, mud, name="lower puddle")
    if kind == "road": lv = lambda X, Y: -.196 + .005 * fbm(X, Y, 9, 3); grid(K + .05, .76, -.012, 7, 40, 700, lv, clean, name="water"); grid(0, 1, 0, 1, 60, 2, lambda U, V: (K + .054 + .302 * U, 0 * U - .0115, np.where(V > .5, lv(K + .054 + .302 * U, 0 * U - .0115), -.22)), clean, name="water front")
    if kind == "roof": grid(EX - .1, .42, .03, 4, 80, 400, lambda X, Y: 0 * X - .026 + .001 * fbm(X, Y, 9, 2) - .05 * np.maximum(X, 0), mud, name="water")
    wet(.62 if kind != "roof" else .86, .10, .75 if kind != "roof" else .5, ("puddle", "far", "fresh", "fern", "grass", "shrub", "stacked"), .45); shoot(kind + "-wet")
