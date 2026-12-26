"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DURATION } from "@/theme/motion";
import { useQuality } from "@/lib/use-saved";
import { descent, firstFrame, type Film } from "./film";
import type { Pictures, Shape } from "./ValleyCanvas";
import "./film.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const ValleyCanvas = lazy(() => import("./ValleyCanvas"));
const TALL = "(max-aspect-ratio: 4/5)";

/** One photograph layer. The wide or tall crop is picked before anything is downloaded. */
export function Plane({ name, className = "", first = false }: { name: string; className?: string; first?: boolean }) {
  const jpg = name.endsWith("back") ? "jpg" : "webp";
  return (
    <picture>
      <source media={TALL} type="image/avif" srcSet={`/home/${name}-tall.avif`} />
      <source media={TALL} srcSet={`/home/${name}-tall.${jpg}`} />
      <source type="image/avif" srcSet={`/home/${name}-wide.avif`} />
      <img src={`/home/${name}-wide.${jpg}`} alt="" data-plane={name} className={`plane ${className}`} decoding="async" fetchPriority={first ? "high" : "auto"} loading={first ? "eager" : "lazy"} />
    </picture>
  );
}

/** If WebGL fails halfway, the 2D version is already underneath. */
class Quietly extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch = () => this.props.onError();
  render = () => (this.state.failed ? null : this.props.children);
}

/** The 2D version: the same photographs, moved by the same film. */
function drawPlanes(planes: HTMLImageElement[], stage: HTMLElement, film: Film) {
  const w = stage.clientWidth, h = stage.clientHeight;
  const places = { "ridge-back": film.ridge, "ridge-tree": film.ridgeNear, "forest-back": film.forest, "forest-tree": film.forestNear };
  for (const img of planes) {
    const { x, y, zoom } = places[img.dataset.plane as keyof typeof places];
    img.style.left = img.style.top = "0";
    img.style.transform = `translate3d(${x * (w - img.offsetWidth * zoom)}px, ${y * (h - img.offsetHeight * zoom)}px, 0) scale(${zoom})`;
  }
}

/**
 * The Home film: from the ridge down through the cloud into the forest.
 * One GSAP clock runs everything here: Lenis, the 3D canvas, the opening, the scroll and the passing light.
 */
