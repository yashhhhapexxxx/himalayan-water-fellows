"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, type ReactNode } from "react";
import { useQuality } from "@/lib/use-saved";
import "./landing.css";

gsap.registerPlugin(useGSAP);

/** Fetches a language's page when a learner reaches for it, so Home is ready behind the mist. Browsers without it lose nothing. */
const FETCH_AHEAD = JSON.stringify({ prefetch: [{ where: { selector_matches: "[data-to]" }, eagerness: "moderate" }] });

/** The front page. The words arrive in CSS, so they need no script; here the film starts, and a language choice leads into Home. */
export function Threshold({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const { quality, light } = useQuality();
  const moving = quality !== "still";

  // ---------- The film: only after the still and the words are here, and never for a learner saving data ----------
  useGSAP(
    () => {
      if (!moving || light) return;
      const film = root.current!.querySelector("video")!;
      const tall = matchMedia("(max-aspect-ratio: 4/5)");
      const play = () => { if (!document.hidden) film.play().catch(() => {}); }; // refused, as in battery saving: the still stays
      const start = () => { film.muted = true; film.src = `/landing/film-${tall.matches ? "tall" : "wide"}.mp4`; play(); };
      const hidden = () => { if (document.hidden) film.pause(); else play(); };
      const show = () => { film.dataset.on = ""; };
      let wait = 0;
      const soon = () => { wait = window.setTimeout(start, 200); }; // the learner's saved choices are known a moment after the first render
      if (document.readyState === "complete") soon(); else addEventListener("load", soon, { once: true });
      film.addEventListener("playing", show);
      tall.addEventListener("change", start);
      document.addEventListener("visibilitychange", hidden);
      return () => {
        clearTimeout(wait);
        removeEventListener("load", soon);
        film.removeEventListener("playing", show);
        tall.removeEventListener("change", start);
        document.removeEventListener("visibilitychange", hidden);
        delete film.dataset.on;
        film.removeAttribute("src");
        film.load();
      };
    },
    { scope: root, dependencies: [moving, light], revertOnUpdate: true },
  );

  // ---------- Into Home ----------
  useGSAP(
    () => {
      if (!moving) return;
      const el = root.current!;
      let to = "";
      const enter = gsap
        .timeline({ paused: true })
        .to(".land-film", { scale: 2.1, transformOrigin: "84% 52%", duration: 0.68, ease: "power1.in" }, 0)
        .to(".land-text, .land-menu", { autoAlpha: 0, duration: 0.26, ease: "power1.in" }, 0.04)
        .to(".land-shade", { opacity: 0, duration: 0.3 }, 0.04)
        .fromTo(".land-gold", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.36, ease: "sine.inOut" }, 0.12)
        .fromTo(".land-mist", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.34, ease: "sine.inOut" }, 0.34)
        .fromTo(".land-mist i", { scale: 0.9 }, { scale: 1.25, duration: 0.5, ease: "none" }, 0.2);

      const choose = (e: MouseEvent) => {
        const link = (e.target as Element).closest<HTMLAnchorElement>("[data-to]");
        if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (to) return;
        to = link.href;
        enter.play(0);
        setTimeout(() => location.assign(to), 700); // by the clock, so a slow device never keeps anyone waiting
      };
      // The back button can bring this page back exactly as it was left: inside the mist
      const back = (e: PageTransitionEvent) => {
        if (!e.persisted) return;
        to = "";
        enter.pause(0);
        const film = el.querySelector("video")!;
        if (film.src) film.play().catch(() => {});
      };
      el.addEventListener("click", choose);
      addEventListener("pageshow", back);
      return () => {
        el.removeEventListener("click", choose);
        removeEventListener("pageshow", back);
      };
    },
    { scope: root, dependencies: [moving], revertOnUpdate: true },
  );

  return (
    <main ref={root} className="land">
      {children}
      <script type="speculationrules" dangerouslySetInnerHTML={{ __html: FETCH_AHEAD }} />
    </main>
  );
}
