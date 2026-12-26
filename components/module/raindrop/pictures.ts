import type { Shot } from "./story";

/** Most places have a dry and a wet picture and a picture of facts (see shaders.ts); some also have a sunny one. */
export type Art = { dry: ImageBitmap; wet?: ImageBitmap; data?: ImageBitmap; sun?: ImageBitmap; puffs?: HTMLCanvasElement };

/** What each place needs. The names are files in public/raindrop/, made by scripts/raindrop/. */
const PARTS: Record<Shot, ("wet" | "data" | "sun")[]> = {
  sky: [], land: ["data"], forest: ["wet", "data"], field: ["wet", "data"], road: ["wet", "data", "sun"], roof: ["wet", "data", "sun"], soil: ["wet", "data"], cut: ["wet", "data", "sun"], rock: ["wet", "data"], tree: [],
};

let avif: Promise<boolean> | undefined;
/** A two-pixel AVIF: decides once which kind of file to ask for. */
const canAvif = () => (avif ??= new Promise((done) => {
  const image = new Image();
  image.onload = () => done(image.width > 0);
  image.onerror = () => done(false);
  image.src = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=";
}));

async function bitmap(path: string, signal: AbortSignal, alpha: PremultiplyAlpha = "none") {
  const response = await fetch(`/raindrop/${path}`, { signal });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: alpha });
}

/** Four clouds side by side in one picture, so they cost one texture. */
async function loadPuffs(type: string, signal: AbortSignal) {
  const all = document.createElement("canvas"), pen = all.getContext("2d")!, w = 512, h = 328;
  all.width = w * 2; all.height = h * 2;
  await Promise.all([0, 1, 2, 3].map(async (i) => { const one = await bitmap(`puff-${i}-s.${type}`, signal, "premultiply"); pen.drawImage(one, (i % 2) * w, Math.floor(i / 2) * h, w, h); one.close(); }));
  // Every cloud fades out before the edge of its own square, so no edge ever shows
  pen.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 4; i++) for (const [x0, y0, x1, y1] of [[0, 0, 0.14, 0], [1, 0, 0.86, 0], [0, 0, 0, 0.1], [0, 1, 0, 0.9]]) {
    const l = (i % 2) * w, t = Math.floor(i / 2) * h, fade = pen.createLinearGradient(l + x0 * w, t + y0 * h, l + x1 * w, t + y1 * h);
    fade.addColorStop(0, "#000"); fade.addColorStop(1, "transparent"); pen.fillStyle = fade; pen.fillRect(l, t, w, h);
  }
  return all;
}

export async function loadArt(shot: Shot, small: boolean, signal: AbortSignal): Promise<Art> {
  const type = (await canAvif()) ? "avif" : "webp", size = small ? "-s" : "", parts = PARTS[shot];
  const get = (part: "wet" | "data" | "sun") => (parts.includes(part) ? bitmap(part === "data" ? `${shot}-data.webp` : `${shot}-${part}${size}.${type}`, signal) : undefined);
  const [dry, wet, data, sun, puffs] = await Promise.all([
    bitmap(shot === "sky" ? `sky${size}.${type}` : `${shot}-dry${size}.${type}`, signal), get("wet"), get("data"), get("sun"), shot === "sky" ? loadPuffs(type, signal) : undefined,
  ]);
  return { dry, wet, data, sun, puffs };
}
