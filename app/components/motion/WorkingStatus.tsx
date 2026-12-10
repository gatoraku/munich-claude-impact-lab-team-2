"use client";
import { useEffect, useState } from "react";
import styles from "./motion.module.css";

export interface WorkingStatusProps {
  /** Steps the pipeline always takes, in order. */
  steps: string[];
  /** Index of the current step. Steps before it are done, after it are waiting. */
  current: number;
  /** Request start time (ms epoch). Defaults to mount time. The clock is real elapsed time. */
  startedAt?: number;
  label?: string;
}

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Honest working state: a real elapsed clock and named steps. No percent, no invented counts.
 * The visible clock ticks every second but is hidden from assistive tech; the only live
 * region holds the current step name, so it announces when the step changes and never per tick.
 */
export function WorkingStatus({ steps, current, startedAt, label = "Working" }: WorkingStatusProps) {
  const [start] = useState(() => startedAt ?? Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const stepName = steps[Math.min(Math.max(current, 0), steps.length - 1)] ?? label;
  return (
    <section className={styles.card} aria-label={label}>
      <p style={{ margin: 0 }}>
        <span aria-hidden="true">
          {label} for <span className={styles.clock}>{fmt(now - start)}</span>
          <span className={styles.muted}> — {stepName}</span>
        </span>
        <span className="sr-only" role="status" aria-live="polite">{label}: {stepName}</span>
      </p>
      <ol className={styles.steps}>
        {steps.map((step, i) => {
          const state = i < current ? "done" : i === current ? "current" : "waiting";
          return (
            <li key={step} data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span>{step}</span>
              <span className={styles.stateWord}>{state === "done" ? "Done" : state === "current" ? "Now" : "Waiting"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
