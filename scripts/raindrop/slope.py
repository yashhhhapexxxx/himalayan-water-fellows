"""slope.py scale spp cut|land [data] : the whole hillside, opened from the side, or seen by the drop from the air."""
from rl import *
# hill.py scale spp cut|land : the whole hillside. "cut" opens the ground from the side; "land" is the drop's view from the air.
scale, spp, view = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; random.seed(21); rnd = random.Random(21)
start(1920, 1200, scale, spp, "kloofendal_overcast_puresky", 1.25, .9, sharp=512)
C.scene.cycles.transparent_max_bounces = 12
P = [(-78, 26), (-60, 33), (-52, 34), (-46, 32.6), (-38, 28.2), (-30, 23.6), (-24, 20.4), (-22, 19.4), (-21.5, 17.2), (-10.7, 17), (-10.4, 17.3), (-10, 17.25), (-9.6, 15.3), (-5.9, 15.2), (-5.6, 15.5), (-5.2, 15.45), (-4.8, 13.5), (-1.1, 13.4), (-.8, 13.7), (-.4, 13.65), (0, 11.8), (3.1, 11.7), (3.4, 11.95), (3.8, 11.9), (5.2, 9.1), (5.4, 8.4), (6, 8.4), (6.15, 9.05), (9.8, 9.25), (10.4, 9.05), (18.6, 1.7), (19.4, .7), (20.6, .1), (27.0, 0), (28.4, .8), (30, 2), (38, 8), (54, 19), (78, 31)]
PX, PZ = [p[0] for p in P], [p[1] for p in P]
warp = lambda Y: 4 * (1 - np.cos(Y / 15)) + 2.2 * np.sin(Y / 8) * ss(np.abs(Y), 9, 30)
def h(X, Y):
    s = X + warp(Y); z = np.interp(s, PX, PZ); wild = np.where(s < -22, 1.0, np.where((s > 10.4) & (s < 18.6), .5, np.where(s > 28.4, 1.2, .0)))
    edge = ss(np.minimum.reduce([np.abs(s + 22), np.abs(s - 10.4), np.abs(s - 18.6), np.abs(s - 28.4)]), 0, 2.5)
    z = z + fbm(X, Y, .16, 3) * 1.1 * wild * edge + fbm(X, Y, .8, 4) * (.22 * wild * edge + .03)
    return z + np.where(s < -22, ss(-s, 22, 50) * 5 * (np.sin(Y * .055 + .5) - math.sin(.5)), 0) + np.where(s > 28.4, ss(s, 28.4, 64) * 6 * np.sin(Y * .05), 0)
H = lambda x, y: float(h(np.array([[float(x)]]), np.array([[float(y)]]))[0, 0])
grass = pbr("aerial_grass_rock", 7, 1.2, (.66, 1.22, .60), 1.0, wide=True); field = pbr("brown_mud_02", 3.2, 1.6, (1.9, 1.35, .95)); tar = pbr("worn_asphalt", 2.4, .7, (1.35, 1.4, 1.45), .3); con = pbr("concrete_wall_008", 2, .8, (1.2, 1.2, 1.12), .5)
ground = grid(-78, 74, 0, 90 if view == "cut" else 170, 760, 380, h, grass, name="ground")
for m in (field, tar, con, pbr("river_small_rocks", 2.2, 1.4, (1.15, 1.15, 1.08), .8)): ground.data.materials.append(m)
light("AREA", (30, -40, 70), (0, 15, 10), 60000, 30, (1, .95, .86)) if view == "land" else None
n = len(ground.data.polygons); c = np.empty(n * 3); ground.data.polygons.foreach_get("center", c); c = c.reshape(-1, 3); s = c[:, 0] + warp(c[:, 1])
mi = np.zeros(n, int); mi[(s > -9.6) & (s < 3.6) & (c[:, 1] < 75)] = 1; mi[(s > -21.3) & (s < -10.2) & (c[:, 1] < 62)] = 1; mi[(s > 6.0) & (s < 10.3)] = 2; mi[(s > 5.1) & (s <= 6.15)] = 3; mi[(s > 18.8) & (s < 28.9)] = 4
ground.data.polygons.foreach_set("material_index", mi)
rocks = model("rock_07") + model("namaqualand_stones_01") + model("stone_01"); moss = model("rock_moss_set_01"); st = pbr("rock_boulder_cracked", 1.4, .8, (.95, .95, .90), .45)
def slope(x): return x - float(warp(np.array(0.)))
S = lambda s, y: s - float(warp(np.array(float(y))))
# Dry-stone risers under every terrace
for s0, s1, z0, z1 in ((-10.0, -9.6, 15.3, 17.2), (-5.2, -4.8, 13.5, 15.4), (-.4, 0, 11.8, 13.6), (-21.95, -21.5, 17.2, 19.2), (3.85, 5.1, 9.2, 11.8)):
    for y in np.arange(0, 74, .62):
        for k in range(5):
            u = (k + .3) / 5; o = rnd.choice(rocks); put(o, (S(s1 + (s0 - s1) * u + .05, y), y + rnd.uniform(0, .3), z0 + (z1 - z0) * u - .1), rnd.uniform(.4, .75) / max(o["size"]), (rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.random() * 6), st)
