/** Small seeded drawing helpers, so the landscape is the same on every build. */

export function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Point = [x: number, y: number];
const r = Math.round;

/** Height of a polyline at x. */
export function heightAt(points: Point[], x: number) {
  const i = Math.max(1, points.findIndex(([px]) => px >= x));
  const [x0, y0] = points[i - 1];
  const [x1, y1] = points[i];
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  const s = t * t * (3 - 2 * t);
  return y0 + (y1 - y0) * s;
}

/** A hill filled down to the bottom of the picture. `trees` > 0 gives it a conifer skyline. */
export function hill(points: Point[], { seed = 1, rough = 4, step = 14, trees = 0, base = 1000 } = {}) {
  const rand = random(seed);
  const start = points[0][0];
  const end = points[points.length - 1][0];
  let d = `M${start} ${base}`;
  for (let x = start; x <= end; x += step) {
    const y = heightAt(points, x) + (rand() - 0.5) * rough * 2;
    if (trees && rand() > 0.22) {
      const h = trees * (0.55 + rand() * 0.75);
      const w = step * 0.5;
      d += `L${r(x - w)} ${r(y)}L${r(x - w * 0.45)} ${r(y - h * 0.5)}L${r(x)} ${r(y - h)}L${r(x + w * 0.45)} ${r(y - h * 0.5)}L${r(x + w)} ${r(y)}`;
    } else d += `L${r(x)} ${r(y)}`;
  }
  return `${d}L${end} ${base}Z`;
}

/** One peak: a lit face and a shaded face, broken by ribs that run down from the crest. */
export function peak(cx: number, top: number, half: number, base: number, seed: number) {
  const rand = random(seed);
  const height = base - top;
  const line = (pts: Point[]) => pts.map(([x, y]) => `L${x} ${y}`).join("");
  const edge = (side: -1 | 1) =>
    Array.from({ length: 16 }, (_, i): Point => {
      const t = (i + 1) / 16;
      const jag = i < 15 ? (rand() - 0.5) * half * 0.075 : 0;
      return [r(cx + side * (half * Math.pow(t, 1.18) + jag)), r(top + height * t + (rand() - 0.5) * 10)];
    });
  const crest = Array.from({ length: 13 }, (_, i): Point => {
    const t = (i + 1) / 13;
    return [r(cx + (i % 2 ? 1 : -1) * half * 0.05 * (0.4 + rand()) + half * 0.2 * t), r(top + height * t)];
  });
  const left = edge(-1);
  const right = edge(1);
  // A rib is a long thin facet from the crest towards the outer edge, bent once on the way.
  const ribs = (side: Point[], from: number, every: number) => {
    let d = "";
    for (let i = from; i < 10; i += every) {
      const [x0, y0] = crest[i];
      const [x1, y1] = side[Math.min(15, i + 3 + Math.floor(rand() * 2))];
      const reach = 0.5 + rand() * 0.42;
      const ex = x0 + (x1 - x0) * reach;
      const ey = y0 + (y1 - y0) * reach + height * 0.07;
      const mx = x0 + (ex - x0) * 0.45;
      const my = y0 + (ey - y0) * (0.28 + rand() * 0.2);
      d += `M${x0} ${y0}L${r(mx)} ${r(my)}L${r(ex)} ${r(ey)}L${r(mx - (ex - x0) * 0.1)} ${r(my + height * (0.05 + rand() * 0.05))}Z`;
    }
    return d;
  };
  return {
    lit: `M${cx} ${top}${line(left)}${line([...crest].reverse())}Z`,
    shade: `M${cx} ${top}${line(right)}${line([...crest].reverse())}Z`,
    litRibs: ribs(left, 1, 2),
    litRock: ribs(left, 4, 3),
    shadeRibs: ribs(right, 0, 2),
    shadeLight: ribs(right, 3, 3),
  };
}

/** A river seen in perspective: a centre line with a width at each point. */
export function river(centre: [x: number, y: number, width: number][]) {
  const side = (s: -1 | 1) => centre.map(([x, y, w]): Point => [x + (s * w) / 2, y]);
  const smooth = (pts: Point[]) =>
    pts
      .slice(1)
      .map(([x, y], i) => {
        const [px, py] = pts[i];
        const my = r((py + y) / 2);
        return `C${r(px)} ${my} ${r(x)} ${my} ${r(x)} ${r(y)}`;
      })
      .join("");
  const left = side(-1);
  const right = side(1).reverse();
  const first = right[0];
  return `M${r(left[0][0])} ${r(left[0][1])}${smooth(left)}L${r(first[0])} ${r(first[1])}${smooth(right)}Z`;
}

/** The same river's flow lines, at `offset` (-0.5 to 0.5) across its width. */
export function current(centre: [x: number, y: number, width: number][], offset: number) {
  const pts = centre.map(([x, y, w]): Point => [r(x + w * offset), r(y)]);
  return `M${pts[0].join(" ")}${pts
    .slice(1)
    .map(([x, y], i) => {
      const my = r((pts[i][1] + y) / 2);
      return `C${pts[i][0]} ${my} ${x} ${my} ${x} ${y}`;
    })
    .join("")}`;
}

/** Deodar cedar in a 100 x 200 box: flat, wide tiers with drooping tips. */
export function deodar(seed: number) {
  const rand = random(seed);
  const tiers = 10;
  let right = "";
  let left = "";
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 14 + t * 158;
    const wide = (4 + Math.pow(t, 0.8) * 40) * (i % 2 ? 0.84 : 1);
    const reach = (jitter: number) => r(wide * (0.86 + jitter * 0.28));
    const a = reach(rand());
    const b = reach(rand());
    const inner = r(wide * 0.34);
    right += `Q${50 + r(a * 0.5)} ${r(y - 2)} ${50 + a} ${r(y + 11)}L${50 + r(a * 0.72)} ${r(y + 9)}L${50 + inner} ${r(y + 13)}`;
    left = `L${50 - inner} ${r(y + 13)}L${50 - r(b * 0.72)} ${r(y + 9)}L${50 - b} ${r(y + 11)}Q${50 - r(b * 0.5)} ${r(y - 2)} ${50 - r(wide * 0.2)} ${r(y - 5)}${left}`;
  }
  return { body: `M50 0${right}L50 186${left}Z`, light: `M50 0${right}L50 186Z` };
}

/** A dry-stone wall: rows of uneven stones, each with its own tone. */
export function stoneWall(x: number, y: number, width: number, rows: number[], seed: number) {
  const rand = random(seed);
  const stones: { d: string; tone: number }[] = [];
  let top = y;
  for (const h of rows) {
    let left = x + rand() * 6;
    while (left < x + width - 8) {
      const w = Math.min(x + width - left, 16 + rand() * 24);
      const j = () => rand() * 4 - 2;
      stones.push({
        tone: Math.floor(rand() * 4),
        d: `M${r(left + 3)} ${r(top + 1 + j())}L${r(left + w - 4)} ${r(top + 1 + j())}L${r(left + w - 1)} ${r(top + h * 0.5 + j())}L${r(left + w - 3)} ${r(top + h - 1)}L${r(left + 2)} ${r(top + h - 1 + j() * 0.5)}L${r(left)} ${r(top + h * 0.5)}Z`,
      });
      left += w + 1;
    }
    top += h + 1;
  }
  return stones;
}
