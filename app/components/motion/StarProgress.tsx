"use client";
import { useEffect, useState } from "react";
import styles from "./motion.module.css";
import { arcPositions, starPoints } from "./star";

export interface StarProgressProps {
  /** Stars lit (0-7) in the still version. Ignored when `animated` is true. */
  lit?: number;
  /** Text beside the arc. Required: lit stars never stand alone and never mean quality. */
  label: string;
  /** Cycle one star at a time, about 600ms apart, looping until the caller stops it. */
  animated?: boolean;
  width?: number;
}

/**
 * The open seven-star arc as an activity indicator. Lit means work happening, never quality
 * and never a step count: the animated cycle is frames, not progress. The label is plain
 * text, not a live region, so the 600ms cycle never announces. Under reduced motion the
 * animated version freezes with all seven stars lit and still.
 */
export function StarProgress({ lit = 7, label, animated = false, width = 220 }: StarProgressProps) {
  const [cycle, setCycle] = useState(1);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    if (!animated || reduced) return;
    const id = setInterval(() => setCycle((c) => (c % 7) + 1), 600);
    return () => clearInterval(id);
  }, [animated, reduced]);
  const shown = !animated || reduced ? (reduced && animated ? 7 : lit) : cycle;
  const height = Math.round(width * 0.41);
  const stars = arcPositions(width, height);
  return (
    <div className={styles.starRow}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        {stars.map((s, i) => (
          <polygon key={i} points={starPoints(s.x, s.y, s.size / 2)}
            fill={i < shown ? "var(--accent)" : "none"}
            stroke="var(--accent)" strokeWidth="1.2" opacity={i < shown ? 1 : 0.45} />
        ))}
      </svg>
      {/* Plain text only: no live region and no ordinal, so the cycle never announces or invents a step. */}
      <span className={styles.starLabel}>{label}</span>
    </div>
  );
}
