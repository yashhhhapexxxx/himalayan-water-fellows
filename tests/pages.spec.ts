import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// The lesson has its own tests in lesson.spec.ts
const pages = [
  "/",
  "/not-a-page/",
  ...["en", "hi"].flatMap((l) => [`/${l}/`, `/${l}/learn/`, `/${l}/my-work/`]),
];

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const path of pages) {
  test(`opens ${path}`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && !path.includes("not-a") && problems.push(m.text()));

    // Stills, so the colour checks don't catch anything halfway through a fade.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const response = await page.goto(path);
    expect(response?.status()).toBe(path.includes("not-a") ? 404 : 200);
    await expect(page.locator("html")).toHaveAttribute("lang", path.startsWith("/hi") ? "hi" : "en");
    await expect(page.locator("h1, h2").first()).toBeVisible();
    expect(await sideways(page), "page scrolls sideways").toBeLessThanOrEqual(0);

    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test("no link leads nowhere", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of pages.filter((p) => !p.includes("#"))) {
    await page.goto(path);
    for (const href of await page.locator("a[href]").evaluateAll((as) => (as as HTMLAnchorElement[]).filter((a) => a.origin === location.origin).map((a) => a.pathname))) seen.add(href);
  }
  for (const href of seen) expect((await request.get(href)).status(), href).toBe(200);
});

test("Home: scrolling carries the words away and ends at the footer", async ({ page }) => {
  await page.goto("/en/");
  const words = page.getByRole("heading", { name: "Follow the water down the mountain" });
  await expect(words).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-opening", "");
  await expect(page.getByRole("link", { name: "Start with a raindrop" })).toBeInViewport();
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(words).toBeHidden();
  await expect(page.locator("[data-credits]")).toBeInViewport();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(words).toBeVisible();
});

test("Home: every picture the page can ask for is there", async ({ request }) => {
  const shapes = ["wide", "tall"].flatMap((s) => ["ridge", "forest"].flatMap((p) => [
    `${p}-back-${s}.avif`, `${p}-back-${s}.jpg`, `${p}-tree-${s}.avif`, `${p}-tree-${s}.webp`, `${p}-depth-${s}.webp`,
  ]));
  for (const file of [...shapes, "mist.avif", "branch.avif", "grain.webp"]) {
    const response = await request.get(`/home/${file}`);
    expect(response.status(), file).toBe(200);
    expect((await response.body()).length, file).toBeGreaterThan(0);
  }
});

test("Home: menu targets are at least 44 px", async ({ page }) => {
  for (const lang of ["en", "hi"]) {
    await page.goto(`/${lang}/`);
    for (const item of await page.locator(".hang a, .hang button").all()) {
      const box = (await item.boundingBox())!;
      expect(Math.min(box.width, box.height), (await item.textContent())!).toBeGreaterThanOrEqual(44);
    }
  }
});

test("Home: reduced motion shows both pictures as stills", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "still");
  await expect(page.locator(".film-after")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});

test("light mode stops the background movement and stays on", async ({ page }) => {
  await page.goto("/en/");
  await page.getByRole("switch", { name: "Light mode" }).click();
  await page.reload();
  await expect(page.getByRole("switch", { name: "Light mode" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-light", "");
  await expect(page.locator("canvas")).toHaveCount(0);
  const mist = () => page.locator(".film-drift-a").evaluate((el) => getComputedStyle(el).transform);
  const before = await mist();
  await page.waitForTimeout(800);
  expect(await mist()).toBe(before);
});

test("coming-soon lessons are not links", async ({ page }) => {
  await page.goto("/en/learn/");
  await expect(page.getByRole("listitem").filter({ hasText: "Coming soon" })).toHaveCount(25);
  await expect(page.locator("main a[href*='/learn/']")).toHaveCount(1);
});
