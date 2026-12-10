"use client";
import { useMemo, useState } from "react";
import styles from "./motion.module.css";
import { starPoints } from "./star";

export interface MapProgramme { id: string; title: string; theme: string }
export interface DatabaseMapProps {
  programmes: MapProgramme[];
  /** Theme names; dots are grouped around these hubs in order. */
  themes: string[];
  /** Themes the company profile matches; their dots are marked and the company marker lands by the first. */
  matchedThemes?: string[];
  companyLabel?: string;
  /** Requested cap on dots drawn. The effective cap is always clamped to 0-400. Default 400. */
  maxDots?: number;
  caption?: string;
}

const W = 800, H = 460, TOP = 48;
function hubPos(i: number, n: number) {
  const cols = Math.ceil(Math.sqrt(n * (W / H)));
  const rows = Math.ceil(n / cols);
  const col = i % cols, row = Math.floor(i / cols);
  return { x: ((col + 0.5) / cols) * W, y: TOP + ((row + 0.5) / rows) * (H - TOP), cols, rows };
}
/** Deterministic scatter (golden angle), so server and client render the same dots. */
function dotPos(hub: { x: number; y: number }, j: number, spread: number) {
  const a = j * 2.399963, r = spread * Math.sqrt((j % 37) / 37);
  return { x: hub.x + r * Math.cos(a), y: hub.y + r * Math.sin(a) * 0.7 };
}

/** Dependency-free SVG map. Dots are a sample from the supplied items, not a live or current programme count. */
export function DatabaseMap({ programmes, themes, matchedThemes = [], companyLabel = "Your company", maxDots = 400, caption }: DatabaseMapProps) {
  const [selected, setSelected] = useState<string | null>(null);
  // Hard ceiling: no caller can render more than 400 dots, whatever maxDots says.
  const limit = Math.min(400, Math.max(0, Math.floor(maxDots) || 0));
  const dots = useMemo(() => {
    if (programmes.length <= limit) return programmes;
    if (limit === 0) return [];
    const step = programmes.length / limit;
    return Array.from({ length: limit }, (_, i) => programmes[Math.floor(i * step)]);
  }, [programmes, limit]);
  const byTheme = useMemo(() => {
    const m = new Map<string, MapProgramme[]>();
    for (const p of dots) (m.get(p.theme) ?? m.set(p.theme, []).get(p.theme)!).push(p);
    return m;
  }, [dots]);
  const hubs = themes.map((t, i) => ({ theme: t, ...hubPos(i, themes.length) }));
  const spread = Math.min(W / (hubs[0]?.cols ?? 5), H / (hubs[0]?.rows ?? 2)) * 0.4;
  const firstMatch = hubs.find((h) => matchedThemes.includes(h.theme));
  return (
    <figure className={styles.mapWrap} style={{ margin: 0 }}>
      <svg className={styles.mapSvg} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Funding database map: ${dots.length} programme dots grouped by ${themes.length} themes`}>
        {hubs.map((hub) => (
          <g key={hub.theme}>
            <circle className={styles.hub} cx={hub.x} cy={hub.y} r="4" aria-hidden="true" />
            <text className={styles.hubLabel} x={hub.x} y={hub.y - spread - 8} textAnchor="middle">{hub.theme}</text>
            {(byTheme.get(hub.theme) ?? []).map((p, j) => {
              const pos = dotPos(hub, j, spread);
              const matched = matchedThemes.includes(p.theme);
              const show = () => setSelected(`${p.title} — ${p.theme}`);
              // role="button" must behave like one: Tab reaches each dot, Enter or Space activates it.
              const onKeyDown = (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); }
              };
              return (
                <circle key={p.id} className={`${styles.dot} ${matched ? styles.dotMatched : ""}`}
                  cx={pos.x} cy={pos.y} r="4" tabIndex={0} role="button"
                  aria-label={p.title} onFocus={show} onMouseEnter={show} onClick={show} onKeyDown={onKeyDown}>
                  <title>{p.title}</title>
                </circle>
              );
            })}
          </g>
        ))}
        {firstMatch ? (() => {
          // Clear band above the hub label: company text, then the navy star, then the theme label, no overlap.
          const starY = firstMatch.y - spread - 30;
          return (
            <g aria-label={companyLabel}>
              <polygon className={styles.company} points={starPoints(firstMatch.x, starY, 10)} />
              <text className={styles.hubLabel} x={firstMatch.x} y={starY - 16} textAnchor="middle">{companyLabel}</text>
            </g>
          );
        })() : null}
      </svg>
      <p className={styles.mapSelected} role="status" aria-live="polite">{selected ?? "Hover or focus a dot to see the programme title."}</p>
      <figcaption className={styles.mapCaption}>
        {caption ?? `Sample only: ${dots.length} dots sampled from the ${programmes.length} items supplied to this map, grouped by theme. Not a live or current programme count.`}
      </figcaption>
    </figure>
  );
}
