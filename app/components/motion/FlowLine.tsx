import styles from "./motion.module.css";

export interface FlowLineProps {
  from: string;
  to: string;
  /** The verb happening now, shown as a chip under the line. */
  verb: string;
  active?: boolean;
}

/** Two labelled ends joined by a dotted line that pulses in opacity. Dots show "in progress" only; they are not a count. */
export function FlowLine({ from, to, verb, active = true }: FlowLineProps) {
  const label = `${from} to ${to}: ${verb}`;
  return (
    <div>
      <div className={styles.flow}>
        <span className={styles.flowEnd}>{from}</span>
        <svg className={styles.flowSvg} viewBox="0 0 300 20" preserveAspectRatio="none" role="img" aria-label={label}>
          <line x1="0" y1="10" x2="300" y2="10" stroke="currentColor" strokeDasharray="2 8" strokeLinecap="round" strokeWidth="3" className={active ? styles.flowLine : undefined} />
        </svg>
        <span className={styles.flowEnd}>{to}</span>
      </div>
      <span className={styles.chip} role="status">{verb}</span>
    </div>
  );
}
