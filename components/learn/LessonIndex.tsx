"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import type { UiText } from "@/content/ui-text/en";
import { StepsDone } from "./StepsDone";

export type Lesson = { number: number; slug: string; title: string; question: string; href?: string };

/** One phase as a list of titles. Pointing at, focusing or tapping a lesson shows its question; one is always shown. */
export function LessonIndex({ phase, lessons, ui }: { phase: 1 | 2; lessons: Lesson[]; ui: UiText }) {
  const [on, setOn] = useState(lessons[0]);
  return (
    <section id={`phase-${phase}`} aria-labelledby={`phase-${phase}-title`} className="valley-frame phase">
      <div className="phase-side">
        <h3 id={`phase-${phase}-title`} className="valley-title">{ui.phase[phase]}</h3>
        <p className="phase-facts">{ui.phaseFacts[phase]}</p>
        <p key={on.number} className="phase-question step-in" aria-hidden="true">{on.question}</p>
      </div>
      <ol start={lessons[0].number}>
        {lessons.map((lesson) => {
          const { number, slug, title, question, href } = lesson;
          const open = on.number === number;
          const show = () => setOn(lesson);
          const words = (
            <>
              <span className="lesson-n" aria-hidden="true">{number}</span>
              <span className="lesson-name">{title}</span>
            </>
          );
          return (
            <li key={slug} data-lesson={number} data-on={open ? "" : undefined} className={`lesson ${href ? "lesson-ready" : ""}`} onPointerEnter={(e) => e.pointerType === "mouse" && show()}>
              {href ? (
                <Link href={href} onFocus={show} className="lesson-row" aria-describedby={`q-${number}`}>
                  {words}
                  <span className="lesson-go"><span>{ui.open}</span><i><Icon name="arrow" size={20} /></i></span>
                </Link>
              ) : (
                <button type="button" onFocus={show} onClick={show} aria-expanded={open} aria-controls={`q-${number}`} className="lesson-row">
                  {words}
                  <span className="lesson-state">{ui.comingSoon}</span>
                </button>
              )}
              <div className="lesson-reveal"><p id={`q-${number}`} className="lesson-question"><span>{question}</span></p></div>
              {href && <StepsDone slug={slug} ui={ui} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
