"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { Icon } from "@/components/ui/icons";
import type { ModuleText, TagMeta } from "@/content/types";
import type { UiText } from "@/content/ui-text/en";
import { overlap, placeTags, type Box, type PlacedTag } from "@/lib/place-tags";
import type { TagSpot } from "./scene-props";

type Props = {
  ref: Ref<(spots: TagSpot[]) => void>;
  tags: TagMeta[];
  words: ModuleText["tags"];
  ui: UiText;
  /** Terms the learner has seen happen */
  known: string[];
  still: boolean;
  /** No tags on steps where the picture is only a background */
  off: boolean;
  open: string | null;
  onOpen: (id: string | null) => void;
};

/**
 * The scene says where things are, many times a second; this moves the tags by hand and leaves React alone.
 * Every tag is always in the page, and hidden ones can't be reached by keyboard.
 */
export function TagLayer({ ref, tags, words, ui, known, still, off, open, onOpen }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const last = useRef<TagSpot[]>([]);
  const area = useRef<{ box: Box; avoid: Box[]; narrow: boolean; calls: number; width: number; height: number; buttons: Map<string, HTMLElement>; sizes: Map<string, { w: number; h: number }> } | null>(null);
  const rest = useRef(0);
  const placed = useRef(new Map<string, PlacedTag>());
  /** What the card shows; it keeps its words while it fades away */
  const [shown, setShown] = useState<string | null>(null);
  if (open && open !== shown) setShown(open);

  const measure = () => {
    const el = root.current!, page = el.parentElement!;
    const frame = el.getBoundingClientRect();
    let top = 80, bottom = frame.height;
    const avoid: Box[] = [];
    for (const part of page.querySelectorAll("[data-keep-clear]")) {
      const box = part.getBoundingClientRect();
      // A panel beside open picture is only something to stay off; a full row ends the space for tags
      if (box.width < frame.width * 0.8) { avoid.push({ x: box.left - frame.left, y: box.top - frame.top, w: box.width, h: box.height }); continue; }
      if (box.top - frame.top < frame.height / 3) top = Math.max(top, box.bottom - frame.top);
      else bottom = Math.min(bottom, box.top - frame.top);
    }
    const edge = 14, buttons = new Map([...el.querySelectorAll<HTMLElement>("[data-tag]")].map((b) => [b.dataset.tag!, b]));
    const sizes = new Map([...buttons].map(([id, b]) => [id, { w: b.offsetWidth, h: b.offsetHeight }]));
    return { box: { x: edge, y: top + 6, w: frame.width - edge * 2, h: Math.max(60, bottom - top - 16) }, avoid, narrow: frame.width < 720, calls: 0, width: el.clientWidth, height: el.clientHeight, buttons, sizes };
  };

  const place = (spots: TagSpot[], settle = false) => {
    last.current = spots;
    const el = root.current;
    if (!el) return;
    // A paused scene stops reporting while a tag is still gliding, so it finishes its way here
    clearTimeout(rest.current);
    if (settle) area.current = null;
    else rest.current = window.setTimeout(() => place(last.current, true), 200);
    // Everything read from the page is read together, about once a second and never in between
    if (!area.current || area.current.calls++ > 60) area.current = measure();
    const { box, avoid, narrow, width, height, buttons, sizes } = area.current;

    // The open tag comes first and stays while its card is being read
    const wanted = off ? [] : spots
      .filter((s) => buttons.has(s.id) && (s.id === open || (s.visible && s.x > 0 && s.x < 1 && s.y > 0 && s.y * height < box.y + box.h + 24 && !avoid.some((a) => overlap(a, { x: s.x * width, y: s.y * height, w: 1, h: 1 })))))
      .sort((a, b) => Number(b.id === open) - Number(a.id === open))
      .slice(0, narrow ? 2 : 3)
      .map((s) => ({ id: s.id, x: s.x * width, y: s.y * height, ...sizes.get(s.id)!, spot: placed.current.get(s.id)?.spot }));

    let result: PlacedTag[];
    if (open && wanted[0]?.id === open && card.current) {
      const [first] = placeTags(wanted.slice(0, 1), box, avoid);
      const size = { w: card.current.offsetWidth, h: card.current.offsetHeight };
      const below = first.y + first.h + 8;
      const at: Box = narrow
        ? { x: box.x, y: box.y + box.h - size.h, ...size }
        : { x: Math.min(first.x, box.x + box.w - size.w), y: below + size.h <= box.y + box.h ? below : Math.max(box.y, first.y - 8 - size.h), ...size };
      card.current.style.translate = `${at.x}px ${at.y}px`;
      card.current.style.transformOrigin = `${first.x + first.w / 2 - at.x}px ${first.y + first.h / 2 - at.y}px`;  // it grows out of its tag
      const main = narrow ? placeTags(wanted.slice(0, 1), box, [...avoid, at]) : [first];
      result = [...main, ...placeTags(wanted.slice(1), box, [...avoid, at, ...main])];
    } else result = placeTags(wanted, box, avoid);

    const now = new Map(result.map((p) => [p.id, p]));
    for (const [id, button] of buttons) {
      const to = now.get(id);
      const line = button.nextElementSibling as HTMLElement;
      button.toggleAttribute("data-on", Boolean(to));
      line.toggleAttribute("data-on", Boolean(to));
      if (!to) { placed.current.delete(id); continue; }
      const from = placed.current.get(id);
      const ease = from && !still && !settle ? 0.16 : 1;
      if (from) { to.x = from.x + (to.x - from.x) * ease; to.y = from.y + (to.y - from.y) * ease; }
      placed.current.set(id, to);
      button.style.translate = `${to.x.toFixed(1)}px ${to.y.toFixed(1)}px`;
      // The thin line runs from the point to the nearest part of the tag's edge
      const point = wanted.find((t) => t.id === id)!;
      button.style.transformOrigin = `${(point.x - to.x).toFixed(0)}px ${(point.y - to.y).toFixed(0)}px`;  // it grows from the thing it names
      const endX = Math.max(to.x + 18, Math.min(to.x + to.w - 18, point.x));
      const endY = Math.max(to.y, Math.min(to.y + to.h, point.y));
      const dx = endX - point.x, dy = endY - point.y;
      line.style.transform = `translate(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px) rotate(${Math.atan2(dy, dx)}rad)`;
      line.style.setProperty("--long", `${Math.hypot(dx, dy).toFixed(1)}px`);
    }
  };
  useImperativeHandle(ref, () => (spots: TagSpot[]) => place(spots));

  // A scene that is resting reports nothing, so opening a card or changing step places the tags again
  useLayoutEffect(() => {
    area.current = null;
    place(last.current);
  });

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onOpen(null);
    const away = (e: PointerEvent) => !(e.target as Element).closest(".tag, .tag-card") && onOpen(null);
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); };
  }, [open, onOpen]);

  const meta = tags.find((t) => t.id === shown);
  const text = shown ? words[shown] : null;
  return (
    <div ref={root} className="tags" role="group" aria-label={ui.tagsLabel}>
      {tags.map(({ id, evidence }) => (
        <span key={id} className="contents">
          <button
            type="button"
            data-tag={id}
            data-evidence={evidence}
            className="tag"
            aria-expanded={open === id}
            aria-controls="tag-card"
            onClick={() => onOpen(open === id ? null : id)}
          >
            {evidence && <Icon name={evidence} size={17} />}
            {words[id].label}
          </button>
          <i className="tag-line" data-evidence={evidence} />
        </span>
      ))}
      <div ref={card} id="tag-card" className="tag-card" data-open={open && !off ? "" : undefined} aria-live="polite">
        {text && (
          <>
            <button type="button" className="pl-icon tag-close" aria-label={ui.close} onClick={() => onOpen(null)}><Icon name="reset" size={18} /></button>
            <p className="tag-name">{text.label}</p>
            <p>{text.line}</p>
            {text.naming && meta?.term && known.includes(meta.term) && <p className="tag-naming">{text.naming}</p>}
            {meta?.evidence && <p className="tag-sure"><span className={`ev-${meta.evidence}`} /> <Icon name={meta.evidence} size={17} /> {ui.evidence[meta.evidence]}</p>}
          </>
        )}
      </div>
    </div>
  );
}
