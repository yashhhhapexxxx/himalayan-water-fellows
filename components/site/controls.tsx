"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/ui/icons";
import type { Lang } from "@/content/types";
import type { UiText } from "@/content/ui-text/en";
import { updateSettings } from "@/lib/storage";
import { useQuality, useSaveFailed } from "@/lib/use-saved";

type Props = { lang: Lang; ui: UiText };

/** Menu links after React Bits "PillNav": a light pill rises behind the word. In CSS, so it needs no clock of its own. */
export function NavLinks({ lang, ui }: Props) {
  const path = usePathname();
  const links = [
    { href: `/${lang}/learn/`, label: ui.learn },
    { href: `/${lang}/my-work/`, label: ui.myWork },
  ];
  return links.map(({ href, label }) => (
    <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined} className="hang-link">
      <span>{label}</span>
    </Link>
  ));
}

export function LanguageSwitch({ lang, ui }: Props) {
  const other: Lang = lang === "en" ? "hi" : "en";
  const path = usePathname().replace(/^\/(en|hi)/, `/${other}`);
  // A plain link: the page language changes, so the browser loads a fresh document.
  return (
    <a
      href={path}
      hrefLang={other}
      lang={other}
      aria-label={ui.switchLanguage}
      onClick={(e) => {
        updateSettings({ lang: other });
        e.currentTarget.hash = location.hash;
      }}
      className="hang-link"
    >
      <span>{ui.otherLanguage}</span>
    </a>
  );
}

/** Still pictures and no drifting: saves data, and stops the movement for anyone who finds it distracting. */
export function LightSwitch({ ui }: { ui: UiText }) {
  const { light } = useQuality();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={light}
      aria-label={ui.lightMode}
      title={`${ui.lightMode}: ${ui.lightHelp}`}
      onClick={() => updateSettings({ light: !light })}
      className="leaf-switch"
    >
      <span className="leaf-track"><span className="leaf-knob"><Icon name="leaf" size={13} /></span></span>
    </button>
  );
}

export function SaveWarning({ ui }: { ui: UiText }) {
  return (
    <div role="status">
      {useSaveFailed() && <p className="bg-ochre-pale px-4 py-2 text-center text-base font-medium sm:px-6">{ui.saveFailed}</p>}
    </div>
  );
}

/** Remembers the language and keeps the page's motion and light settings in step with the learner's choices. */
export function Preferences({ lang }: { lang: Lang }) {
  const { quality, light } = useQuality();
  useEffect(() => updateSettings({ lang }), [lang]);
  useEffect(() => {
    document.documentElement.dataset.motion = quality === "still" ? "still" : "moving";
    document.documentElement.toggleAttribute("data-light", light);
  }, [quality, light]);
  return null;
}
