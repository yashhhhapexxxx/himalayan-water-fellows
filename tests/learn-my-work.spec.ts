import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const progress = (page: Page, steps: string[]) =>
  page.evaluate((done) => localStorage.setItem("hwf", JSON.stringify({ version: 1, settings: {}, progress: { "01-raindrop": done } })), steps);
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hwf") ?? "{}"));

for (const path of ["/en/learn/", "/hi/learn/", "/en/my-work/", "/hi/my-work/"]) {
  for (const motion of ["reduce", "no-preference"] as const) {
    test(`${path} opens cleanly, motion: ${motion}`, async ({ page }) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator(".film-word").first()).toBeVisible();
      await expect(page.locator("html")).not.toHaveAttribute("data-opening", "");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      if (motion === "reduce") {
        await expect(page.locator("canvas")).toHaveCount(0);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
      }
      expect(problems).toEqual([]);
    });
  }
}

test("Learn lists all 26 lessons; only the ready one is a link", async ({ page }) => {
  await page.goto("/en/learn/");
  const rows = page.locator("[data-lesson]");
  await expect(rows).toHaveCount(26);
  await expect(rows.filter({ hasText: "Coming soon" })).toHaveCount(25);
  await expect(rows.getByRole("link")).toHaveCount(1);
  await expect(rows.first().getByRole("link")).toHaveAttribute("href", "/en/learn/01-raindrop/");
});

for (const lang of ["en", "hi"])
  test(`Learn (${lang}): the phase headings stand clear of their lessons`, async ({ page }) => {
    await page.goto(`/${lang}/learn/`);
    for (const phase of ["#phase-1", "#phase-2"]) {
      await page.locator(phase).scrollIntoViewIfNeeded();
      const [side, list] = await Promise.all([page.locator(`${phase} .phase-side`).boundingBox(), page.locator(`${phase} > ol`).boundingBox()]);
      const beside = side!.x + side!.width <= list!.x;
      expect(beside || side!.y + side!.height <= list!.y, `${phase} heading covers its list`).toBe(true);
    }
  });

test("the lesson reached with the keyboard is always clearly visible, also for a returning learner", async ({ page }) => {
  await page.goto("/en/learn/");
  await progress(page, ["question", "story"]);
  await page.reload();
  await page.locator("[data-lesson='26'] button").focus();
  for (let n = 25; n >= 1; n--) {
    await page.keyboard.press("Shift+Tab");
    const row = page.locator(`[data-lesson="${n}"]`);
    await expect(row.locator(".lesson-row")).toBeFocused();
    await expect(row).toHaveCSS("opacity", "1");
  }
});

test("a lesson shows its question by keyboard and by tap", async ({ page }) => {
  await page.goto("/en/learn/");
  const row = page.getByRole("button", { name: /Forests, Soil and Water/ });
  await expect(row).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: /The Springshed/ }).focus();
  await page.keyboard.press("Tab");
  await expect(row).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Does a forest help conserve water?").locator("visible=true").first()).toBeVisible();
  await page.getByRole("button", { name: /Is Clear Water/ }).click();
  await expect(row).toHaveAttribute("aria-expanded", "false");
});

test("My work: empty, part way and finished", async ({ page }) => {
  await page.goto("/en/my-work/");
  await expect(page.getByText("You haven't finished a step yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Start with a raindrop" })).toBeVisible();

  await progress(page, ["question", "story"]);
  await page.reload();
  await expect(page.getByText("2 of 6 steps done")).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue your lesson" })).toHaveAttribute("href", "/en/learn/01-raindrop/#explore");
  await page.goto("/en/learn/");
  await expect(page.getByText("2 of 6 steps done")).toHaveCount(1);

  await progress(page, ["question", "story", "explore", "words", "check", "takeaway"]);
  await page.reload();
  await expect(page.getByText("Finished", { exact: true })).toHaveCount(1);
  await page.goto("/en/my-work/");
  await expect(page.getByText("You have finished every lesson that is ready.")).toBeVisible();
});

test("every setting is saved, and everything can be deleted", async ({ page }) => {
  await page.goto("/en/my-work/");
  const main = page.locator("main");
  await main.getByRole("switch", { name: "Light mode" }).press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-light", "");
  await main.getByRole("switch", { name: "Captions" }).press("Space");
  await page.getByRole("radio", { name: "Choose for me" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Still pictures" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "still");
  await page.reload();
  expect((await saved(page)).settings).toMatchObject({ light: true, captions: false, scene: "still" });
  await expect(page.getByRole("radio", { name: "Still pictures" })).toBeChecked();
  await expect(main.getByRole("switch", { name: "Captions" })).not.toBeChecked();

  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Delete everything" })).toBeFocused();
  expect((await saved(page)).settings).toMatchObject({ light: true });
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Yes, delete it all" }).click();
  await expect(page.getByRole("button", { name: "Delete everything" })).toBeFocused();
  await expect(page.getByText("Everything has been deleted")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("hwf"))).toBeNull();
});
