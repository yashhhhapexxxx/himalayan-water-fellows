"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Plane } from "@/components/home/Descent";
import { firstFrame, type Film } from "@/components/home/film";
import type { Pictures, Shape } from "@/components/home/ValleyCanvas";
import { useQuality } from "@/lib/use-saved";
import { DURATION } from "@/theme/motion";
import "@/components/home/film.css";
import "./valley.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const ValleyCanvas = lazy(() => import("@/components/home/ValleyCanvas"));
const TALL = "(max-aspect-ratio: 4/5)";

/** A single photograph from farther down the valley, made by research/valley-photos.py */
function Photo({ name, first = false }: { name: "terraces" | "rain"; first?: boolean }) {
  return (
    <picture>
      <source media={TALL} type="image/avif" srcSet={`/valley/${name}-tall.avif`} />
      <source media={TALL} srcSet={`/valley/${name}-tall.jpg`} />
      <source type="image/avif" srcSet={`/valley/${name}-wide.avif`} />
      <img src={`/valley/${name}-wide.jpg`} alt="" className={`valley-photo valley-photo-${name}`} decoding="async" fetchPriority={first ? "high" : "low"} />
    </picture>
  );
}

/** Home's last scene, the forest, starts where that film ends: the ridge and the cloud are already above us. */
const forestFrame = (): Film => ({
  ...firstFrame(), line: -2, lift: 1.5, rain: 0.45, part: 0,
  forest: { x: 0.5, y: 0.45, zoom: 1.05 }, forestNear: { x: 0.5, y: 0.45, zoom: 1.05 },
});

/**
 * The world behind Learn and My work: one fixed picture stage, with the page passing over it.
 * "forest" is Home's living forest (3D, or its 2D version) that gives way to the terraced fields at #phase-2.
 * "rain" is one quiet photograph. One GSAP clock runs the scroll, the canvas, the words and the light.
 */
