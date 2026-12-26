import type { Screen } from "./film-3d";
import type { Art } from "./pictures";
import type { Bead, Frame, Pic, Shot } from "./story";

/** How many points across the water is worked out at. The pictures themselves stay sharp. */
const POINTS = 620;
/** Two joining drops (kind 9, see `pair` in story.ts) as three simple shapes: a neck, the second drop, and ours on top. Here the neck's w and h are the two sizes, and extra is how far apart they are. */
const apart = (d: Bead): Bead | Bead[] => {
  if (d.kind !== 9) return d;
  const r = d.w / 2.2, far = (Math.floor(d.extra) / 100) * r, r2 = (d.extra % 1) * 2 * r, ball = { ...d, turn: 0, kind: 0, extra: 0 };
  return [{ ...d, w: r, h: r2, extra: far }, { ...ball, x: d.x + Math.cos(d.turn) * far, y: d.y + Math.sin(d.turn) * far, w: r2, h: r2 }, { ...ball, w: r, h: r }];
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const page = () => { const c = document.createElement("canvas"); return [c, c.getContext("2d", { willReadFrequently: false })!] as const; };

/**
 * The same journey without 3D: the same pictures, water and drops, layered on a flat canvas. For phones without 3D,
 * light mode, and as finished stills when nothing may move.
 */
export function open2d(canvas: HTMLCanvasElement): Screen {
  const ctx = canvas.getContext("2d", { alpha: false })!, [layer, lx] = page(), [behind, bx] = page(), [mask, mx] = page();
  type Known = Art & { w: number; h: number; arrive: Uint8Array; film: Uint8Array; extra: Uint8Array; under: Uint8Array; water?: ImageData };
  const art = new Map<Shot, Known>();
  let W = 1, H = 1, last: Frame | null = null;

  const part = (g: CanvasRenderingContext2D, image: CanvasImageSource & { width: number; height: number }, [l, t, w, h]: Pic["view"]) =>
    g.drawImage(image, l * image.width, t * image.height, w * image.width, h * image.height, 0, 0, W, H);
  /** Where a view runs past the bottom of its picture (behind a panel), the last row goes on down */
  const below = (image: ImageBitmap, [l, t, w, h]: Pic["view"]) => { if (t + h > 1.001) ctx.drawImage(image, l * image.width, image.height - 2, w * image.width, 2, 0, ((1 - t) / h) * H - 1, W, ((t + h - 1) / h) * H + 1); };
  const haze = (a: number, grey: number) => {
    if (a <= 0.003) return;
    const g = ctx.createLinearGradient(0, 0, 0, H), v = Math.round(250 - grey * 34); ctx.globalAlpha = a;
    g.addColorStop(0, `rgb(${v} ${v + 2} ${v + 3})`); g.addColorStop(1, `rgb(${v - 40} ${v - 27} ${v - 18})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  };

  function picture(p: Pic, a: number) {
    const k = p.shot && art.get(p.shot);
    if (!k) return haze(a, 0);
    ctx.globalAlpha = a; part(ctx, k.dry, p.view); below(k.dry, p.view);
    if (k.wet && k.water && p.wet > 0) {
      const px = k.water.data, edge = p.wet * 1.04 - 0.02, drain = p.drain * 0.92 - 0.12, close = p.shot === "soil" || p.shot === "rock";
      for (let i = 0; i < k.arrive.length; i++) {
        let v = clamp01((edge - k.arrive[i] / 255 + 0.01) / 0.035);
        if (close && !k.under[i]) v = 0; else if (close && (p.drain > 0 || p.trail > 0) && k.film[i] > 40) v *= 1 - 0.9 * clamp01((k.film[i] - 40) / 120) * (1 - clamp01((k.extra[i] / 255 - Math.max(drain, p.trail * 0.92 * clamp01((edge - k.arrive[i] / 255 - 0.05) / 0.25) - 0.12) + 0.1) / 0.2));
        px[i * 4 + 3] = 255 * v;
      }
      mask.width = k.w; mask.height = k.h; mx.putImageData(k.water, 0, 0);
      lx.globalCompositeOperation = "copy"; part(lx, mask, p.view); lx.globalCompositeOperation = "source-in"; part(lx, k.wet, p.view);
      ctx.drawImage(layer, 0, 0);
      if (close && p.drain > 0) {   // the thin films left on the grains catch the light
        for (let i = 0; i < k.arrive.length; i++) { px[i * 4] = 206; px[i * 4 + 1] = 236; px[i * 4 + 2] = 248; px[i * 4 + 3] = px[i * 4 + 3] * 0.75 * p.drain * clamp01((k.film[i] - 40) / 150); }
        mx.putImageData(k.water, 0, 0); part(ctx, mask, p.view);
      }
    }
    if (k.sun && p.sun > 0) { ctx.globalAlpha = a * p.sun; part(ctx, k.sun, p.view); }
    ctx.globalAlpha = 1;
  }

  /** Water lying on top of the ground: rain running over full soil, or the low heap of a drop that has just landed */
  function sheet(p: Pic, a: number, time: number) {
    const k = p.shot && art.get(p.shot); if (!k || p.sheet + p.pool[2] <= 0.01) return;
    ctx.save(); ctx.beginPath();
    const line = (up: number, n = 160, back = false) => { for (let j = 0; j <= n; j++) { const i = back ? n - j : j, u = i / n, col = Math.min(k.w - 1, Math.floor((p.view[0] + u * p.view[2]) * k.w)); let row = 0; while (row < k.h - 1 && !k.under[row * k.w + col]) row++; const across = (p.view[0] + u * p.view[2] - p.pool[0]) / p.pool[1], heap = back ? 0 : (p.pool[2] * 0.055 * Math.max(0, 1 - across * across) ** 0.62 * H) / p.view[3]; ctx.lineTo(u * W, (((row / k.h) - p.view[1]) / p.view[3]) * H - Math.max(heap, up * (0.8 + 0.3 * Math.sin(i * 0.8 - time * 4)))); } };
    line(H * 0.022 * p.sheet); line(-H * 0.003, 160, true); ctx.closePath(); ctx.globalAlpha = 0.85 * a; ctx.fillStyle = "#c6dfe8"; ctx.fill(); if (p.sheet > 0.01) { ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1, H * 0.002); ctx.stroke(); } ctx.restore();
  }

  const screen: Screen = {
    learn(shot, a) {
      if (art.has(shot)) return;
      const none = new Uint8Array(0), known: Known = { ...a, w: 1, h: 1, arrive: none, film: none, extra: none, under: none };
      if (a.data) {
        const w = POINTS, h = Math.round((a.data.height / 6 / a.data.width) * w), [c, g] = page(); c.width = w; c.height = h * 6; g.drawImage(a.data, 0, 0, w, h * 6);
        const all = g.getImageData(0, 0, w, h * 6).data, plane = (n: number) => Uint8Array.from({ length: w * h }, (_, i) => all[(n * w * h + i) * 4]);
        Object.assign(known, { w, h, arrive: plane(1), film: plane(2), extra: plane(4), under: plane(5).map((v) => (v > 127 ? 1 : 0)), water: new ImageData(w, h) });
      }
      art.set(shot, known);
    },
    draw(frame) {
      last = frame;
      const { a, b, mix, time } = frame;
      if (mix < 1 || a === b) { picture(a, 1); sheet(a, 1, time); }
      if (mix > 0 && a !== b) { picture(b, mix); sheet(b, mix, time); }
      const puffs = art.get("sky")?.puffs;
      if (puffs) for (const p of frame.puffs) {
        const w = p.w * H, h = w * 0.64, cw = puffs.width / 2, ch = puffs.height / 2; ctx.save(); ctx.globalAlpha = clamp01(p.a); ctx.translate(W / 2 + p.x * H, H / 2 + p.y * H); ctx.scale(p.flip, 1);
        ctx.drawImage(puffs, (p.shape % 2) * cw, Math.floor(p.shape / 2) * ch, cw, ch, -w, -h, w * 2, h * 2); ctx.restore();
      }
      haze(frame.veil * 0.96, frame.grey);
      bx.drawImage(canvas, 0, 0, behind.width, behind.height);

      const main = mix > 0.5 ? b : a, k = main.shot && art.get(main.shot);
      if (frame.rain > 0.02) {
        ctx.lineCap = "round"; ctx.strokeStyle = "#f2f8fb";
        for (let i = 0; i < 130 * frame.rain; i++) {
          const luck = (n: number) => { const s = Math.sin(i * 91.7 + n * 47.3) * 9871.13; return s - Math.floor(s); };
          const near = luck(1), v = (luck(2) + time * (1.1 + near * 1.6)) % 1.1, u = (luck(3) + v * 0.05) % 1, long = (0.012 + 0.03 * near) * H * frame.size;
          if (k && k.arrive.length && k.under[Math.min(k.h - 1, Math.max(0, Math.floor((main.view[1] + v * main.view[3]) * k.h))) * k.w + Math.min(k.w - 1, Math.max(0, Math.floor((main.view[0] + u * main.view[2]) * k.w)))]) continue;
          ctx.globalAlpha = 0.25 + 0.45 * near; ctx.lineWidth = Math.max(0.8, (0.0008 + 0.002 * near) * H); ctx.beginPath(); ctx.moveTo(u * W, v * H); ctx.lineTo(u * W - long * 0.08, v * H - long); ctx.stroke();
        }
      }
      for (const d of frame.beads.flatMap(apart)) {
        const x = W / 2 + d.x * H, y = H / 2 + d.y * H, w = d.w * H, h = d.h * H, water = d.kind < 2;
        ctx.save(); ctx.translate(x, y); ctx.rotate(d.turn); ctx.globalAlpha = clamp01(d.a);
        if (d.kind === 9) {   // the neck of water between two drops that are joining; both drops are drawn over its ends
          const far = d.extra * H, end = far - h * 0.2, waist = h * (0.35 + 0.6 * clamp01((w + h - far) / (h * 1.2))), y1 = Math.min(h, w * 0.9), x1 = Math.sqrt(w * w - y1 * y1);
          if (end > x1) { ctx.beginPath(); ctx.moveTo(x1, -y1); ctx.quadraticCurveTo((x1 + end) / 2, -waist * 0.7, end, -h * 0.97); ctx.lineTo(end, h * 0.97); ctx.quadraticCurveTo((x1 + end) / 2, waist * 0.7, x1, y1); ctx.fillStyle = "#6e9db6"; ctx.fill(); }
        } else if (d.kind === 2) {
          ctx.beginPath(); ctx.ellipse(0, 0, w * 0.82, h * 0.72, 0, 0, 7); ctx.globalAlpha *= 0.86; ctx.fillStyle = d.extra > 1.5 ? "#d9bd9b" : d.extra > 0.5 ? "#c2e0ee" : "#dcf0f8"; ctx.fill(); ctx.strokeStyle = "rgba(40,85,110,.45)"; ctx.lineWidth = Math.max(0.7, h * 0.12); ctx.stroke();
        } else if (water) {
          ctx.beginPath();
          ctx.ellipse(0, 0, w, h, 0, Math.PI, 0); ctx.ellipse(0, 0, w, h * (d.extra > 0 ? 1 - 0.25 * d.extra : 1), 0, 0, Math.PI);
          if (h < 3.5) { ctx.fillStyle = d.kind === 1 ? "#a98360" : "#c4e4f2"; ctx.fill(); ctx.strokeStyle = "rgba(30,70,95,.55)"; ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore(); continue; }
          ctx.save(); ctx.clip();
          const s = behind.width / W, span = Math.max(h * 4, H * 0.1); ctx.scale(-1, -1);   // a drop shows what is behind it upside down
          ctx.drawImage(behind, Math.max(0, (x - span) * s), Math.max(0, (y - span) * s), span * 2 * s, span * 2 * s, -w * 1.1, -h * 1.1, w * 2.2, h * 2.2); ctx.scale(-1, -1);
          ctx.globalAlpha *= d.kind > 0 ? 0.66 : 0.22; ctx.fillStyle = d.kind === 1 ? "#a07a55" : "#a9dcf5"; ctx.fillRect(-w * 1.2, -h * 1.4, w * 2.4, h * 2.8); ctx.globalAlpha = clamp01(d.a);
          const rim = ctx.createRadialGradient(0, h * 0.1, Math.min(w, h) * 0.45, 0, 0, Math.max(w, h) * 1.03); rim.addColorStop(0, "rgba(30,75,105,0)"); rim.addColorStop(1, "rgba(30,75,105,.72)"); ctx.fillStyle = rim; ctx.fillRect(-w * 1.2, -h * 1.5, w * 2.4, h * 3);
          const low = ctx.createRadialGradient(0, h * 0.55, 0, 0, h * 0.55, w * 0.6); low.addColorStop(0, "rgba(255,255,255,.55)"); low.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = low; ctx.fillRect(-w, 0, w * 2, h);
          ctx.restore(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(-w * 0.34, -h * 0.44, w * 0.16, h * 0.11, -0.5, 0, 7); ctx.fill();
        } else if (d.kind === 3) {   // a sign for "back to the air": dots under an arrowhead
          for (const [colour, more] of [["rgba(40,76,97,.75)", w * 0.22], ["#fbffff", 0]] as const) {
            ctx.fillStyle = ctx.strokeStyle = colour; ctx.lineWidth = w * 0.34 + more; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-w * 0.6, -w * 1.6); ctx.lineTo(0, -w * 2.2); ctx.lineTo(w * 0.6, -w * 1.6); ctx.stroke();
            for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, w * (-0.9 + 1.25 * i), w * 0.26 * (1 - 0.18 * i) + more / 2, 0, 7); ctx.fill(); }
          }
        } else if (d.kind === 4) { ctx.globalAlpha *= 1 - d.extra; ctx.strokeStyle = "#f5fbff"; ctx.lineWidth = Math.max(0.8, h * 0.1); ctx.beginPath(); ctx.ellipse(0, 0, w * d.extra, h * d.extra, 0, 0, 7); ctx.stroke(); }
        else if (d.kind === 5) {
          ctx.globalAlpha *= 0.6; ctx.fillStyle = "#eaf6fc"; ctx.beginPath(); ctx.moveTo(-w * 0.42, h); ctx.quadraticCurveTo(-w * 0.5, 0, -w * 0.86, -h * 0.55);
          for (let i = 1; i <= 8; i++) ctx.lineTo(-w * 0.86 + (w * 1.72 * i) / 8, -h * (0.42 + (i % 2) * 0.28)); ctx.quadraticCurveTo(w * 0.5, 0, w * 0.42, h); ctx.fill();
        } else { ctx.fillStyle = "#e4f5fd"; ctx.strokeStyle = "#1c3a4c"; ctx.lineWidth = Math.max(1, h * 0.5); ctx.beginPath(); ctx.roundRect(-w, -h, w * 2, h * 2, h); ctx.stroke(); ctx.fill(); }
        ctx.restore();
      }
    },
    resize(width, height, detail) {
      W = canvas.width = layer.width = Math.round(width * detail); H = canvas.height = layer.height = Math.round(height * detail);
      behind.width = Math.ceil(W / 3); behind.height = Math.ceil(H / 3);
      if (last) screen.draw(last, { x: 0, y: 0 });
    },
    dispose() {
      for (const a of art.values()) { for (const image of [a.dry, a.wet, a.data, a.sun]) image?.close(); if (a.puffs) a.puffs.width = 0; }
      canvas.width = canvas.height = layer.width = behind.width = mask.width = 0;
    },
  };
  return screen;
}