# Crops
blades = model("grass_medium_02"); tint("grass_medium_02", (.72, 1.35, .48), 1.15)
for s0, s1 in ((-9.2, -6.0), (-4.4, -1.2), (.4, 3.0)):
    for y in (np.concatenate([np.arange(.15, 26, .5), np.arange(26, 72, .8)]) if view == "cut" else np.arange(.15, 74, .7)):
        for s_ in np.arange(s0, s1, .55):
            if rnd.random() < .15 or (view == "cut" and y < .3 and rnd.random() < .3): continue
            x = S(s_, y) + rnd.uniform(-.1, .1); o = rnd.choice(blades); put(o, (x, y, H(x, y) - .03), rnd.uniform(.7, 1.15) / o["size"][2], (0, 0, rnd.random() * 6))
wild = blades + model("grass_bermuda_01"); ferns = model("fern_02")
for k in range(4200 if view == "land" else 3400):
    y = rnd.random() ** 1.7 * 40; s_ = rnd.choice([rnd.uniform(-60, -22.2), rnd.uniform(10.5, 18.7), rnd.uniform(3.4, 5), rnd.uniform(29, 45)]); x = S(s_, y); o = rnd.choice(ferns if rnd.random() < .3 else wild)
    put(o, (x, y, H(x, y) - .05), rnd.uniform(.5, 1.0) / o["size"][2] * (.7 if o in ferns else 1), (0, .3, rnd.random() * 6))
# Trees: broad-crowned oaks on the upper slope with some conifers; every one turned and sized differently
with D.libraries.load(PH + "light_trees.blend") as (a_, b_): b_.objects = sorted(a_.objects)   # made by light.py: the full scans need 3 GB
con_, oak = [o for o in b_.objects if "fir" in o.name], [o for o in b_.objects if "island" in o.name]; tint("island_tree_02_leaves", (.86, 1.42, .72), 1.0); tint("fir_sapling_medium_twigs", (1.2, 1.55, 1.0), 1.0)
trees = []
def tree(s_, y, kind=None, k=1):
    x = S(s_, y); o = kind or (rnd.choice(con_) if rnd.random() < .42 else oak[0]); hh = rnd.uniform(6.2, 9.4) * k * (1.25 if o in con_ else .82)
    if any((x - a) ** 2 + (y - b) ** 2 < 5 for a, b in trees): return
    trees.append((x, y)); q = hh / o["size"][2]; put(o, (x, y, H(x, y) - .15), (q * rnd.uniform(.85, 1.1), q * rnd.uniform(.85, 1.1), q), (rnd.uniform(-.05, .05), rnd.uniform(-.05, .05), rnd.random() * 6))
