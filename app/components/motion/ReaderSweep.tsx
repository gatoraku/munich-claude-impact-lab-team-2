import type { ReactNode } from "react";
import styles from "./motion.module.css";

export interface ReaderPhrase { text: string; label?: string }
export interface ReaderSweepProps {
  /** Real text to show. Phrases are found in it and tinted; missing phrases are ignored, never faked. */
  text: string;
  phrases: ReaderPhrase[];
  /** Run the one-shot sweep. Under prefers-reduced-motion the sweep is hidden and tints are static. */
  active?: boolean;
  caption?: string;
}

/** Splits `text` in React (never injects HTML) and tints each found phrase with a numbered badge. */
export function ReaderSweep({ text, phrases, active = true, caption }: ReaderSweepProps) {
  const parts: ReactNode[] = [];
  let rest = text;
  let used = 0;
  phrases.forEach((phrase, pi) => {
    if (!phrase.text) return;
    const idx = rest.indexOf(phrase.text);
    if (idx < 0) return; // Not in the text: no tint, no claim.
    if (idx > 0) parts.push(rest.slice(0, idx));
    const delay = text.length ? ((used + idx) / text.length) * 1.2 : 0;
    parts.push(
      <mark key={pi} style={{ animationDelay: `${delay}s` }} title={phrase.label}>
        {phrase.text}<span className={styles.badge} aria-hidden="true">{pi + 1}</span>
        {phrase.label ? <span className="sr-only"> ({phrase.label})</span> : null}
      </mark>,
    );
    used += idx + phrase.text.length;
    rest = rest.slice(idx + phrase.text.length);
  });
  parts.push(rest);
  return (
    <figure style={{ margin: 0 }}>
      <div className={styles.reader}>
        <span aria-hidden="true" className={`${styles.sweep} ${active ? styles.sweepOn : ""}`} />
        <p style={{ margin: 0 }}>{parts}</p>
      </div>
      {caption ? <figcaption className={styles.mapCaption}>{caption}</figcaption> : null}
    </figure>
  );
}
