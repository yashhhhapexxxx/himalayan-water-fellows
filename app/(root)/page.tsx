import { Threshold } from "@/components/landing/Threshold";
import { Icon } from "@/components/ui/icons";
import { LANGS } from "@/content/types";
import { uiText } from "@/content/ui-text";

// Each language is named in its own words: the other language's menu already holds that name
const names = { en: uiText.hi.otherLanguage, hi: uiText.en.otherLanguage };

/** The front page, after 21st.dev's "Prisma Hero". */
export default function Landing() {
  const { site, menu } = uiText.en;
  return (
    <Threshold>
      <div className="land-frame">
        <div className="land-film" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 4/5)" type="image/avif" srcSet="/landing/still-tall.avif" />
            <source media="(max-aspect-ratio: 4/5)" srcSet="/landing/still-tall.jpg" />
            <source type="image/avif" srcSet="/landing/still-wide.avif" />
            <img src="/landing/still-wide.jpg" alt="" fetchPriority="high" />
          </picture>
          <video muted loop playsInline preload="none" tabIndex={-1} />
        </div>
        <div className="land-grain" />
        <div className="land-shade" />

        <nav aria-label={menu} className="land-menu">
          <span className="land-name">{site}</span>
          {LANGS.map((lang) => <a key={lang} href={`/${lang}/`} lang={lang} hrefLang={lang} data-to={lang}>{names[lang]}</a>)}
        </nav>

        <div className="land-text">
          <h1><span className="sr-only">{site}</span><span aria-hidden="true" className="land-word">Himalaya</span></h1>
          <div className="land-side">
            <div className="land-lines">
              {LANGS.map((lang) => <p key={lang} lang={lang}>{uiText[lang].frontAsk} <span>{uiText[lang].frontInvite}</span></p>)}
            </div>
            <ul>
              {LANGS.map((lang) => (
                <li key={lang} data-lang={lang}>
                  <a href={`/${lang}/`} lang={lang} hrefLang={lang} data-to={lang} className="land-pill">
                    <span>{names[lang]}</span>
                    <Icon name="check" size={16} className="land-saved" />
                    <span className="land-go"><Icon name="arrow" size={18} /></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {/* The way into Home: the film's golden cloud, then Home's white mist */}
      <div className="land-gold" aria-hidden="true" />
      <div className="land-mist" aria-hidden="true"><i /><i /></div>
    </Threshold>
  );
}
