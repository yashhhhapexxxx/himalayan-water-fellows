/** E1, surface water: what rain does on each surface, in words. Source: research/modules/01.md, section 3A. */

export const LEVELS = ["veryLittle", "little", "some", "much"] as const;
export type Level = (typeof LEVELS)[number];

export const RAINS = ["light", "heavy"] as const;
export type Rain = (typeof RAINS)[number];

export const SURFACES = ["forest", "field", "road", "roof"] as const;
export type Surface = (typeof SURFACES)[number];

/** held: caught or held on top, dries later. A share of that rain, not an amount. */
export type Result = { runsOff: Level; soaksIn: Level; held: Level };
export const RESULT_KEYS = ["runsOff", "soaksIn", "held"] as const;

const row = (runsOff: Level, soaksIn: Level, held: Level): Result => ({ runsOff, soaksIn, held });

export const surfaceWater: Record<Surface, Record<Rain, Result>> = {
  forest: { light: row("veryLittle", "much", "some"), heavy: row("little", "much", "little") },
  field: { light: row("veryLittle", "much", "little"), heavy: row("some", "much", "little") },
  road: { light: row("much", "veryLittle", "little"), heavy: row("much", "veryLittle", "veryLittle") },
  roof: { light: row("much", "veryLittle", "little"), heavy: row("much", "veryLittle", "veryLittle") },
};

export const dataset = {
  id: "surface-water-levels",
  kind: "illustrative",
  source: "research/modules/01.md, section 3A (sources S1-S9)",
  date: "2026-12",
  scale: "One hillside, one rain event",
  licence: "Own work. Sources are cited, and no figures are copied",
  limitations: "Word levels under one stated set of conditions; not for design, recharge estimates or real sites",
  confidence: "medium",
  reviewer: null,
} as const;
