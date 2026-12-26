"use client";

import { Switch } from "@astryxdesign/core/Switch";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { PillLink } from "@/components/ui/PillLink";
import { RubberSegment } from "@/components/ui/RubberSegment";
import { STEP_IDS } from "@/content/types";
import { fill } from "@/content/ui-text";
import type { UiText } from "@/content/ui-text/en";
import { deleteEverything, updateSettings, type SceneChoice } from "@/lib/storage";
import { useQuality, useSaved } from "@/lib/use-saved";
import "@astryxdesign/core/astryx.css";

const CHOICES: SceneChoice[] = ["auto", "3d", "2d", "still"];
type Lesson = { slug: string; title: string; href: string; minutes: string };

/** What to do next, as the page's one main action. */
export function NextStep({ ui, lessons, path }: { ui: UiText; lessons: Lesson[]; path: string }) {
  const { progress } = useSaved();
  const left = lessons.filter((l) => (progress[l.slug]?.length ?? 0) < STEP_IDS.length);
  const lesson = left.find((l) => progress[l.slug]?.length) ?? left[0];
  if (!lesson) return <><p>{ui.allDone}</p><PillLink href={path}>{ui.backToPath}</PillLink></>;
  const done = progress[lesson.slug] ?? [];
  const next = STEP_IDS.find((id) => !done.includes(id))!;
  return (
    <>
      <p className="valley-now">{lesson.title}</p>
      <p>{done.length ? fill(ui.nextStep, { step: ui.steps[next] }) : ui.startHere}</p>
      <PillLink href={done.length ? `${lesson.href}#${next}` : lesson.href}>{done.length ? ui.resume : ui.start}</PillLink>
    </>
  );
}

export function MyWork({ ui, lessons }: { ui: UiText; lessons: Lesson[] }) {
  const { settings, progress } = useSaved();
  const { quality, light } = useQuality();
  const [stage, setStage] = useState<"idle" | "asking" | "kept" | "deleted" | "failed">("idle");
  const started = lessons.filter((l) => progress[l.slug]?.length);

  return (
    <div className="valley-frame">
      <section className="work" aria-labelledby="work-progress">
        <div>
          <h2 id="work-progress" className="valley-title">{ui.progressTitle}</h2>
          {started.length === 0 && <p className="mt-3">{ui.noProgress}</p>}
        </div>
        <ul className="space-y-12">
          {(started.length ? started : lessons.slice(0, 1)).map((lesson) => {
            const done = progress[lesson.slug] ?? [];
            const next = STEP_IDS.find((id) => !done.includes(id));
            return (
              <li key={lesson.slug}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
                  <h3 className="work-lesson">{lesson.title}</h3>
                  <p>{!done.length ? lesson.minutes : next ? fill(ui.stepsDone, { done: done.length, total: STEP_IDS.length }) : ui.finished}</p>
                </div>
                <ol className="work-steps">
                  {STEP_IDS.map((id) => {
                    const state = done.includes(id) ? "done" : id === next ? "next" : undefined;
                    return (
                      <li key={id}>
                        <Link href={`${lesson.href}#${id}`} className="work-step" data-state={state}>
                          {ui.steps[id]}
                          {state === "done" && <small><Icon name="check" size={16} /> {ui.finished}</small>}
                          {state === "next" && <Icon name="arrow" size={20} />}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="work" aria-labelledby="work-settings">
        <h2 id="work-settings" className="valley-title">{ui.settingsTitle}</h2>
        <div>
          <div className="set">
            <Switch label={ui.lightMode} description={ui.lightHelp} labelPosition="start" labelSpacing="spread" width="100%" value={light} onChange={(on) => updateSettings({ light: on })} />
          </div>
          <div className="set">
            <Switch label={ui.captions} description={ui.captionsHelp} labelPosition="start" labelSpacing="spread" width="100%" value={settings.captions} onChange={(captions) => updateSettings({ captions })} />
          </div>
          <div className="set">
            <div>
              <span className="set-name">{ui.sceneSetting}</span>
              <p role="status">{ui.sceneNow[quality]}</p>
            </div>
            <RubberSegment label={ui.sceneSetting} name="scene" still={quality === "still"} items={CHOICES.map((value) => ({ value, label: ui.sceneOptions[value] }))} value={settings.scene} onChange={(scene) => updateSettings({ scene })} />
          </div>
          <div className="set">
            <div className="max-w-[34rem]">
              <h3 className="set-name">{ui.deleteTitle}</h3>
              <p>{ui.deleteText}</p>
            </div>
            {stage === "asking" ? (
              <div className="flex flex-wrap gap-3">
                <button type="button" className="pill-quiet" data-main onClick={() => setStage(deleteEverything() ? "deleted" : "failed")}>{ui.deleteConfirm}</button>
                <button type="button" autoFocus className="pill-quiet" onClick={() => setStage("kept")}>{ui.cancel}</button>
              </div>
            ) : (
              <button type="button" autoFocus={stage !== "idle"} className="pill-quiet" onClick={() => setStage("asking")}>{ui.deleteButton}</button>
            )}
            <p role="status" className="w-full font-semibold empty:hidden">
              {stage === "deleted" && ui.deleted}
              {stage === "failed" && ui.deleteFailed}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
