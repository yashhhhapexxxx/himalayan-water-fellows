"use client";

import { PillLink } from "@/components/ui/PillLink";
import { STEP_IDS } from "@/content/types";
import { useSaved } from "@/lib/use-saved";

/** "Start" for a new learner; "Continue" at the first unfinished step for a returning one. */
export function StartButton({ href, slug, start, resume }: { href: string; slug: string; start: string; resume: string }) {
  const done = useSaved().progress[slug] ?? [];
  const next = done.length ? STEP_IDS.find((id) => !done.includes(id)) : undefined;
  return <PillLink href={next ? `${href}#${next}` : href}>{next ? resume : start}</PillLink>;
}
