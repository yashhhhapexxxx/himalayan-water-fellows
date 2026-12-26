import localFont from "next/font/local";

// Anek Devanagari and its matching Latin, by Ek Type (SIL Open Font License, see fonts/OFL.txt).
// The font sits high in its line; these centre letters in buttons and labels.
// (next/font needs the values written out in each call.)
const latin = localFont({
  src: "./fonts/anek-latin.woff2",
  weight: "400 700",
  variable: "--font-latin",
  declarations: [{ prop: "ascent-override", value: "112%" }, { prop: "descent-override", value: "58%" }],
});
const devanagari = localFont({
  src: "./fonts/anek-devanagari.woff2",
  weight: "400 700",
  variable: "--font-devanagari",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "ascent-override", value: "112%" }, { prop: "descent-override", value: "58%" }],
});
// Only the letters of the language switch, so English pages don't load the full Hindi font.
const devanagariLabel = localFont({
  src: "./fonts/anek-devanagari-label.woff2",
  weight: "400 700",
  variable: "--font-devanagari",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "ascent-override", value: "112%" }, { prop: "descent-override", value: "58%" }],
});

// Headlines: Anton stands in for Impact on phones; Hindi has the heaviest condensed Anek.
const anton = localFont({ src: "./fonts/anton.woff2", weight: "400", variable: "--font-headline", adjustFontFallback: "Arial" });
const anekHeadline = localFont({ src: "./fonts/anek-devanagari-headline.woff2", weight: "400", variable: "--font-headline", preload: false, adjustFontFallback: false });

export const fontClass = (lang: "en" | "hi") =>
  `${latin.variable} ${lang === "hi" ? devanagari.variable : devanagariLabel.variable} ${lang === "hi" ? anekHeadline.variable : anton.variable}`;
