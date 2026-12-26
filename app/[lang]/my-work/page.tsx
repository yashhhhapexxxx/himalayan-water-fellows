import type { Metadata } from "next";
import { MyWork, NextStep } from "@/components/site/MyWork";
import { Valley, Words } from "@/components/valley/Valley";
import { catalog, modules } from "@/content/modules";
import type { Lang } from "@/content/types";
import { uiText } from "@/content/ui-text";

export async function generateMetadata({ params }: PageProps<"/[lang]/my-work">): Promise<Metadata> {
  const ui = uiText[(await params).lang as Lang];
  return { title: ui.myWork, description: ui.myWorkText };
}

export default async function MyWorkPage({ params }: PageProps<"/[lang]/my-work">) {
  const lang = (await params).lang as Lang;
  const ui = uiText[lang];
  const lessons = catalog
    .filter((m) => m.slug in modules)
    .map((m) => ({ slug: m.slug, title: m.title[lang], href: `/${lang}/learn/${m.slug}/`, minutes: ui.minutes[m.phase] }));
  return (
    <Valley scene="rain">
      <section className="valley-open valley-open-short">
        <div className="film-text">
          <div>
            <h1 className="film-words"><Words text={ui.myWorkTitle} /></h1>
            <p className="mt-3 text-xl">{ui.myWorkText}</p>
          </div>
          <div className="film-side"><NextStep ui={ui} lessons={lessons} path={`/${lang}/learn/`} /></div>
        </div>
      </section>
      <MyWork ui={ui} lessons={lessons} />
    </Valley>
  );
}
