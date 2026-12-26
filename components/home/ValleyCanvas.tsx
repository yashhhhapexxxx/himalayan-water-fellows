"use client";

import { Canvas, useStore, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useMemo, type RefObject } from "react";
import * as THREE from "three";
import type { Film } from "./film";
import { quadVertex, rainFragment, rainVertex, valleyFragment } from "./shaders";

export type Shape = "wide" | "tall";
const NAMES = ["ridge-back", "ridge-tree", "ridge-depth", "forest-back", "forest-tree", "forest-depth"] as const;
/** Where the tall crops sit in the full pictures: see CROPS in scripts/home-photos.py */
const RIDGE_CROP = { wide: [0, 1], tall: [0.13, 0.47] };

/** Tiling noise with softer and finer detail together, made once, so no picture of mist has to be downloaded. */
function makeNoise(size = 256) {
  const out = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 2; channel++) {
    const sum = new Float32Array(size * size);
    let amp = 1;
    for (let cells = 4; cells <= 64; cells *= 2) {
      const grid = Float32Array.from({ length: cells * cells }, Math.random);
      for (let y = 0; y < size; y++) {
        const gy = (y / size) * cells, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
        for (let x = 0; x < size; x++) {
          const gx = (x / size) * cells, x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
          const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
          const top = grid[y0 * cells + x0] * (1 - sx) + grid[y0 * cells + x1] * sx;
          const low = grid[y1 * cells + x0] * (1 - sx) + grid[y1 * cells + x1] * sx;
          sum[y * size + x] += amp * (top * (1 - sy) + low * sy);
        }
      }
      amp *= 0.5;
    }
    const sorted = Float32Array.from(sum).sort();
    const low = sorted[Math.floor(sorted.length * 0.01)], high = sorted[Math.floor(sorted.length * 0.99)];
    for (let i = 0; i < sum.length; i++) out[i * 4 + channel] = 255 * Math.min(1, Math.max(0, (sum[i] - low) / (high - low)));
  }
  const noise = new THREE.DataTexture(out, size, size);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

export async function loadPictures(shape: Shape, avif: boolean, signal: AbortSignal) {
  const images = await Promise.all(
    NAMES.map(async (name) => {
      const type = name.endsWith("depth") ? "webp" : avif ? "avif" : name.endsWith("back") ? "jpg" : "webp";
      const response = await fetch(`/home/${name}-${shape}.${type}`, { signal });
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      return createImageBitmap(await response.blob(), { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });
    }),
  );
  return Object.fromEntries(
    images.map((image, i) => {
      const texture = new THREE.Texture(image);
      texture.flipY = false;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = 2;
      texture.needsUpdate = true;
      return [NAMES[i], texture];
    }),
  ) as Record<(typeof NAMES)[number], THREE.Texture>;
}
export type Pictures = Awaited<ReturnType<typeof loadPictures>>;

const aspect = (t: THREE.Texture) => (t.image as ImageBitmap).width / (t.image as ImageBitmap).height;

