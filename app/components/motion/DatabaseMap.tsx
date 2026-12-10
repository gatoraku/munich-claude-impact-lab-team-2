"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./motion.module.css";
import { starPoints } from "./star";

export interface MapProgramme { id: string; title: string; theme: string; funder?: string; deadline?: string | null }
export interface DatabaseMapProps {
  programmes: MapProgramme[];
  /** Theme names; dots are grouped around these hubs in order. */
  themes: string[];
  /** Themes the company profile matches; their dots are marked and the company marker lands by the first. */
  matchedThemes?: string[];
  companyLabel?: string;
  /** Requested cap on dots drawn. The effective cap is always clamped to 0-600. Default 600. */
  maxDots?: number;
  caption?: string;
  /** Called when a dot is activated (click, Enter or Space), not on focus alone. */
  onSelect?: (programme: MapProgramme) => void;
}

const TOP = 48;
/**
 * Layout for a container width. Narrow containers reflow to two columns in a 400-unit
 * viewBox, so hub labels render near their drawn size instead of scaling down to ~4px.
 */
function layoutFor(containerWidth: number, hubCount: number) {
  const narrow = containerWidth > 0 && containerWidth < 560;
  const W = narrow ? 400 : 800;
  // At most 5 columns on desktop, so long hub labels have a full cell and never collide.
  const cols = narrow ? 2 : Math.min(5, Math.max(1, Math.ceil(Math.sqrt(hubCount * (W / 460)))));
  const rows = Math.max(1, Math.ceil(hubCount / cols));
  const H = narrow ? TOP + rows * 150 : Math.max(460, TOP + rows * 130);
  return { narrow, W, H, cols, rows };
}
function hubPos(i: number, layout: ReturnType<typeof layoutFor>) {
  const { W, H, cols, rows } = layout;
  const col = i % cols, row = Math.floor(i / cols);
  return { x: ((col + 0.5) / cols) * W, y: TOP + ((row + 0.5) / rows) * (H - TOP), cols, rows };
}
/** Deterministic scatter (golden angle), so server and client render the same dots. */
function dotPos(hub: { x: number; y: number }, j: number, spread: number) {
  const a = j * 2.399963, r = spread * Math.sqrt((j % 37) / 37);
  return { x: hub.x + r * Math.cos(a), y: hub.y + r * Math.sin(a) * 0.7 };
}

/** Dependency-free SVG map. Dots are a sample from the supplied items, not a live or current programme count. */
export function DatabaseMap({ programmes, themes, matchedThemes = [], companyLabel = "Your company", maxDots = 600, caption, onSelect }: DatabaseMapProps) {
  const [selected, setSelected] = useState<string | null>(null);
  // Hard ceiling (owner's map brief: 600): no caller can render more, whatever maxDots says.
  const limit = Math.min(600, Math.max(0, Math.floor(maxDots) || 0));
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
  const wrapRef = useRef<HTMLElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setContainerWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const layout = layoutFor(containerWidth, themes.length);
  const { W, H } = layout;
  const hubs = themes.map((t, i) => ({ theme: t, ...hubPos(i, layout) }));
  const spread = Math.min(W / (hubs[0]?.cols ?? 5), (H - TOP) / (hubs[0]?.rows ?? 2)) * 0.4;
  const firstMatch = hubs.find((h) => matchedThemes.includes(h.theme));
  const labelSize = layout.narrow ? 13 : 11;
  return (
    <figure ref={wrapRef} className={styles.mapWrap} style={{ margin: 0 }}>
      <svg className={styles.mapSvg} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Funding database map: ${dots.length} programme dots grouped by ${themes.length} themes`}>
        {hubs.map((hub) => (
          <g key={hub.theme}>
            <circle className={styles.hub} cx={hub.x} cy={hub.y} r="4" aria-hidden="true" />
            <text className={styles.hubLabel} style={{ fontSize: labelSize }} x={hub.x} y={hub.y - spread - 8} textAnchor="middle">{hub.theme}</text>
            {(byTheme.get(hub.theme) ?? []).map((p, j) => {
              const pos = dotPos(hub, j, spread);
              const matched = matchedThemes.includes(p.theme);
              const show = () => setSelected([p.title, p.theme, p.funder, p.deadline ? `Deadline ${p.deadline}` : null].filter(Boolean).join(" — "));
              const activate = () => { show(); onSelect?.(p); };
              // role="button" must behave like one: Tab reaches each dot, Enter or Space activates it.
              const onKeyDown = (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
              };
              return (
                <circle key={p.id} className={`${styles.dot} ${matched ? styles.dotMatched : ""}`}
                  cx={pos.x} cy={pos.y} r="4" tabIndex={0} role="button"
                  aria-label={p.title} onFocus={show} onMouseEnter={show} onClick={activate} onKeyDown={onKeyDown}>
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
              <text className={styles.hubLabel} style={{ fontSize: labelSize }} x={firstMatch.x} y={starY - 16} textAnchor="middle">{companyLabel}</text>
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
