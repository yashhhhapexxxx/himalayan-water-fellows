import { Descent } from "@/components/home/Descent";
import { StartButton } from "@/components/site/StartButton";
import { catalog } from "@/content/modules";
import type { Lang } from "@/content/types";
import { uiText } from "@/content/ui-text";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const lang = (await params).lang as Lang;
  const ui = uiText[lang];
  const first = catalog[0];

  return (
    <Descent>
      <div className="film-grain" />
      {/* eslint-disable-next-line @next/next/no-img-element -- decoration, made at the size it is shown */}
      <div className="film-veil film-veil-b"><div className="film-drift-b"><img src="/home/mist.avif" alt="" decoding="async" /></div></div>
      <div className="film-text">
        <h1 className="film-words">
          {ui.heroTitle.split(" ").map((word, i) => (
            <span key={i}>{i > 0 && " "}<span className="film-word">{word}</span></span>
          ))}
        </h1>
        <div className="film-side">
          <p>{ui.heroText}</p>
          <StartButton href={`/${lang}/learn/${first.slug}/`} slug={first.slug} start={ui.start} resume={ui.resume} />
        </div>
      </div>
      {/* Nearer than the words: a branch by the camera and a thin veil of mist */}
      {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
      <div className="film-branch"><div className="film-branch-turn"><img className="film-branch-sway" src="/home/branch.avif" alt="" decoding="async" /></div></div>
      {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
      <div className="film-veil film-veil-a"><div className="film-drift-a"><img src="/home/mist.avif" alt="" decoding="async" /></div></div>
    </Descent>
  );
}
