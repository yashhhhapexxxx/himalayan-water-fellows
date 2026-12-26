"use client";

import { STEP_IDS } from "@/content/types";
import { fill } from "@/content/ui-text";
import type { UiText } from "@/content/ui-text/en";
import { useSaved } from "@/lib/use-saved";

/** How far a learner is in one lesson. Nothing before the first step is finished. */
export function StepsDone({ slug, ui }: { slug: string; ui: UiText }) {
  const done = useSaved().progress[slug] ?? [];
  if (!done.length) return null;
  return (
    <p className="steps-done">
      <span className="flex gap-1" aria-hidden="true">
        {STEP_IDS.map((id) => <i key={id} data-done={done.includes(id) ? "" : undefined} />)}
      </span>
      {done.length === STEP_IDS.length ? ui.finished : fill(ui.stepsDone, { done: done.length, total: STEP_IDS.length })}
    </p>
  );
}
