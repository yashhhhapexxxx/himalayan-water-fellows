import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
vi.stubGlobal("localStorage", localStorage);

/** A fresh import is a fresh visit to the page. */
async function visit() {
  vi.resetModules();
  return import("./storage");
}

beforeEach(() => {
  store.clear();
  vi.restoreAllMocks();
});

describe("saving", () => {
  it("keeps settings and progress for the next visit", async () => {
    const first = await visit();
    first.updateSettings({ lang: "hi", captions: false });
    first.update((s) => first.finishStep(s, "01-raindrop", "story"));
    first.update((s) => first.finishStep(s, "01-raindrop", "question"));

    const { getSaved } = await visit();
    expect(getSaved().settings).toMatchObject({ lang: "hi", captions: false, scene: "auto" });
    expect(getSaved().progress["01-raindrop"]).toEqual(["question", "story"]);
  });

  it("deletes everything", async () => {
    const s = await visit();
    s.updateSettings({ light: true });
    expect(s.deleteEverything()).toBe(true);
    expect(store.size).toBe(0);
    expect(s.getSaved()).toEqual(s.EMPTY);
  });

  it("says so when the device refuses to save, and keeps working", async () => {
    const s = await visit();
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    s.updateSettings({ light: true });
    expect(s.saveFailed()).toBe(true);
    expect(s.getSaved().settings.light).toBe(true);
  });

  it.each([null, "", "not json", "[]", '{"version":99}', '{"version":1,"settings":7,"progress":[1]}'])(
    "falls back to a clean start for %j",
    async (raw) => {
      const { parseSaved, EMPTY } = await visit();
      expect(parseSaved(raw)).toEqual(EMPTY);
    },
  );

  it("drops steps and settings it doesn't know", async () => {
    const { parseSaved } = await visit();
    const saved = parseSaved('{"version":1,"settings":{"lang":"fr","scene":"4d"},"progress":{"a":["story","dance"]}}');
    expect(saved.settings).toMatchObject({ lang: null, scene: "auto" });
    expect(saved.progress).toEqual({ a: ["story"] });
  });
});
