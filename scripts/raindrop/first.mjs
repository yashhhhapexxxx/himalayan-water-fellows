// First moment of the film without the page around it: public/raindrop/first-wide.webp and first-tall.webp (through first.py)
import { chromium } from "playwright-core";
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--ignore-gpu-blocklist"] });
  for (const [name, width, height] of [["wide", 1280, 800], ["tall", 390, 844]]) {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await p.addInitScript(() => localStorage.setItem("hwf", JSON.stringify({ version: 1, settings: { lang: null, light: false, captions: true, scene: "3d" }, progress: {} })));
    await p.goto("http://localhost:3000/en/learn/01-raindrop/", { waitUntil: "load", timeout: 90000 });
    while (!(await p.evaluate(() => document.querySelector(".pl-scene canvas")?.style.opacity === "1"))) await p.waitForTimeout(300);
    await p.addStyleTag({ content: "* { visibility: hidden !important } .pl-scene, .pl-scene * { visibility: visible !important; opacity: 1 !important } nextjs-portal { display: none }" });
    await p.waitForTimeout(2500); await p.screenshot({ path: `${process.argv[2]}/first-${name}.png` }); await p.close();
  }
  await b.close();
})();
