# Module 1 film: how its pictures are made

The pictures are rendered from CC0 scans (Poly Haven) with Blender's Python package, then turned into web files.

1. Set up: Python 3.13 with `bpy numpy scipy pillow OpenEXR numba`. Work in a copy of this folder with `ph/` (scans) and `out/` (renders) beside the scripts.
2. Scans: `python get.py <name>[:res] ...` downloads them into `ph/`. The names are in the generators (`pbr`, `model`, `start`). Then run `python light.py` once.
3. Render, one pass at a time so memory stays low. `.35 10` is a quick look, `.8333 24` is final size.

| Picture | Command |
|---|---|
| sky, near clouds | `cloud.py sky 1`, `cloud.py puffs 1` |
| inside the soil | `soil.py .8 28` |
| forest, field, road, roof, tree | `four.py <kind> <scale> <samples> data`, then `dry`, `wet`, `sun` |
| village from the air | `slope.py <scale> <samples> land data wet` |
| opened hillside | `slope.py <scale> <samples> cut data`, then `dry`, `wet`, `sun` |
| cracked rock | `rock.py <scale> <samples>` |

4. `python plates.py cloud soil forest field road roof tree land cut rock` writes `public/raindrop/` and `components/module/raindrop/places.json`.
5. Checks with the dev server running: `node scripts/raindrop/snap.mjs <folder> 1280 800 "0,3,6"`, `ex.mjs` for Explore, `film.mjs` for every frame, `first.mjs` for the first-frame still. `OUT` sets where pictures go.
