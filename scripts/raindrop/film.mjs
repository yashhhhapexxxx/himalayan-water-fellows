// node film.cjs outdir w h fps "from-to,from-to" [q] [lang] : every frame of the story between these seconds, as numbered pictures
import { chromium } from "playwright-core";
import fs from "node:fs";
const [,, out, w, h, fps, parts, q = "3d", lang = "en"] = process.argv; const dir = (process.env.OUT ?? "checks/") + out; fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: +w, height: +h }, isMobile: +w < 700, hasTouch: +w < 700, deviceScaleFactor: 1 });
  await p.addInitScript((q) => { localStorage.setItem("hwf-all-beats", "1"); localStorage.setItem("hwf", JSON.stringify({ version: 1, settings: { lang: null, light: q === "2d", captions: true, scene: q }, progress: {} })); }, q);
  await p.goto(`http://localhost:3000/${lang}/learn/01-raindrop/#story`, { waitUntil: "load", timeout: 90000 }); await p.addStyleTag({ content: "nextjs-portal { display: none }" });
  while (!(await p.evaluate(() => !!document.querySelector(".pl-scene canvas")?.film))) await p.waitForTimeout(300); let n = 0;
  await p.evaluate(() => { const f = document.querySelector(".pl-scene canvas").film; f.pause(); f.play = () => f; });
  for (const part of parts.split(",")) {
    const [from, to] = part.split("-").map(Number);
    for (let i = 0; i <= (to - from) * fps; i++) {
      const t = from + i / fps; await p.evaluate((t) => { const c = document.querySelector(".pl-scene canvas"); c.clock = t; c.film.pause(); c.film.time(t); }, t); await p.waitForTimeout(i ? 60 : 5000);
      await p.screenshot({ path: `${dir}/${String(n++).padStart(5, "0")}-${t.toFixed(2)}.jpg`, type: "jpeg", quality: 80 });
    }
  }
  await b.close(); console.log(n, "frames");
})();