function Valley({ film: reel, pictures, shape, drops, onFirstFrame, onTooSlow }: Props & { drops: number }) {
  const { size, gl, setDpr, advance } = useThree();
  const store = useStore();

  const parts = useMemo(() => {
    const u = {
      uTime: { value: 0 }, uAspect: { value: 1 }, uLine: { value: 2 }, uPixel: { value: 1 },
      uRidge: { value: new THREE.Vector4() }, uForest: { value: new THREE.Vector4() },
      uRidgeNear: { value: new THREE.Vector2() }, uForestNear: { value: new THREE.Vector2() },
      uRidgeAspect: { value: aspect(pictures["ridge-back"]) }, uForestAspect: { value: aspect(pictures["forest-back"]) },
      uRidgeCropX: { value: RIDGE_CROP[shape][0] }, uRidgeCropW: { value: RIDGE_CROP[shape][1] },
      uRidgeBack: { value: pictures["ridge-back"] }, uRidgeTree: { value: pictures["ridge-tree"] }, uRidgeDepth: { value: pictures["ridge-depth"] },
      uForestBack: { value: pictures["forest-back"] }, uForestTree: { value: pictures["forest-tree"] }, uForestDepth: { value: pictures["forest-depth"] },
      uNoise: { value: makeNoise() }, uLean: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector2() },
      uLift: { value: 0 }, uPart: { value: 1 }, uRain: { value: 1 },
    };
    const plain = { uniforms: u, depthTest: false, depthWrite: false };
    const valley = new THREE.ShaderMaterial({ ...plain, vertexShader: quadVertex, fragmentShader: valleyFragment });
    const rain = new THREE.ShaderMaterial({
      ...plain, vertexShader: rainVertex, fragmentShader: rainFragment, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const quad = new THREE.PlaneGeometry(2, 2);
    const shower = new THREE.InstancedBufferGeometry();
    shower.index = quad.index;
    shower.attributes = { ...quad.attributes };
    shower.instanceCount = drops;
    shower.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: drops * 4 }, Math.random), 4));
    return { u, valley, rain, quad, shower };
  }, [pictures, shape, drops]);

  useEffect(() => () => {
    for (const part of [parts.valley, parts.rain, parts.quad, parts.shower, parts.u.uNoise.value]) part.dispose();
  }, [parts]);

  useEffect(() => {
    const { u, rain } = parts;
    let scale = gl.getPixelRatio(), frames = 0, spent = 0, drawn = 0;

    const draw = (time: number, delta: number) => {
      const film = reel.current;
      if (!film || film.resting) return;
      u.uTime.value = time % 3600;
      u.uAspect.value = size.width / size.height;
      u.uPixel.value = size.height * scale;
      u.uRidge.value.set(film.ridge.x, film.ridge.y, film.ridge.zoom, film.ridgeNear.zoom);
      u.uRidgeNear.value.set(film.ridgeNear.x, film.ridgeNear.y);
      u.uForest.value.set(film.forest.x, film.forest.y, film.forest.zoom, film.forestNear.zoom);
      u.uForestNear.value.set(film.forestNear.x, film.forestNear.y);
      u.uLine.value = film.line; u.uLift.value = film.lift; u.uPart.value = film.part;
      u.uSun.value.set(film.sun.x, film.sun.power); u.uLean.value.set(film.lean.x, film.lean.y);
      u.uRain.value = film.rain;
      rain.visible = u.uRain.value > 0.01;
      advance(time * 1000);
      if (++drawn === 2) onFirstFrame();

      // Draw fewer pixels before ever letting the film stutter; if that isn't enough, hand over to 2D.
      // One long wait (a hidden tab) counts for little, but a device that is always this slow must get there too.
      if (drawn < 20) return;
      spent += Math.min(delta, 250);
      if (++frames < 45 && spent < 3000) return;
      const average = spent / frames;
      frames = spent = 0;
      if (average < 23) return;
      if (scale > 0.6) {
        scale = Math.max(0.55, scale * 0.8);
        setDpr(scale);
      } else if (average > 40) onTooSlow();
    };
    gsap.ticker.add(draw);
    return () => gsap.ticker.remove(draw);
  }, [parts, reel, gl, size, setDpr, advance, onFirstFrame, onTooSlow]);

  // A new size or sharpness wipes the canvas. Redraw at once, or the screen flashes black for a frame.
  useEffect(
    () =>
      store.subscribe((now, before) => {
        if (now.size === before.size && now.viewport.dpr === before.viewport.dpr) return;
        parts.u.uAspect.value = now.size.width / now.size.height;
        parts.u.uPixel.value = now.size.height * now.viewport.dpr;
        advance(gsap.ticker.time * 1000);
      }),
    [store, parts, advance],
  );

  return (
    <>
      <mesh geometry={parts.quad} material={parts.valley} frustumCulled={false} renderOrder={0} />
      <mesh geometry={parts.shower} material={parts.rain} frustumCulled={false} renderOrder={1} />
    </>
  );
}

type Props = {
  film: RefObject<Film | null>;
  pictures: Pictures;
  shape: Shape;
  onFirstFrame: () => void;
  onTooSlow: () => void;
};

/** Draws on GSAP's ticker, never on its own clock, so scroll, mist and words share one frame. */
export default function ValleyCanvas(props: Props) {
  const phone = props.shape === "tall";
  return (
    <Canvas
      frameloop="never"
      flat
      linear
      dpr={Math.min(devicePixelRatio, phone ? 1.5 : 1.35)}
      gl={{ antialias: false, alpha: false, stencil: false, depth: false, powerPreference: "high-performance" }}
      aria-hidden="true"
      style={{ pointerEvents: "none" }}
    >
      <Valley {...props} drops={phone ? 420 : 1100} />
    </Canvas>
  );
}
