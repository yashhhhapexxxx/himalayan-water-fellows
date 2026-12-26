import { describe, expect, it } from "vitest";
import { overlap, placeTags, type Box } from "./place-tags";

const phone: Box = { x: 12, y: 120, w: 366, h: 380 };
const inside = (b: Box, a: Box) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;

describe("placeTags", () => {
  it("keeps tags on screen, apart, and off what they name, wherever the points are", () => {
    for (let x = 0; x <= 390; x += 30)
      for (let y = 120; y <= 500; y += 38) {
        const tags = [{ id: "a", x, y, w: 180, h: 44 }, { id: "b", x: 390 - x, y: y + 6, w: 150, h: 44 }];
        const [a, b] = placeTags(tags, phone);
        expect(inside(a, phone) && inside(b, phone), `${x},${y}`).toBe(true);
        expect(overlap(a, b), `${x},${y}`).toBe(0);
        for (const box of [a, b]) for (const t of tags) expect(overlap(box, { x: t.x - 8, y: t.y - 8, w: 16, h: 16 }), `${x},${y}`).toBe(0);
      }
  });

  it("goes around an open card", () => {
    const card = { x: 100, y: 150, w: 260, h: 160 };
    expect(overlap(placeTags([{ id: "a", x: 200, y: 330, w: 140, h: 44 }], phone, [card])[0], card)).toBe(0);
  });

  it("does not hop to another side for a small move", () => {
    const [first] = placeTags([{ id: "a", x: 200, y: 300, w: 140, h: 44 }], phone);
    const [next] = placeTags([{ id: "a", x: 206, y: 300, w: 140, h: 44, spot: first.spot }], phone);
    expect(next.spot).toBe(first.spot);
  });
});
