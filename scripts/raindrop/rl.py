import bpy, sys, math, random, json, os
import numpy as np
from mathutils import Vector, Matrix, Euler, noise as mn
from bpy_extras.object_utils import world_to_camera_view
HERE = os.path.dirname(os.path.abspath(__file__)); PH = HERE + "/ph/"; OUT = HERE + "/out/"
C = bpy.context; D = bpy.data

def start(w, h, scale=1.0, spp=64, hdri="misty_pines", power=1.0, turn=0.0, tint=(1, 1, 1), sharp=1024):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = C.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"
    s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03
    s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transparent_max_bounces = 24
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = round(scale * 100)
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"; s.view_settings.exposure = float(os.environ.get("EXPO", "0")); s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "16"
    s.render.threads_mode = "FIXED"; s.render.threads = int(os.environ.get("THREADS", "9"))
    s.render.use_simplify = True; s.cycles.texture_limit_render = str(sharp); s.cycles.debug_use_compact_bvh = True; s.cycles.use_auto_tile = True; s.cycles.tile_size = 640   # keeps a full render well under 1.4 GB; a scan is never larger than this on screen
    s.world = D.worlds.new("w"); s.world.use_nodes = True; t = s.world.node_tree; n = t.nodes
    e = n.new("ShaderNodeTexEnvironment"); e.image = D.images.load(f"{PH}{hdri}/{hdri}.hdr")
    m = n.new("ShaderNodeMapping"); m.inputs["Rotation"].default_value = (0, 0, turn); c = n.new("ShaderNodeTexCoord")
    b = n["Background"]; x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*tint, 1)
    t.links.new(c.outputs["Generated"], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], x.inputs[6]); t.links.new(x.outputs[2], b.inputs[0])
    b.inputs[1].default_value = power; s.world.cycles.sampling_method = "MANUAL"; s.world.cycles.sample_map_resolution = 512   # on its own the light map takes 300 MB
    return s

def camera(at, to, lens=50, fstop=None, focus=None, roll=0, shift=(0, 0)):
    c = D.cameras.new("cam"); o = D.objects.new("cam", c); C.collection.objects.link(o); C.scene.camera = o
    o.location = at; q = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y"); o.rotation_euler = q.to_euler(); o.rotation_euler.rotate_axis("Z", roll)
    c.lens = lens; c.clip_start = 0.005; c.clip_end = 5000; c.shift_x, c.shift_y = shift
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or to) - Vector(at)).length
    C.view_layer.update(); return o

def light(kind, at, to, power, size=1, color=(1, 1, 1)):
    l = D.lights.new("l", kind); l.energy = power; l.color = color
    if kind == "AREA": l.size = size
    if kind == "SUN": l.angle = size
    o = D.objects.new("l", l); C.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); return o

_img = {}
def img(path, data=False):
    if path not in _img or path not in [i.name for i in D.images]:
        _img[path] = D.images.load(path, check_existing=True)
        if data: _img[path].colorspace_settings.name = "Non-Color"
    return _img[path]

