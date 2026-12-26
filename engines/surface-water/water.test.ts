import { describe, expect, it } from "vitest";
import { LEVELS, RAINS, SURFACES, surfaceWater, type Rain, type Surface } from "./levels";
import { beads, BEATS, FLOW_AFTER, FOLLOW_PART, SPEED, weather, wetting } from "./water";

/** Copied by hand from research/modules/01.md, table 3A, so a slip in the code is caught. */
const sheet: [Surface, Rain, string, string, string][] = [
  ["forest", "light", "veryLittle", "much", "some"],
  ["forest", "heavy", "little", "much", "little"],
  ["field", "light", "veryLittle", "much", "little"],
  ["field", "heavy", "some", "much", "little"],
  ["road", "light", "much", "veryLittle", "little"],
  ["road", "heavy", "much", "veryLittle", "veryLittle"],
  ["roof", "light", "much", "veryLittle", "little"],
  ["roof", "heavy", "much", "veryLittle", "veryLittle"],
];
const rank = (level: string) => LEVELS.indexOf(level as (typeof LEVELS)[number]);
const times = Array.from({ length: 1371 }, (_, i) => i / 10);

describe("the surface table", () => {
  it.each(sheet)("%s, %s rain", (surface, rain, runsOff, soaksIn, held) => {
    expect(surfaceWater[surface][rain]).toEqual({ runsOff, soaksIn, held });
  });
  it("covers every surface and rain", () => expect(sheet).toHaveLength(SURFACES.length * RAINS.length));
  it.each(SURFACES)("more rain never means less runoff on %s", (s) => {
    expect(rank(surfaceWater[s].heavy.runsOff)).toBeGreaterThanOrEqual(rank(surfaceWater[s].light.runsOff));
  });
  it.each(sheet)("%s, %s: as many beads as the words say", (surface, rain, runsOff, soaksIn, held) => {
    const n = [1, 3, 7, 14];
    expect(beads(surface, rain)).toEqual({ runsOff: n[rank(runsOff)], soaksIn: n[rank(soaksIn)], held: n[rank(held)] });
  });
});

describe("the water", () => {
  it("wets every surface before any water flows", () => {
    for (const s of SURFACES) for (const r of RAINS) {
      const early = wetting(s, r, FLOW_AFTER[r]);
      expect(early.wet).toBeGreaterThan(0);
      expect(early.flow).toBe(0);
    }
  });
  it("flows more in heavy rain, and never as a torrent off a forest", () => {
    for (const s of SURFACES) expect(wetting(s, "heavy", 20).flow).toBeGreaterThanOrEqual(wetting(s, "light", 20).flow);
    expect(wetting("forest", "heavy", 20).flow).toBeLessThan(wetting("field", "heavy", 20).flow);
    expect(wetting("field", "heavy", 20).flow).toBeLessThan(wetting("road", "heavy", 20).flow);
  });
  it("leaves no puddle on the field in light rain", () => expect(wetting("field", "light", 60).wet).toBeLessThanOrEqual(0.5));
  it("nothing rises while it rains, and leaves wait for the surfaces", () => {
    for (const t of times) {
      const w = weather(t);
      if (w.rain > 0) expect([w.surfacesDry, w.leavesRelease], `at ${t}s`).toEqual([0, 0]);
      expect(w.leavesRelease).toBeLessThanOrEqual(w.surfacesDry);
    }
    expect(weather(BEATS.full - 1).leavesRelease).toBe(1);
  });
  it("the rain takes at least three seconds to turn into sun", () => {
    const stops = times.find((t) => t > BEATS.air && weather(t).rain < 1)!;
    expect(times.find((t) => t > BEATS.air && weather(t).sun === 1)! - stops).toBeGreaterThanOrEqual(3);
  });
  it("keeps the order: rain, then runoff, then soaking in, then underground", () => {
    expect(SPEED.fall).toBeGreaterThan(SPEED.runoff);
    expect(SPEED.soak).toBeLessThanOrEqual(SPEED.runoff / 10);
    expect(SPEED.underground).toBeLessThan(SPEED.soak);
  });
  it("follows every route inside the story", () => {
    for (const [from, to] of Object.values(FOLLOW_PART)) expect(from).toBeLessThan(to);
  });
});
