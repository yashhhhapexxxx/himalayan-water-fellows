import { checkContent } from "@/lib/content-check";
import { terms } from "../glossary/terms";
import type { LearningModule } from "../types";
import { en as raindropEn } from "./01-raindrop/en";
import { hi as raindropHi } from "./01-raindrop/hi";
import { meta as raindrop } from "./01-raindrop/module";
import { catalog } from "./catalog";

/** Modules a learner can open. Everything else in the catalog shows "Coming soon". */
export const modules: Record<string, LearningModule> = {
  "01-raindrop": { meta: raindrop, text: { en: raindropEn, hi: raindropHi } },
};

// Runs whenever a page is built, so a content mistake stops the build.
const problems = checkContent(catalog, modules, terms);
if (problems.length) throw new Error(`Content problems:\n- ${problems.join("\n- ")}`);

export { catalog, terms };
