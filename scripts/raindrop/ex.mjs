// node ex.cjs outdir w h [q] [lang] : Explore, every surface in light and heavy rain, then each route from the forest and the road
import { chromium } from "playwright-core";
import fs from "node:fs";
const [,, out, w, h, q = "3d", lang = "en"] = process.argv; const dir = (process.env.OUT ?? "checks/") + out; fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, reducedMotion: q === "still" ? "reduce" : "no-preference", isMobile: +w < 700, hasTouch: +w < 700, deviceScaleFactor: 1 });
  p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && console.log("error", m.text().slice(0, 200))); p.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 200)));
  await p.addInitScript((q) => { localStorage.setItem("hwf", JSON.stringify({ version: 1, settings: { lang: null, light: q === "2d", captions: true, scene: q }, progress: {} })); }, q);
  await p.goto(`http://localhost:3000/${lang}/learn/01-raindrop/#explore`, { waitUntil: "load", timeout: 90000 });
  await p.waitForSelector(".pl-scene canvas", { state: "attached", timeout: 60000 }); await p.addStyleTag({ content: "nextjs-portal { display: none }" }); await p.waitForTimeout(3000);
  let n = 0; const shot = async (name) => { await p.screenshot({ path: `${dir}/${String(n++).padStart(2, "0")}-${name}.jpg`, type: "jpeg", quality: 85 }); };
  const pick = (name, value) => p.locator(".pl-tool-" + name + " input").nth({ forest: 0, field: 1, road: 2, roof: 3, light: 0, heavy: 1 }[value]).evaluate((el) => el.click());
  for (const surface of (process.env.SURFACES ?? "forest,field,road,roof").split(",")) for (const rain of ["light", "heavy"]) { await pick("surface", surface); await pick("rain", rain); await p.waitForTimeout(q === "still" ? 2500 : 6500); await shot(surface + rain); }
  for (const surface of (process.env.ROUTES ?? "forest,road,roof").split(",")) { await pick("surface", surface); await p.waitForTimeout(700); const count = await p.locator(".pl-routes button").count(); for (let i = 0; i < count; i++) { await p.locator(".pl-routes button").nth(i).click(); await p.waitForTimeout(q === "still" ? 2500 : 6000); await shot(surface + "-route" + i); } }
  await b.close();
})();
