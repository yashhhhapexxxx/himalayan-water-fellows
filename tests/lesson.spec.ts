import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const STEPS = ["question", "story", "explore", "words", "check", "takeaway"];
const lesson = (lang = "en") => `/${lang}/learn/01-raindrop/`;
const SIZES = [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 390, height: 844 }];
/** Opens a step and waits until the page has taken over; the steps are not in the page the server sends. */
const open = async (page: Page, step: string, lang = "en") => {
  await page.goto(`${lesson(lang)}#${step}`);
  await expect(page.locator(`.player[data-step="${step}"]`)).toBeVisible();
};
/** The number of the story part being shown, from the slider's spoken value. */
const part = (page: Page) => page.getByRole("slider").getAttribute("aria-valuetext").then((t) => Number(t!.match(/\d+/)![0]));
const played = (page: Page) => page.locator(".player").evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--played")));

/** A pretend device voice. `seconds` is how long each sentence takes. */
const giveVoice = (page: Page, seconds: number) =>
  page.addInitScript((s) => {
    const said: string[] = ((window as unknown as { said: string[] }).said = []);
    let timer = 0;
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => [{ lang: "en-IN", localService: true }, { lang: "hi_IN", localService: true }],
      speak: (u: { text: string; onend: () => void }) => { said.push(u.text); timer = window.setTimeout(() => u.onend(), s * 1000); },
      cancel: () => clearTimeout(timer),
    });
    Object.defineProperty(window, "speechSynthesis", { value: synth });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(public text: string) {} } });
  }, seconds);
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);

for (const lang of ["en", "hi"])
  for (const step of STEPS)
    test(`opens ${lesson(lang)}#${step}`, async ({ page }) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
      await page.emulateMedia({ reducedMotion: "reduce" }); // so the colour checks don't catch a fade
      await page.goto(`${lesson(lang)}#${step}`);
      await expect(page.locator(`.player[data-step="${step}"]`)).toBeVisible();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("#step-title")).toBeAttached();
      const { violations } = await new AxeBuilder({ page }).exclude("nextjs-portal").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await page.waitForTimeout(150);
        const found = await page.evaluate(() => {
          const wide = document.documentElement.scrollWidth - innerWidth;
          const small = [...document.querySelectorAll<HTMLElement>(".player :is(a, button, .segment label, .astryx-slider-control)")]
            .filter((el) => el.checkVisibility({ visibilityProperty: true }))
            .map((el) => ({ box: el.getBoundingClientRect(), name: el.textContent || el.ariaLabel }))
            .filter(({ box }) => Math.min(box.width, box.height) < 43.9)
            .map(({ box, name }) => `${name} ${box.width}x${box.height}`);
          return { wide, small };
        });
        expect(found, `${size.width}x${size.height}`).toEqual({ wide: 0, small: [] });
      }
      expect(problems).toEqual([]);
    });

