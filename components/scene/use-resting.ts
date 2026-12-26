import { useEffect, type RefObject } from "react";

/** Pauses a drawing's background movement while it is off screen. */
export function useResting(ref: RefObject<HTMLElement | null>, onChange?: (visible: boolean) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      el.classList.toggle("resting", !entry.isIntersecting);
      onChange?.(entry.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, onChange]);
}