export function Descent({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const film = useRef<Film>(null);
  const { quality, light } = useQuality();
  const moving = quality !== "still";
  const [ready, setReady] = useState(false);
  const [pictures, setPictures] = useState<{ shape: Shape; set: Pictures } | null>(null);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const deep = quality === "3d" && !failed;

  // Everything after the first picture waits until that picture and the words are on screen.
  useEffect(() => {
    if (document.readyState === "complete") return void setTimeout(setReady, 0, true);
    const go = () => setReady(true);
    addEventListener("load", go, { once: true });
    return () => removeEventListener("load", go);
  }, []);

  useEffect(() => {
    if (!deep || !ready) return;
    const query = matchMedia(TALL);
    let stop = new AbortController();
    const load = async () => {
      stop.abort();
      stop = new AbortController();
      const { signal } = stop;
      const shape: Shape = query.matches ? "tall" : "wide";
      const avif = Boolean(stage.current?.querySelector("img")?.currentSrc.endsWith("avif"));
      try {
        const { loadPictures } = await import("./ValleyCanvas");
        const set = await loadPictures(shape, avif, signal);
        if (!signal.aborted) setPictures({ shape, set });
      } catch (error) {
        if (!signal.aborted) { console.warn("Showing the 2D scene:", error); setFailed(true); }
      }
    };
    void load();
    query.addEventListener("change", load);
    return () => { stop.abort(); query.removeEventListener("change", load); };
  }, [deep, ready]);

  useEffect(() => () => {
    for (const texture of Object.values(pictures?.set ?? {})) { (texture.image as ImageBitmap).close(); texture.dispose(); }
  }, [pictures]);

  // The film: opening, scroll and ambient light
  useGSAP(
    () => {
      const html = document.documentElement, el = root.current!, view = stage.current!;
      const open = () => html.removeAttribute("data-opening");
      if (!moving) return open();
      const now: Film = (film.current = firstFrame());

      const lenis = new Lenis({ autoRaf: false, lerp: 0.11 });
      lenis.on("scroll", ScrollTrigger.update);
      const run = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(run);
      gsap.ticker.lagSmoothing(0);

      const wind = descent(now);
      // Words, branch and veils travel on the same timeline as the pictures
      wind
        .to(".film-words", { yPercent: -16, duration: 0.2, ease: "power1.in" }, 0)
        .to(".film-words", { "--gone": 1, duration: 0.14, ease: "none" }, 0.03)
        .set(".film-words", { autoAlpha: 0 }, 0.17)
        .to(".film-side", { yPercent: -60, duration: 0.2, ease: "power1.in" }, 0)
        .to(".film-side", { "--gone": 1, duration: 0.09, ease: "none" }, 0.03)
        .set(".film-side", { autoAlpha: 0 }, 0.12)
        .to(".film-branch", { y: () => -0.95 * view.clientHeight, x: () => 0.4 * view.clientWidth, scale: 1.5, duration: 0.24, ease: "power1.in" }, 0)
        .set(".film-branch", { autoAlpha: 0 }, 0.24)
        .to(".film-veil-a", { y: () => -1.6 * view.clientHeight, duration: 0.34, ease: "power1.in" }, 0)
        .to(".film-veil-b", { y: () => -1.7 * view.clientHeight, duration: 0.3, ease: "power1.in" }, 0);
      const scroll = ScrollTrigger.create({ animation: wind, trigger: el, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true });

      // Opening: the mist lying over the headline parts to both sides, and the words come up behind it
      const opening = gsap
        .timeline({ defaults: { ease: "water", duration: DURATION.arrive }, delay: 0.15 })
        .to(now, { part: 0, duration: DURATION.mist, ease: "mist" }, 0)
        .fromTo(".film-veil-a", { xPercent: 4, opacity: 0.95 }, { xPercent: -46, opacity: 0.2, duration: DURATION.mist, ease: "mist" }, 0)
        .fromTo(".film-veil-b", { xPercent: -8, opacity: 0.95 }, { xPercent: 40, opacity: 0.1, duration: DURATION.mist, ease: "mist" }, 0)
        .fromTo(".film-word", { yPercent: 42, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.09 }, 0.35)
        .fromTo(".film-branch-sway", { yPercent: 26 }, { yPercent: 0, duration: DURATION.mist }, 0.1)
        .to(now.sun, { power: 1, duration: DURATION.mist }, 0.9);
      open();
      // Where each word stands, so one light can cross them all
      const place = () => {
        const words = gsap.utils.toArray<HTMLElement>(".film-word");
        const at = words.map((word) => word.getBoundingClientRect().left);
        words.forEach((word, i) => word.style.setProperty("--at", `${Math.round(at[i])}px`));
      };
      place();
      ScrollTrigger.addEventListener("refresh", place);
      if (scroll.progress > 0.02) opening.progress(1);

      if (!light) {
        gsap.to(now.sun, { x: 0.95, duration: 16, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".film-branch-sway", { rotation: 1.1, x: 6, duration: 4.6, ease: "sine.inOut", yoyo: true, repeat: -1, delay: DURATION.mist });
        gsap.to(".film-drift-a", { xPercent: 9, yPercent: -7, duration: 21, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".film-drift-b", { xPercent: -11, yPercent: 6, duration: 27, ease: "sine.inOut", yoyo: true, repeat: -1 });
        gsap.to(".film-grain", { keyframes: [{ x: -40, y: 25 }, { x: 20, y: -45 }, { x: 45, y: 40 }, { x: -25, y: -20 }], duration: 0.44, ease: "steps(1)", repeat: -1 });
      }

      // The same passing light that crosses the trees crosses the headline and the button
      let frame = 0;
      const shine = () => {
        if (now.resting || frame++ % 3) return;
        el.style.setProperty("--sun", (now.sun.x * now.sun.power).toFixed(3));
      };
      gsap.ticker.add(shine);

      const watch = new IntersectionObserver(([entry]) => { now.resting = !entry.isIntersecting; });
      watch.observe(el);

      const steer = matchMedia("(hover: hover) and (pointer: fine)").matches && !light;
      const toX = gsap.quickTo(now.lean, "x", { duration: 1.6, ease: "power3.out" });
      const toY = gsap.quickTo(now.lean, "y", { duration: 1.6, ease: "power3.out" });
      const lean = (e: PointerEvent) => { toX(e.clientX / innerWidth - 0.5); toY(e.clientY / innerHeight - 0.5); };
      if (steer) view.addEventListener("pointermove", lean, { passive: true });

      return () => {
        gsap.ticker.remove(run);
        gsap.ticker.remove(shine);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
        ScrollTrigger.removeEventListener("refresh", place);
        watch.disconnect();
        view.removeEventListener("pointermove", lean);
        el.style.removeProperty("--sun");
        film.current = null;
      };
    },
    { scope: root, dependencies: [moving, light], revertOnUpdate: true },
  );

  // The 2D version, also shown until 3D has drawn its first frame
  useGSAP(
    () => {
      if (!moving || (deep && drawn)) return;
      const view = stage.current!;
      const draw = () => {
        const now = film.current;
        if (!now || now.resting) return;
        drawPlanes(gsap.utils.toArray<HTMLImageElement>("[data-plane]", view), view, now);
        view.style.setProperty("--line", now.line.toFixed(3));
      };
      draw();
      gsap.ticker.add(draw);
      return () => gsap.ticker.remove(draw);
    },
    { scope: root, dependencies: [moving, deep, drawn, ready], revertOnUpdate: true },
  );

  const onFirstFrame = useCallback(() => setDrawn(true), []);
  const give2D = useCallback(() => { setFailed(true); setDrawn(false); }, []);

  return (
    <section ref={root} className="film on-dark">
      <div ref={stage} className="film-stage" data-drawn={deep && drawn ? "" : undefined}>
        <div className="film-flat">
          <Plane name="ridge-back" first />
          <Plane name="ridge-tree" first />
          {ready && moving && !deep && (
            <div className="film-forest">
              <Plane name="forest-back" className="plane-forest" />
              <Plane name="forest-tree" className="plane-forest" />
            </div>
          )}
          <div className="film-cloud" />
        </div>
        {deep && pictures && (
          <div className="film-deep">
            <Quietly onError={give2D}>
              <Suspense fallback={null}>
                <ValleyCanvas key={pictures.shape} film={film} pictures={pictures.set} shape={pictures.shape} onFirstFrame={onFirstFrame} onTooSlow={give2D} />
              </Suspense>
            </Quietly>
          </div>
        )}
        {children}
      </div>
      <figure className="film-after" aria-hidden="true">
        <Plane name="forest-back" className="plane-forest" />
        <Plane name="forest-tree" className="plane-forest" />
      </figure>
    </section>
  );
}