def pbr(name, size=1.0, bump=1.0, tint=(1, 1, 1), sat=1.0, box=True, vary=0.25, rough=None, uv=None, wide=False):
    """A scanned surface laid on by position (box projection), so nothing needs unwrapping. size: metres per tile."""
    import glob
    m = D.materials.new(name); m.use_nodes = True; t = m.node_tree; n = t.nodes; L = t.links.new; b = n["Principled BSDF"]
    c = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); s = 1 / size
    mp.inputs["Scale"].default_value = (s, s, s); L(c.outputs[uv or "Object"], mp.inputs[0])
    if wide:
        mp2 = n.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (s * .61, s * .61, s * .61); mp2.inputs["Rotation"].default_value = (.5, .8, .35); mp2.inputs["Location"].default_value = (.37, .21, .63); L(c.outputs[uv or "Object"], mp2.inputs[0])
        pn = n.new("ShaderNodeTexNoise"); pn.inputs["Scale"].default_value = .8 * s; pn.inputs["Detail"].default_value = 5; L(c.outputs["Object"], pn.inputs[0]); patch = n.new("ShaderNodeMapRange"); patch.inputs[1].default_value = .42; patch.inputs[2].default_value = .58; L(pn.outputs[0], patch.inputs[0])
    def tex(k, data):
        f = glob.glob(f"{PH}{name}/{k}.*")
        if not f: return None
        x = n.new("ShaderNodeTexImage"); x.image = D.images.load(f[0], check_existing=True); x.projection = "BOX" if box else "FLAT"; x.projection_blend = 0.3
        if data: x.image.colorspace_settings.name = "Non-Color"
        L(mp.outputs[0], x.inputs[0])
        if not wide: return x
        x.extension = "MIRROR"   # the scans don't quite join at their edges
        # Over a wide surface the same scan is laid on twice, turned and at another size, and the two change places in broad patches: no repeat shows
        y = n.new("ShaderNodeTexImage"); y.image = x.image; y.extension = "MIRROR"; y.projection = "BOX"; y.projection_blend = .3; L(mp2.outputs[0], y.inputs[0])
        z = n.new("ShaderNodeMix"); z.data_type = "RGBA"; L(patch.outputs[0], z.inputs[0]); L(x.outputs[0], z.inputs[6]); L(y.outputs[0], z.inputs[7]); return type("Two", (), {"outputs": [z.outputs[2]]})
    d = tex("diff", False); hs = n.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = sat; L(d.outputs[0], hs.inputs["Color"])
    mu = n.new("ShaderNodeMix"); mu.data_type = "RGBA"; mu.blend_type = "MULTIPLY"; mu.inputs[0].default_value = 1; mu.inputs[7].default_value = (*tint, 1); L(hs.outputs[0], mu.inputs[6])
    nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.7 * s; L(c.outputs["Object"], nz.inputs[0])
    v = n.new("ShaderNodeMix"); v.data_type = "RGBA"; v.blend_type = "MULTIPLY"; v.inputs[0].default_value = vary * 2; L(mu.outputs[2], v.inputs[6]); L(nz.outputs[0], v.inputs[7])
    L(v.outputs[2], b.inputs["Base Color"])
    r = tex("rough", True)
    if r and rough is None: L(r.outputs[0], b.inputs["Roughness"])
    else: b.inputs["Roughness"].default_value = rough or 0.8
    h = tex("disp", True)
    if h:
        bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = min(1, bump); bp.inputs["Distance"].default_value = 0.03 * size * max(1, bump); L(h.outputs[0], bp.inputs["Height"]); L(bp.outputs[0], b.inputs["Normal"])
    return m

def wet(dark=0.5, rough=0.12, coat=0.7, skip=(), film=0.6):
    """Every surface as the rain leaves it: darker, richer, and shiny where water lies."""
    for m in D.materials:
        if not m.use_nodes or any(k in m.name for k in skip): continue
        t = m.node_tree; b = next((x for x in t.nodes if x.type == "BSDF_PRINCIPLED"), None)
        if not b or b.inputs["Transmission Weight"].default_value > .5: continue
        L = t.links.new; i = b.inputs["Base Color"]; soft = any(k in m.name for k in ("mud", "farm_soil", "excavated", "litter", "decay", "bark", "forest_leaves")); coat_ = coat * (.22 if soft or "asphalt" in m.name else 1); film_ = .85 if soft or "asphalt" in m.name else film
        g = t.nodes.new("ShaderNodeGamma"); g.inputs[1].default_value = 1.25; k = t.nodes.new("ShaderNodeMix"); k.data_type = "RGBA"; k.blend_type = "MULTIPLY"; k.inputs[0].default_value = 1; k.inputs[7].default_value = (dark, dark, dark, 1)
        if i.links: L(i.links[0].from_socket, g.inputs[0])
        else: g.inputs[0].default_value = i.default_value
        L(g.outputs[0], k.inputs[6]); L(k.outputs[2], i)
        r = b.inputs["Roughness"]; q = t.nodes.new("ShaderNodeMath"); q.operation = "MULTIPLY"; q.inputs[1].default_value = film_
        if r.links: L(r.links[0].from_socket, q.inputs[0])
        else: q.inputs[0].default_value = r.default_value
        L(q.outputs[0], r); b.inputs["Coat Weight"].default_value = coat_; b.inputs["Coat Roughness"].default_value = rough

