import * as THREE from "three";
import type { Art } from "./pictures";
import { beadFragment, beadVertex, puffFragment, puffVertex, quadVertex, rainFragment, rainVertex, showFragment, stageFragment } from "./shaders";
import { places, type Frame, type Pic, type Shot } from "./story";

/** What either painter can do: take a picture that has loaded, draw a moment, change size, and let go of everything. */
export type Screen = {
  learn(shot: Shot, art: Art): void;
  draw(frame: Frame, lean: { x: number; y: number }): void;
  resize(width: number, height: number, detail: number): void;
  dispose(): void;
};
type Nine = [number, number, number, number, number, number, number, number, number];
const MOST_BEADS = 900, MOST_PUFFS = 32;

/** Tiling noise with soft and fine detail together, made once, so mist and ripples need no download. */
function makeNoise(size = 256) {
  const out = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 2; channel++) {
    const sum = new Float32Array(size * size);
    let amp = 1;
    for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.5) {
      const grid = Float32Array.from({ length: cells * cells }, Math.random), ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells, gy = (y / size) * cells, x0 = Math.floor(gx), y0 = Math.floor(gy), u = ease(gx - x0), v = ease(gy - y0), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
        sum[y * size + x] += amp * ((grid[y0 * cells + x0] * (1 - u) + grid[y0 * cells + x1] * u) * (1 - v) + (grid[y1 * cells + x0] * (1 - u) + grid[y1 * cells + x1] * u) * v);
      }
    }
    const sorted = Float32Array.from(sum).sort(), low = sorted[Math.floor(sorted.length * 0.01)], high = sorted[Math.floor(sorted.length * 0.99)];
    sum.forEach((n, i) => { out[i * 4 + channel] = 255 * Math.min(1, Math.max(0, (n - low) / (high - low))); });
  }
  const noise = new THREE.DataTexture(out, size, size);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

const picture = (image: ImageBitmap | HTMLCanvasElement, plain = false) => {
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.generateMipmaps = !plain;
  t.minFilter = plain ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
};

/**
 * Depth, wetting, flowing films, mist and bending light in real time, over pictures rendered from scanned materials.
 * The stage is drawn into a texture first, so that every drop can bend and turn over what is really behind it.
 */
