import type { Lang } from "../types";
import { en } from "./en";
import { hi } from "./hi";

export const uiText = { en, hi } satisfies Record<Lang, typeof en>;

/** fill("Module {n}", { n: 3 }) -> "Module 3" */
export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