def clear(name, tint, rough=.05, ripple=(9, .012), shine=1.0):
    """Shallow clear water: light goes through to the bed and back, tinted a little, and the surface mirrors the sky."""
    m = D.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = t.nodes.new; L = t.links.new; o = n("ShaderNodeOutputMaterial"); mx = n("ShaderNodeMixShader"); f = n("ShaderNodeFresnel"); f.inputs[0].default_value = 1.33
    a = n("ShaderNodeBsdfTransparent"); a.inputs[0].default_value = (*tint, 1); g = n("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = rough; g.inputs["Color"].default_value = (shine, shine, shine, 1); z = n("ShaderNodeTexNoise"); z.inputs["Scale"].default_value = ripple[0]; z.inputs["Detail"].default_value = 4
    c = n("ShaderNodeTexCoord"); b = n("ShaderNodeBump"); b.inputs["Strength"].default_value = .8; b.inputs["Distance"].default_value = ripple[1]; L(c.outputs["Object"], z.inputs[0]); L(z.outputs[0], b.inputs["Height"]); L(b.outputs[0], f.inputs["Normal"]); L(b.outputs[0], g.inputs["Normal"])
    k = n("ShaderNodeMath"); k.operation = "MULTIPLY_ADD"; k.inputs[1].default_value = 1.5; k.inputs[2].default_value = .05; L(f.outputs[0], k.inputs[0]); L(k.outputs[0], mx.inputs[0]); L(a.outputs[0], mx.inputs[1]); L(g.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); return m

def model(name):
    """The separate pieces of one scanned model, each with its foot at its own origin."""
    before = set(D.objects); bpy.ops.import_scene.gltf(filepath=f"{PH}{name}/{name}.gltf", directory=f"{PH}{name}/", files=[{"name": f"{name}.gltf"}])
    new = [o for o in D.objects if o not in before]; out = []
    for o in new:
        if o.type != "MESH": continue
        if len(o.data.polygons) > 5000 and name.startswith(("rock", "nama", "stone")):   # each kind of stone is kept in memory once per material: 4,000 faces are plenty
            q = o.modifiers.new("d", "DECIMATE"); q.ratio = 4000 / len(o.data.polygons); me = D.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
        w = o.matrix_world.copy(); o.parent = None; o.data.transform(w); o.matrix_world = Matrix()
        v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
        lo, hi = v.min(0), v.max(0); o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
        o["size"] = [float(x) for x in hi - lo]; o.hide_render = True; o.hide_viewport = True; out.append(o)
    for o in new:
        if o.type != "MESH": D.objects.remove(o)
    # These scans come as JPG, so the cut-out shape of leaves is a separate picture.
    import glob
    for m in {s for o in out for s in o.data.materials}:
        base = next((x for x in m.node_tree.nodes if x.type == "TEX_IMAGE" and x.image and "diff" in x.image.name), None) if m else None
        if not base: continue
        part = next((p for p in ("leaves", "twigs", "twig", "branches") if f"{p}_diff" in base.image.name), "")
        f = [p for p in glob.glob(f"{PH}{name}/*alpha.png") + glob.glob(f"{PH}{name}/opacity.png") if (os.path.basename(p).startswith(part + "_") if part else os.path.basename(p) in ("alpha.png", "opacity.png"))]
        if not f: continue
        t = m.node_tree; a = t.nodes.new("ShaderNodeTexImage"); a.image = D.images.load(f[0], check_existing=True); a.image.colorspace_settings.name = "Non-Color"
        if base.inputs[0].links: t.links.new(base.inputs[0].links[0].from_socket, a.inputs[0])
        b = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED"); t.links.new(a.outputs[0], b.inputs["Alpha"])
    return out

def tint(prefix, colour, sat=1.0):
    """Shift one scan's colour, for example dry grass to a green monsoon crop."""
    for m in D.materials:
        if not m.name.startswith(prefix) or not m.use_nodes: continue
        t = m.node_tree; b = next(x for x in t.nodes if x.type == "BSDF_PRINCIPLED"); i = b.inputs["Base Color"]
        if not i.links: continue
        k = t.nodes.new("ShaderNodeMix"); k.data_type = "RGBA"; k.blend_type = "MULTIPLY"; k.inputs[0].default_value = 1; k.inputs[7].default_value = (*colour, 1)
        h = t.nodes.new("ShaderNodeHueSaturation"); h.inputs["Saturation"].default_value = sat
        t.links.new(i.links[0].from_socket, h.inputs["Color"]); t.links.new(h.outputs[0], k.inputs[6]); t.links.new(k.outputs[2], i)

def leaves(n, mat, length=.1, seed=0, curl=.35, serrate=.05, fresh=False):
    """Leathery oak leaves, no two alike: a blade that cups along its midrib, curls at the tip and has a few small teeth."""
    rnd = random.Random(seed); out = []
    for k in range(n):
        nu, nv = 41, 13; L = length * rnd.uniform(.75, 1.25); W = L * rnd.uniform(.3, .42); c = rnd.uniform(-.2, 1) * curl * (0.5 if fresh else 1.6); cup = rnd.uniform(.1, .5) * (.7 if fresh else 1.3); tw = rnd.uniform(-1, 1) * (.15 if fresh else .7); ph = rnd.random() * 9
        co = []
        for i in range(nu):
            u = i / (nu - 1); w = W * .5 * (math.sin(math.pi * u ** .85) ** .8 * (1 - .25 * u) + .02) * (1 + serrate * math.sin(u * 60 + ph))
            for j in range(nv):
                v = j / (nv - 1) * 2 - 1; y = v * w; x = u * L
                z = cup * abs(v) ** 1.4 * w + c * L * u * u + .012 * L * math.sin(u * 19 + ph) * abs(v) + (0 if fresh else .05 * L * math.sin(v * 3 + u * 5 + ph))
                a = tw * u; y, z = y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a); co.append((x, y, z))
        f = [(i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j) for i in range(nu - 1) for j in range(nv - 1)]
        m = D.meshes.new("leaf"); m.from_pydata(co, [], f); m.update(); m.shade_smooth()
        uv = m.uv_layers.new(name="UVMap"); 
        for lp in m.loops: i, j = divmod(lp.vertex_index, nv); uv.data[lp.index].uv = (i / (nu - 1), j / (nv - 1))
        m.materials.append(mat); o = D.objects.new("leaf", m); C.collection.objects.link(o); o.hide_render = True; o["size"] = [L, W, .1 * L]; out.append(o)
    return out

