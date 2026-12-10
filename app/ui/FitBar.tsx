import { CircleCheck, CircleHelp, CircleX, Handshake, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Icon } from "./Icon";
import css from "./theme.module.css";

export interface FitPoint { status: "met" | "ask" | "missing" | "partner" | "none"; label: string }
/** What the colours mean, with how many there are. Leave it out for the usual words. */
export interface Legend { status: FitPoint["status"]; icon: LucideIcon; word: string }

const USUAL: Legend[] = [
  { status: "met", icon: CircleCheck, word: "shown" }, { status: "ask", icon: CircleHelp, word: "open" },
  { status: "missing", icon: CircleX, word: "missing" }, { status: "partner", icon: Handshake, word: "partner" },
];

/**
 * One segment per point, so draw it only for real points. The large bar explains its colours below; the small one needs its words beside it.
 * With `onPick`, each segment is a button.
 */
export function FitBar({ points, size = "lg", legend = USUAL, onPick, plain = false }: { points: FitPoint[]; size?: "lg" | "sm"; legend?: Legend[]; onPick?: (index: number) => void; plain?: boolean }) {
  const counts = legend.map((l) => ({ ...l, count: points.filter((p) => p.status === l.status).length })).filter((l) => l.count);
  const words = counts.map((l) => `${l.count} ${l.word}`).join(", ");
  const style = (i: number) => ({ "--i": i }) as CSSProperties;
  return (
    <div className={css.fit}>
      {onPick
        ? <div className={css.fitbar} data-size={size} role="group" aria-label={words}>{points.map((p, i) => <button key={i} type="button" aria-label={p.label} title={p.label} onClick={() => onPick(i)}><i data-status={p.status} style={style(i)} /></button>)}</div>
        : <div className={css.fitbar} data-size={size} role="img" aria-label={words || `${points.length} points`}>{points.map((p, i) => <i key={i} data-status={p.status} style={style(i)} />)}</div>}
      {size === "lg" && !plain && counts.length > 0 && <p className={css.legend}>{counts.map((l) => <span key={l.status} data-status={l.status}><Icon of={l.icon} />{l.count} {l.word}</span>)}</p>}
    </div>
  );
}
