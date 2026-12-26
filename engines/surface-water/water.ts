import { surfaceWater, type Level, type Rain, type Surface } from "./levels";

/**
 * What the water does and when, apart from how it is drawn. Source: research/modules/01.md, sections 3 and 5.
 * Everything depends only on the time and the learner's choices, so seeking and stepping back are always right.
 */
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** 0 before a, 1 after b, smooth between. */
export const ramp = (t: number, a: number, b: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** How many beads stand for each word. More beads only means "more"; it is not a measurement. */
export const BEADS: Record<Level, number> = { veryLittle: 1, little: 3, some: 7, much: 14 };
export const beads = (surface: Surface, rain: Rain) => {
  const { runsOff, soaksIn, held } = surfaceWater[surface][rain];
  return { runsOff: BEADS[runsOff], soaksIn: BEADS[soaksIn], held: BEADS[held] };
};

/** Relative speeds. Real differences are far larger; the order is what matters. */
export const SPEED = { fall: 1.2, runoff: 0.2, soak: 0.02, underground: 0.012 };

/** Seconds after the first drop lands when water begins to flow: surfaces get wet first. */
export const FLOW_AFTER: Record<Rain, number> = { light: 3.4, heavy: 1.4 };

const FLOW: Record<Level, number> = { veryLittle: 0, little: 0.3, some: 0.65, much: 1 };
/** How wet the surface is, how much thin water slides over it, and how full its puddle is, t seconds after rain reaches it. */
export function wetting(surface: Surface, rain: Rain, t: number) {
  const { runsOff } = surfaceWater[surface][rain];
  const quick = rain === "heavy" ? 1 : 0.6;
  const flow = FLOW[runsOff] * ramp(t, FLOW_AFTER[rain], FLOW_AFTER[rain] + 2.2 / quick);
  // Below 0.5 the ground only darkens; above it, standing water spreads. Light rain leaves none on a field.
  const standing = surface === "field" ? (rain === "heavy" ? 1 : 0) : surface === "roof" ? flow : 0;
  return {
    wet: surface === "forest" ? 0.9 * ramp(t, -0.4, 6 / quick) : 0.5 * ramp(t, -0.4, 2.6 / quick) + 0.5 * standing * ramp(t, 1.6, 6.5) + (surface === "road" ? 0.2 * flow : 0),
    flow,
  };
}

/** Story times in seconds. They match content/modules/01-raindrop/module.ts. */
export const BEATS = { cloud: 0, land: 10, forest: 18, field: 28, road: 38, roof: 47, enters: 57, sinks: 66, stays: 75, stream: 83, deeper: 92, air: 101, full: 115, together: 125, end: 137 } as const;
export type BeatId = Exclude<keyof typeof BEATS, "end">;

/** Rain stops, then the sun comes, and only then does water return to the air: surfaces first, leaves after them. */
export function weather(t: number) {
  const s = t - BEATS.air;
  const raining = t < BEATS.air ? 1 : t < BEATS.full ? 1 - ramp(s, 0.2, 2.2) : t < BEATS.together ? ramp(t, BEATS.full, BEATS.full + 1.2) * (1 - ramp(t, BEATS.together - 1.4, BEATS.together - 0.1)) : 0;
  const sun = t < BEATS.air ? 0 : t < BEATS.full ? ramp(s, 2, 5) * (1 - ramp(s, 13.2, 14)) : ramp(t, BEATS.together, BEATS.together + 2);
  const calm = raining === 0 ? 1 : 0;
  return {
    rain: raining,
    sun,
    surfacesDry: calm * (t < BEATS.full ? ramp(s, 4.8, 6.2) : ramp(t, BEATS.together + 1.5, BEATS.together + 3)),
    leavesRelease: calm * (t < BEATS.full ? ramp(s, 9, 10.4) : ramp(t, BEATS.together + 3, BEATS.together + 4.5)),
  };
}

/** The routes a learner may follow from each surface. Nothing soaks into the road or the roof where the rain lands. */
export type Follow = "runoff" | "soil" | "stream" | "deeper" | "air";
/** Which part of the story shows each route. Runoff is followed on the surface itself. */
export const FOLLOW_PART: Record<Exclude<Follow, "runoff">, [from: number, to: number]> = {
  soil: [BEATS.enters, BEATS.stream - 0.6],
  stream: [BEATS.stream, BEATS.deeper - 0.6],
  deeper: [BEATS.deeper, BEATS.air - 0.6],
  air: [BEATS.air, BEATS.full - 0.9],
};