def leaf_mat(name, dark, light, rough=.55, through=0.0):
    """Veins from the leaf's own coordinates; each leaf takes its own shade and has brown blotches."""
    m = D.materials.new(name); m.use_nodes = True; t = m.node_tree; n = t.nodes; L = t.links.new; b = n["Principled BSDF"]
    def math_(op, a, c=None):
        x = n.new("ShaderNodeMath"); x.operation = op
        for i, q in enumerate((a, c)):
            if q is None: continue
            if hasattr(q, "links"): L(q, x.inputs[i])
            else: x.inputs[i].default_value = q
        return x.outputs[0]
    uv = n.new("ShaderNodeUVMap"); s = n.new("ShaderNodeSeparateXYZ"); L(uv.outputs[0], s.inputs[0])
    off = math_("ABSOLUTE", math_("SUBTRACT", s.outputs[1], .5)); side = math_("SUBTRACT", math_("MULTIPLY", s.outputs[0], 13.0), math_("MULTIPLY", off, 9.0))
    vein = math_("POWER", math_("ABSOLUTE", math_("SINE", math_("MULTIPLY", side, math.pi))), 14.0); mid = math_("LESS_THAN", off, .022)
    v = math_("MAXIMUM", math_("SUBTRACT", 1.0, math_("POWER", math_("ABSOLUTE", math_("SINE", math_("MULTIPLY", side, math.pi))), .35)), mid)
    oi = n.new("ShaderNodeObjectInfo"); nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 34; nz.inputs["Detail"].default_value = 6; tc = n.new("ShaderNodeTexCoord"); L(tc.outputs["Object"], nz.inputs[0])
    f = math_("ADD", math_("MULTIPLY", oi.outputs["Random"], .55), math_("SUBTRACT", math_("MULTIPLY", nz.outputs[0], 1.5), .45))
    mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; L(f, mx.inputs[0]); mx.inputs[6].default_value = (*dark, 1); mx.inputs[7].default_value = (*light, 1)
    vm = n.new("ShaderNodeMix"); vm.data_type = "RGBA"; vm.blend_type = "MIX"; L(math_("MULTIPLY", v, .42), vm.inputs[0]); L(mx.outputs[2], vm.inputs[6]); vm.inputs[7].default_value = (*[min(1, x * 1.55 + .015) for x in light], 1)
    L(vm.outputs[2], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .8; bp.inputs["Distance"].default_value = .0035; b.inputs["Specular IOR Level"].default_value = .32; L(math_("ADD", v, math_("MULTIPLY", nz.outputs[0], .8)), bp.inputs["Height"]); L(bp.outputs[0], b.inputs["Normal"])
    if through: b.inputs["Subsurface Weight"].default_value = 0; b.inputs["Transmission Weight"].default_value = 0; tr = n.new("ShaderNodeBsdfTranslucent"); L(vm.outputs[2], tr.inputs[0]); ms = n.new("ShaderNodeMixShader"); ms.inputs[0].default_value = through; o = n["Material Output"]; L(b.outputs[0], ms.inputs[1]); L(tr.outputs[0], ms.inputs[2]); L(ms.outputs[0], o.inputs[0])
    return m

def tube(points, radius, mat, taper=True, res=6, name="tube"):
    """A root or stem through these points. radius: one number or one per point."""
    c = D.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = 1; c.bevel_resolution = 4; c.resolution_u = res
    s = c.splines.new("NURBS" if len(points) > 3 else "POLY"); s.points.add(len(points) - 1); s.use_endpoint_u = True; s.order_u = 4
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1); s.points[i].radius = radius[i] if hasattr(radius, "__len__") else radius * ((1 - .8 * i / (len(points) - 1)) if taper else 1)
    c.materials.append(mat); o = D.objects.new(name, c); C.collection.objects.link(o); return o

