import { useSyncExternalStore } from "react";
import { STEP_IDS, type StepId } from "@/content/types";

/**
 * A tap while the page is still starting changes the address, and then the router writes the old address back.
 * The browser's own notice still carries the step the learner asked for, so it is kept here.
 */
let asked = { path: "", hash: "" };
const listeners = new Set<() => void>();
if (typeof window !== "undefined")
  addEventListener("hashchange", (event) => {
    const { pathname: path, hash } = new URL(event.newURL);
    asked = { path, hash };
    if (path === location.pathname && location.hash !== hash) history.replaceState(null, "", hash);
    listeners.forEach((fn) => fn());
  });

const read = (): StepId => {
  const hash = location.hash || (asked.path === location.pathname ? asked.hash : "");
  return STEP_IDS.find((id) => hash === `#${id}`) ?? "question";
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

/** The current step lives in the address (#explore), so a teacher can link straight to it. */
export const useStep = () => useSyncExternalStore(subscribe, read, () => "question" as const);
