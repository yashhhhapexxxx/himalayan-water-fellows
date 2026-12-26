import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@/app/globals.css";
import { STORAGE_KEY } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Himalayan Water Fellows",
  description: "Choose your language. अपनी भाषा चुनिए।",
};
export const viewport: Viewport = { themeColor: "#000000" };

// This page has its own face, Almarai (Boutros, SIL Open Font License, see almarai-OFL.txt): the Latin letters only.
const almarai = localFont({ src: "./almarai.woff2", weight: "400", variable: "--font-landing", adjustFontFallback: "Arial" });
// Only the letters this page shows in Hindi (frontAsk, frontInvite, हिन्दी), one weight. Subset app/fonts/anek-devanagari.woff2 again if they change.
const hindi = localFont({ src: "./anek-devanagari-landing.woff2", weight: "400", variable: "--font-landing-hindi", adjustFontFallback: false });

// Before the first paint: a returning learner's language comes first, and a learner who chose stills sees no movement.
const beforePaint = `(function(){var h=document.documentElement,s={};try{s=(JSON.parse(localStorage.getItem("${STORAGE_KEY}"))||{}).settings||{}}catch(e){}
if(s.lang==="en"||s.lang==="hi")h.dataset.saved=s.lang;
h.dataset.motion=s.scene==="still"||(s.scene!=="2d"&&s.scene!=="3d"&&matchMedia("(prefers-reduced-motion: reduce)").matches)?"still":"moving"})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-astryx-theme="hwf" data-theme="light" className={`${almarai.variable} ${hindi.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