def wander(p, d, steps, step, turn, rnd, pull=(0, 0, 0)):
    """A crooked line, as roots grow."""
    p = Vector(p); d = Vector(d).normalized(); out = [tuple(p)]
    for _ in range(steps):
        d = (d + Vector((rnd.gauss(0, turn), rnd.gauss(0, turn), rnd.gauss(0, turn))) + Vector(pull)).normalized(); p = p + d * step; out.append(tuple(p))
    return out

def crumb(seed, mat, subdiv=5, rough=.35, flat=.8):
    """One lump of soil or grain of rock."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1); o = C.object; m = o.data; n = len(m.vertices); v = np.empty(n * 3); m.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    r = np.random.default_rng(seed); off = r.random(3) * 50; g = np.abs(v) ** 3; g /= g.sum(1)[:, None]
    f = lambda s, k: sum(g[:, a] * fbm(v[:, (a + 1) % 3] * s + off[a] + 9, v[:, (a + 2) % 3] * s + off[a] + 29, 1, seed + k + a * 7, 4) for a in range(3))
    v = v * (1 + rough * f(1.1, 0) + rough * .45 * f(3.1, 1) + rough * .22 * f(8, 2))[:, None] * np.array([1, r.uniform(flat, 1), r.uniform(flat, 1)])
    m.vertices.foreach_set("co", v.ravel()); m.update(); m.shade_smooth(); m.materials.append(mat); o.hide_render = True; o.hide_viewport = True; o["size"] = [2, 2, 2]; return o

_painted = {}
def put(o, at, scale=1.0, rot=(0, 0, 0), mat=None):
    me = o.data
    if mat:   # a material set on the object would make the renderer keep a full copy for every single stone
        me = _painted.get((o.name, mat.name))
        if not me: me = _painted[(o.name, mat.name)] = o.data.copy(); me.materials.clear(); me.materials.append(mat)
    c = D.objects.new(o.name, me); C.collection.objects.link(c); c.location = at; c.rotation_euler = rot
    c.scale = (scale,) * 3 if not hasattr(scale, "__len__") else scale; return c

def grid(x0, x1, y0, y1, nx, ny, f, mat, smooth=True, name="grid"):
    """A surface z = f(x, y) (arrays in, array out; may also return moved x, y)."""
    X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)); r = f(X, Y)
    if isinstance(r, tuple): X, Y, Z = r
    else: Z = r
    co = np.stack([X, Y, Z], -1).reshape(-1, 3); i = np.arange(nx * ny).reshape(ny, nx)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    m = D.meshes.new(name); m.vertices.add(len(co)); m.vertices.foreach_set("co", co.ravel()); m.loops.add(q.size); m.loops.foreach_set("vertex_index", q.ravel())
    m.polygons.add(len(q)); m.polygons.foreach_set("loop_start", np.arange(len(q)) * 4); m.polygons.foreach_set("loop_total", np.full(len(q), 4)); m.update()
    if smooth: m.shade_smooth()
    o = D.objects.new(name, m); C.collection.objects.link(o); m.materials.append(mat); return o

_grids = {}
def fbm(X, Y, s=1.0, seed=0, octaves=5, rough=0.5):
    """Smooth random hills, about -1 to 1, for whole arrays."""
    if seed not in _grids or len(_grids[seed]) < octaves:
        r = np.random.default_rng(seed); _grids[seed] = [r.random((257, 257)) * 2 - 1 for _ in range(octaves)]
        for g in _grids[seed]: g[-1] = g[0]; g[:, -1] = g[:, 0]
    out = np.zeros_like(X, dtype=float); a = 1; tot = 0
    for o in range(octaves):
        g = _grids[seed][o]
        x = (X * s * 2 ** o + 31.7 * o) % 256; y = (Y * s * 2 ** o + 17.3 * o) % 256
        i = np.floor(x).astype(int); j = np.floor(y).astype(int); u = x - i; v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
        out += a * ((g[j, i] * (1 - u) + g[j, i + 1] * u) * (1 - v) + (g[j + 1, i] * (1 - u) + g[j + 1, i + 1] * u) * v); tot += a; a *= rough
    return out / tot * 1.6

def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def height_tex(name, size):
    """The scan's own relief as numbers, so clods and stones are real shape, not just shading."""
    import glob
    from PIL import Image
    a = np.asarray(Image.open(glob.glob(f"{PH}{name}/disp.*")[0]).convert("I;16" if False else "F")); a = (a - a.min()) / (a.max() - a.min()); h, w = a.shape
    def f(X, Y):
        u = (X / size % 1) * w; v = (1 - (Y / size % 1)) * h; i = u.astype(int) % w; j = v.astype(int) % h; p = u % 1; q = v % 1
        i2 = (i + 1) % w; j2 = (j + 1) % h
        return (a[j, i] * (1 - p) + a[j, i2] * p) * (1 - q) + (a[j2, i] * (1 - p) + a[j2, i2] * p) * q
    return f