export function open3d(canvas: HTMLCanvasElement, phone: boolean): Screen {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace;  // the pictures are already graded for the screen
  gl.autoClear = false;
  const stage = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const none = new THREE.DataTexture(new Uint8Array([225, 232, 236, 255]), 1, 1); none.needsUpdate = true;
  const shared = { uTime: { value: 0 }, uAspect: { value: 1 }, uPixel: { value: 1 }, uNoise: { value: makeNoise() }, uStage: { value: stage.texture } };
  const own = Object.fromEntries([
    ["uMix", 0], ["uVeil", 0], ["uLift", 0], ["uGrey", 0], ["uLean", new THREE.Vector2()],
    ...["A", "B"].flatMap((side) => [...["Dry", "Wet", "Data", "Sun"].map((k) => [`u${k}${side}`, none]), ...["View", "State", "More", "Pool"].map((k) => [`u${k}${side}`, new THREE.Vector4(0, 0, 1, 1)]), ...["Flow1", "Flow2"].map((k) => [`u${k}${side}`, new THREE.Matrix3()])]),
  ].map(([name, value]) => [name, { value }])) as Record<string, THREE.IUniform>;
  const plain = { depthTest: false, depthWrite: false }, over = { ...plain, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
  const make = (vertexShader: string, fragmentShader: string, uniforms: object, extra: object = plain) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms } as Record<string, THREE.IUniform>, ...extra });
  const stageMaterial = make(quadVertex, stageFragment, own), showMaterial = make(quadVertex, showFragment, {});
  // While the stage is being drawn it can't also be read
  const weather = { uRain: { value: 0 }, uSize: { value: 1 } }, rainMaterial = make(rainVertex, rainFragment, weather, over), beadMaterial = make(beadVertex, beadFragment, {}, over), puffMaterial = make(puffVertex, puffFragment, { uPuffs: { value: none } }, over);

  const quad = new THREE.PlaneGeometry(2, 2), many = () => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position); g.setAttribute("uv", quad.attributes.uv); return g; };
  const shower = many(), drops = phone ? 380 : 1000;
  shower.instanceCount = drops;
  shower.setAttribute("seed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: drops * 4 }, Math.random), 4));
  /** Many squares whose places and looks change every frame */
  const crowd = (most: number) => {
    const g = many(), place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    for (const a of [place, look]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("place", place); g.setAttribute("look", look);
    const fill = <T,>(all: T[], read: (one: T) => number[]) => {
      const n = Math.min(most, all.length);
      for (let i = 0; i < n; i++) { const v = read(all[i]); place.array.set(v.slice(0, 4), i * 4); look.array.set(v.slice(4), i * 4); }
      for (const a of [place, look]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
      g.instanceCount = n;
    };
    return { g, fill };
  };
  const beads = crowd(MOST_BEADS), puffs = crowd(MOST_PUFFS);

  const camera = new THREE.Camera(), first = new THREE.Scene(), second = new THREE.Scene();
  const mesh = (scene: THREE.Scene, g: THREE.BufferGeometry, m: THREE.Material, order: number) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
  mesh(first, quad, stageMaterial, 0); mesh(first, puffs.g, puffMaterial, 1); mesh(second, quad, showMaterial, 0);
  const rain = mesh(second, shower, rainMaterial, 1); mesh(second, beads.g, beadMaterial, 2);

  const art = new Map<Shot, { dry: THREE.Texture; wet?: THREE.Texture; data?: THREE.Texture; sun?: THREE.Texture; puffs?: THREE.Texture }>();
  /** 0 bright mist, 1 a picture, 2 the sky, 3 the close-up inside the ground */
  const kind = (p: Pic) => (!p.shot || !art.has(p.shot) ? 0 : p.shot === "sky" ? 2 : p.shot === "soil" || p.shot === "rock" ? 3 : 1);
  let last: [Frame, { x: number; y: number }] | null = null;
  gl.compile(first, camera); gl.compile(second, camera);  // while the still is showing, not in the middle of the film

  const screen: Screen = {
    learn(shot, a) {
      if (art.has(shot)) return;
      const set = { dry: picture(a.dry), wet: a.wet && picture(a.wet), data: a.data && picture(a.data, true), sun: a.sun && picture(a.sun), puffs: a.puffs && picture(a.puffs) };
      for (const t of Object.values(set)) if (t) gl.initTexture(t);  // now, not in the middle of a camera move
      if (set.puffs) puffMaterial.uniforms.uPuffs.value = set.puffs;
      art.set(shot, set);
    },
    draw(frame, lean) {
      last = [frame, { ...lean }];
      shared.uTime.value = frame.time % 3600;
      own.uMix.value = frame.mix; own.uVeil.value = frame.veil; own.uLift.value = frame.lift; own.uGrey.value = frame.grey; own.uLean.value.set(lean.x, lean.y);
      for (const [side, p] of [["A", frame.a], ["B", frame.b]] as const) {
        const set = p.shot ? art.get(p.shot) : undefined;
        own[`uDry${side}`].value = set?.dry ?? none; own[`uWet${side}`].value = set?.wet ?? set?.dry ?? none; own[`uData${side}`].value = set?.data ?? none; own[`uSun${side}`].value = set?.sun ?? none;
        own[`uView${side}`].value.set(...p.view); own[`uState${side}`].value.set(p.wet, p.flow, set?.sun ? p.sun : 0, kind(p)); own[`uMore${side}`].value.set(p.drain, p.sheet, p.haze, p.trail); (p.shot && (places as unknown as Record<string, { flow?: Nine[] }>)[p.shot]?.flow)?.forEach((f, i) => own[`uFlow${i + 1}${side}`].value.set(...f)); own[`uPool${side}`].value.set(...p.pool, 0);
      }
      weather.uRain.value = frame.rain; weather.uSize.value = frame.size; rain.visible = frame.rain > 0.01;
      beads.fill(frame.beads, (b) => [b.x, b.y, b.w, b.h, b.turn, b.a, b.kind, b.extra]);
      puffs.fill(art.has("sky") ? frame.puffs : [], (p) => [p.x, p.y, p.w, p.w * 0.64, p.a, p.shape, p.flip, p.grey]);
      shared.uStage.value = none;
      gl.setRenderTarget(stage); gl.render(first, camera);
      shared.uStage.value = stage.texture;
      gl.setRenderTarget(null); gl.render(second, camera);
    },
    resize(width, height, detail) {
      gl.setPixelRatio(detail); gl.setSize(width, height, false);
      stage.setSize(Math.max(4, Math.round(width * detail)), Math.max(4, Math.round(height * detail)));
      shared.uAspect.value = width / height; shared.uPixel.value = height * detail;
      // Changing the size wipes the canvas: draw again at once, or it stays black for a frame
      if (last) screen.draw(...last);
    },
    dispose() {
      for (const set of art.values()) for (const t of Object.values(set)) if (t) { t.dispose(); if (t.image instanceof ImageBitmap) t.image.close(); }
      for (const thing of [stage, none, shared.uNoise.value, stageMaterial, showMaterial, rainMaterial, beadMaterial, puffMaterial, quad, shower, beads.g, puffs.g]) thing.dispose();
      gl.dispose(); gl.forceContextLoss();
    },
  };
  return screen;
}
