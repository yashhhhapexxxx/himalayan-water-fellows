"""light.py : lighter copies of the tree scans for views from far away. Keeps a third of the leaves and twigs, each a little larger."""
import sys
from rl import *
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
bpy.ops.wm.read_factory_settings(use_empty=True); g = np.random.default_rng(2); keep = {}
for name, share in (("island_tree_02", .10), ("fir_sapling_medium", .10)):
    for k, o in enumerate(model(name)):
        m = o.data; nv, nl, nf = len(m.vertices), len(m.loops), len(m.polygons)
        v = np.empty(nv * 3, np.float32); m.vertices.foreach_get("co", v); v = v.reshape(-1, 3); lv = np.empty(nl, np.int32); m.loops.foreach_get("vertex_index", lv)
        ls, lt, mi = (np.empty(nf, np.int32) for _ in range(3)); m.polygons.foreach_get("loop_start", ls); m.polygons.foreach_get("loop_total", lt); m.polygons.foreach_get("material_index", mi); uv = np.empty(nl * 2, np.float32); m.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
        assert (lt == 3).all(); f = lv.reshape(-1, 3); _, near = np.unique(np.round(v * 5000).astype(np.int64), axis=0, return_inverse=True); near = near.ravel(); w = near[f]
        n, c = connected_components(coo_matrix((np.ones(nf * 2), (np.r_[w[:, 0], w[:, 1]], np.r_[w[:, 1], w[:, 2]])), shape=(near.max() + 1,) * 2), directed=False); part = c[near]; size = np.bincount(part[f[:, 0]], minlength=n)
        small = size < 400; use = ~small | (g.random(n) < share); mid = np.stack([np.bincount(part, v[:, a], n) / np.maximum(np.bincount(part, minlength=n), 1) for a in range(3)], -1); v2 = np.where(small[part][:, None], mid[part] + (v - mid[part]) * share ** -.42, v)
        fk = use[part[f[:, 0]]]; print("LT", name, k, nf, "parts", n, "big", size[~small][:6], "->", int(fk.sum()), [x.name for x in m.materials], flush=True)
        f2 = f[fk]; ids, inv = np.unique(f2, return_inverse=True); q = D.meshes.new(f"{name}_light{k}"); q.vertices.add(len(ids)); q.vertices.foreach_set("co", v2[ids].astype(np.float32).ravel()); q.loops.add(f2.size); q.loops.foreach_set("vertex_index", inv.ravel().astype(np.int32)); q.polygons.add(len(f2)); q.polygons.foreach_set("loop_start", np.arange(len(f2)) * 3); q.polygons.foreach_set("loop_total", np.full(len(f2), 3)); q.polygons.foreach_set("material_index", mi[fk]); q.update()
        q.uv_layers.new(name="UVMap").data.foreach_set("uv", uv.reshape(-1, 3, 2)[fk].ravel()); [q.materials.append(x) for x in m.materials]; q.shade_smooth(); b = D.objects.new(f"{name}_light{k}", q); b["size"] = list(o["size"]); keep[b.name] = b
D.libraries.write(PH + "light_trees.blend", set(keep.values()), path_remap="ABSOLUTE")