def shoot(name):
    """Renders in bands of at most 300,000 points that overlap a little, then joins them: the noise filter needs memory for the whole picture it is given."""
    from PIL import Image
    r = C.scene.render; k = r.resolution_percentage / 100; W, H = int(r.resolution_x * k), int(r.resolution_y * k); n = math.ceil(W * H / 3e5); lap = 24; out = np.zeros((H, W, 3)); sum_ = np.zeros((H, 1, 1))
    r.use_border = r.use_crop_to_border = n > 1; r.image_settings.color_mode = "RGB"; r.image_settings.color_depth = "8" if n > 1 else "16"
    for b in range(n):
        y0, y1 = max(0, H * b // n - lap), min(H, H * (b + 1) // n + lap); r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0, 1, 1 - y1 / H, 1 - y0 / H   # Blender counts from the bottom
        # Each finished band stays on disk, so a stopped render goes on from there (unless the scene has been changed since)
        r.filepath = f"{OUT}{name}-{W}-{C.scene.cycles.samples}-band{b}.png" if n > 1 else f"{OUT}{name}.png"
        if not (n > 1 and os.path.exists(r.filepath) and os.path.getmtime(r.filepath) > max(os.path.getmtime(f) for f in (__file__, sys.argv[0]))): bpy.ops.render.render(write_still=True)
        if n == 1: return
        bands = [r.filepath] if b == 0 else bands + [r.filepath]
        a = np.asarray(Image.open(r.filepath).convert("RGB"), float); h = a.shape[0]; w = np.minimum(1, np.minimum((np.arange(h) + 1) / (2 * lap) if y0 else 1, (h - np.arange(h)) / (2 * lap) if y1 < H else 1)) * np.ones(h); w = w[:, None, None]
        y0 = min(y0, H - h); out[y0:y0 + h] += a[:, :W] * w; sum_[y0:y0 + h] += w
    r.use_border = r.use_crop_to_border = False; Image.fromarray((out / sum_).round().clip(0, 255).astype(np.uint8)).save(f"{OUT}{name}.png"); [os.remove(f) for f in bands]

def where(name):
    """World position (x, y, z) and surface normal behind every pixel, sharp, for masks and depth."""
    s = C.scene; cam = s.camera.data; dof = cam.dof.use_dof; cam.dof.use_dof = False; spp = s.cycles.samples; s.cycles.samples = 1; s.cycles.use_denoising = False
    vl = C.view_layer; vl.use_pass_position = True; vl.use_pass_normal = True
    s.render.image_settings.media_type = "MULTI_LAYER_IMAGE"; s.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"; s.render.image_settings.color_depth = "32"; fs = s.render.filter_size; s.render.filter_size = 0.01
    s.render.filepath = OUT + name + "-where.exr"; bpy.ops.render.render(write_still=True)
    s.cycles.samples = spp; s.cycles.use_denoising = True; cam.dof.use_dof = dof; s.render.filter_size = fs
    s.render.image_settings.media_type = "IMAGE"; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "16"; vl.use_pass_position = vl.use_pass_normal = False

def spots(pts):
    """Where world points land in the picture: x, y from the top left (0 to 1), and size of 1 metre there in picture heights."""
    s = C.scene; cam = s.camera; r = s.render; a = r.resolution_x / r.resolution_y; f = cam.data.lens / cam.data.sensor_width * a
    out = []
    for p in pts:
        v = world_to_camera_view(s, cam, Vector(p)); out.append([round(v.x, 4), round(1 - v.y, 4), round(f / v.z, 4), round(v.z, 4)])
    return out
def note(name, d): json.dump(d, open(OUT + name + ".json", "w"))

def paths(name):
    """Read back where(): world position and normal behind every pixel. Empty sky is far away."""
    import OpenEXR
    f = {k: v for p in OpenEXR.File(f"{OUT}{name}-where.exr", separate_channels=True).parts for k, v in p.channels.items()}
    g = lambda p: np.stack([next(v.pixels for k, v in f.items() if k.endswith(f"{p}.{a}")) for a in "XYZ"], -1).astype(np.float64); return g("Position"), g("Normal")

def plain(name, colour, rough=.5, **more):
    m = D.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*colour, 1); b.inputs["Roughness"].default_value = rough
    for k, v in more.items(): b.inputs[k.replace("_", " ")].default_value = v
    return m

