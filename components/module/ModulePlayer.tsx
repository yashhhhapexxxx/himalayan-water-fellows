"use client";

import { Dialog } from "@astryxdesign/core/Dialog";
import { Slider } from "@astryxdesign/core/Slider";
import { Switch } from "@astryxdesign/core/Switch";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { EVIDENCE, EvidenceLegend } from "@/components/evidence/Evidence";
import { useResting } from "@/components/scene/use-resting";
import { Icon } from "@/components/ui/icons";
import { PillLink } from "@/components/ui/PillLink";
import { RubberSegment } from "@/components/ui/RubberSegment";
import { STEP_IDS, type Beat, type Lang, type ModuleMeta, type ModuleText, type StepId, type Term } from "@/content/types";
import { fill } from "@/content/ui-text";
import type { UiText } from "@/content/ui-text/en";
import { finishStep, update, updateSettings } from "@/lib/storage";
import { useQuality, useSaved } from "@/lib/use-saved";
import { DURATION, EASE } from "@/theme/motion";
import { CheckStep } from "./CheckStep";
import type { TagSpot } from "./scene-props";
import { readyBeats, scenes } from "./scenes";
import { TagLayer } from "./TagLayer";
import { useStep } from "./use-step";
import { speak, useVoice } from "./voice";
import "@astryxdesign/core/astryx.css";
import "@/components/home/film.css";
import "@/components/valley/valley.css";
import "./player.css";

gsap.registerPlugin(useGSAP, CustomEase);
for (const [name, [a, b, c, d]] of Object.entries(EASE)) CustomEase.create(name, `M0,0 C${a},${b} ${c},${d} 1,1`);

type Props = {
  slug: string;
  lang: Lang;
  title: string;
  question: string;
  learnHref: string;
  meta: ModuleMeta;
  text: ModuleText;
  words: (Pick<Term, "id"> & { word: string; meaning: string })[];
  ui: UiText;
};

/** Seconds before its end when a part of the story begins to change into the next one. A picture that is held stops before that. */
const CHANGE = 0.6;
const SPEEDS = [1, 1.25, 0.75];
const startValues = (meta: ModuleMeta) => Object.fromEntries(meta.controls.map((c) => [c.id, c.initial]));

function storyClock(story: Beat[]) {
  const clock = gsap.timeline({ paused: true });
  for (const beat of story) clock.addLabel(beat.id, beat.start);
  const last = story[story.length - 1];
  // An empty tween holds the clock open for the whole story, whatever the scene adds.
  clock.to({}, { duration: last.start + last.duration }, 0);
  return clock;
}

/** Balanced lines leave the box as wide as it may be; this makes it only as wide as its longest line. */
const fitted = (el: HTMLElement | null) => {
  if (!el) return;
  const words = document.createRange();
  words.selectNodeContents(el);
  const fit = () => { el.style.width = ""; el.style.width = `${Math.ceil(Math.max(...[...words.getClientRects()].map((line) => line.width))) + 1}px`; };
  fit();
  document.fonts.ready.then(fit);
  addEventListener("resize", fit);
  return () => removeEventListener("resize", fit);
};

/** The words of this part. The last ones fade away under the new ones, so neither appears out of nothing. */
function Caption({ words }: { words: string }) {
  const [now, setNow] = useState({ words, before: "" });
  if (now.words !== words) setNow({ words, before: now.words });
  return (
    <div className="pl-said">
      {now.before && <p key={now.before} aria-hidden="true" className="pl-caption pl-gone">{now.before}</p>}
      <p key={words} ref={fitted} className="pl-caption">{words}</p>
    </div>
  );
}

