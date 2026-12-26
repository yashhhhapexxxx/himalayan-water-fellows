"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { DURATION } from "@/theme/motion";

type Props<T extends string> = { label: string; name: string; items: { value: T; label: string }[]; value: T; still: boolean; onChange: (value: T) => void };

/**
 * One choice of a few. After React Bits "RubberSegment": the light stretches to the new choice, then lets go of the old one.
 * Radio inputs carry the choice, so keys and screen readers work as usual; GSAP moves it instead of its own spring clock.
 */
export function RubberSegment<T extends string>({ label, name, items, value, still, onChange }: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const edge = useRef<{ t: number; r: number; b: number; l: number }>(null);

  useGSAP(
    () => {
      const top = root.current!.querySelector<HTMLElement>(".segment-top")!;
      const cell = top.children[items.findIndex((item) => item.value === value)] as HTMLElement;
      const goal = () => ({ t: cell.offsetTop, l: cell.offsetLeft, r: top.clientWidth - cell.offsetLeft - cell.offsetWidth, b: top.clientHeight - cell.offsetTop - cell.offsetHeight });
      const paint = () => { const { t, r, b, l } = edge.current!; top.style.clipPath = `inset(${t}px ${r}px ${b}px ${l}px round 1.375rem)`; };
      const from = edge.current, to = goal();
      if (!from || still) { edge.current = to; paint(); }
      else {
        const both = { t: Math.min(from.t, to.t), r: Math.min(from.r, to.r), b: Math.min(from.b, to.b), l: Math.min(from.l, to.l) };
        gsap.timeline({ onUpdate: paint }).to(from, { ...both, duration: DURATION.touch, ease: "power3.out" }).to(from, { ...to, duration: DURATION.part, ease: "back.out(1.4)" }, "-=0.08");
      }
      const watch = new ResizeObserver(() => { if (!gsap.isTweening(edge.current)) { Object.assign(edge.current!, goal()); paint(); } });
      watch.observe(top);
      return () => watch.disconnect();
    },
    { scope: root, dependencies: [value, still] },
  );

  return (
    <div ref={root} role="radiogroup" aria-label={label} className="segment">
      {items.map((item) => (
        <label key={item.value}>
          <input type="radio" name={name} className="sr-only" checked={item.value === value} onChange={() => onChange(item.value)} />
          {item.label}
        </label>
      ))}
      <div className="segment-top" style={{ clipPath: "inset(50%)" }} aria-hidden="true">
        {items.map((item) => <span key={item.value}>{item.label}</span>)}
      </div>
    </div>
  );
}
