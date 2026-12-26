"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import type { CheckQuestion } from "@/content/types";
import { fill } from "@/content/ui-text";
import type { UiText } from "@/content/ui-text/en";

type Props = {
  questions: CheckQuestion[];
  ui: UiText;
  onDone: () => void;
  /** The way on, shown when both are answered */ children: React.ReactNode;
};

/** Low-pressure questions, one at a time: every tap explains itself, and nothing is locked or scored. */
export function CheckStep({ questions, ui, onDone, children }: Props) {
  const [picked, setPicked] = useState<Record<string, number[]>>({});
  const [at, setAt] = useState(0);
  const prompt = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) prompt.current?.focus({ preventScroll: true });
  }, [at]);

  const found = (question: CheckQuestion, picks: Record<string, number[]>) => (picks[question.id] ?? []).filter((i) => question.options[i].correct).length;
  const q = questions[at];
  const picks = picked[q.id] ?? [];
  const n = found(q, picked);
  const answered = n >= q.need;

  const toggle = (i: number) => {
    const next = { ...picked, [q.id]: picks.includes(i) ? picks.filter((p) => p !== i) : [...picks, i] };
    setPicked(next);
    if (questions.every((each) => found(each, next) >= each.need)) onDone();
  };
  const go = (to: number) => { moved.current = true; setAt(to); };

  return (
    <div key={q.id} className="pl-check pl-glass">
      <div className="pl-rise">
        <p className="pl-small">{fill(ui.questionOf, { n: at + 1, total: questions.length })}</p>
        <h3 ref={prompt} id="check-prompt" tabIndex={-1} className="pl-head">{q.prompt}</h3>
        <p className="pl-text">{q.hint}</p>
      </div>
      <div className="pl-rise">
        <ul className="answers" aria-labelledby="check-prompt">
          {q.options.map((o, i) => {
            const on = picks.includes(i);
            return (
              <li key={o.text} className="answer" data-state={on ? (o.correct ? "yes" : "look") : undefined}>
                <button type="button" aria-pressed={on} onClick={() => toggle(i)}>
                  <span className="answer-mark">{on && <Icon name={o.correct ? "check" : "unknown"} size={20} />}</span>
                  {o.text}
                </button>
                <p role="status">{on && o.feedback}</p>
              </li>
            );
          })}
        </ul>
        <div className="answer-go">
          <p role="status">{n > 0 ? fill(ui.picked, { n: Math.min(n, q.need), need: q.need }) : ui.checkIntro} {answered && `· ${ui.wellDone}`}</p>
          {at > 0 && <button type="button" className="pill-quiet" onClick={() => go(at - 1)}>{ui.previousQuestion}</button>}
          {answered && at < questions.length - 1 && <button type="button" className="pill-quiet" data-main onClick={() => go(at + 1)}>{ui.nextQuestion}</button>}
          {at === questions.length - 1 && answered && children}
        </div>
      </div>
    </div>
  );
}
