import type { TagSpot } from "../scene-props";
import type { Rain, Surface } from "@/engines/surface-water/levels";
import { BEATS, beads as amounts, clamp01, FOLLOW_PART, ramp, weather, wetting, type BeatId, type Follow } from "@/engines/surface-water/water";
import placesFile from "./places.json";

export type Shot = "sky" | "land" | "forest" | "field" | "road" | "roof" | "soil" | "cut" | "rock" | "tree";
type Point = [x: number, y: number];
/** A place, and how large one metre is there in picture heights */
type Spot = [x: number, y: number, metre: number, away: number];
/** surface: the edge of the cut; ground: anywhere rain lands; run: the way water leaves; soak: where it goes in. The rest belong to one slice only. */
type SlicePlaces = { surface: Spot[]; ground: Spot[]; run: Spot[]; soak: Spot[]; ways?: Spot[][]; hit: Spot; leaf?: Spot[]; tips?: Spot[]; litter?: Spot; crop?: Spot[]; pool?: Spot[]; drain?: Spot[]; eave?: Spot[]; strip?: Spot[]; after?: Spot[] };
/** Where things are in each picture, 0 to 1 from the top left. Worked out from the renders by scripts/raindrop/plates.py */
export const places = placesFile as unknown as Record<Surface, SlicePlaces> & {
  tree: { stem: Spot[]; roots: Spot[][]; leaves: Spot[] }; rock: { routes: [number, number, number][][] };
  cut: Record<"roofrun" | "yard" | "spill" | "road" | "pipe" | "stream" | "side" | "crown" | "wetroad" | "wetroof", Spot[]> & { deep: Spot[][]; soak: Spot[][] };
  soil: { shape: number; entry: Point; surface: Point[]; hole: Point[]; root: Point[]; routes: [number, number, number][][]; films: Point[] };
};
/** Width over height */
const shapeOf = (shot: Shot) => (shot === "soil" ? places.soil.shape : 1.6);

/** One picture on screen: which part of it, and what the water is doing there. */
export type Pic = { shot: Shot | null; view: [x: number, y: number, w: number, h: number]; wet: number; flow: number; sun: number; drain: number; sheet: number; haze: number; trail: number;
  /** Water of a drop lying on the soil: where, half its width (shares of the picture's width), and how high */
  pool: [x: number, half: number, high: number] };
/** Kinds: 0 clear water, 1 muddy, 2 a part of the water underground, 3 vapour mark, 4 ripple, 5 splash, 6 dash, 9 two droplets joining (see `pair`). Sizes are half widths, in screen heights. */
export type Bead = { x: number; y: number; w: number; h: number; turn: number; a: number; kind: number; extra: number };
export type Puff = { x: number; y: number; w: number; a: number; shape: number; flip: number; grey: number };
export type Frame = {
  time: number; a: Pic; b: Pic; mix: number;
  /** Cloud all round us, how far we have sunk through it, and how grey its lower side is */
  veil: number; lift: number; grey: number;
  rain: number; size: number; puffs: Puff[]; beads: Bead[]; tags: TagSpot[];
  /** The pictures this moment can't do without */
  needs: Shot[];
};
/** ready: whether a picture has loaded. Until it has, its moment is plain mist, with nothing in it and no tags. */
export type Screen = { aspect: number; clock: number; ready?: (shot: Shot) => boolean; still?: boolean };

