import { STEP_IDS, type Lang, type StepId } from "@/content/types";

export type SceneChoice = "auto" | "3d" | "2d" | "still";

export type Saved = {
  version: 1;
  settings: {
    lang: Lang | null;
    /** null = not chosen, so the connection decides */
    light: boolean | null;
    captions: boolean;
    scene: SceneChoice;
  };
  /** module slug -> finished steps */
  progress: Record<string, StepId[]>;
};

export const STORAGE_KEY = "hwf";

export const EMPTY: Saved = {
  version: 1,
  settings: { lang: null, light: null, captions: true, scene: "auto" },
  progress: {},
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Reads whatever is on the device and keeps only the parts that are valid. */
export function parseSaved(raw: string | null): Saved {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    return EMPTY;
  }
  if (!isObject(data) || data.version !== 1) return EMPTY;

  const s = isObject(data.settings) ? data.settings : {};
  const progress: Saved["progress"] = {};
  if (isObject(data.progress)) {
    for (const [slug, steps] of Object.entries(data.progress)) {
      if (Array.isArray(steps)) progress[slug] = STEP_IDS.filter((id) => steps.includes(id));
    }
  }
  return {
    version: 1,
    settings: {
      lang: s.lang === "en" || s.lang === "hi" ? s.lang : null,
      light: typeof s.light === "boolean" ? s.light : null,
      captions: s.captions !== false,
      scene: s.scene === "3d" || s.scene === "2d" || s.scene === "still" ? s.scene : "auto",
    },
    progress,
  };
}

export function finishStep(saved: Saved, slug: string, step: StepId): Saved {
  const done = saved.progress[slug] ?? [];
  if (done.includes(step)) return saved;
  return {
    ...saved,
    progress: { ...saved.progress, [slug]: STEP_IDS.filter((id) => id === step || done.includes(id)) },
  };
}

// --- The one live copy, shared by every component on the page ---

let current: Saved | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function getSaved(): Saved {
  if (!current) {
    try {
      current = parseSaved(localStorage.getItem(STORAGE_KEY));
    } catch {
      current = EMPTY; // storage blocked by the browser
    }
  }
  return current;
}

/** True when the last save didn't reach the device. The learner must be told. */
export const saveFailed = () => failed;

export function update(change: (saved: Saved) => Saved) {
  const next = change(getSaved());
  if (next === current) return;
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    failed = false;
  } catch {
    failed = true;
  }
  notify();
}

export const updateSettings = (settings: Partial<Saved["settings"]>) =>
  update((s) => ({ ...s, settings: { ...s.settings, ...settings } }));

export function deleteEverything(): boolean {
  try {
    localStorage.removeItem(STORAGE_KEY);
    failed = false;
  } catch {
    failed = true;
    notify();
    return false;
  }
  current = EMPTY;
  notify();
  return true;
}

function onOtherTab(event: StorageEvent) {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  current = null;
  notify();
}

export function subscribe(fn: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onOtherTab);
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) window.removeEventListener("storage", onOtherTab);
  };
}
