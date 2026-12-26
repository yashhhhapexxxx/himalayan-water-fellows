export type Box = { x: number; y: number; w: number; h: number };
/** One tag: the point it names, its own size, and the place it had last time. All in pixels. */
export type TagToPlace = { id: string; x: number; y: number; w: number; h: number; spot?: number };
export type PlacedTag = Box & { id: string; spot: number };

const AIR = 10;
/** Kept free around each named point, so a tag never covers what it names. */
const POINT = 26;

/** Shared area of two boxes, in square pixels. */
export const overlap = (a: Box, b: Box, air = 0) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + air) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + air);

// Up and to the right first; then the other sides, then the same sides farther out.
const SPOTS = [34, 78, 128].flatMap((far) => [[1, -1], [-1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]].map(([sx, sy]) => ({ sx, sy, far })));

/** Finds a place for each tag beside its point: inside the area, off the other tags, off every named point. */
export function placeTags(tags: TagToPlace[], area: Box, avoid: Box[] = []): PlacedTag[] {
  const taken = [...avoid];
  const points = tags.map((t) => ({ x: t.x - POINT, y: t.y - POINT, w: POINT * 2, h: POINT * 2 }));
  return tags.map((tag) => {
    let best: PlacedTag | undefined;
    let lowest = Infinity;
    SPOTS.forEach(({ sx, sy, far }, spot) => {
      const wantX = tag.x + sx * far * 0.8 + (sx - 1) * (tag.w / 2);
      const wantY = tag.y + sy * far + (sy - 1) * (tag.h / 2);
      const x = Math.max(area.x, Math.min(area.x + area.w - tag.w, wantX));
      const y = Math.max(area.y, Math.min(area.y + area.h - tag.h, wantY));
      const box = { x, y, w: tag.w, h: tag.h };
      let cost = spot * 6 + (Math.abs(x - wantX) + Math.abs(y - wantY)) * 2;
      for (const other of taken) cost += overlap(box, other, AIR) * 100;
      for (const point of points) cost += overlap(box, point) * 10;
      if (spot === tag.spot) cost -= 60; // stay put unless another place is clearly better
      if (cost < lowest) {
        lowest = cost;
        best = { ...box, id: tag.id, spot };
      }
    });
    taken.push(best!);
    return best!;
  });
}
