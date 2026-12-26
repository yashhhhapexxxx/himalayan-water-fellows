import type { Metadata } from "next";
import { fontClass } from "@/app/fonts";
import "@/app/globals.css";
import { Footer, Header } from "@/components/site/Shell";
import { LANGS, type Lang } from "@/content/types";
import { uiText } from "@/content/ui-text";
import { STORAGE_KEY } from "@/lib/storage";

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const ui = uiText[(await params).lang as Lang];
  return { title: { default: ui.site, template: `%s | ${ui.site}` }, description: ui.siteDescription };
}

// Runs before the first paint, so a learner who chose stills never sees a flash of movement.
// data-opening hides the Home headline until its mist parts; it is always gone after four seconds, even if a script fails.
const beforePaint = `(function(){var h=document.documentElement,s={};try{s=(JSON.parse(localStorage.getItem("${STORAGE_KEY}"))||{}).settings||{}}catch(e){}
var still=s.scene==="still"||(s.scene!=="2d"&&s.scene!=="3d"&&matchMedia("(prefers-reduced-motion: reduce)").matches);
h.dataset.motion=still?"still":"moving";if(s.light)h.setAttribute("data-light","");
if(!still){h.setAttribute("data-opening","");setTimeout(function(){h.removeAttribute("data-opening")},4000)}})()`;

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const lang = (await params).lang as Lang;
  const ui = uiText[lang];
  return (
    <html lang={lang} data-astryx-theme="hwf" data-theme="light" className={fontClass(lang)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <Header lang={lang} ui={ui} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <Footer lang={lang} ui={ui} />
      </body>
    </html>
  );
}
