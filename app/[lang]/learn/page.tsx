import type { Metadata } from "next";
import { LessonIndex } from "@/components/learn/LessonIndex";
import { StartButton } from "@/components/site/StartButton";
import { Valley, Words } from "@/components/valley/Valley";
import { catalog, modules } from "@/content/modules";
import type { Lang } from "@/content/types";
import { fill, uiText } from "@/content/ui-text";

export async function generateMetadata({ params }: PageProps<"/[lang]/learn">): Promise<Metadata> {
  const ui = uiText[(await params).lang as Lang];
  return { title: ui.learn, description: ui.learnText };
}

export default async function Learn({ params }: PageProps<"/[lang]/learn">) {
  const lang = (await params).lang as Lang;
  const ui = uiText[lang];
  const first = catalog[0];
  const href = (slug: string) => `/${lang}/learn/${slug}/`;

  return (
    <Valley scene="forest">
      <section className="valley-open">
        <div className="film-text">
          <h1 className="film-words"><Words text={first.question[lang]} /></h1>
          <div className="film-side">
            <p className="valley-now">{fill(ui.moduleNumber, { n: first.number })}: {first.title[lang]}</p>
            <p>{modules[first.slug].text[lang].intro} {ui.minutes[first.phase]}{lang === "en" ? "." : "।"}</p>
            <div className="valley-acts">
              <StartButton href={href(first.slug)} slug={first.slug} start={ui.start} resume={ui.resume} />
              <a href="#path" className="valley-link">{ui.backToPath}</a>
            </div>
          </div>
        </div>
      </section>

      <div id="path">
        <div className="valley-frame path-head">
          <h2 className="valley-title">{ui.learnTitle}</h2>
          <p>{ui.learnText}</p>
        </div>
        {([1, 2] as const).map((phase) => (
          <LessonIndex
            key={phase}
            phase={phase}
            ui={ui}
            lessons={catalog.filter((m) => m.phase === phase).map((m) => ({
              number: m.number, slug: m.slug, title: m.title[lang], question: m.question[lang], href: m.slug in modules ? href(m.slug) : undefined,
            }))}
          />
        ))}
      </div>
    </Valley>
  );
}
