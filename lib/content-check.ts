import { LANGS, type Bilingual, type CatalogEntry, type LearningModule, type Review, type Term } from "@/content/types";

/** The checks in ARCHITECTURE-BACKEND.md B10 that apply so far. Returns every problem found. */
export function checkContent(
  catalog: CatalogEntry[],
  modules: Record<string, LearningModule>,
  terms: Term[],
): string[] {
  const problems: string[] = [];
  const need = (text: string | undefined, where: string) => {
    if (!text?.trim()) problems.push(`${where} is missing`);
  };
  const needBoth = (text: Bilingual, where: string) => LANGS.forEach((l) => need(text[l], `${where} (${l})`));
  const review = (r: Review, where: string) => {
    if (r.status === "approved" && !(r.by.trim() && r.date.trim()))
      problems.push(`${where} is approved without a name and date`);
  };

  catalog.forEach((entry, i) => {
    if (entry.number !== i + 1) problems.push(`catalog: expected module ${i + 1}, found ${entry.number}`);
    needBoth(entry.title, `${entry.slug}: title`);
    needBoth(entry.question, `${entry.slug}: question`);
  });
  if (new Set(catalog.map((e) => e.slug)).size !== catalog.length) problems.push("catalog: two modules share a slug");

  const termIds = new Set(terms.map((t) => t.id));
  for (const term of terms) {
    needBoth(term.word, `term ${term.id}: word`);
    needBoth(term.meaning, `term ${term.id}: meaning`);
    need(term.source, `term ${term.id}: source`);
    review(term.review, `term ${term.id}`);
  }

  for (const [slug, { meta, text }] of Object.entries(modules)) {
    if (catalog.find((e) => e.slug === slug)?.number !== meta.number) problems.push(`${slug}: not in the catalog`);
    for (const id of [...meta.terms, ...meta.tags.flatMap((t) => t.term ?? [])])
      if (!termIds.has(id)) problems.push(`${slug}: term "${id}" is not in the glossary`);
    for (const id of meta.terms) {
      const moment = meta.moments[id];
      const beat = meta.story.find((b) => b.id === moment?.beat);
      if (!beat || moment.at > beat.duration) problems.push(`${slug}: term "${id}" has no moment in the story`);
    }
    for (const [name, r] of Object.entries(meta.reviews)) review(r, `${slug}: ${name} review`);
    if (meta.hindi !== "approved" && Object.values(meta.reviews).every((r) => r.status === "approved"))
      problems.push(`${slug}: can't be finished while Hindi is ${meta.hindi}`);

    let end = 0;
    for (const beat of meta.story) {
      if (beat.start !== end || beat.duration <= 0) problems.push(`${slug}: story step "${beat.id}" leaves a gap or overlaps`);
      end = beat.start + beat.duration;
    }

    for (const control of meta.controls)
      if (!control.options.includes(control.initial)) problems.push(`${slug}: control "${control.id}" starts on an unknown option`);

    for (const lang of LANGS) {
      if (lang === "hi" && meta.hindi === "pending") continue; // the page shows English with a notice
      const t = text[lang];
      const at = `${slug} (${lang})`;
      need(t.intro, `${at}: intro`);
      need(t.sceneDescription, `${at}: scene description`);
      need(t.keyIdea, `${at}: key idea`);
      need(t.observe, `${at}: field observation`);
      need(t.safety, `${at}: safety line`);
      need(t.limit, `${at}: limit`);
      for (const beat of meta.story) {
        need(t.captions[beat.id], `${at}: caption for "${beat.id}"`);
        need(t.pictures[beat.id], `${at}: picture description for "${beat.id}"`);
      }
      for (const tag of meta.tags) {
        need(t.tags[tag.id]?.label, `${at}: label for tag "${tag.id}"`);
        need(t.tags[tag.id]?.line, `${at}: line for tag "${tag.id}"`);
        if (tag.term) need(t.tags[tag.id]?.naming, `${at}: term line for tag "${tag.id}"`);
      }
      for (const [surface, routes] of Object.entries(meta.follow))
        for (const route of routes) need((t.explore.follow[`${surface}.${route}`] ?? t.explore.follow[route])?.line, `${at}: words for following "${surface}: ${route}"`);
      for (const surface of meta.controls.find((c) => c.id === "surface")?.options ?? [])
        for (const rain of meta.controls.find((c) => c.id === "rain")?.options ?? [])
          need(t.explore.results[surface]?.[rain], `${at}: result for "${surface}, ${rain}"`);
      for (const control of meta.controls) {
        need(t.explore.controls[control.id]?.label, `${at}: label for control "${control.id}"`);
        for (const option of control.options)
          need(t.explore.controls[control.id]?.options[option], `${at}: label for "${control.id}: ${option}"`);
      }
      if (!t.check.length) problems.push(`${at}: has no check question`);
      for (const q of t.check) {
        if (q.need < 1 || q.options.filter((o) => o.correct).length < q.need)
          problems.push(`${at}: question "${q.id}" can't be answered`);
        q.options.forEach((o, i) => need(o.feedback, `${at}: question "${q.id}" feedback ${i + 1}`));
      }
    }
  }
  return problems;
}
