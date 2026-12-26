import { defineTheme } from "@astryxdesign/core/theme";
import { DURATION, EASE } from "./motion";

const seconds = (s: number) => `${s * 1000}ms`;
const bezier = (points: readonly number[]) => `cubic-bezier(${points.join(", ")})`;

/**
 * The one home for colours, type, spacing, shape and motion. Tailwind and app/globals.css only point here.
 * After an edit: npx astryx theme build theme/hwf.ts
 * The photographs and the 3D use theme/grade.json; the "scene" colours below are read off the graded pictures.
 */
export const hwfTheme = defineTheme({
  name: "hwf",
  typography: {
    scale: { base: 18, ratio: 1.2 },
    body: { family: "var(--font-latin)", fallbacks: "var(--font-devanagari), system-ui, sans-serif" },
    heading: { family: "var(--font-latin)", fallbacks: "var(--font-devanagari), system-ui, sans-serif", weight: "bold" },
  },
  tokens: {
    "--color-background-body": "var(--hwf-fog)",
    "--color-background-surface": "var(--hwf-white)",
    "--color-text-primary": "var(--hwf-ink)",
    "--color-text-secondary": "var(--hwf-stone)",
    "--color-border": "var(--hwf-line)",
    "--color-accent": "var(--hwf-burans)",
    "--color-on-accent": "var(--hwf-white)",
  },
  localTokens: {
    // Scene: the valley on a bright morning after rain
    "--hwf-night": "#18221b", // near-black, for the menu and for text on light buttons only
    "--hwf-bark": "#43382a", // wet deodar trunk
    "--hwf-shade": "#22391f", // the slope in shadow: darkens a picture softly behind light words
    "--hwf-cloud": "#fffaec", // sunlit cloud: headline and main button on a picture
    "--hwf-haze": "#f9f5e9", // running text on the pictures
    "--hwf-lichen": "#cbd5c6", // quiet text on dark

    // Reading areas: bright, warm mist with dark text
    "--hwf-white": "#fff",
    "--hwf-mist": "#e4e9dd",
    "--hwf-fog": "#f5f4ea", // the page behind the pictures
    "--hwf-ink": "#17251b",
    "--hwf-stone": "#475549",
    "--hwf-line": "#bcc6b6",
    "--hwf-deodar": "#1f4f36",
    "--hwf-deodar-deep": "#163b28",
    "--hwf-slate": "#33413f",
    "--hwf-moss": "#7a9a3e",
    "--hwf-moss-deep": "#48662a",
    "--hwf-ochre": "#c98a2b",
    "--hwf-ochre-deep": "#7d5110",
    "--hwf-ochre-pale": "#f3dfb6",
    "--hwf-burans": "#c2334d",
    "--hwf-burans-deep": "#97233a",
    // Water only
    "--hwf-river": "#1e7fa8",
    "--hwf-river-deep": "#155f80",

    // The owner's headline face. Android and iPhones have no Impact, so they show Anton.
    "--hwf-font-headline": 'Impact, var(--font-headline, "Anton"), sans-serif',

    "--hwf-gutter": "clamp(1.125rem, 3.4vw, 4rem)",
    "--hwf-frame": "104rem",
    "--hwf-radius-hang": "1.375rem", // the lower corners of the hanging menu

    "--hwf-touch": seconds(DURATION.touch),
    "--hwf-part": seconds(DURATION.part),
    "--hwf-ease-water": bezier(EASE.water),
    "--hwf-ease-mist": bezier(EASE.mist),
  },
});

export const colorModes = ["light"];