// Starts at once, without waiting for the page: a press this early used to be lost.
test("every step moves the keyboard to its heading, and the lesson is saved", async ({ page }) => {
  await page.goto(lesson());
  const next = async (link: string, title: string) => {
    await page.getByRole("link", { name: link }).press("Enter");
    await expect(page.locator("#step-title")).toHaveText(title);
    await expect(page.locator("#step-title")).toBeFocused();
  };
  await next("Start the story", "Story");
  await next("Explore", "Explore");
  await next("Next: Words", "Words");
  await next("Next: Check", "Check");

  await page.getByRole("button", { name: "Always to a spring" }).press("Space");
  await expect(page.getByText("Not all water that soaks in reaches a spring.").first()).toBeVisible();
  await page.getByRole("button", { name: "Into the soil" }).press("Space");
  await expect(page.getByRole("button", { name: "Next question" })).toHaveCount(0);
  await page.getByRole("button", { name: "Into a stream" }).press("Space");
  await expect(page.getByText("2 of 2 found")).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Why does the surface matter?" })).toBeFocused();
  await page.getByRole("button", { name: /influences how much water soaks in/ }).press("Space");
  await next("Next: Take away", "Take away");
  await expect(page.getByText("Watch from a safe place.")).toBeVisible();
  await page.getByRole("link", { name: "Finish lesson" }).press("Enter");
  await expect(page).toHaveURL(/\/en\/learn\/$/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hwf")!).progress["01-raindrop"]);
  expect(saved).toEqual(["question", "explore", "words", "check", "takeaway"]);
});

test("the step line also moves the keyboard, forwards and back", async ({ page }) => {
  await page.goto(lesson());
  for (const step of [...STEPS.slice(1), "question"]) {
    await page.locator(`.pl-steps a[href="#${step}"]`).press("Enter");
    await expect(page.locator(`.player[data-step="${step}"] #step-title`)).toBeFocused();
  }
});

test("switching language keeps the page and step, and is remembered", async ({ page }) => {
  await open(page, "explore");
  await page.getByRole("link", { name: "हिन्दी में सीखें" }).click();
  await expect(page).toHaveURL(/\/hi\/learn\/01-raindrop\/#explore$/);
  await expect(page.locator("#step-title")).toHaveText("आज़माएँ");
  await page.goto("/");
  await expect(page).toHaveURL(/\/hi\/$/);
});

test("the story waits for Play, then plays, pauses, jumps and replays", async ({ page }) => {
  await open(page, "story");
  await page.waitForTimeout(800);
  expect(await played(page)).toBe(0);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => played(page)).toBeGreaterThan(0.003);
  await page.getByRole("button", { name: "Pause" }).click();
  const paused = await played(page);
  await page.waitForTimeout(500);
  expect(await played(page)).toBe(paused);

  await page.getByRole("button", { name: "Next part" }).click();
  await page.getByRole("button", { name: "Next part" }).click();
  expect(await part(page)).toBe(3);
  await expect(page.locator(".pl-caption")).toHaveText(/In the forest/);
  await page.getByRole("button", { name: "Previous part" }).click();
  expect(await part(page)).toBe(2);
  await page.getByRole("slider").press("End");
  expect(await part(page)).toBe(14);
  await page.getByRole("button", { name: "Replay" }).click();
  await expect.poll(() => part(page)).toBe(1);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("the ground says it is not to scale, and only then", async ({ page }) => {
  await open(page, "story");
  await expect(page.getByText("Illustrative teaching example")).toBeVisible();
  await expect(page.locator(".pl-status")).not.toContainText("Not to scale");
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Next part" }).click();
  await expect(page.locator(".pl-status")).toContainText("Not to scale or real time");
  await expect(page.locator(".pl-note")).toHaveText("Not all water that soaks in reaches a spring.");
});

test("the voice starts with Play, and the story waits for a long sentence", async ({ page }) => {
  await giveVoice(page, 13); // the first part lasts 10 seconds
  await page.goto(lesson());
  await page.waitForTimeout(500);
  expect(await said(page)).toEqual([]);
  await page.getByRole("link", { name: "Start the story" }).click();
  await expect.poll(() => said(page)).toHaveLength(1);
  await page.waitForTimeout(11_500);
  expect(await part(page)).toBe(1);
  await expect.poll(() => part(page), { timeout: 8000 }).toBe(2);
  await expect.poll(async () => (await said(page)).length).toBe(2);
  await page.getByRole("button", { name: "Turn narration off" }).click();
  await page.getByRole("button", { name: "Next part" }).click();
  await page.waitForTimeout(500);
  expect(await said(page)).toHaveLength(2);
  await page.getByRole("button", { name: "Speed: 1 times" }).click();
  await expect(page.getByRole("button", { name: "Speed: 1.25 times" })).toBeVisible();
});

test("a device without a voice says so, and the story still plays", async ({ page }) => {
  await open(page, "story", "hi");
  await expect(page.getByRole("button", { name: /हिन्दी आवाज़ नहीं है/ })).toBeVisible();
  await page.getByRole("button", { name: "चलाएँ", exact: true }).click();
  await expect.poll(() => played(page)).toBeGreaterThan(0.002);
});

test("a tag opens one card, pauses the story, and closes with Escape", async ({ page }) => {
  await open(page, "story");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const tag = page.locator(".tag[data-on]").first();
  await tag.press("Enter", { timeout: 20_000 });
  await expect(page.locator(".tag-card[data-open]")).toBeVisible();
  const held = await played(page);
  await page.waitForTimeout(500);
  expect(await played(page)).toBe(held);
  await page.keyboard.press("Escape");
  await expect(page.locator(".tag-card")).toBeHidden();
  await expect.poll(() => played(page)).toBeGreaterThan(held);
});

test("tags stay on screen, apart, and off the words", async ({ page }) => {
  await open(page, "story");
  const next = page.getByRole("button", { name: "Next part" });
  for (let i = 0; i < 14; i++) {
    if (i) await next.click();
    await page.waitForTimeout(1200);
    const wrong = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll(".tag[data-on]")].map((el) => el.getBoundingClientRect());
      const dock = document.querySelector(".pl-dock")!.getBoundingClientRect();
      const meet = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return boxes.filter((a, n) => a.left < 0 || a.right > innerWidth || a.top < 56 || meet(a, dock) || boxes.slice(n + 1).some((b) => meet(a, b))).length + (boxes.length > (innerWidth < 720 ? 2 : 3) ? 100 : 0);
    });
    expect(wrong, `part ${i + 1}`).toBe(0);
  }
});

