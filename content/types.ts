export const LANGS = ["en", "hi"] as const;
export type Lang = (typeof LANGS)[number];
export type Bilingual = Record<Lang, string>;

export const STEP_IDS = ["question", "story", "explore", "words", "check", "takeaway"] as const;
export type StepId = (typeof STEP_IDS)[number];

export type Review =
  | { status: "pending" }
  | { status: "approved"; by: string; date: string };

/** One line of the learning path. Every module has one, built or not. */
export type CatalogEntry = {
  number: number;
  slug: string;
  phase: 1 | 2;
  title: Bilingual;
  question: Bilingual;
};

export type Beat = {
  id: string;
  /** Seconds from the start of the story */
  start: number;
  duration: number;
  /** The ground is cut open here, so the screen says "Not to scale or real time" */
  underground?: true;
  /** Part of this picture is worked out from clues, or not known, so the evidence key is shown with it */
  clues?: true;
};

export type Evidence = "observed" | "inferred" | "unknown";
/** A small label the scene pins to what it names. Its words are in ModuleText.tags. */
export type TagMeta = { id: string; /** Glossary id, named once the learner has seen it happen */ term?: string; evidence?: Exclude<Evidence, "observed"> };

export type Control = { id: string; options: string[]; initial: string };

export type ModuleMeta = {
  number: number;
  level: string;
  engines: string[];
  /** Glossary ids, in teaching order */
  terms: string[];
  controls: Control[];
  story: Beat[];
  tags: TagMeta[];
  /** Glossary id -> the moment in the story that shows it, `at` seconds into the beat */
  moments: Record<string, { beat: string; at: number }>;
  /** Surface -> the routes a learner can follow there */
  follow: Record<string, string[]>;
  /** What the learner must be told about the pictures */
  illustrative: boolean;
  hindi: "pending" | "draft" | "approved";
  reviews: { science: Review; field: Review; accessibility: Review };
};

export type CheckQuestion = {
  id: string;
  prompt: string;
  hint: string;
  /** How many right answers the learner needs */
  need: number;
  options: { text: string; correct: boolean; feedback: string }[];
};

export type ModuleText = {
  intro: string;
  /** Beat id -> caption */
  captions: Record<string, string>;
  /** What the scene shows, for people who can't see it */
  sceneDescription: string;
  /** Beat id -> what that part of the story shows */
  pictures: Record<string, string>;
  /** What the pictures exaggerate */
  exaggerated: string;
  /** The first guess, before the story: an invitation, never marked */
  guess: { prompt: string; options: string[]; reply: string };
  /** Tag id -> 1 to 4 words, one sentence, and the sentence that gives the proper term */
  tags: Record<string, { label: string; line: string; naming?: string }>;
  explore: {
    /** Always on screen */
    notes: string[];
    controls: Record<string, { label: string; options: Record<string, string> }>;
    /** Surface -> rain -> what happens */
    results: Record<string, Record<string, string>>;
    followLabel: string;
    /** Route id, or "surface.route" where that surface needs its own words */
    follow: Record<string, { label: string; line: string }>;
  };
  check: CheckQuestion[];
  keyIdea: string;
  observe: string;
  /** How to observe safely */
  safety: string;
  limit: string;
};

export type LearningModule = { meta: ModuleMeta; text: Record<Lang, ModuleText> };

export type Term = {
  id: string;
  word: Bilingual;
  meaning: Bilingual;
  source: string;
  review: Review;
};