for s_, y, kk in ((-26.2, 1.3, oak[0]), (-33.5, 1.6, con_[0]), (-39.5, 1.2, oak[0]), (-30.2, 4.5, con_[1]), (-45.5, 1.8, con_[2]), (-51, 1.4, oak[0]), (14.6, 5.2, oak[0])): tree(s_, y, kk)
for k in range(430 if view == "cut" else 620): y = 3 + rnd.random() ** 1.35 * (75 if view == "cut" else 150); tree(rnd.uniform(-72, -23.5), y)
for k in range(26): tree(rnd.uniform(11.5, 17.8), rnd.uniform(7, 60 if view == "cut" else 140), None, .8)
for k in range(170): tree(rnd.uniform(31, 76), 3 + rnd.random() * 75)
# Two-storey stone houses with slate roofs
slate = pbr("roof_slates_03", 2.6, 1.3, (1.15, 1.28, 1.36), .4, uv="UV"); stonew = pbr("stacked_stone_wall", 3.0, 1.4, (1.2, 1.18, 1.08), .55); lime = pbr("concrete_wall_008", 3, .6, (1.5, 1.42, 1.25), .8); wood = pbr("bark_willow", 1.2, .6, (1.6, 1.15, .8), .9); metal = D.materials.new("sheet"); metal.use_nodes = True; b = metal.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (.2, .23, .24, 1); b.inputs["Metallic"].default_value = .6; b.inputs["Roughness"].default_value = .45
glass = D.materials.new("window"); glass.use_nodes = True; b = glass.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (.012, .014, .015, 1); b.inputs["Roughness"].default_value = .25
def box(x0, x1, y0, y1, z0, z1, m):   # no bpy.ops here: each one re-reads the whole scene, which took minutes
    me = D.meshes.new("box"); me.from_pydata([(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(m); o = D.objects.new("box", me); C.collection.objects.link(o); return o
def house(x0, x1, y0, y1, zf, eave, ridge, roof, over=.9, lime=lime):
    p = []; mx = (x0 + x1) / 2
    box(x0, x1, y0, y1, zf - .5, eave, stonew); box(x0 - .02, x1 + .03, y0 - .02, y1 + .02, (zf + eave) / 2 + .1, eave, lime)
    for y in (y0, y1):   # gable ends
        me = D.meshes.new("gable"); me.from_pydata([(x0, y, eave), (x1, y, eave), (mx, y, ridge - .12)], [], [(0, 1, 2)]); me.materials.append(lime); C.collection.objects.link(D.objects.new("gable", me))
    for sgn in (-1, 1):
        ex = mx + sgn * ((x1 - x0) / 2 + over); ez = eave - .1
        L_ = math.hypot(ex - mx, ridge - ez)
        for up, m in ((.0, roof), (-.14, wood)):
            g_ = grid(0, 1, 0, 1, 24, 40, lambda U, V: (mx + (ex - mx) * U, y0 - .7 + (y1 - y0 + 1.4) * V, ridge + (ez - ridge) * U + up + .02 * fbm(U * 5, V * 9, 1, 3) - .06 * np.sin(V * 3.1) * (1 - U)), m, name="roof")
            uv = g_.data.uv_layers.new(name="UVMap"); co = np.empty(len(g_.data.loops), int); g_.data.loops.foreach_get("vertex_index", co); u = (co % 24) / 23 * L_ ; v = (co // 24) / 39 * (y1 - y0 + 1.4); uv.data.foreach_set("uv", np.stack([v, -u], -1).ravel())
    zm = (zf + eave) / 2
    box(x1, x1 + 1.0, y0 + .1, y1 - .1, zm + .02, zm + .14, wood)   # balcony
    for y in np.linspace(y0 + .15, y1 - .15, 6): box(x1 + .88, x1 + .98, y - .05, y + .05, zf, eave - .2, wood)
    box(x1 + .9, x1 + .96, y0 + .1, y1 - .1, zm + .85, zm + .95, wood)
    for y in np.linspace(y0 + 1.2, y1 - 1.2, 3): box(x1 - .02, x1 + .05, y - .38, y + .38, zm + .75, zm + 1.75, glass); box(x1 - .02, x1 + .06, y - .4, y + .4, zf + .1, zf + 1.7, glass)
    for x in (mx - 1, mx + 1): box(x - .35, x + .35, y0 - .05, y0 + .02, zm + .75, zm + 1.7, glass); box(x - .45, x + .45, y0 - .035, y0 + .0, zm + .65, zm + 1.8, wood)
HX = (-19.6, -14.6)
house(*HX, 2.2, 9.4, 17.1, 21.4, 23.7, slate)
ochre_ = pbr("concrete_wall_008", 3, .6, (1.35, 1.02, .66), .9); blue_ = pbr("concrete_wall_008", 3, .6, (.80, 1.05, 1.22), .7)
for sx, y, w, d, tall, r, wall in ((-19.9, 15.5, 4.6, 7.5, 4.3, slate, stonew), (-18.4, 27, 4.0, 5, 3.1, metal, ochre_), (-20.2, 35, 5.2, 8.5, 4.6, slate, lime), (-8.9, 38, 3.6, 5, 2.9, slate, stonew), (-19.0, 49, 4.2, 6, 4.0, metal, blue_), (-8.4, 55, 3.8, 6.5, 3.8, slate, lime), (-20, 62, 4.8, 7, 4.4, slate, ochre_)):   # no two alike
    x = S(sx, y + d / 2); zf = H(x + w / 2, y + d / 2); house(x, x + w, y, y + d, zf, zf + tall, zf + tall + w * .40, r, lime=wall)
box(-14.6, -11.0, -.0, 12, 17.0, 17.09, pbr("rock_face_03", 1.8, 1, (1.1, 1.1, 1.05), .3))   # stone courtyard
# Stream among boulders, and culvert mouth
wat = clear("stream", (.62, .80, .82), .07, (1.6, .10))
grid(0, 1, 0, 1, 80, 3, lambda U, V: (19 + 9.6 * U, 0 * U + .015, h(19 + 9.6 * U, 0 * U) * (1 - V) + V * np.maximum(.72, h(19 + 9.6 * U, 0 * U))), plain("stream section", (.13, .27, .31), .3), name="water front") if view == "cut" else None
grid(18, 30.5, .02, 80 if view == "cut" else 150, 60, 420, lambda X, Y: (X - warp(Y), Y, .72 + .10 * fbm(X * 2, Y, 1.0, 5) + .05 * fbm(X * 3, Y, 3.4, 6)), wat, name="water")
for k in range(520): y = rnd.random() ** 1.5 * 60; s_ = rnd.choice([rnd.uniform(18.4, 20), rnd.uniform(27.2, 29.6), rnd.uniform(19, 29)]); x = S(s_, y); o = rnd.choice(rocks + moss); put(o, (x, y, H(x, y) - .1), rnd.uniform(.35, 1.5) / max(o["size"]), (rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.random() * 6), None if o in moss else st)
tube([(5.7, -.02, 8.05), (8, -.02, 7.95), (11.4, -.02, 7.75)], .34, con, False)
if view == "cut":
    # The opened ground: soil, then broken weathered rock, then harder cracked rock, with uneven borders
    soilD = lambda x: 2.6 + .7 * fbm(x, x * 0 + 3, .3, 5); weD = lambda x: soilD(x) + 3.4 + 1.2 * fbm(x, x * 0 + 9, .22, 6)
    def face(U, V): X = -80 + U * 156; t = h(X, 0 * X); return X, -.02 + .10 * fbm(X, V * 40, .9, 7) - .06, t - (V ** 1.15) * (t + 14)
    dark = pbr("brown_mud_02", 2.6, 1.8, (1.35, .92, .64)); sub = pbr("brown_mud_02", 3.4, 1.8, (2.1, 1.48, .98)); wr = pbr("rock_face_03", 5.5, 2.2, (1.35, 1.2, .98), .75); hr = pbr("rock_face_03", 11, 2.0, (.98, .90, .80), .6, wide=True)
    f = grid(0, 1, 0, 1, 1100, 250, face, dark, name="face"); 
    m = D.materials.new("opened ground"); m.use_nodes = True; t = m.node_tree; nn = t.nodes; Lk = t.links.new; f.data.materials.clear(); f.data.materials.append(m)
    nv = len(f.data.vertices); co = np.empty(nv * 3); f.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3); x = co[:, 0]; dep = h(x, 0 * x) - co[:, 2]
    wob = .55 * fbm(x, co[:, 2], .6, 11) + .25 * fbm(x, co[:, 2], 2.4, 12); a1 = ss(dep + wob * .5, .7, 1.3); a2 = ss(dep + wob * 1.5 - soilD(x), -.25, .35); a3 = ss(dep + wob * 2 - weD(x), -.5, .6)
    col = f.data.color_attributes.new("layers", "FLOAT_COLOR", "POINT"); col.data.foreach_set("color", np.stack([a1, a2, a3, np.ones(nv)], -1).ravel())
    def copy_into(src):   # bring a scanned material's nodes into this one
        mp = {}; 
        for q in src.node_tree.nodes:
            if q.type == "OUTPUT_MATERIAL": continue
            z = nn.new(q.bl_idname); mp[q.name] = z
            for a in ("projection", "projection_blend", "data_type", "blend_type", "image", "operation"):
                if hasattr(q, a): 
                    try: setattr(z, a, getattr(q, a))
                    except Exception: pass
            for i, k in enumerate(q.inputs):
                if hasattr(k, "default_value"):
                    try: z.inputs[i].default_value = k.default_value
                    except Exception: pass
        for l in src.node_tree.links:
            if l.to_node.type == "OUTPUT_MATERIAL": continue
            Lk(mp[l.from_node.name].outputs[list(l.from_node.outputs).index(l.from_socket)], mp[l.to_node.name].inputs[list(l.to_node.inputs).index(l.to_socket)])
        return next(z for z in mp.values() if z.type == "BSDF_PRINCIPLED")
    at_ = nn.new("ShaderNodeVertexColor"); at_.layer_name = "layers"; sp = nn.new("ShaderNodeSeparateColor"); Lk(at_.outputs[0], sp.inputs[0]); cur = copy_into(dark).outputs[0]
    for i, src in enumerate((sub, wr, hr)):
        mx = nn.new("ShaderNodeMixShader"); Lk(sp.outputs[i], mx.inputs[0]); Lk(cur, mx.inputs[1]); Lk(copy_into(src).outputs[0], mx.inputs[2]); cur = mx.outputs[0]
    Lk(cur, next(z for z in nn if z.type == "OUTPUT_MATERIAL").inputs[0])
    top = lambda x: H(x, 0)
    for k in range(1500):   # stones bedded in the face: few and small in soil, many and large in the broken rock
        x = rnd.uniform(-60, 45); u = rnd.random(); sd = float(soilD(np.array(x))); wd = float(weD(np.array(x)))
        d, r = (rnd.uniform(.5, sd), rnd.uniform(.12, .42)) if u < .25 else (rnd.uniform(sd - .1, wd + .4), rnd.uniform(.35, 1.35))
        o = rnd.choice(rocks + moss[:2]); put(o, (x, .12 + r * .1, top(x) - d), r / max(o["size"]) * 1.1, (rnd.random() * 6, rnd.random() * 6, rnd.random() * 6), st if u < .25 or rnd.random() < .35 else wr)
    bark = pbr("bark_willow", 1.2, .9, (2.8, 2.1, 1.5), .9)
    for tx in (-26.2, -33.5, -39.5, -51, -45.5):   # roots stay in the soil; a few feel into cracks
        for k in range(11): pts = wander((S(tx, 1.2) + rnd.uniform(-.3, .3), -.04, top(tx) - .1), (rnd.uniform(-1.3, 1.3), 0, -.55), 10, .36, .22, rnd, (0, 0, -.03)); pts = [(q[0], -.12, q[2]) for q in pts]; tube(pts, rnd.uniform(.06, .17), bark)
sun = light("SUN", (30, 40, 50), (0, 0, 0), 0.0, .02, (1, .8, .56)); C.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.2
if view == "cut":
    camera((8, -84, 56), (-3.5, 7, 11.6), 50); light("AREA", (0, -60, 40), (0, 0, 5), 26000, 40, (1, .97, .92))
else: camera((40, 2, 44), (-13, 44, 9), 30)
c0 = lambda x, dy=0, d=0: (x, -.15, H(x, 0) - d + dy)
sol = lambda x, k=1: float(soilD(np.array(float(x)))) * k if view == "cut" else 1
if view == "cut":
    run = [c0(x, .05) for x in (-46, -42, -38, -34, -30, -26, -22.3)]
    note("cut", {"surface": spots([c0(x, .05) for x in np.arange(-56, 24, 1.0)]),
      "roofrun": spots([(-16.4, 2, 23.4), (-13.8, 1.6, 21.5), (-13.65, 1.6, 17.2)]), "yard": spots([(-13.6, .4, 17.2), (-11.2, .2, 17.2), (-10.2, -.1, 17.2), (-9.7, -.1, 15.4)]),
      "spill": spots([(-7, -.1, 15.4), (-5.3, -.1, 15.5), (-4.85, -.1, 13.6), (-3, -.1, 13.6), (-.5, -.1, 13.7), (-.05, -.1, 11.9), (2, -.1, 11.9)]),
      "road": spots([(9.7, 0, 9.35), (6.2, 0, 9.15), (5.75, 0, 8.5)]), "pipe": spots([(5.75, -.4, 8.1), (8, -.4, 7.98), (11.4, -.4, 7.75), (12.4, -.15, H(12.4, 0) + .1), (15, -.15, H(15, 0) + .1), (17.8, -.15, H(17.8, 0) + .1), (19.6, -.15, .85), (23.5, -.15, .8)]),
      "stream": spots([(23.6, .4, .8)]), "side": spots([c0(x, 0, sol(x, .84)) for x in np.arange(-31, 19.6, 1.5)] + [(19.6, -.15, .5)]),
      "deep": [spots([c0(x, 0, sol(x, .5))] + [(q[0], -.15, q[2]) for q in wander((x + .2, 0, H(x + .2, 0) - sol(x) - .2), (dx, 0, -1), 13, .42, .30, random.Random(k), (dx * .2, 0, -.2))]) for k, (x, dx) in enumerate(((-38, .15), (-29, -.1), (-7.5, .2), (2.2, -.15)))],
      "dry": [spots([(q[0], -.15, q[2]) for q in wander((x, 0, H(x, 0) - sol(x) - d), (dx, 0, dz), n, .42, .28, random.Random(50 + k), (dx * .15, 0, dz * .15))]) for k, (x, d, dx, dz, n) in enumerate(((-47, 1.2, .1, -1, 8), (-33.5, 3.4, 1, -.3, 8), (-22, 1.0, .2, -1, 9), (-17, 3.8, 1, -.3, 7), (-12.5, .8, -.2, -1, 7), (-2.5, 3.0, 1, -.35, 7), (7.5, .8, .1, -1, 8), (13, .6, .2, -1, 6), (-41, 5.2, 1, -.3, 6), (-26, 5.6, 1, -.3, 6)))],
      "soak": [spots([c0(x, .05), c0(x + .15, 0, sol(x, k * .5)), c0(x + .05, 0, sol(x, k))]) for x, k in ((-49, .6), (-43.5, .8), (-40.5, .5), (-36.5, .7), (-34.8, .45), (-31, .8), (-28, .55), (-24.5, .7), (-8.2, .6), (-6.6, .8), (-3.4, .5), (-2, .75), (1.2, .7), (2.4, .5), (12.6, .6), (15.5, .7))],
      "roots": spots([c0(S(-26.2, 0) + .6, 0, 1.8), c0(-26.4, 0, .9), (-26.3, .3, H(-26.2, 1) + .4), (-26.3, 1, H(-26.2, 1) + 2.4), (-25.8, 1, H(-26.2, 1) + 4.6)]), "crown": spots([(-26.2 + a, .3, H(-26.2, 1) + b) for a, b in ((-1.8, 4.8), (-.6, 5.6), (.7, 5.4), (1.8, 4.6), (.1, 4.2))]),
      "crowns": spots([(x, 1, H(x, 1) + z) for x, z in ((-33.5, 8), (-39.5, 5.5), (-45.5, 6), (-30, 8.5), (-51, 6))]), "wetroad": spots([(x, 1.5, 9.4) for x in (6.6, 7.6, 8.6, 9.6)]), "wetroof": spots([(x, y, 23.7 - (x + 17.1) * .7 + .1) for x, y in ((-16.4, 3), (-15.4, 5), (-14.6, 2.6), (-15.8, 7))])})
else:
    note("land", {"sites": spots([(S(-29, 14), 14, H(S(-29, 14), 14) + 6), (S(-3, 9), 9, 14), (S(8, 10), 10, 9.4), (-15.2, 5.5, 22.6)])})
if "data" in sys.argv: where(view)
if view == "land": C.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.55; sun.data.energy = 2.6; sun.data.angle = .12; sun.data.color = (1, .93, .82); sun.rotation_euler = Vector((-34, 26, -40)).to_track_quat("-Z", "Y").to_euler(); wet(.8, .15, .3, ("stream", "island", "fir", "grass", "fern"), .8); shoot("land-wet")
else:
    if "dry" in sys.argv: shoot("cut-dry")
    if "wet" in sys.argv: wet(.66, .15, .3, ("stream", "island", "fir", "grass", "fern"), .75); shoot("cut-wet")
    if "sun" not in sys.argv: sys.exit()
    C.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.1; sun.data.energy = 4.6; sun.rotation_euler = (Vector((-26, 30, -30))).to_track_quat("-Z", "Y").to_euler(); shoot("cut-sun")