test("Explore: each choice changes the result, routes fit the surface, and all of it resets", async ({ page }) => {
  await open(page, "explore");
  const result = page.locator(".pl-caption");
  const seen = new Set<string>();
  for (const surface of ["Forest", "Field", "Road", "Roof"])
    for (const rain of ["Light", "Heavy"]) {
      await page.locator("label", { hasText: surface }).click();
      await page.locator("label", { hasText: rain }).click();
      seen.add((await result.textContent())!);
    }
  expect(seen.size).toBe(8);
  await expect(page.locator(".pl-routes").getByRole("button", { name: "Soaks in" })).toHaveCount(0);
  await page.locator(".pl-routes").getByRole("button", { name: "Then what?" }).click();
  await expect(result).toHaveText("On the ground below, water can soak in or run off again.");
  for (const note of ["Slope, soil and earlier rain also matter, and real places differ.", "Not all water that soaks in reaches a spring."]) await expect(page.locator(".pl-notes")).toContainText(note);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("radio", { name: "Forest" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect(page.locator(".pl-routes [aria-pressed=true]")).toHaveCount(0);
});

test("Words: one definition at a time, on tap", async ({ page }) => {
  await open(page, "words");
  await expect(page.getByText("Water entering the soil.")).toHaveCount(0);
  await page.getByRole("button", { name: "Infiltration" }).click();
  await expect(page.getByText("Water entering the soil.")).toBeVisible();
  await page.getByRole("button", { name: "Transpiration" }).click();
  await expect(page.getByText("Water vapour released by plants.")).toBeVisible();
  await expect(page.getByText("Water entering the soil.")).toHaveCount(0);
});

test("About holds the legend, the whole story and the captions switch", async ({ page }) => {
  await open(page, "story");
  await page.getByRole("button", { name: "About this picture" }).click();
  const about = page.getByRole("dialog");
  for (const words of ["Observed", "Inferred", "Unknown", "Draft: awaiting scientific review"]) await expect(about.getByText(words, { exact: true })).toBeVisible();
  await expect(about.getByRole("listitem").filter({ has: page.locator(".pl-picture") })).toHaveCount(14);
  await about.getByRole("switch", { name: "Captions" }).press("Space");
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
  await expect(page.locator(".pl-caption")).toHaveCount(0);
});

test("reduced motion shows the story as pictures to step through", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "story");
  await expect(page.getByRole("button", { name: "Next picture" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);
  for (let i = 0; i < 13; i++) await page.getByRole("button", { name: "Next picture" }).click();
  await expect(page.locator(".pl-caption")).toHaveText(/Different drops take different routes/);
  await expect(page.getByRole("link", { name: "Next: Explore" })).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});
