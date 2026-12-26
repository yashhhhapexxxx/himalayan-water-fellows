import { describe, expect, it } from "vitest";
import { catalog, modules, terms } from "@/content/modules";
import { checkContent } from "./content-check";

const slug = "01-raindrop";
/** A deep copy with one thing broken. */
function broken(change: (module: (typeof modules)[string]) => void) {
  const copy = structuredClone(modules);
  change(copy[slug]);
  return checkContent(catalog, copy, terms).join("\n");
}

describe("content checks", () => {
  it("accepts the real content, all 26 modules", () => {
    expect(catalog).toHaveLength(26);
    expect(checkContent(catalog, modules, terms)).toEqual([]);
  });

  it.each([
    ["Hindi text", (m) => (m.text.hi.intro = " "), "(hi): intro is missing"],
    ["the key idea", (m) => (m.text.en.keyIdea = ""), "key idea is missing"],
    ["the field observation", (m) => (m.text.en.observe = ""), "field observation is missing"],
    ["the limit", (m) => (m.text.hi.limit = ""), "limit is missing"],
    ["a story caption", (m) => delete m.text.hi.captions.sinks, 'caption for "sinks" is missing'],
    ["a tag's words", (m) => delete m.text.hi.tags.crack, 'label for tag "crack" is missing'],
    ["the safety line", (m) => (m.text.en.safety = ""), "safety line is missing"],
    ["an Explore result", (m) => delete m.text.hi.explore.results.roof.heavy, 'result for "roof, heavy" is missing'],
    ["an option label", (m) => delete m.text.hi.explore.controls.surface.options.roof, "surface: roof"],
  ] as [string, (m: (typeof modules)[string]) => void, string][])("stops when %s is missing", (_, change, message) => {
    expect(broken(change)).toContain(message);
  });

  it("stops on a term that isn't in the glossary", () => {
    expect(broken((m) => m.meta.terms.push("aquifer"))).toContain('"aquifer" is not in the glossary');
  });

  it("stops on a gap in the story's timing", () => {
    expect(broken((m) => (m.meta.story[2].start += 1))).toContain("leaves a gap");
  });

  it("stops on an approval without a name and date", () => {
    expect(broken((m) => (m.meta.reviews.science = { status: "approved", by: "", date: "" }))).toContain("without a name");
  });

  it("allows missing Hindi while it is marked pending, but never as finished", () => {
    const approved = { status: "approved", by: "A reviewer", date: "2026-12-22" } as const;
    const pending = (m: (typeof modules)[string]) => {
      m.meta.hindi = "pending";
      m.text.hi.intro = "";
    };
    expect(broken(pending)).toBe("");
    expect(
      broken((m) => {
        pending(m);
        m.meta.reviews = { science: approved, field: approved, accessibility: approved };
      }),
    ).toContain("can't be finished");
  });
});
