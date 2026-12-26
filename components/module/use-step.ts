import { useSyncExternalStore } from "react";
import { STEP_IDS, type StepId } from "@/content/types";

/**
 * A tap while the page is still starting changes the address, and then the router writes the old address back.
 * The browser's own notice still carries the step the learner asked for, so it is kept here.
 */
let asked = { path: "", hash: "" };
/** The step of the last press, until its notice comes. On a slow phone the notice of an older press can come after it, and must not take the learner back. */
let pressed = "";
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  addEventListener("click", (event) => {
    const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
    if (link && !(event.metaKey || event.ctrlKey || event.shiftKey)) pressed = link.hash === location.hash ? "" : link.hash;
  }, true);
  addEventListener("hashchange", (event) => {
    const { pathname: path, hash } = new URL(event.newURL);
    if (pressed && hash !== pressed) return;
    pressed = "";
    asked = { path, hash };
    if (path === location.pathname && location.hash !== hash) history.replaceState(null, "", hash);
    listeners.forEach((fn) => fn());
  });
}

let shown: StepId = "question";

const read = (): StepId => {
  const hash = location.hash || (asked.path === location.pathname ? asked.hash : "");
  // Any other address, such as the "Skip to main content" link's, keeps the step
  return (shown = STEP_IDS.find((id) => hash === `#${id}`) ?? (hash ? shown : "question"));
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

/** The current step lives in the address (#explore), so a teacher can link straight to it. */
export const useStep = () => useSyncExternalStore(subscribe, read, () => "question" as const);