export function Valley({ scene, children }: { scene: "forest" | "rain"; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const film = useRef<Film>(null);
  const { quality, light } = useQuality();
  const moving = quality !== "still";
  const [pictures, setPictures] = useState<{ shape: Shape; set: Pictures } | null>(null);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const deep = scene === "forest" && quality === "3d" && !failed;

  // The canvas takes over once its pictures are here; until then the same photographs are underneath
  useEffect(() => {
    if (!deep) return;
    const query = matchMedia(TALL);
    let stop = new AbortController();
    const load = async () => {
      stop.abort();
      const { signal } = (stop = new AbortController());
      const shape: Shape = query.matches ? "tall" : "wide";
      try {
        const { loadPictures } = await import("@/components/home/ValleyCanvas");
        const set = await loadPictures(shape, Boolean(stage.current?.querySelector("img")?.currentSrc.endsWith("avif")), signal);
        if (!signal.aborted) setPictures({ shape, set });
      } catch (error) {
        if (!signal.aborted) { console.warn("Showing the 2D scene:", error); setFailed(true); }
      }
    };
    const go = () => void load();
    if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true });
    query.addEventListener("change", go);
    return () => { stop.abort(); removeEventListener("load", go); query.removeEventListener("change", go); };
  }, [deep]);

  useEffect(() => () => {
    for (const texture of Object.values(pictures?.set ?? {})) { (texture.image as ImageBitmap).close(); texture.dispose(); }
  }, [pictures]);

  useGSAP(
    () => {
      const html = document.documentElement, el = root.current!, view = stage.current!;
      const open = () => html.removeAttribute("data-opening");
      // Words dissolve before they reach the menu, and a pinned heading before the end of its list pushes it up: never half hidden.
      // Links only turn clear, never invisible to the keyboard; coming back to one scrolls it into the light again.
      const leave = (words: Element, scrollTrigger: ScrollTrigger.Vars, vars: gsap.TweenVars = { opacity: 0 }) =>
        gsap.to(words, { ...vars, ease: "none", scrollTrigger: { trigger: words, start: "top 104px", end: "top 70px", scrub: true, invalidateOnRefresh: true, ...scrollTrigger } });
      const passing = ".film-words > span, .film-text p, .film-text .pill, .valley-link, .path-head > *, .lesson, .work .valley-title, .work-lesson, .work-steps, .work p, .set";
      gsap.utils.toArray<HTMLElement>(passing, el).filter((words) => !words.closest(".phase-side") && !words.parentElement!.closest(".set, .work-steps, .lesson")).forEach((words) => leave(words, {}));
      gsap.utils.toArray<HTMLElement>(".phase-side", el).forEach((side) => {
        if (getComputedStyle(side).position === "sticky") leave(side, { trigger: side.nextElementSibling, start: () => `bottom ${7 * 16 + side.offsetHeight + 40}px`, end: "+=40" }, { autoAlpha: 0 });
        else for (const words of side.children) leave(words, {});
      });
      if (!moving) return open();
      const now: Film = (film.current = forestFrame());

      const lenis = new Lenis({ autoRaf: false, lerp: 0.11, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      const run = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(run);
      gsap.ticker.lagSmoothing(0);

      // Scroll: bright mist rises with the page of words, and the camera sinks to the forest floor
      const opened = el.querySelector(".valley-open")!;
      gsap
        .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: opened, start: "top top", end: "bottom 15%", scrub: true } })
        .fromTo(view, { "--shade": 0 }, { "--shade": 1, duration: 0.17 }, 0) // before the words climb onto the dark leaves
        .to(now.forest, { x: 0.3, y: 0.72, zoom: 1.32, ease: "sine.inOut" }, 0)
        .to(now.forestNear, { x: 0.22, y: 0.8, zoom: 1.6, ease: "sine.inOut" }, 0);
      const lower = el.querySelector("#phase-2");
      if (lower) {
        gsap
          .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: lower, start: "top 80%", end: "top 10%", scrub: true } })
          .fromTo(view, { "--lower": 0 }, { "--lower": 1 }, 0)
          .fromTo(".valley-photo-terraces", { scale: 1.22, yPercent: 5 }, { scale: 1.04, yPercent: 0 }, 0)
          .to(now, { lift: 2.3 }, 0);
      }
      const rain = el.querySelector(".valley-photo-rain");
      if (rain) gsap.to(rain, { scale: 1.12, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: true } });

      // Opening: Home's, shorter. The mist parts and the words come up behind it
      const ease = "water";
      gsap
        .timeline({ defaults: { ease, duration: DURATION.arrive } })
        .fromTo(".film-veil", { xPercent: 0, opacity: 0.9 }, { xPercent: -30, opacity: 0.35, duration: DURATION.mist, ease: "mist" }, 0)
        .fromTo(".film-word", { yPercent: 42, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.06 }, 0.1)
        .fromTo(".film-side", { y: 28 }, { y: 0 }, 0.25)
        .to(now.sun, { power: 1, duration: DURATION.mist }, 0.3);
      open();

      const place = () => {
        const words = gsap.utils.toArray<HTMLElement>(".film-word", el);
        const at = words.map((word) => word.getBoundingClientRect().left);
        words.forEach((word, i) => word.style.setProperty("--at", `${Math.round(at[i])}px`));
      };
      place();
      ScrollTrigger.addEventListener("refresh", place);

      if (!light) {
        gsap.to(now.sun, { x: 0.6, duration: 16, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".film-drift-a", { xPercent: 9, yPercent: -7, duration: 21, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".film-drift-b", { xPercent: -14, yPercent: 8, duration: 27, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".film-grain", { keyframes: [{ x: -40, y: 25 }, { x: 20, y: -45 }, { x: 45, y: 40 }, { x: -25, y: -20 }], duration: 0.44, ease: "steps(1)", repeat: -1 });
      }

      // Each lesson turns the camera a little: down the list is down the slope
      const toX = gsap.quickTo(now.lean, "x", { duration: 1.6, ease: "power3.out" });
      const toY = gsap.quickTo(now.lean, "y", { duration: 1.6, ease: "power3.out" });
      const look = (e: Event) => {
        const row = (e.target as Element).closest<HTMLElement>("[data-lesson]");
        if (row) { const n = Number(row.dataset.lesson); toX(n % 2 ? 0.5 : -0.5); toY(((n - 1) % 13) / 12 - 0.5); }
      };
      if (!light) for (const type of ["pointerover", "focusin"]) el.addEventListener(type, look, { passive: true });

      let frame = 0, seen = true;
      const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
      watch.observe(el);
      const draw = () => {
        // The canvas rests when it can't be seen: page scrolled past, or the fields cover the forest
        now.resting = !seen || Number(view.style.getPropertyValue("--lower")) > 0.995;
        if (!seen || frame++ % 3) return;
        el.style.setProperty("--sun", (now.sun.x * now.sun.power).toFixed(3));
      };
      gsap.ticker.add(draw);

      return () => {
        gsap.ticker.remove(run);
        gsap.ticker.remove(draw);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
        ScrollTrigger.removeEventListener("refresh", place);
        watch.disconnect();
        for (const type of ["pointerover", "focusin"]) el.removeEventListener(type, look);
        el.style.removeProperty("--sun");
        film.current = null;
      };
    },
    { scope: root, dependencies: [moving, light], revertOnUpdate: true },
  );

  // Saved progress and an opened question make the page longer: measure again, or words fade in the wrong place
  useEffect(() => {
    const measure = gsap.delayedCall(0.2, () => ScrollTrigger.refresh(true)).pause();
    const watch = new ResizeObserver(() => measure.restart(true));
    watch.observe(root.current!);
    return () => { watch.disconnect(); measure.kill(); };
  }, []);

  // 2D: the same photographs in the same places, also shown until 3D has drawn its first frame
  useGSAP(
    () => {
      if (scene !== "forest" || !moving || (deep && drawn)) return;
      const view = stage.current!, planes = gsap.utils.toArray<HTMLImageElement>("[data-plane]", view);
      const draw = () => {
        const now = film.current;
        if (!now || now.resting) return;
        const w = view.clientWidth, h = view.clientHeight;
        for (const img of planes) {
          const { x, y, zoom } = img.dataset.plane === "forest-tree" ? now.forestNear : now.forest;
          img.style.left = img.style.top = "0";
          img.style.transform = `translate3d(${x * (w - img.offsetWidth * zoom)}px, ${y * (h - img.offsetHeight * zoom)}px, 0) scale(${zoom})`;
        }
      };
      draw();
      gsap.ticker.add(draw);
      return () => gsap.ticker.remove(draw);
    },
    { scope: root, dependencies: [scene, moving, deep, drawn], revertOnUpdate: true },
  );

  const onFirstFrame = useCallback(() => setDrawn(true), []);
  const give2D = useCallback(() => { setFailed(true); setDrawn(false); }, []);

  return (
    <div ref={root} className="valley" data-scene={scene}>
      <div ref={stage} className="valley-stage" data-drawn={deep && drawn ? "" : undefined} aria-hidden="true">
        {scene === "forest" ? (
          <>
            <div className="film-flat">
              <Plane name="forest-back" className="plane-forest" first />
              <Plane name="forest-tree" className="plane-forest" first />
            </div>
            {deep && pictures && (
              <div className="film-deep">
                <Suspense fallback={null}>
                  <ValleyCanvas key={pictures.shape} film={film} pictures={pictures.set} shape={pictures.shape} onFirstFrame={onFirstFrame} onTooSlow={give2D} />
                </Suspense>
              </div>
            )}
            <div className="valley-lower"><Photo name="terraces" /></div>
          </>
        ) : (
          <Photo name="rain" first />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- decoration, made at the size it is shown */}
        <div className="film-veil film-veil-b"><div className="film-drift-b"><img src="/home/mist.avif" alt="" decoding="async" /></div></div>
        {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
        <div className="film-veil film-veil-a"><div className="film-drift-a"><img src="/home/mist.avif" alt="" decoding="async" /></div></div>
        <div className="valley-shade" />
        <div className="film-grain" />
      </div>
      <div className="valley-page">{children}</div>
    </div>
  );
}

/** A headline whose words are lit by the passing light, as on Home. */
export function Words({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}<span className="film-word">{word}</span></span>
  ));
}