const mixed = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same made-up numbers every time, so a moment always looks the same when you go back to it. */
const luck = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** A camera stop: at this time look at (x, y), with this share of the picture's width on screen (wide screens, phones). `up` is where on screen that point sits. A phone may look at another point (px, py). */
type Stop = [t: number, x: number, y: number, wide: number, tall: number, up?: number, px?: number, py?: number];
/** In Explore a phone shows the picture only above a tall panel. These views keep what the words name in that band; their lower part may run past the picture, behind the panel. Set only while `explore` works out a frame. */
let lifted = false;
const LIFTED: Partial<Record<Shot, [x: number, top: number, high: number]>> = { forest: [0.50, 0, 1.3], field: [0.64, 0.20, 1.12], road: [0.62, 0.09, 1.15], roof: [0.53, -0.07, 1.3], cut: [0.735, 0.25, 1.12], rock: [0.52, 0.10, 1.2], tree: [0.50, 0.04, 1.28] };
function camera(shot: Shot, stops: Stop[], t: number, aspect: number): Pic["view"] {
  const near = lifted && LIFTED[shot];
  if (near) { const w = (near[2] * aspect) / shapeOf(shot); return [near[0] - w / 2, near[1], w, near[2]]; }
  const shape = shapeOf(shot);
  // One curve through all the stops: the camera eases away from the first, passes the others without stopping, and settles at the last
  const glide = (read: (s: Stop) => number) => {
    let i = 0; while (i < stops.length - 1 && stops[i + 1][0] <= t) i++;
    if (i === stops.length - 1 || t <= stops[0][0]) return read(stops[i]);
    const slope = (n: number) => { if (n <= 0 || n >= stops.length - 1) return 0; const a = (read(stops[n]) - read(stops[n - 1])) / (stops[n][0] - stops[n - 1][0]), b = (read(stops[n + 1]) - read(stops[n])) / (stops[n + 1][0] - stops[n][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
    const long = stops[i + 1][0] - stops[i][0], u = (t - stops[i][0]) / long, a = read(stops[i]), b = read(stops[i + 1]);
    return a * (1 + 2 * u) * (1 - u) ** 2 + slope(i) * long * u * (1 - u) ** 2 + b * u * u * (3 - 2 * u) + slope(i + 1) * long * u * u * (u - 1);
  };
  const wideness = clamp01((aspect - 0.6) / 0.8), share = Math.exp(glide((s) => mixed(Math.log(s[4]), Math.log(s[3]), wideness)));
  const w = Math.min(share, 1, aspect / shape), h = (w * shape) / aspect, up = glide((s) => s[5] ?? 0.4) - (lifted ? 0.16 : 0);
  const spot = (n: 1 | 2) => glide((s) => mixed(s[n === 1 ? 6 : 7] ?? s[n], s[n], wideness));
  return [Math.min(1 - w, Math.max(0, spot(1) - w / 2)), Math.min(1 - h, Math.max(0, spot(2) - h * up)), w, h];
}

const nothing: Pic = { shot: null, view: [0, 0, 1, 1], wet: 0, flow: 0, sun: 0, drain: 0, sheet: 0, haze: 0, trail: 0, pool: [0, 1, 0] };

/** Puts things into a frame using places in a picture, so they stay on what they belong to when the camera moves. */
function painter(frame: Frame, aspect: number) {
  const on = (pic: Pic, p: readonly number[]) => ({ x: ((p[0] - pic.view[0]) / pic.view[2] - 0.5) * aspect, y: (p[1] - pic.view[1]) / pic.view[3] - 0.5 });
  const bead = (x: number, y: number, w: number, more: Partial<Bead> = {}) => { if (w > 0.0004 && (more.a ?? 1) > 0.004) frame.beads.push({ x, y, w, h: w, turn: 0, a: 1, kind: 0, extra: 0, ...more }); };
  const tag = (id: string, at: { x: number; y: number }, visible = true) => frame.tags.push({ id, x: at.x / aspect + 0.5, y: at.y + 0.5, visible });
  /** A length given as a share of the picture's width */
  const long = (pic: Pic, share: number) => (share / pic.view[2]) * aspect;
  return { on, bead, tag, long };
}
type Tools = ReturnType<typeof painter>;
type Beat = (s: number, frame: Frame, tools: Tools, screen: Screen) => void;

/** Along a line of points, 0 to 1. */
function along(line: readonly (readonly number[])[], k: number): [number, number] {
  const f = clamp01(k) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(f)), u = f - i;
  return [mixed(line[i][0], line[i + 1][0], u), mixed(line[i][1], line[i + 1][1], u)];
}

/** Our drop in the air: flat below, domed above, and it never quite stops wobbling. Never a teardrop. */
function drop(tools: Tools, x: number, y: number, r: number, t: number, more: Partial<Bead> = {}, shake = 0) {
  const w = Math.sin(t * 9.2) * 0.035 + shake, tilt = Math.sin(t * 5.1) * 0.05;
  tools.bead(x, y, r * (1.06 + w), { h: r * (0.94 - w), turn: tilt, extra: 0.8, ...more });
}

/** Two droplets that touch: a neck opens and pulls them into one. far: between their middles; r2: the second's size; both in units of the first's. */
function pair(tools: Tools, x: number, y: number, r: number, towards: number, far: number, r2: number) {
  tools.bead(x, y, r * 2.2, { turn: towards, kind: 9, extra: Math.round(far * 100) + Math.min(0.99, r2 / 2) });
}

/* ---------- The cloud ---------- */

/** When each droplet touches ours, how big it is, and which side it comes from. Ours is the one in the middle; at first it is no larger than the rest. */
const JOINS: [at: number, r: number, from: number][] = [[0.8, 0.021, 2.7], [1.5, 0.023, 0.4], [2.2, 0.027, 4.0], [2.9, 0.028, 5.6], [3.55, 0.032, 1.6], [4.2, 0.033, 3.3], [4.85, 0.037, 0.1], [5.5, 0.038, 2.3], [6.1, 0.041, 4.9], [6.7, 0.042, 1.1]];
const FALLS = 7.6, START = 0.025, MIDDLE = -0.08, JOINING = 0.42;
export const HERO = 0.072;

const cloud: Beat = (t, frame, tools, { aspect, clock }) => {
  const small = Math.min(1, 0.6 + aspect * 0.3), fall = Math.max(0, t - FALLS), sunk = 0.5 * fall * fall * Math.min(1, fall);
  frame.a = frame.b = { ...nothing, shot: "sky", view: camera("sky", [[0, 0.5, 0.40, 0.92, 0.44], [FALLS, 0.5, 0.47, 0.70, 0.35], [10, 0.5, 0.80, 0.62, 0.32]], t, aspect) };
  // A little mist in front all the time, then the soft grey underside of the cloud as we drop out of it
  frame.veil = 0.08 + 0.92 * ramp(fall, 1.2, 2.7); frame.lift = sunk * 0.7 + t * 0.03; frame.grey = ramp(fall, 0.3, 1.5) * 0.3;
  // Heaps of cloud close by, sliding past on both sides as we move in
  for (let i = 0; i < 10; i++) {
    const z = 0.55 + ((luck(i) * 3 + 6 - t * 0.17 - clock * 0.012) % 3), near = ramp(z, 0.55, 0.95) * ramp(z, 3.5, 2.7), side = i % 2 ? 1 : -1;
    frame.puffs.push({ x: (side * (0.50 + luck(i + 9) * 0.5) * Math.max(0.62, aspect * 0.8)) / z, y: (0.26 + luck(i + 30) * 0.30) / z - sunk * 1.2 / z, w: 0.62 / z, a: near * 0.95 * (1 - ramp(fall, 1.2, 2.2)), shape: i % 4, flip: side, grey: frame.grey });
  }
  frame.puffs.sort((a, b) => a.w - b.w);
  for (let i = 0; i < 12 && fall > 0; i++) {
    const deep = 0.5 + luck(i + 50) * 1.1, y = 0.9 + luck(i + 60) * 2.6 - sunk * 1.5 * deep;
    frame.puffs.push({ x: (luck(i + 70) - 0.5) * aspect * 1.5, y, w: 0.45 * deep, a: 0.5 * ramp(fall, 0, 0.5), shape: i % 4, flip: i % 2 ? 1 : -1, grey: frame.grey });
  }
  // Many smaller droplets hang all round, hardly moving
  for (let i = 0; i < 60; i++) {
    const deep = 0.35 + luck(i) * 0.9, r = (0.0035 + 0.0095 * luck(i + 100) ** 2) * deep * small;
    const x = (luck(i + 200) - 0.5) * aspect * 1.15 + Math.sin(clock * 0.5 + i) * 0.010, y = (luck(i + 300) - 0.55) * 1.0 + Math.cos(clock * 0.4 + i * 2) * 0.010 - sunk * deep * 1.4;
    if (Math.hypot(x, y - MIDDLE) > 0.17 * small) tools.bead(x, y, r, { a: 0.9 });
  }
  let size = START ** 3, shake = 0, turn = 0;
  for (const [at, r, from] of JOINS) {
    size += r ** 3 * ramp(t, at, at + JOINING);
    if (t > at + JOINING * 0.6) { const s = t - at - JOINING * 0.6; shake += 0.20 * Math.exp(-s * 4.2) * Math.sin(s * 17); turn = from; }
  }
  const mine = Math.cbrt(size) * small, sag = ramp(t, FALLS - 0.65, FALLS), wide = shake * Math.abs(Math.cos(turn)) - shake * 0.5 + 0.05 * sag * (1 - ramp(fall, 0, 0.25)) - 0.05 * ramp(fall, 0.05, 0.35) * (1 - ramp(fall, 0.45, 1.1)) + 0.07 * ramp(fall, 0.5, 1.2);
  // It grows heavy and sags, holds for a breath, then drops, faster and faster, until we fall beside it
  const drops = Math.min(1, fall / 0.75), y = MIDDLE + 0.018 * sag + 0.13 * drops * drops * (1 - ramp(fall, 0.7, 2.4));
  let joining = false;
  for (const [i, [at, r, from]] of JOINS.entries()) {
    // It drifts, then the last little way closes quickly, a neck opens, and ours swallows it
    const s = t - at, left = Math.max(0, -s), swing = from + left * 0.10, theirs = r * small;
    if (s > JOINING) continue;
    if (s > 0) { const k = s / JOINING; pair(tools, 0, y, mine, -swing, mixed(1 + (theirs / mine) * 0.98, 0.25, k * k * (3 - 2 * k)), (theirs / mine) * (1 - 0.45 * k)); joining = true; continue; }
    const far = mine + theirs * (1 + 0.10 * Math.min(1, left * 3)) + small * (0.018 * left + 0.060 * (1 - Math.exp(-left * 1.3)));
    tools.bead(Math.cos(swing) * far, y - Math.sin(swing) * far, theirs, { h: theirs * (1 + 0.04 * Math.sin(t * 5 + i)) });
  }
  if (!joining) tools.bead(0, y, mine * (1 + wide), { h: mine * (1 - wide), extra: 0.8 * ramp(fall, 0, 0.8) });
  tools.tag("drop", { x: mine * 0.75, y: y - mine * 0.6 }, t > 2.4);
};

/* ---------- Inside the ground: one large cut, looked at in different ways ---------- */

const soil = places.soil;
/** The end of the wet zone on one route, and any place behind it, using the time water reaches each point */
const reached = (route: [number, number, number][], wet: number): [number, number] => {
  let i = route.findIndex((p) => p[2] > wet); if (i < 0) return [route[route.length - 1][0], route[route.length - 1][1]]; if (i === 0) i = 1;
  const a = route[i - 1], b = route[i], k = clamp01((wet - a[2]) / Math.max(1e-4, b[2] - a[2])); return [mixed(a[0], b[0], k), mixed(a[1], b[1], k)];
};
const groundAt = (x: number): Point => [x, along(soil.surface, x)[1]];
const SOIL: Stop[] = [
  [BEATS.enters, 0.49, soil.entry[1], 0.52, 0.30, 0.5], [BEATS.enters + 3, 0.49, soil.entry[1] + 0.035, 0.52, 0.30, 0.42], [BEATS.sinks - 0.5, 0.49, soil.entry[1] + 0.07, 0.60, 0.33, 0.40],
  [BEATS.sinks + 3, 0.535, 0.44, 0.88, 0.46, 0.44], [BEATS.stays, 0.535, 0.47, 0.88, 0.46, 0.44], [BEATS.stays + 2.6, soil.films[0][0], soil.films[0][1], 0.42, 0.24, 0.42], [BEATS.stream, soil.films[0][0], soil.films[0][1], 0.38, 0.22, 0.42],
];
/** Parts of the drop's water, carried along behind the moving edge: bright streaks that squeeze through the gaps and never cross a grain. */
function parts(tools: Tools, pic: Pic, wet: number, routes: number[], size: number, strength = 1) {
  for (const n of routes) for (let k = 0; k < 3; k++) {
    const line = soil.routes[n], behind = wet - 0.008 - k * 0.030 - luck(n * 3 + k) * 0.012; if (behind < line[1][2] || behind > line[line.length - 1][2]) continue;
    streak(tools, pic, line, behind, size * (1 - k * 0.15), strength * ramp(behind, line[1][2], line[1][2] + 0.02) * (1 - ramp(behind, line[line.length - 1][2] - 0.02, line[line.length - 1][2])));
  }
}
function streak(tools: Tools, pic: Pic, line: [number, number, number][], at: number, size: number, a: number) {
  const p = tools.on(pic, reached(line, at)), q = tools.on(pic, reached(line, at - 0.012));
  tools.bead((p.x + q.x) / 2, (p.y + q.y) / 2, Math.min(size * 2.6, size + Math.hypot(p.x - q.x, p.y - q.y) / 2), { h: size * 0.8, kind: 2, turn: Math.atan2(p.y - q.y, p.x - q.x), a });
}
/** Where drops land and how much water lies there: each one falls, bursts, becomes a low heap, and is drawn into the gaps. */
type Landing = [x: number, r: number, at: number, soakFor: number];
function landings(tools: Tools, pic: Pic, all: Landing[], s: number) {
  let high = 0, x = all[0][0], half = 0;
  all.forEach(([at, r0, when, soakFor], n) => {
    const p = tools.on(pic, groundAt(at)), r = tools.long(pic, r0), u = s - when;
    if (u < 0) { if (u > -1.1) drop(tools, p.x, p.y - r * 0.9 + 0.92 * u + 0.36 * u * u, r, s + n, { }, -0.05 * ramp(u, -0.5, -0.05)); return; }
    const left = 1 - ramp(u, 0.5, soakFor), flat = 1 - Math.exp(-u * 6) * Math.cos(u * 10), mine = left * 0.40 * (r0 / 0.031);
    if (mine > high) { high = mine * mixed(1.9, 1, clamp01(flat)); x = at; half = r0 * mixed(0.9, 1.75, clamp01(flat)) * (0.55 + 0.45 * left); }
    for (let i = 0; i < 14; i++) {   // the bits thrown up when it breaks
      const a = -Math.PI / 2 + (luck(i + 41 + n * 17) - 0.5) * 2.5, v = 0.24 + luck(i + 5 + n * 11) * 0.52, bx = p.x + Math.cos(a) * v * u + Math.sign(Math.cos(a)) * r * 0.7, by = p.y - r * 0.2 + Math.sin(a) * v * u + 1.5 * u * u;
      if (by < p.y) tools.bead(bx, by, r * (0.05 + luck(i + n) ** 2 * 0.17), { a: 1 - ramp(u, 0.6, 0.9) });
    }
  });
  pic.pool = [x, Math.max(half, 0.001), high];
}
const ground = (t: number, aspect: number, more: Partial<Pic>): Pic => ({ ...nothing, shot: "soil", view: camera("soil", SOIL, t, aspect), ...more });

const enters: Beat = (s, frame, tools, { aspect }) => {
  const wet = 0.015 + 0.285 * (0.35 * ramp(s, 1.3, 4.2) + 0.65 * clamp01((s - 1.5) / 8.1)) * ramp(s, 1.3, 1.9), pic = ground(BEATS.enters + s, aspect, { wet: s < 1.3 ? 0 : wet, flow: 1, trail: 0.25 }); frame.a = frame.b = pic;
  const e = soil.entry[0];
  landings(tools, pic, [[e, 0.031, 1.3, 3.4], [e - 0.012, 0.024, 4.4, 2.2], [e + 0.014, 0.025, 6.6, 2.2]], s);
  parts(tools, pic, wet, [0, 1, 2, 3, 4, 5], tools.long(pic, 0.0052));
  tools.tag("soaksIn", tools.on(pic, reached(soil.routes[0], wet - 0.02)), s > 2.4);
};
const sinks: Beat = (s, frame, tools, { aspect }) => {
  const wet = 0.30 + 0.66 * clamp01((s + 0.2) / 9.4), pic = ground(BEATS.sinks + s, aspect, { wet, flow: 1, trail: 0.25 + 0.3 * ramp(s, 2, 8) }); frame.a = frame.b = pic; frame.rain = 0.6 * ramp(s, 0, 1); frame.size = 0.9;
  parts(tools, pic, wet, soil.routes.map((_, i) => i), tools.long(pic, 0.0052));
  // Water that found the old root hole runs on ahead of the rest
  const ahead = Math.min(1, (wet - 0.30) / 0.27);
  for (let i = 0; i < 9; i++) { const k = (s * 0.42 + i / 9) % 1; if (k < ahead) { const p = tools.on(pic, along(soil.hole, k * 0.8)); tools.bead(p.x + (luck(i) - 0.5) * tools.long(pic, 0.022), p.y, tools.long(pic, 0.0045), { h: tools.long(pic, 0.013), kind: 2, a: ramp(k, 0, 0.08) * (1 - ramp(k, ahead - 0.1, ahead)) }); } }
  const front = 0.055 + groundAt(0.62)[1] + 0.5 * clamp01((wet - 0.30) / 0.64);
  tools.tag("wetZone", tools.on(pic, [0.40, front - 0.07]), s > 1.2);
  tools.tag("rootHole", tools.on(pic, along(soil.hole, 0.34)), s > 2.6);
};
const stays: Beat = (s, frame, tools, { aspect }) => {
  const drain = ramp(s, 0.4, 4.2), pic = ground(BEATS.stays + s, aspect, { wet: 0.96 + 0.06 * ramp(s, 0, 1.2), flow: 1 - ramp(s, 2.6, 4.4), drain, trail: 0.55 }); frame.a = frame.b = pic;
  frame.rain = 0.6 * (1 - ramp(s, 0, 1.0)); frame.size = 0.9;
  // The last of the moving water goes on down; what is left is a still film round every grain
  for (let i = 0; i < 10; i++) { const k = (s + 0.4 - i * 0.24) / 2.6, line = soil.routes[4 + (i % 7)]; if (k > 0 && k < 1) streak(tools, pic, line, mixed(line[1][2], line[line.length - 1][2], 0.3 + k * 0.65), tools.long(pic, 0.0048), ramp(k, 0, 0.15) * (1 - ramp(k, 0.7, 1)) * (1 - ramp(s, 2.4, 3.6))); }
  tools.tag("clings", tools.on(pic, soil.films[0]), s > 1.6);
};
const full: Beat = (s, frame, tools, { aspect }) => {
  const sheet = ramp(s, 1.2, 4), view = camera("soil", [[0, 0.52, soil.entry[1] + 0.01, 0.74, 0.40, 0.42], [10, 0.56, soil.entry[1] + 0.02, 0.68, 0.36, 0.42]], s, aspect);
  const pic: Pic = { ...nothing, shot: "soil", view, wet: 1, flow: 0.12, sheet }; frame.a = frame.b = pic; frame.rain = ramp(s, 0.9, 1.7); frame.size = 1.7;
  const r = tools.long(pic, 0.024);
  // Every new drop bursts on water that is already there, stays on top, and slides off downhill
  for (let i = 0; i < 11; i++) {
    const x0 = 0.27 + ((i * 0.381) % 0.46), hit = 0.7 + i * 0.82, u = s - hit, p = tools.on(pic, groundAt(x0));
    if (u < 0) { if (u > -1) drop(tools, p.x, p.y - r + u * 1.05, r * 0.85, s + i); continue; }
    const go = x0 + 0.030 * u + 0.024 * u * u; if (go > 1) continue;
    tools.bead(p.x, p.y - 0.02, 0.05 + u * 0.07, { h: 0.045 * Math.min(1, u * 6), kind: 5, extra: clamp01(u * 1.6), a: 1 - ramp(u, 0.15, 0.55) });
    for (let j = 0; j < 3; j++) { const z = tools.on(pic, groundAt(Math.min(1, go + j * 0.011 * (1 + u * 0.4)))); tools.bead(z.x, z.y - r * 0.30, r * (0.56 - j * 0.09), { h: r * (0.32 - j * 0.05), extra: 0.7, a: ramp(u, 0.05, 0.3) }); }
  }
  tools.tag("fullSoil", tools.on(pic, reached(soil.routes[3], 1)), s > 0.8);
  tools.tag("runoff", tools.on(pic, [0.70, groundAt(0.70)[1] - 0.008]), s > 3);
};

/* ---------- The fall: the hillside opens below ---------- */

const land: Beat = (s, frame, tools, { aspect }) => {
  const near = ramp(s, 0.6, 8), pic: Pic = { ...nothing, shot: "land", view: camera("land", [[0, 0.5, 0.42, 1, 0.52], [8, 0.40, 0.46, 0.56, 0.32]], s, aspect), wet: 1, flow: 1, haze: 0.12 };
  frame.a = frame.b = pic; frame.rain = 0.55 * ramp(s, 0.5, 2.5); frame.veil = 1 - ramp(s, 0.2, 2.2); frame.grey = 0.4 * (1 - ramp(s, 0, 1.5)); frame.lift = s * 0.9;
  // Shreds of mist rush up past the falling drop, fewer and fewer
  for (let i = 0; i < 9; i++) { const k = (s * (0.55 + luck(i) * 0.4) + luck(i + 20)) % 1.6, side = i % 2 ? 1 : -1; frame.puffs.push({ x: side * (0.45 + luck(i + 40) * 0.6) * Math.max(0.6, aspect * 0.7), y: 1.0 - k * 1.6, w: 0.34 + luck(i + 60) * 0.3, a: 0.55 * (1 - ramp(s, 1.2, 3.6)), shape: i % 4, flip: side, grey: 0.2 }); }
  const r = HERO * Math.min(1, 0.6 + aspect * 0.3) * (1 - 0.28 * near), x = Math.sin(s * 0.8) * 0.018, y = -0.16 + 0.02 * Math.sin(s * 1.3) + 0.22 * near;
  drop(tools, x, y, r, s, {}, 0.02 * Math.sin(s * 14));
  tools.tag("drop", { x: x + r * 0.75, y: y - r * 0.6 }, s > 1.6);
};

/* ---------- The same rain on four kinds of ground ---------- */

/** Along a line at an even pace, whatever the distance between its points */
function travel(line: readonly Spot[], k: number): Spot {
  const far = line.slice(1).map((p, i) => Math.hypot((p[0] - line[i][0]) * 1.6, p[1] - line[i][1])), all = far.reduce((a, b) => a + b, 0);
  let left = clamp01(k) * all, i = 0; while (i < far.length - 1 && left > far[i]) left -= far[i++];
  const a = line[i], b = line[i + 1], u = clamp01(left / Math.max(1e-6, far[i])); return [mixed(a[0], b[0], u), mixed(a[1], b[1], u), mixed(a[2], b[2], u), mixed(a[3], b[3], u)];
}
/** A steady file of water parts along a line. It starts at `from` seconds; each takes `lasts` seconds. */
function file(line: readonly Spot[], s: number, from: number, lasts: number, count: number, each: (at: Spot, k: number, n: number) => void) {
  for (let i = 0; i < count; i++) { const age = s - from - (i + 0.85 * luck(i + count)) * (lasts / count); if (age < 0) continue; const k = (age / lasts) % 1; each(travel(line, k), k, i); }
}
/** Water running over the ground (tone 1 clear, 2 brown with soil): overlapping bright streaks that slide along the line, all routes equally wide */
const runs = (tools: Tools, pic: Pic, line: Spot[], s: number, lasts: number, r: number, count: number, tone = 1) => {
  for (let i = 0; i < count; i++) {
    const k = (s / lasts + (i + 0.5 * luck(i)) / count) % 1; if (s < k * lasts) continue;
    const q = tools.on(pic, travel(line, k)), o = tools.on(pic, travel(line, Math.max(0, k - 0.03))), far = Math.hypot(q.x - o.x, q.y - o.y);
    tools.bead((q.x + o.x) / 2, (q.y + o.y) / 2 - r * 0.6, Math.max(r * 2, far * 0.9), { h: r * (0.8 + 0.4 * luck(i + 3)), turn: Math.atan2(q.y - o.y, q.x - o.x), kind: 2, extra: tone, a: 0.85 * ramp(k, 0, 0.04) * (1 - ramp(k, 0.96, 1)) });
  }
};

const LOOK: Record<Surface, Stop[]> = {
  forest: [[0, 0.44, 0.40, 0.96, 0.52, 0.42, 0.40, 0.36], [4, 0.45, 0.41, 0.90, 0.48, 0.42, 0.42, 0.42], [10, 0.47, 0.45, 0.90, 0.48, 0.43, 0.46, 0.44]],
  field: [[0, 0.50, 0.44, 0.94, 0.48, 0.42], [4.2, 0.48, 0.47, 0.82, 0.42, 0.42], [6.4, 0.63, 0.57, 0.56, 0.36, 0.42, 0.68, 0.60], [10, 0.64, 0.58, 0.52, 0.34, 0.42, 0.69, 0.61]],
  road: [[0, 0.52, 0.46, 0.96, 0.48, 0.42, 0.45], [4, 0.55, 0.48, 0.86, 0.46, 0.42, 0.62], [9, 0.62, 0.50, 0.78, 0.46, 0.42, 0.68]],
  roof: [[0, 0.44, 0.38, 0.96, 0.52, 0.42, 0.42, 0.36], [4, 0.45, 0.42, 0.86, 0.46, 0.42, 0.44, 0.40], [7, 0.55, 0.55, 0.62, 0.40, 0.42, 0.53, 0.54], [10, 0.57, 0.56, 0.60, 0.40, 0.42, 0.56, 0.55]],
};
const slice = (surface: Surface, rain: Rain, story: boolean, followed = false): Beat => (s, frame, tools, { aspect }) => {
  const here = places[surface], heavy = rain === "heavy", { wet, flow } = wetting(surface, rain, s + (story ? 0.6 : 0)), much = amounts(surface, rain);
  const pic: Pic = { ...nothing, shot: surface, view: camera(surface, LOOK[surface], s, aspect), wet: surface === "forest" ? (story ? 0.94 * ramp(s, 0.6, 9.4) : wet) : Math.max(wet, 0.9 * ramp(s, 1, heavy ? 8 : 14)), flow };
  if (lifted && followed && surface === "forest") pic.view[0] += 0.2;
  frame.a = frame.b = pic; frame.rain = heavy ? 1 : 0.35; frame.size = heavy ? 2 : 1.1;
  const size = (p: Spot, metres: number) => (metres * p[2]) / pic.view[3], ground = here.ground;
  // Every drop that lands does what this ground makes it do
  for (let i = 0; i < (heavy ? 44 : 14); i++) {
    const k = (s + luck(i) * 5) / (0.75 + luck(i + 7) * 0.5), turn = Math.floor(k), u = k - turn, p = ground[Math.floor(luck(i * 31 + turn * 7) * ground.length)], q = tools.on(pic, p), r = size(p, 0.030);
    if (s < 0.4 + luck(i) * 0.6) continue;
    if (surface === "forest") { if (u < 0.35) tools.bead(q.x, q.y - r * 0.2, r * (0.5 + u), { h: r * 0.4, a: (1 - u / 0.35) * 0.8 }); continue; }
    tools.bead(q.x, q.y - r * 0.55, r * (0.7 + u * 1.2), { h: r * 0.8 * Math.min(1, u * 6), kind: 5, extra: clamp01(u * 2), a: (1 - ramp(u, 0.25, 0.6)) * 0.6 });
    if (surface !== "field" || i % 3 === 0) tools.bead(q.x, q.y, r * 2.2, { h: r * 0.75, kind: 4, extra: u, a: 0.7 * flow });
  }
  // Our own drop arrives first, larger than the rest
  const hit = tools.on(pic, here.hit), big = size(here.hit, 0.046);
  const lands = 1.5;   // once the mist between two places has cleared
  if (story && s < lands) { if (s > 0.4) drop(tools, hit.x, hit.y - big - (lands - s) * 1.3, big, s); }
  else if (story && s < lands + 1.9) {
    const u = s - lands; tools.bead(hit.x, hit.y - big * 0.8, big * (1.2 + u * 2), { h: big * 1.3 * Math.min(1, u * 7), kind: 5, extra: clamp01(u * 1.6), a: 1 - ramp(u, 0.2, 0.6) });
    tools.bead(hit.x, hit.y - big * 0.22, big * mixed(1.2, 1.7, ramp(u, 0, 0.4)), { h: big * mixed(0.8, 0.3, ramp(u, 0, 0.5)), extra: 0.9, a: 1 - ramp(u, 0.9, 1.8) });
  }
  // Water going in: the soil darkens from the top down (see `wet`), and behind that edge small parts of the water find their way round the stones
  const deep = clamp01((pic.wet * 1.08 - 0.18) / 0.78);
  here.ways?.forEach((line, n) => {
    if (much.soaksIn < 14 && n > 8) return;
    for (let i = 0; i < 2; i++) {
      const age = s - 1.6 - (surface === "roof" ? 1.2 : 0) - luck(n) * 1.4 - i * 3.1; if (age < 0) continue;
      const k = (age / 6.2) % 1 * Math.max(0, deep - 0.04), p = along(line, k), b = along(line, Math.max(0, k - 0.03)), q = tools.on(pic, p), o = tools.on(pic, b), r = size(line[0], 0.0062);
      tools.bead(q.x, q.y, r * 1.5, { h: r, turn: Math.atan2(q.y - o.y, q.x - o.x + 1e-5), kind: 2, a: 0.9 * ramp(k, 0, 0.05) * (1 - ramp((age / 6.2) % 1, 0.85, 1)) });
    }
  });
  // Water running away on top
  const start = surface === "road" ? 1.2 : surface === "roof" ? 1.0 : 3, quick = surface === "road" ? 2.6 : surface === "roof" ? 3 : 4.2;
  if (surface === "forest" && (followed || heavy) && s > 3) runs(tools, pic, here.run, s - 3, 4.5, size(here.run[0], followed ? 0.011 : 0.007), 22);   // a thin trickle at most
  if (surface === "field" && (heavy || followed) && s > start) runs(tools, pic, here.run, s - start, quick, size(here.run[4], 0.010), 34, 2);
  file(here.run, s, start, quick, much.runsOff <= 1 ? 0 : surface === "field" ? 3 : much.runsOff, (p, k, n) => {
    const q = tools.on(pic, p), r = size(p, 0.021 * (0.45 + 0.75 * luck(n))), q2 = tools.on(pic, travel(here.run, k + 0.02)), drops = q2.y - q.y > Math.abs(q2.x - q.x) * 1.2;
    tools.bead(q.x, q.y - r * 0.2, r * (drops ? 0.95 : 1.45), { h: r * (drops ? 1.1 : 0.6), turn: drops ? 0 : Math.atan2(q2.y - q.y, q2.x - q.x), kind: surface === "field" ? 1 : 0, a: ramp(k, 0, 0.06) * (1 - ramp(k, 0.93, 1)) * (0.4 + 0.6 * flow) });
  });
  if (surface === "forest") {
    if (followed) tools.tag("runoff", tools.on(pic, travel(here.run, 0.45)), s > 2);
    // Leaves hold beads of rain, which grow, tremble, and let go at the tip
    here.leaf!.forEach((p, i) => { const grow = ramp(s, 0.5 + luck(i) * 2, 2.6 + luck(i) * 3), q = tools.on(pic, p), r = size(p, 0.011 + 0.008 * luck(i + 3)) * grow; tools.bead(q.x, q.y - r * 0.5, r * 1.12, { h: r * 0.8, extra: 0.3 }); });
    const edge = here.surface, floor = (x: number) => along(edge, (x - edge[0][0]) / (edge[edge.length - 1][0] - edge[0][0]))[1];
    here.tips!.forEach((p, i) => {
      const turn = 2.6 + luck(i) * 1.4, age = s - 1.8 - luck(i + 9) * 1.6; if (age < 0) return;
      const u = age % turn, q = tools.on(pic, p), r = size(p, 0.017), f = u - turn + 0.7;
      if (f < 0) { const grow = ramp(u, 0, turn - 0.8); tools.bead(q.x, q.y + r * 0.7 * grow, r * 0.85 * grow, { h: r * 1.05 * grow, extra: -0.7 }); return; }
      const y = q.y + r + 2.6 * f * f; if (y < tools.on(pic, [p[0], floor(p[0])]).y) tools.bead(q.x, y, r * 0.9, { extra: 0.7 });
    });
    tools.tag("leaf", tools.on(pic, here.leaf![1]), s > 1.4 && s < 7.2 && !followed); tools.tag("litter", tools.on(pic, here.litter!), s > 3.6 && !followed);
    tools.tag("soaksIn", tools.on(pic, [here.soak[0][0], here.soak[0][1] + 0.13]), s > 5);
  } else if (surface === "field") {
    tools.tag("crop", tools.on(pic, here.crop![0]), s > 1 && s < 4.5); tools.tag("puddle", tools.on(pic, here.pool![0]), s > 2.4 && heavy);
    const seep = here.soak[lifted ? 2 : 1]; tools.tag("soaksIn", tools.on(pic, [seep[0], seep[1] + 0.10]), s > 3 && (s < 5.6 || !heavy)); tools.tag("runoff", tools.on(pic, travel(here.run, 0.5)), s > 5.4 && heavy);
  } else if (surface === "road") {
    tools.tag("runoff", { ...tools.on(pic, travel(here.run, 0.34)), y: tools.on(pic, travel(here.run, 0.34)).y - 0.06 }, s > 1.6); tools.tag("drain", tools.on(pic, here.drain![0]), s > 3);
  } else {
    // Water leaves the whole edge of the roof as a curtain of falling drops, and each one bursts on the ground below
    here.eave!.forEach((p, i) => {
      const b = here.strip![i], a0 = tools.on(pic, p), b0 = tools.on(pic, b);
      for (let n = 0; n < (heavy ? 4 : 2); n++) {
        const age = s - 1.2 - luck(i) * 0.5 - n * 0.17; if (age < 0) continue;
        const u = (age + luck(i + 8) * 0.6) % (0.68 + luck(i + 5) * 0.1), k = u / 0.46, aside = size(p, 0.05) * (luck(i * 7 + n) - 0.5), r = size(p, 0.0100) * (0.6 + 0.8 * luck(i * 3 + n));
        if (k < 1) tools.bead(mixed(a0.x, b0.x, k) + aside, mixed(a0.y, b0.y, k * k), r, { h: r * (1.1 + 2.4 * k), extra: 0.2 });
        else if (n < 2) tools.bead(b0.x + aside, b0.y - r, r * 2.4, { h: r * 2, kind: 5, extra: clamp01((u - 0.46) * 4), a: 1 - ramp(u, 0.5, 0.68) });
      }
    });
    if (heavy && s > 3) runs(tools, pic, here.after!, s - 3, 3, size(here.after![1], 0.010), 26, 2);
    file(here.after!, s, 3.4, 3.4, heavy ? 5 : 4, (p, k, n) => { const q = tools.on(pic, p), r = size(p, 0.024 * (0.5 + 0.8 * luck(n))); tools.bead(q.x, q.y - r * 0.2, r * 1.5, { h: r * 0.55, kind: 1, a: ramp(k, 0, 0.08) * (1 - ramp(k, 0.9, 1)) }); });
    tools.tag("eave", tools.on(pic, here.eave![0]), s > 1.8 && s < 6); tools.tag("soaksIn", tools.on(pic, [here.soak[1][0], here.soak[1][1] + 0.08]), s > 4.6); tools.tag("runoff", tools.on(pic, travel(here.after!, 0.7)), s > 5.6);
  }
};

/* ---------- The whole hillside, opened from the side ---------- */

const cut = places.cut;
/** A dashed line that draws itself: a way we work out, not one we have seen */
function dashed(tools: Tools, pic: Pic, line: Spot[], upTo: number, a = 1) {
  const from = tools.on(pic, line[0]), to = tools.on(pic, line[line.length - 1]), count = Math.max(4, Math.min(30, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 0.036)));
  for (let i = 0; i < count && i / count <= upTo; i++) { const k = i / count, p = tools.on(pic, travel(line, k)), q = tools.on(pic, travel(line, k + 0.45 / count)); tools.bead((p.x + q.x) / 2, (p.y + q.y) / 2, Math.hypot(q.x - p.x, q.y - p.y) / 2 + 0.002, { h: 0.0048, kind: 6, turn: Math.atan2(q.y - p.y, q.x - p.x), a: a * ramp(upTo - k, 0, 0.05) }); }
}
const flows = (tools: Tools, pic: Pic, line: Spot[], s: number, from: number, lasts: number, count: number, r: number, kind: number) => file(line, s, from, lasts, count, (p, k) => {
  const q = tools.on(pic, p); tools.bead(q.x, q.y, r, { kind, a: ramp(k, 0, 0.05) * (1 - ramp(k, 0.94, 1)) });
});
const stream: Beat = (s, frame, tools, { aspect }) => {
  const pic: Pic = { ...nothing, shot: "cut", view: camera("cut", [[0, 0.62, 0.50, 0.86, 0.26, 0.44, 0.70, 0.50], [3.5, 0.68, 0.74, 0.60, 0.165, 0.48, 0.80, 0.95], [9, 0.68, 0.75, 0.56, 0.155, 0.48, 0.812, 0.95]], s, aspect), wet: 1, flow: 1 };
  frame.a = frame.b = pic; frame.rain = 0.45; frame.size = 0.7; const r = tools.long(pic, 0.0036);
  runs(tools, pic, cut.spill, s + 2, 3.6, r, 26); runs(tools, pic, cut.road, s + 2, 1.6, r, 12); runs(tools, pic, cut.pipe, s + 1, 3, r, 34);
  dashed(tools, pic, cut.side, ramp(s, 2.4, 5), 0.95);
  flows(tools, pic, cut.side, s, 3.2, 26, 9, r * 1.5, 2);   // many times slower than the water on top
  tools.tag("stream", tools.on(pic, cut.stream[0]), s > 1.2); tools.tag("sideways", tools.on(pic, travel(cut.side, aspect < 0.8 ? 0.93 : 0.72)), s > 3.4);
};

const deeper: Beat = (s, frame, tools, { aspect }) => {
  const { routes } = places.rock, pic: Pic = { ...nothing, shot: "rock", view: camera("rock", [[0, 0.47, 0.26, 0.92, 0.27, 0.42, 0.52, 0.30], [3, 0.47, 0.38, 0.76, 0.23, 0.42, 0.52, 0.42], [9, 0.46, 0.56, 0.72, 0.19, 0.42, 0.55, 0.80]], s, aspect), wet: 0.95 * ramp(s, 0.4, 8.6), flow: 1 };
  frame.a = frame.b = pic; const r = tools.long(pic, 0.0062);
  routes.forEach((line, n) => { for (let i = 0; i < 4; i++) {
    const k = (s - 0.6 - n * 0.3 - i * 1.3) / 6; if (k < 0 || k > 1) continue;
    const q = tools.on(pic, along(line, k)), b = tools.on(pic, along(line, k - 0.03)); tools.bead(q.x, q.y, r * 1.9, { h: r * 0.9, turn: Math.atan2(q.y - b.y, q.x - b.x), kind: 2, a: ramp(k, 0, 0.05) * (1 - ramp(k, 0.72, 1)) });
  } });
  tools.tag("crack", tools.on(pic, along(routes[1], 0.42)), s > 1.8); tools.tag("unknown", tools.on(pic, along(routes[1], 0.82)), s > 5);
};

/** Marks for water going back into the air. They only say "this way"; real vapour can't be seen. */
const rises = (tools: Tools, pic: Pic, from: readonly Spot[], s: number, a: number, r: number) => from.forEach((p, i) => {
  const k = (s * 0.32 + luck(i + 3)) % 1, q = tools.on(pic, p); tools.bead(q.x + Math.sin(k * 5 + i) * 0.006, q.y - 0.03 - k * 0.13, r, { h: r * 3, kind: 3, extra: luck(i), a: a * ramp(k, 0, 0.2) * (1 - ramp(k, 0.5, 1)) });
});
const air: Beat = (s, frame, tools, { aspect }) => {
  const wide = (shot: Shot, x: number, y: number, from: number): Pic => ({ ...nothing, shot, view: camera(shot, [[from, x, y, 0.84, 0.46, 0.42], [from + 5, x, y, 0.76, 0.42, 0.42]], s, aspect), wet: 1 - ramp(s, from + 1.8, from + 4), flow: 1 - ramp(s, 0.4, 2.4), sun: ramp(s, 1.6, 3.6) });
  frame.rain = 0.7 * weather(Math.min(BEATS.air + s, BEATS.full - 0.01)).rain;
  const tree: Pic = { ...nothing, shot: "tree", view: camera("tree", [[7.7, 0.5, 0.56, 0.80, 0.22, 0.46, 0.52, 0.70], [10.6, 0.5, 0.47, 0.90, 0.24, 0.44, 0.52, 0.58], [14, 0.5, 0.44, 0.88, 0.25, 0.44, 0.52, 0.50]], s, aspect) };
  if (s < 8.6) {
    // First the road, then the roof, dry in the sun
    const road = wide("road", 0.5, 0.47, 0), roof = wide("roof", 0.40, 0.38, 3.2), turn = ramp(s, 3.7, 4.6), first = turn < 0.5, pic = first ? road : roof, { road: tar, roof: slates } = places, wetPlaces = first ? tar.ground.filter((_, i) => i % 11 === 0) : [...slates.run.slice(0, 4), ...slates.eave!.filter((_, i) => i % 9 === 0), ...slates.ground.filter((p) => p[0] > 0.6 && p[1] > 0.3).filter((_, i) => i % 9 === 0)], clear = Math.abs(turn * 2 - 1), leave = ramp(s, 7.7, 8.6);
    frame.a = leave ? roof : road; frame.b = leave ? tree : roof; frame.mix = leave || turn;
    rises(tools, pic, wetPlaces, s, 0.95 * ramp(s, 2.4, 3) * clear * (1 - leave), 0.019);
    tools.tag("dries", tools.on(pic, first ? tar.hit : slates.run[3]), s > 2.5 && clear > 0.8 && !leave); return;
  }
  frame.a = frame.b = tree; const { roots, stem, leaves } = places.tree, r = tools.long(tree, 0.0062);
  roots.forEach((root, n) => flows(tools, tree, [...root].reverse(), s, 7.6 + n * 0.12, 3.2, 3, r, 2));
  flows(tools, tree, stem, s, 8.6, 3.4, 7, r, 2); rises(tools, tree, leaves, s, ramp(s, 9.8, 11), 0.018);
  tools.tag("root", tools.on(tree, roots[1][5]), s > 8.8); tools.tag("leafAir", tools.on(tree, leaves[2]), s > 10);
};

const together: Beat = (s, frame, tools, { aspect }) => {
  const sky = weather(BEATS.together + s), pic: Pic = { ...nothing, shot: "cut", view: camera("cut", [[0, 0.40, 0.42, 0.94, 0.50, 0.42], [12, 0.66, 0.50, 1, 0.50, 0.42]], s, aspect), wet: 1, flow: 1, sun: 0.9 * sky.sun };
  frame.a = frame.b = pic; frame.rain = 0.5 * sky.rain; const r = tools.long(pic, 0.0033), go = s + 6;   // already under way when we arrive
  /** Each kind of route joins in after the one before, from the quickest to the slowest, and then all move at once */
  const joins = (n: number, draw: () => void) => { const first = frame.beads.length; draw(); const a = ramp(s, 0.5 + n * 0.8, 1.3 + n * 0.8); for (let i = first; i < frame.beads.length; i++) frame.beads[i].a *= a; };
  // Every route has parts of the same size: the picture must not say that one carries more
  joins(0, () => { for (const [line, lasts, count] of [[cut.roofrun, 2.2, 14], [cut.yard, 2.4, 12], [cut.spill, 3.6, 24], [cut.road, 1.8, 11], [cut.pipe, 3, 32]] as [Spot[], number, number][]) runs(tools, pic, line, go, lasts, r, count); });
  joins(1, () => cut.soak.forEach((line, n) => flows(tools, pic, line, go, n * 0.3, 7, 2, r, 2)));
  joins(2, () => { dashed(tools, pic, cut.side, ramp(s, 2, 4.2), 0.8); flows(tools, pic, cut.side, go, 0, 26, 7, r, 2); });
  // In rock we only work the way out, so it is a dashed line and nothing else
  joins(3, () => cut.deep.forEach((line, n) => dashed(tools, pic, line, 0.25 + 0.75 * ((go / 9 + n * 0.23) % 1), 0.85)));
  rises(tools, pic, [...cut.wetroad, ...cut.wetroof], s, sky.surfacesDry * 0.9, 0.008); rises(tools, pic, cut.crown, s, sky.leavesRelease * 0.9, 0.010);
  tools.tag("runoff", tools.on(pic, travel(cut.pipe, 0.5)), s > 1); tools.tag("soaksIn", tools.on(pic, travel(cut.soak[9], 0.7)), s > 1.9); tools.tag("leafAir", tools.on(pic, cut.crown[1]), s > 4.6);
};

const PLAY: Record<BeatId, Beat> = { cloud, land, forest: slice("forest", "heavy", true), field: slice("field", "heavy", true), road: slice("road", "heavy", true), roof: slice("roof", "heavy", true), enters, sinks, stays, stream, deeper, air, full, together };
const ORDER = (Object.keys(BEATS) as (keyof typeof BEATS)[]).filter((b): b is BeatId => b !== "end");
/** How long one place takes to melt into the next */
const MELT = 1.1;
/** Beats that carry on in the same picture need no melt */
const FLOWS_ON = new Set<BeatId>(["sinks", "stays"]);

/** The pictures each beat uses. If the places in one aren't known yet, the beat shows plain bright cloud. */
export const USES: Record<BeatId, Shot[]> = { cloud: ["sky"], land: ["land"], forest: ["forest"], field: ["field"], road: ["road"], roof: ["roof"], enters: ["soil"], sinks: ["soil"], stays: ["soil"], stream: ["cut"], deeper: ["rock"], air: ["road", "roof", "tree"], full: ["soil"], together: ["cut"] };
const known = (shots: Shot[], { ready }: Screen) => shots.every((shot) => (shot === "sky" || shot === "land" || shot in places) && (!ready || ready(shot)));
const blank = (screen: Screen, needs: Shot[]): Frame => ({ time: screen.clock, a: nothing, b: nothing, mix: 0, veil: 0, lift: 0, grey: 0, rain: 0, size: 1, puffs: [], beads: [], tags: [], needs });

export const beatAt = (t: number) => ORDER.findLast((b) => t >= BEATS[b]) ?? "cloud";
/** The pictures of this part of the story and of the two after it, soonest first */
export const soon = (t: number) => { const i = ORDER.indexOf(beatAt(t)); return ORDER.slice(i, i + 3).flatMap((b) => USES[b]); };

/** Everything on screen at one moment of the story. It depends only on the time, so pausing, seeking and stepping back always give the same picture. */
export function moment(t: number, screen: Screen): Frame {
  const play = (beat: BeatId, s: number) => {
    const frame = blank(screen, USES[beat]);
    if (!known(frame.needs, screen)) { frame.veil = 1; return frame; }
    PLAY[beat](s, frame, painter(frame, screen.aspect), screen); return frame;
  };
  const i = ORDER.indexOf(beatAt(t)), half = MELT / 2;
  // The mist is thickest at the moment the caption changes, so words and picture change together
  const to = [ORDER[i], ORDER[i + 1]].find((b, n) => b && (i || n) && !FLOWS_ON.has(b) && Math.abs(t - BEATS[b]) < half), at = (b: BeatId) => play(b, t - BEATS[b]);
  if (!to || screen.still) return at(ORDER[i]);
  return melt(at(ORDER[ORDER.indexOf(to) - 1]), at(to), ramp(t, BEATS[to] - half, BEATS[to] + half), to === "air" ? -1 : 1);
}

/** One moment flowing into another through a breath of mist. way: 1 when we go on down with the water, so the mist streams up past us; -1 when it rises */
function melt(before: Frame, now: Frame, k: number, way = 1): Frame {
  now.b = now.mix > 0.5 ? now.b : now.a; now.a = before.mix > 0.5 ? before.b : before.a; now.mix = k; now.veil = mixed(before.veil, now.veil, k); now.grey = mixed(before.grey, now.grey, k); now.lift += before.lift + way * k * 0.45; now.rain = mixed(before.rain, now.rain, k);
  now.beads = [...before.beads.map((b) => ({ ...b, a: b.a * (1 - ramp(k, 0, 0.5)) })), ...now.beads.map((b) => ({ ...b, a: b.a * ramp(k, 0.4, 0.9) }))];
  now.puffs = [...before.puffs.map((p) => ({ ...p, a: p.a * (1 - k) })), ...now.puffs];
  now.tags = now.tags.map((tag) => ({ ...tag, visible: tag.visible && k > 0.7 }));
  return now;
}

/* ---------- Explore ---------- */

/** Which seconds of the drying part belong to the road alone, and which to the roof */
const ONE_DRIES: Partial<Record<Surface, [number, number]>> = { road: [0, 3.6], roof: [3.6, 7.6] };
export type Choice = { surface: Surface; rain: Rain; follow: Follow | null };
/** What the learner asked for, s seconds ago; `was` is what was on screen before, so one choice flows into the next. */
export function explore(now: Choice, s: number, was: { choice: Choice; s: number } | null, screen: Screen): Frame {
  const play = (c: Choice, t: number): Frame => {
    if (c.follow && c.follow !== "runoff") { const [start, end] = FOLLOW_PART[c.follow], one = c.follow === "air" ? ONE_DRIES[c.surface] : undefined, [from, to] = one ? [start + one[0], start + one[1]] : [start, end]; return moment(screen.still ? to : Math.min(to, from + MELT + t), screen); }
    const frame = blank(screen, [c.surface]);
    if (known(frame.needs, screen)) slice(c.surface, c.rain, false, c.follow === "runoff")(t, frame, painter(frame, screen.aspect), screen); else frame.veil = 1;
    return frame;
  };
  lifted = screen.aspect < 0.8;
  const next = play(now, s), before = was && s < MELT ? play(was.choice, was.s + s) : null;
  lifted = false;
  return before ? melt(before, next, ramp(s, 0, MELT)) : next;
}