def backdrop(at, size, stops, seed=1, power=1.0, blobs=.5, face=(0, -1, 0)):
    """Daylight far out of focus: soft bright shapes in the given colours, from low to high."""
    W, H = 512, 320; r = np.random.default_rng(seed); from scipy import ndimage as ni
    y = np.linspace(0, 1, H)[:, None] * np.ones((1, W)); n = sum(a * (lambda q: (q - q.mean()) / q.std())(ni.gaussian_filter(r.random((H, W)), k, mode="wrap")) for k, a in ((60, .6), (26, .35), (11, .2)))
    t = np.clip(y + n * .10 * blobs, 0, 1); c = np.stack([np.interp(t, [q[0] for q in stops], [q[1][k] for q in stops]) for k in range(3)], -1); c *= (1 + n[..., None] * .10 * blobs)
    im = D.images.new("far", W, H, float_buffer=True); im.pixels.foreach_set(np.concatenate([c, np.ones((H, W, 1))], -1).astype(np.float32).ravel())
    m = D.materials.new("far"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new("ShaderNodeEmission"); i = t.nodes.new("ShaderNodeTexImage"); i.image = im; i.extension = "EXTEND"; o = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(i.outputs[0], e.inputs[0]); e.inputs[1].default_value = power; t.links.new(e.outputs[0], o.inputs[0])
    me = D.meshes.new("far"); w, h = size; me.from_pydata([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new(name="UVMap")
    for k, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[k].uv = q
    me.materials.append(m); ob = D.objects.new("far", me); C.collection.objects.link(ob); ob.location = at; ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = False; return ob
