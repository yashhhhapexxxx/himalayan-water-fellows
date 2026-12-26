import type { Term } from "../types";

const source = "HWF Consolidated Master Production Brief, Module 1, Basic terminology";
const review = { status: "pending" } as const;

export const terms: Term[] = [
  {
    id: "rainfall",
    word: { en: "Rainfall", hi: "वर्षा" },
    meaning: { en: "Water falling from clouds as rain.", hi: "बादलों से बारिश के रूप में गिरने वाला पानी।" },
    source,
    review,
  },
  {
    id: "runoff",
    word: { en: "Runoff", hi: "अपवाह" },
    meaning: { en: "Water flowing over the land surface.", hi: "ज़मीन की सतह पर बहने वाला पानी।" },
    source,
    review,
  },
  {
    id: "infiltration",
    word: { en: "Infiltration", hi: "अंतःस्यंदन (रिसाव)" },
    meaning: { en: "Water entering the soil.", hi: "पानी का मिट्टी के अंदर जाना।" },
    source,
    review,
  },
  {
    id: "evaporation",
    word: { en: "Evaporation", hi: "वाष्पीकरण" },
    meaning: { en: "Liquid water changing into vapour.", hi: "तरल पानी का भाप में बदलना।" },
    source,
    review,
  },
  {
    id: "transpiration",
    word: { en: "Transpiration", hi: "वाष्पोत्सर्जन" },
    meaning: { en: "Water vapour released by plants.", hi: "पौधों से निकलने वाली पानी की भाप।" },
    source,
    review,
  },
];
