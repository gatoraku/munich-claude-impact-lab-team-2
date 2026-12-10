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
 * The open seven-star arc as progress. Lit means a step done or work happening, never quality.
 * Under prefers-reduced-motion callers should use the still version; the animated cycle also
 * freezes to all-lit via the CSS-independent `data-still` path when the user prefers reduced motion.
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
      <span className={styles.starLabel} role="status" aria-live="polite">
        {label}{animated && !reduced ? ` — step ${shown} of 7` : ""}
      </span>
    </div>
  );
}
