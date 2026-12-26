"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { BEATS } from "@/engines/surface-water/water";
import type { SceneProps } from "../scene-props";
import { readyBeats } from "../scenes";
import type { Screen } from "./film-3d";
import { open2d } from "./film-2d";
import { loadArt } from "./pictures";
import { First } from "./First";
import { explore, moment, soon, USES, type Choice, type Shot } from "./story";

const JOINING_STILL = 5.65;
/** "Back to the air" names a road, a roof and a plant, so as stills it shows one after another, four seconds each, and stays on the plant. */
const airStill = (seconds: number) => BEATS.air + (seconds < 4 ? 3.4 : seconds < 8 ? 6.6 : 13);
/** Pictures of beats that aren't ready are never asked for. */
const offered = (shot: Shot) => shot === "sky" || Object.entries(USES).some(([beat, shots]) => shots.includes(shot) && readyBeats.includes(beat));

/**
 * Module 1's film: one raindrop from cloud to ground and on. The player owns the clock; one tween on it carries the
 * film's time, and every picture follows from that time alone.
 */
export default function RaindropScene(props: SceneProps) {
  const { timeline } = props;
  const [flat, setFlat] = useState(false);  // 3D failed or stayed too slow here: carry on with the flat drawing
  const quality = props.quality === "3d" && flat ? "2d" : props.quality;
  const holder = useRef<HTMLDivElement>(null);
  const now = useRef(props);
  useEffect(() => { now.current = props; });

  useEffect(() => {
    const box = holder.current!, stop = new AbortController(), still = quality === "still";
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .6s";
    box.append(canvas);
    const checks: { film: typeof timeline; clock?: number } = Object.assign(canvas, { film: timeline });  // lets the picture checks (scripts/raindrop/snap.mjs) go to an exact moment
    const reel = { t: 0 }, tell = gsap.fromTo(reel, { t: 0 }, { t: BEATS.end, duration: BEATS.end, ease: "none", immediateRender: false });
    timeline.add(tell, 0);

    let screen: Screen | null = null, dirty = true, clock = 0, detail = 1, gone = false, frames = 0, spent = 0, drawn = -1, lean = { x: 0, y: 0 }, mist = 0, inAir = 0, held: number | null = null;
    const pointer = { x: 0, y: 0 }, wanted = new Set<Shot>(), have = new Set<Shot>(), { width: w0, height: h0 } = box.getBoundingClientRect();
    let width = w0, height = h0;  // measured when they change, never while drawing
    const small = quality === "2d" || Math.max(w0, h0) * Math.min(devicePixelRatio, 1.5) < 1300 || w0 < h0;

    // Explore keeps its own time: what was chosen, for how long, and what was there before it
    let picked: { choice: Choice; run: number; s: number } | null = null, was: { choice: Choice; s: number } | null = null;
    const exploring = (seconds: number, view: { aspect: number; clock: number }) => {
      const { controls, follow, run } = now.current, choice = { surface: controls.surface, rain: controls.rain, follow: follow ?? null } as Choice, old = picked;
      if (!old || old.run !== run || (["surface", "rain", "follow"] as const).some((k) => old.choice[k] !== choice[k])) { was = old && { choice: old.choice, s: old.s }; picked = { choice, run, s: 0 }; }
      picked!.s = still ? 7.5 : picked!.s + seconds;
      return explore(picked!.choice, picked!.s, still ? null : was, view);
    };

    const want = (shot: Shot | null) => {
      if (!shot || wanted.has(shot) || !screen || !offered(shot)) return;
      wanted.add(shot);
      loadArt(shot, small, stop.signal).then((art) => { if (!gone && screen) { screen.learn(shot, art); have.add(shot); dirty = true; } })
        .catch(() => { if (!gone) setTimeout(() => { wanted.delete(shot); dirty = true; }, 5000); });
    };
    const size = () => {
      ({ width, height } = box.getBoundingClientRect());
      if (width && height && screen) { screen.resize(width, height, detail); dirty = true; }
    };

    const draw = (_: number, delta: number) => {
      const p = now.current;
      if (!screen || (!p.active && !dirty && drawn === timeline.time() && !inAir)) return;
      const seconds = Math.min(0.1, delta / 1000), story = p.step === "story";
      // Alive when nobody touches it, but a paused story holds its breath and a still never moves
      const moves = !still && p.active && (!story || !timeline.paused());
      if (moves) clock += seconds;
      // Behind the first question: the bright sky, drifting. Behind the later steps: the end of the story.
      const airy = still && story && timeline.time() >= BEATS.air && timeline.time() < BEATS.full;
      inAir = airy ? inAir + seconds : 0;
      const t = airy ? airStill(inAir) : story ? timeline.time() : p.step === "question" ? 0.4 : BEATS.end - 0.05;
      const free = p.step === "explore", view = { aspect: width / Math.max(1, height), clock: still ? 6 : checks.clock ?? clock, ready: (shot: Shot) => have.has(shot), still };
      if (!moves && !dirty && drawn === t && !free) return;
      // As a still, the cloud shows droplets joining: its last moment is only our drop in mist
      const frame = free ? exploring(moves ? seconds : 0, view) : moment(still && t < BEATS.land ? JOINING_STILL : Math.min(t, BEATS.end - 0.01), view);
      if (!free) picked = was = null;
      drawn = t; dirty = false;
      // First what is on screen, then what comes next, one after another
      const next: Shot[] = still ? [] : story ? soon(t) : free ? ["forest", "field", "road", "roof"] : [];
      for (const shot of [...frame.needs, ...next]) { want(shot); if (!have.has(shot)) break; }
      if (!frame.needs.every((shot) => have.has(shot))) {
        // Its picture is still on the way: the story's clock waits in plain mist
        if (story && !timeline.paused()) timeline.time(held ??= t, true);
        mist = still ? 0 : 1;
      } else { held = null; mist = Math.max(0, mist - seconds * 1.4); frame.veil = Math.max(frame.veil, mist); if (mist > 0.3) frame.tags = []; if (mist) dirty = true; }
      const k = 1 - Math.exp(-seconds * 2.4);
      lean = { x: lean.x + (pointer.x * 0.02 + Math.sin(clock * 0.23) * 0.006 - lean.x) * k, y: lean.y + (pointer.y * 0.012 + Math.sin(clock * 0.31 + 1) * 0.004 - lean.y) * k };
      screen.draw(frame, still ? { x: 0, y: 0 } : lean);
      p.onTags?.(story || free ? frame.tags : []);
      if (have.has("sky") || !frame.needs.includes("sky")) canvas.style.opacity = "1";  // until then the still stays

      // Draw fewer pixels before ever letting the film stutter
      if (!moves) return;
      spent += Math.min(delta, 250);  // one long wait (a hidden tab) counts for little
      if (++frames < 45 && spent < 4000) return;
      const average = spent / frames; frames = spent = 0;
      if (average > 23 && detail > 0.5) { detail = Math.max(0.5, detail * (average > 60 ? 0.5 : 0.8)); size(); }
      else if (average > 45 && quality === "3d") setFlat(true);
    };

    const lost = (event: Event) => { event.preventDefault(); screen = null; setFlat(true); };
    (async () => {
      if (quality === "3d") {
        const { open3d } = await import("./film-3d");
        if (gone) return;
        detail = Math.min(devicePixelRatio, w0 < h0 ? 1.5 : 1.35);
        screen = open3d(canvas, w0 < h0);
        canvas.addEventListener("webglcontextlost", lost);
      } else { detail = Math.min(devicePixelRatio, still ? 1.5 : 1); screen = open2d(canvas); }
      size();
      gsap.ticker.add(draw);
    })().catch(() => { if (!gone && quality === "3d") setFlat(true); });

    const watch = new ResizeObserver(size);
    watch.observe(box);
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; } };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      gone = true; stop.abort(); watch.disconnect(); removeEventListener("pointermove", move); gsap.ticker.remove(draw);
      timeline.remove(tell); tell.kill();
      canvas.removeEventListener("webglcontextlost", lost); screen?.dispose(); canvas.remove();
    };
  }, [quality, timeline]);

  return <div ref={holder} className="absolute inset-0 overflow-hidden"><First /></div>;
}
