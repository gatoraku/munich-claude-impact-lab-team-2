"use client";

import { useState, type CSSProperties } from "react";
import Max, { useStill, type Look } from "./Max";
import s from "./Max.module.css";

// Max runs once along a line (footer, under the header) each time `trigger` changes, then stops at the right end.
// Reduced motion: he just stands at the end. Decorative only.
export default function RunAcross({ trigger, look, size = 48, duration = 2.6 }: { trigger: string | number; look?: Look; size?: number; duration?: number }) {
  const still = useStill();
  const [doneFor, setDoneFor] = useState<string | number | null>(null);
  const running = !still && doneFor !== trigger;
  const max = <span className={s.runner}><Max look={look} size={size} pose={running ? "run" : "idle"} /></span>;
  return (
    <div aria-hidden="true" className={s.line} style={{ height: size * 1.1 }}>
      {running ? (
        <div key={trigger} className={s.track} style={{ "--dur": `${duration}s` } as CSSProperties}
          onAnimationEnd={(e) => { if (e.target === e.currentTarget) setDoneFor(trigger); }}>
          {max}
        </div>
      ) : max}
    </div>
  );
}
