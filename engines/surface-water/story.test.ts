import { describe, expect, it } from "vitest";
import { meta } from "@/content/modules/01-raindrop/module";
import { RAINS, SURFACES } from "@/engines/surface-water/levels";
import { explore, moment, soon } from "@/components/module/raindrop/story";

const wide = { aspect: 1.6, clock: 3 }, tall = { aspect: 0.46, clock: 3 };
const times = Array.from({ length: 137 * 4 }, (_, i) => i / 4);
const ids = new Set(meta.tags.map((t) => t.id));

describe("the raindrop film", () => {
  it.each([["laptop", wide], ["phone", tall]])("draws every moment with real numbers and tags the player knows (%s)", (_, screen) => {
    for (const t of times) {
      const frame = moment(t, screen);
      for (const bead of frame.beads) expect(Object.values(bead).every(Number.isFinite), `bead at ${t}`).toBe(true);
      for (const { view } of [frame.a, frame.b]) expect(view.every((n) => n >= -1e-6 && n <= 1 + 1e-6), `camera at ${t}`).toBe(true);
      for (const tag of frame.tags) expect(ids.has(tag.id) && Number.isFinite(tag.x + tag.y), `${tag.id} at ${t}`).toBe(true);
    }
  });

  it("gives the same picture when a learner comes back to a moment", () => {
    expect(moment(64, wide)).toEqual(moment(64, wide));
  });

  it("shows at least one tag inside the picture in every part of the story", () => {
    for (const screen of [wide, tall]) for (const { id, start, duration } of meta.story) {
      const seen = times.filter((t) => t >= start && t < start + duration).some((t) => moment(t, screen).tags.some((g) => g.visible && g.x > 0 && g.x < 1 && g.y > 0 && g.y < 1));
      expect(seen, `${id} at ${screen.aspect}`).toBe(true);
    }
  });

  it("stays plain mist, without drops or tags, until the picture has loaded", () => {
    const frame = moment(62, { ...wide, ready: () => false });
    expect(frame).toMatchObject({ veil: 1, beads: [], tags: [], needs: ["soil"] });
    expect(soon(62)[0]).toBe("soil");
  });

  it("never shows water rising into the air while it rains", () => {
    for (const t of times) { const frame = moment(t, wide); if (frame.rain > 0.02) expect(frame.beads.some((b) => b.kind === 3 && b.a > 0.01), `at ${t}`).toBe(false); }
  });

  it("draws every choice in Explore", () => {
    for (const surface of SURFACES) for (const rain of RAINS) expect(explore({ surface, rain, follow: null }, 7.5, null, wide).tags.some((t) => t.visible)).toBe(true);
  });
});
