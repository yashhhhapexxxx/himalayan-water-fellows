import type { Metadata } from "next";
import { ModulePlayer } from "@/components/module/ModulePlayer";
import { catalog, modules, terms } from "@/content/modules";
import type { Lang } from "@/content/types";
import { uiText } from "@/content/ui-text";

type Props = PageProps<"/[lang]/learn/[module]">;

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(modules).map((slug) => ({ module: slug }));

async function load(params: Props["params"]) {
  const { lang, module: slug } = (await params) as { lang: Lang; module: string };
  return { lang, slug, entry: catalog.find((m) => m.slug === slug)!, ...modules[slug] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, entry } = await load(params);
  return { title: entry.title[lang], description: entry.question[lang] };
}

export default async function ModulePage({ params }: Props) {
  const { lang, slug, entry, meta, text } = await load(params);
  // Hindi not written yet: show English. The footer and banner say the Hindi is a draft.
  const shown = lang === "hi" && meta.hindi === "pending" ? "en" : lang;
  return (
    <ModulePlayer
      slug={slug}
      lang={shown}
      title={entry.title[lang]}
      question={entry.question[lang]}
      learnHref={`/${lang}/learn/`}
      meta={meta}
      text={text[shown]}
      words={meta.terms.map((id) => {
        const term = terms.find((t) => t.id === id)!;
        return { id, word: term.word[lang], meaning: term.meaning[lang] };
      })}
      ui={uiText[lang]}
    />
  );
}