export function ModulePlayer({ slug, lang, title, question, learnHref, meta, text, words, ui }: Props) {
  const step = useStep();
  const { quality, light } = useQuality();
  const { settings, progress } = useSaved();
  const hasVoice = useVoice(lang);
  const done = progress[slug] ?? [];
  const still = quality === "still";
  const Scene = scenes[slug];
  const { story } = meta;
  const total = story[story.length - 1].start + story[story.length - 1].duration;

  const [timeline] = useState(() => storyClock(story));
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [beat, setBeat] = useState(0);
  const [second, setSecond] = useState(0);
  /** Goes up with every jump, so the voice starts its sentence again */
  const [take, setTake] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const [speed, setSpeed] = useState(1);
  /** null: not chosen. Then the voice comes with the moving story, and stills stay silent until asked. */
  const [sound, setSound] = useState<boolean | null>(null);
  const [known, setKnown] = useState<string[]>([]);
  const [openTag, setOpenTag] = useState<string | null>(null);
  const [controls, setControls] = useState(() => startValues(meta));
  const [follow, setFollow] = useState<string | null>(null);
  const [run, setRun] = useState(0);
  const [word, setWord] = useState<string | null>(null);
  const [guesses, setGuesses] = useState<number[]>([]);
  const [about, setAbout] = useState(false);
  const [visible, setVisible] = useState(true);
  /** Words plays one moment of the story again: the second it ends at, or null when none is playing */
  const [until, setUntil] = useState<number | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  /** The time line alone knows how far the story is, so the rest of the page isn't styled again on every frame */
  const scrub = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const placeTags = useRef<(spots: TagSpot[]) => void>(null);
  /** The clock's own notes, read many times a second: the part it is in, and whether a sentence is still being read */
  const clock = useRef({ beat: 0, speaking: false, waiting: false, spoken: "" });
  const startNow = useRef(false);

  const finish = useCallback((id: StepId) => update((s) => finishStep(s, slug, id)), [slug]);
  const onTags = useCallback((spots: TagSpot[]) => placeTags.current?.(spots), []);
  useResting(stage, setVisible);

  const partAt = (time: number) => Math.max(0, story.findLastIndex((b) => time >= b.start - 0.001));
  const learn = (time: number) => {
    const { id: now, start } = story[partAt(time)];
    const seen = meta.terms.filter((id) => meta.moments[id].beat === now && time >= start + meta.moments[id].at);
    if (seen.some((id) => !known.includes(id))) setKnown([...new Set([...known, ...seen])]);
  };
  const theEnd = () => {
    timeline.pause();
    setPlaying(false);
    setEnded(true);
    finish("story");
  };

  const free = visible && !still && !openTag && !about;
  const running = playing && step === "story" && free && !scrubbing;
  const moving = running || (until !== null && free);

  const report = useEffectEvent(() => {
    const now = clock.current;
    const time = Math.min(timeline.time(), total);
    scrub.current?.style.setProperty("--played", (time / total).toFixed(4));
    const part = partAt(time);
    // A sentence longer than its part: the picture waits for the voice.
    const hold = story[now.beat].start + story[now.beat].duration - CHANGE;
    if (running && now.speaking && time >= hold) {
      now.waiting = true;
      timeline.pause();
      timeline.time(hold, true);
      return;
    }
    now.beat = part;
    setBeat(part);
    setSecond(Math.floor(time));
    learn(time);
    if (until !== null && time >= until) setUntil(null);
    if (running && time >= total - 0.01) theEnd();
  });

  useEffect(() => {
    timeline.eventCallback("onUpdate", () => report());
    return () => { timeline.eventCallback("onUpdate", null).pause(); };
  }, [timeline]);

  useEffect(() => {
    const play = () => timeline.paused(document.hidden || !moving || clock.current.waiting);
    play();
    document.addEventListener("visibilitychange", play);
    return () => document.removeEventListener("visibilitychange", play);
  }, [moving, timeline]);
  useEffect(() => { timeline.timeScale(speed); }, [speed, timeline]);

  /** The picture changes behind a breath of mist, so a jump is never a hard cut. With the keyboard it changes at once. */
  const breathe = useCallback(() => {
    if (!still && root.current && !document.activeElement?.matches(":focus-visible")) gsap.fromTo(root.current.querySelector(".pl-breath"), { opacity: 0.9 }, { opacity: 0, duration: DURATION.arrive, ease: "water", overwrite: true });
  }, [still]);

  const jump = (time: number) => {
    Object.assign(clock.current, { beat: partAt(time), speaking: false, waiting: false, spoken: "" });
    setTake((n) => n + 1);
    setEnded(false);
    setOpenTag(null);
    setUntil(null);
    timeline.time(time);
  };
  /** Plays one part again behind Words, then holds its finished picture. */
  const showMoment = (id: string, from = 0) => {
    const { start, duration } = story.find((b) => b.id === id)!;
    const end = start + duration - CHANGE;
    breathe();
    jump(still ? end : start + from);
    if (!still) setUntil(end);
  };
  /** Go to one part of the story. As a still, show its finished picture. */
  const goToPart = (index: number) => {
    const i = Math.max(0, Math.min(story.length - 1, index));
    breathe();
    jump(still ? story[i].start + story[i].duration - 0.05 : story[i].start);
    if (still && i === story.length - 1) finish("story");
  };
  const playFrom = (index?: number) => {
    if (index !== undefined) goToPart(index);
    setPlaying(true);
  };

  // The voice
  const listening = step === "story" && hasVoice && (still ? sound === true : sound !== false && running);
  const sentence = text.captions[story[beat].id];
  const startSentence = useEffectEvent(() => {
    const now = clock.current;
    const key = `${beat}/${take}`;
    if (now.spoken === key) return;
    now.speaking = true;
    const stop = speak(sentence, lang, speed, () => {
      now.speaking = false;
      now.spoken = key;
      if (!now.waiting) return;
      now.waiting = false;
      if (now.beat === story.length - 1) theEnd();
      else timeline.paused(!running);
    });
    return () => { stop(); now.speaking = now.waiting = false; };
  });
  useEffect(() => (listening ? startSentence() : undefined), [listening, beat, take]);

  // Arriving at a step
  const arrive = useEffectEvent((first: boolean) => {
    scrollTo({ top: 0, behavior: "instant" });
    if (!first) { heading.current?.focus({ preventScroll: true }); breathe(); }
    if (step === "story") {
      if (!first) finish("question"); // the press may have come before this page could note it
      goToPart(0);
      if (startNow.current) setPlaying(true);
    } else if (step !== "question" && step !== "explore") jump(total - 0.05);
    startNow.current = false;
  });
  const arrivedOnce = useRef(false);
  const [arrivedAt, setArrivedAt] = useState<StepId | null>(null);
  if (arrivedAt !== step) {
    setArrivedAt(step);
    setPlaying(false);
    setOpenTag(null);
    setWord(null);
  }
  useEffect(() => { arrive(!arrivedOnce.current); arrivedOnce.current = true; }, [step]);

  // Words rise out of the mist, as on Home, and one light passes over the headline
  useGSAP(
    () => {
      document.documentElement.removeAttribute("data-opening");
      if (still) return;
      const lines = gsap.utils.toArray<HTMLElement>(".film-word", root.current);
      const left = lines.map((el) => el.getBoundingClientRect().left);
      lines.forEach((el, i) => el.style.setProperty("--at", `${Math.round(left[i])}px`));
      if (lines.length) gsap.from(lines, { yPercent: 42, opacity: 0, duration: DURATION.arrive, ease: "water", stagger: 0.05 });
      const parts = gsap.utils.toArray<HTMLElement>(".pl-rise", root.current);
      if (parts.length) gsap.from(parts, { y: 26, opacity: 0, duration: DURATION.arrive * 0.7, ease: "water", stagger: 0.1, clearProps: "all" });
      if (light) return;
      gsap.fromTo(root.current, { "--sun": 0.08 }, { "--sun": 0.75, duration: 18, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.fromTo(".pl-drift-a", { xPercent: -8 }, { xPercent: 9, yPercent: -7, duration: 21, ease: "sine.inOut", yoyo: true, repeat: -1 });
      gsap.fromTo(".pl-drift-b", { xPercent: 8 }, { xPercent: -12, yPercent: 6, duration: 27, ease: "sine.inOut", yoyo: true, repeat: -1 });
    },
    { scope: root, dependencies: [step, still, light], revertOnUpdate: true },
  );

  const choose = (id: string, value: string) => {
    setControls({ ...controls, [id]: value });
    if (id === "surface") setFollow(null);
  };
  const showWord = (id: string) => {
    const { beat: at, at: seconds } = meta.moments[id];
    setWord(id);
    showMoment(at, Math.max(0, seconds - 3));
  };

  const index = STEP_IDS.indexOf(step);
  const next = STEP_IDS[index + 1];
  const part = story[beat];
  const route = follow && (text.explore.follow[`${controls.surface}.${follow}`] ?? text.explore.follow[follow]);
  const opened = words.find((w) => w.id === word);
  // Question and Explore have their own pictures; the other steps show moments of the story
  const inStory = step !== "question" && step !== "explore";
  /** Until a scene has its own finished picture, plain mist stands there, never a picture of something else */
  const ready = readyBeats.includes(inStory ? part.id : step);
  const underground = step === "explore" || (inStory && part.underground);
  /** Part of this picture is worked out, not seen */
  const clues = step === "explore" ? story.some((b) => b.id === follow && b.clues) : step === "story" && part.clues;
  const onWay = (label: string) => (
    <Way href={next ? `#${next}` : learnHref} onGo={() => finish(step)}>{label}</Way>
  );
  const nextWay = next && onWay(fill(ui.next, { step: ui.steps[next] }));
  const aboutButton = (
    <button type="button" className="pl-icon" aria-label={ui.about} title={ui.about} onClick={() => setAbout(true)}><Sign name="info" /></button>
  );
  /** One small line; the full key is in About */
  const key = clues && (
    <ul className="pl-sure" aria-label={ui.evidence.title}>
      {EVIDENCE.map(({ id, icon }) => <li key={id}><span className={`ev-${id}`} /><Icon name={icon} size={16} />{ui.evidence[id]}</li>)}
    </ul>
  );

  return (
    <div ref={root} className="player" data-step={step}>
      <div ref={stage} className="pl-stage">
        <div className="pl-mist" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- decoration, made at the size it is shown */}
          {["a", "b"].map((side) => <img key={side} src="/home/mist.avif" alt="" decoding="async" className={`pl-drift-${side}`} />)}
        </div>
        {Scene && <div role="img" aria-hidden={!ready} aria-label={inStory ? text.pictures[part.id] : text.sceneDescription} className="pl-scene">
          <Scene step={inStory ? "story" : step} timeline={timeline} quality={quality} controls={controls} run={run} follow={follow} onTags={onTags} active={visible && ready} />
        </div>}
        {!ready && <p className="pl-plain">{ui.previewScene}</p>}
        <div className="pl-breath" aria-hidden="true" />
      </div>

      <div className="pl-front">
        <h1 className="sr-only">{fill(ui.moduleNumber, { n: meta.number })}: {title}</h1>

        <div className="pl-top" data-keep-clear>
        <nav aria-label={ui.stepsLabel} className="pl-steps">
          <ol>
            {STEP_IDS.map((id) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={id === step ? "step" : undefined} data-done={done.includes(id) || undefined}>
                  <span>{ui.steps[id]}</span>
                  {done.includes(id) && <><Icon name="check" size={16} /><span className="sr-only">({ui.finished})</span></>}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <p className="pl-status" data-keep-clear>
          <span>{ui.illustrativeExample}</span>
          {underground && <span>{ui.notToScale}</span>}
          <span>{ui.draft}</span>
        </p>
        </div>

        <TagLayer ref={placeTags} tags={meta.tags} words={text.tags} ui={ui} known={step === "explore" || done.includes("story") ? meta.terms : known} still={still} off={!ready || !["story", "explore", "words"].includes(step)} open={openTag} onOpen={setOpenTag} />

        <section key={step} aria-labelledby="step-title" className="pl-dock">
          {step !== "question" && <h2 ref={heading} id="step-title" tabIndex={-1} className="sr-only">{ui.steps[step]}</h2>}

          {step === "question" && (
            <div className="pl-split pl-glass">
              <h2 ref={heading} id="step-title" tabIndex={-1} className="pl-title">
                {question.split(" ").map((w, i) => <span key={i}>{i > 0 && " "}<span className="film-word">{w}</span></span>)}
              </h2>
              <div className="pl-rise pl-side">
                <p className="pl-text">{text.intro}</p>
                <fieldset>
                  <legend>{text.guess.prompt}</legend>
                  <div className="pl-chips">
                    {text.guess.options.map((option, i) => (
                      <button key={option} type="button" className="pill-quiet" aria-pressed={guesses.includes(i)} onClick={() => setGuesses(guesses.includes(i) ? guesses.filter((g) => g !== i) : [...guesses, i])}>
                        {guesses.includes(i) && <Icon name="check" size={18} />}{option}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="pl-go">
                  <Way href="#story" onGo={() => { startNow.current = true; }}>{ui.startStory}</Way>
                  {aboutButton}
                  <p role="status" className="pl-reply">{guesses.length > 0 && text.guess.reply}</p>
                </div>
              </div>
            </div>
          )}

          {step === "story" && (
            <>
              <div className="pl-line">
                <div className="pl-panel pl-glass" data-keep-clear>
                  <div aria-live={listening ? "off" : "polite"}>{settings.captions && <Caption words={sentence} />}</div>
                </div>
                {part.underground && <div className="pl-panel pl-glass pl-note" data-keep-clear>{key}<p>{text.explore.notes[1]}</p></div>}
                {(ended || (still && beat === story.length - 1)) && <div className="pl-panel pl-glass pl-next pl-rise" data-keep-clear>{nextWay}</div>}
              </div>
              <div className="pl-bar pl-glass" data-keep-clear>
                {!still && (
                  <button type="button" className="pl-icon pl-play" aria-label={playing ? ui.pause : ui.play} title={playing ? ui.pause : ui.play} onClick={() => (playing ? setPlaying(false) : playFrom(ended ? 0 : undefined))}>
                    <Icon name={playing ? "pause" : "play"} size={26} />
                  </button>
                )}
                <button type="button" className="pl-icon pl-prev" aria-label={still ? ui.previousPicture : ui.previousPart} title={still ? ui.previousPicture : ui.previousPart} disabled={beat === 0 && second === 0} onClick={() => goToPart(timeline.time() - part.start > 2 && !still ? beat : beat - 1)}><Icon name="next" /></button>
                <button type="button" className="pl-icon" aria-label={still ? ui.nextPicture : ui.nextPart} title={still ? ui.nextPicture : ui.nextPart} disabled={beat === story.length - 1} onClick={() => goToPart(beat + 1)}><Icon name="next" /></button>
                <div ref={scrub} className="pl-scrub">
                  <div className="pl-parts" aria-hidden="true">
                    {story.map((b) => <i key={b.id} style={{ flexGrow: b.duration, "--from": b.start / total, "--share": b.duration / total } as CSSProperties} />)}
                  </div>
                  <Slider
                    label={ui.storyParts}
                    isLabelHidden
                    valueDisplay="none"
                    min={0}
                    max={total}
                    step={1}
                    value={second}
                    formatValue={(v) => { const i = partAt(v); return fill(ui.partOf, { n: i + 1, total: story.length, text: text.captions[story[i].id] }); }}
                    onChange={(v: number) => { setScrubbing(true); jump(v); }}
                    onChangeEnd={() => { setScrubbing(false); setTake((n) => n + 1); }}
                  />
                </div>
                <button type="button" className="pl-icon" aria-label={ui.replay} title={ui.replay} onClick={() => (still ? goToPart(0) : playFrom(0))}><Icon name="replay" /></button>
                <button
                  type="button"
                  className="pl-icon"
                  aria-label={hasVoice ? (still ? sound : sound !== false) ? ui.soundOff : ui.soundOn : ui.noVoice}
                  title={hasVoice ? (still ? sound : sound !== false) ? ui.soundOff : ui.soundOn : ui.noVoice}
                  aria-disabled={!hasVoice}
                  onClick={() => hasVoice && setSound(still ? !sound : sound === false)}
                >
                  <Sign name={hasVoice && (still ? sound : sound !== false) ? "sound" : "muted"} />
                </button>
                {(!still || hasVoice) && <button type="button" className="pl-icon pl-speed" aria-label={fill(ui.speed, { n: speed })} title={fill(ui.speed, { n: speed })} onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}>{speed}×</button>}
                {aboutButton}
              </div>
            </>
          )}

          {step === "explore" && (
            <>
              <div className="pl-line">
                <div className="pl-panel pl-glass pl-result" data-keep-clear>
                  <p key={`${controls.surface}${controls.rain}${follow}`} role="status" className="pl-caption">{route ? route.line : text.explore.results[controls.surface][controls.rain]}</p>
                  {key}
                  <p className="pl-notes">{text.explore.notes.map((n) => <span key={n}>{n}</span>)}</p>
                </div>
                <div className="pl-panel pl-glass pl-next" data-keep-clear>{nextWay}</div>
              </div>
              <div className="pl-tools pl-glass" data-keep-clear>
                {meta.controls.map(({ id, options }) => (
                  <div key={id} className={`pl-tool pl-tool-${id}`}>
                    <p aria-hidden="true">{text.explore.controls[id].label}</p>
                    <RubberSegment label={text.explore.controls[id].label} name={id} still={still} items={options.map((value) => ({ value, label: text.explore.controls[id].options[value] }))} value={controls[id]} onChange={(value) => choose(id, value)} />
                  </div>
                ))}
                <div className="pl-tool pl-tool-follow" role="group" aria-label={text.explore.followLabel}>
                  <p aria-hidden="true">{text.explore.followLabel}</p>
                  <div className="pl-routes">
                    {meta.follow[controls.surface].map((id) => (
                      <button key={id} type="button" aria-pressed={follow === id} onClick={() => setFollow(follow === id ? null : id)}>
                        {(text.explore.follow[`${controls.surface}.${id}`] ?? text.explore.follow[id]).label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pl-tool pl-tool-again">
                  <button type="button" className="pl-icon" aria-label={ui.replay} title={ui.replay} onClick={() => setRun(run + 1)}><Icon name="replay" /></button>
                  <button type="button" className="pl-icon" aria-label={ui.reset} title={ui.reset} onClick={() => { setControls(startValues(meta)); setFollow(null); setRun(run + 1); }}><Sign name="reset" /></button>
                  {aboutButton}
                </div>
              </div>
            </>
          )}

          {step === "words" && (
            <>
              <div className="pl-line pl-word">
                <div className="pl-panel pl-glass" data-keep-clear>
                  <div key={word} aria-live="polite">
                    <p className="pl-head">{opened ? opened.word : ui.wordsIntro}</p>
                    <p className="pl-text">{opened ? opened.meaning : ui.pickWord}</p>
                  </div>
                </div>
                <div className="pl-panel pl-glass pl-next" data-keep-clear>{nextWay}</div>
              </div>
              <div className="pl-chips pl-words pl-glass" data-keep-clear>
                {words.map((w) => (
                  <button key={w.id} type="button" className="pill-quiet" aria-pressed={word === w.id} onClick={() => showWord(w.id)}>{w.word}</button>
                ))}
                {aboutButton}
              </div>
            </>
          )}

          {step === "check" && <CheckStep questions={text.check} ui={ui} onDone={() => finish("check")}>{nextWay}</CheckStep>}

          {step === "takeaway" && (
            <div className="pl-split pl-take pl-glass">
              <div className="pl-rise">
                <h3 className="pl-small">{ui.keyIdea}</h3>
                <p className="pl-head">{text.keyIdea}</p>
              </div>
              <div className="pl-rise pl-side">
                <h3><Icon name="eye" /> {ui.observe}</h3>
                <p>{text.observe}</p>
                <p className="pl-safe"><Icon name="limit" /> <span><strong>{ui.staySafe}.</strong> {text.safety}</span></p>
                <h3><Icon name="unknown" /> {ui.limit}</h3>
                <p>{text.limit}</p>
                <div className="pl-go">{onWay(ui.finish)}{aboutButton}</div>
              </div>
            </div>
          )}
        </section>
      </div>

      <Dialog isOpen={about} onOpenChange={setAbout} width="min(44rem, calc(100vw - 1.5rem))" maxHeight="86dvh" padding={0} aria-labelledby="about-title">
        <div className="pl-about">
          <div className="pl-about-top">
            <h2 id="about-title">{ui.about}</h2>
            <button type="button" className="pl-icon" aria-label={ui.close} onClick={() => setAbout(false)}><Icon name="reset" /></button>
          </div>
          <p>{text.sceneDescription}</p>
          <p>{ui.illustrativeText}</p>
          {readyBeats.length < story.length && <p>{ui.previewScene}</p>}
          <EvidenceLegend ui={ui} />
          <h3>{ui.exaggerates}</h3>
          <p>{text.exaggerated}</p>
          <Switch label={ui.captions} description={ui.captionsHelp} labelPosition="start" labelSpacing="spread" width="100%" value={settings.captions} onChange={(captions) => updateSettings({ captions })} />
          <h3>{ui.transcript}</h3>
          <ol>
            {story.map((b) => <li key={b.id}><p>{text.captions[b.id]}</p><p className="pl-picture">{text.pictures[b.id]}</p></li>)}
          </ol>
          <p>{text.explore.notes[1]}</p>
          <h3>{ui.draft}</h3>
          {ui.hindiDraft && <p>{ui.hindiDraft}</p>}
        </div>
      </Dialog>
    </div>
  );
}

/** The site's button. Steps live in the address, and the browser only announces that change for a plain address change, not the router's. */
function Way({ href, onGo, children }: { href: string; onGo: () => void; children: ReactNode }) {
  return (
    <span
      onClickCapture={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        onGo();
        if (!href.startsWith("#")) return;
        e.preventDefault();
        location.hash = href;
      }}
    >
      <PillLink href={href}>{children}</PillLink>
    </span>
  );
}

const signs = {
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  muted: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5m0-5-5 5",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5.5m0-9.1v.1",
  reset: "M9 14 4.5 9.5 9 5M4.5 9.5H15a5 5 0 0 1 0 10h-4",
};
function Sign({ name }: { name: keyof typeof signs }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={signs[name]} />
    </svg>
  );
}
