// node snap.cjs outdir w h "t1,t2,.." [q=3d] [lang] : frames of the story at these seconds, through the real lesson page
import { chromium } from "playwright-core";
import fs from "node:fs";
const [,, out, w, h, times, q = "3d", lang = "en", hash = "#story"] = process.argv; fs.mkdirSync((process.env.OUT ?? "checks/") + out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: (process.env.GL || "--ignore-gpu-blocklist").split(" ") });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, reducedMotion: q === "still" ? "reduce" : "no-preference", isMobile: +w < 700, hasTouch: +w < 700, deviceScaleFactor: 1 });
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300))); p.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
  await p.addInitScript((q) => { localStorage.setItem("hwf-all-beats", "1"); localStorage.setItem("hwf", JSON.stringify({ version: 1, settings: { lang: null, light: q === "2d", captions: true, scene: q }, progress: {} })); }, q);
  await p.goto(`http://localhost:3000/${lang}/learn/01-raindrop/${hash}`, { waitUntil: "load", timeout: 90000 });
  await p.waitForSelector("canvas", { state: "attached", timeout: 60000 }); const t0 = Date.now(); while (!(await p.evaluate(() => { const f = document.querySelector(".pl-scene canvas")?.film; if (f) { f.pause(); f.play = () => f; } return !!f; }))) await p.waitForTimeout(300); console.log("scene after", Date.now() - t0, "ms");
  await p.evaluate(() => { const f = document.querySelector(".pl-scene canvas").film; f.pause(); f.play = () => f; }); await p.waitForTimeout(500); console.log(await p.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); return g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL); }));
  await p.addStyleTag({ content: "nextjs-portal { display: none }" });
  for (const t of times.split(",")) {
    const from = Date.now(); await p.evaluate((t) => { const f = document.querySelector(".pl-scene canvas").film; f.pause(); f.time(t); }, +t);
    await p.waitForTimeout(t === times.split(",")[0] ? 6000 : 1500);
    await p.screenshot({ path: `${process.env.OUT ?? "checks/"}${out}/${q}-${w}-${(+t).toFixed(2).padStart(6, "0")}.jpg`, type: "jpeg", quality: 88, timeout: 60000 }); console.log("at", t, Date.now() - from, "ms");
  }
  await b.close();
})();
