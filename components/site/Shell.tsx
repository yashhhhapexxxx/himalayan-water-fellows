import Link from "next/link";
import { SceneDefs } from "@/components/scene/SceneDefs";
import { PHOTO_CREDITS } from "@/content/photo-credits";
import type { Lang } from "@/content/types";
import { fill } from "@/content/ui-text";
import type { UiText } from "@/content/ui-text/en";
import { LanguageSwitch, LightSwitch, NavLinks, Preferences, SaveWarning } from "./controls";

export function Header({ lang, ui }: { lang: Lang; ui: UiText }) {
  return (
    <header className="on-dark sticky top-0 z-40">
      <a href="#main" className="absolute -top-24 left-4 z-50 rounded-lg bg-cloud px-4 py-3 font-semibold text-night focus:top-3">
        {ui.skip}
      </a>
      <div className="h-16">
        <nav aria-label={ui.menu} className="hang">
          <Link href={`/${lang}/`} className="hang-name"><span>{ui.site.split(" ")[0]}</span> {ui.site.split(" ").slice(1).join(" ")}</Link>
          <NavLinks lang={lang} ui={ui} />
          <LanguageSwitch lang={lang} ui={ui} />
          <LightSwitch ui={ui} />
        </nav>
      </div>
      <SaveWarning ui={ui} />
      <Preferences lang={lang} />
      <SceneDefs />
    </header>
  );
}

export function Footer({ lang, ui }: { lang: Lang; ui: UiText }) {
  return (
    <footer className="relative bg-fog text-ink">
      <div className="mx-auto grid max-w-(--hwf-frame) gap-10 px-(--hwf-gutter) py-14 lg:grid-cols-[1.1fr_1.5fr_auto] lg:gap-16">
        <div>
          <p className="text-xl font-bold">{ui.site}</p>
          <p className="mt-3 max-w-sm">{ui.footerPurpose}</p>
        </div>
        <div className="max-w-xl space-y-4 text-base">
          <p>{ui.footerLimit}</p>
          <p>{ui.footerPrivacy}</p>
          {ui.hindiDraft && <p className="font-semibold">{ui.hindiDraft}</p>}
        </div>
        <ul className="flex flex-wrap gap-x-6 font-semibold lg:flex-col">
          {([["learn/", ui.learn], ["my-work/", ui.myWork]] as const).map(([path, label]) => (
            <li key={path}>
              <Link href={`/${lang}/${path}`} className="flex min-h-11 items-center underline-offset-4 hover:underline">{label}</Link>
            </li>
          ))}
        </ul>
        <div data-credits className="text-base text-stone lg:col-span-3">
          <p className="max-w-[75ch]">{ui.photosNote}</p>
          <ul className="mt-2 flex flex-wrap gap-x-8">
            {PHOTO_CREDITS.map(({ title, author, page, licence, licenceUrl }) => (
              <li key={page} className="flex flex-wrap items-center gap-x-3">
                <a href={page} className="flex min-h-11 items-center underline underline-offset-4 hover:text-ink">{fill(ui.photoBy, { title, author })}</a>
                <a href={licenceUrl} rel="license" className="flex min-h-11 items-center underline underline-offset-4 hover:text-ink">{licence}</a>
              </li>
            ))}
          </ul>
          <p className="max-w-[75ch]">{ui.photoShare}</p>
        </div>
      </div>
    </footer>
  );
}
