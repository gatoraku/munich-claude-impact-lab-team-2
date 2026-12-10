"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./cluster.module.css";
import Max, { useStill } from "../max/Max";
import type { Heat } from "./analysisData";

export interface ClusterNode {
  id: string; title: string; hub: string; hubs: string[]; funder?: string; deadline?: string | null;
  heat: Heat; matched?: boolean; fit?: "likely" | "possible" | "unlikely" | "unknown";
}
export interface ClusterGraphProps {
  nodes: ClusterNode[];
  hubs: string[];
  companyName?: string;
  /** Strongest matched ids, in landing order, for Max. */
  tourIds?: string[];
  mode?: "result" | "searching";
  litId?: string | null;
  onSelect?: (node: ClusterNode) => void;
  caption: string;
}

const W = 1000, H = 700, CX = W / 2, CY = H / 2;
/** Deterministic cluster layout, computed once per data set: hubs on a ring, dots around their hub by golden angle. No simulation, no dependency. */
function layout(nodes: ClusterNode[], hubs: string[]) {
  const hubPos = new Map(hubs.map((h, i) => {
    const a = (i / Math.max(1, hubs.length)) * Math.PI * 2 - Math.PI / 2;
    return [h, { x: CX + Math.cos(a) * 350, y: CY + Math.sin(a) * 235 }] as const;
  }));
  const perHub = new Map<string, number>();
  const pos = new Map<string, { x: number; y: number }>();
  for (const n of nodes) {
    const c = hubPos.get(n.hub) ?? { x: CX, y: CY };
    const j = perHub.get(n.hub) ?? 0; perHub.set(n.hub, j + 1);
    const a = j * 2.399963, r = 14 + Math.sqrt(j) * 9;
    pos.set(n.id + "::" + n.hub, { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) * 0.78 });
  }
  return { hubPos, pos };
}

export function ClusterGraph({ nodes, hubs, companyName, tourIds = [], mode = "result", litId = null, onSelect, caption }: ClusterGraphProps) {
  const still = useStill();
  const [query, setQuery] = useState("");
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageW, setStageW] = useState(0);
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const update = () => setStageW(el.clientWidth);
    update(); const ro = new ResizeObserver(update); ro.observe(el); return () => ro.disconnect();
  }, []);
  const { hubPos, pos } = useMemo(() => layout(nodes, hubs), [nodes, hubs]);
  const q = query.trim().toLowerCase();
  const hits = useMemo(() => q ? new Set(nodes.filter((n) => (n.title + " " + n.hubs.join(" ")).toLowerCase().includes(q)).map((n) => n.id)) : null, [nodes, q]);
  const keyOf = (n: ClusterNode) => n.id + "::" + n.hub;
  const tourStops = useMemo(() => tourIds.flatMap((id) => { const n = nodes.find((x) => x.id === id); const p = n ? pos.get(keyOf(n)) : undefined; return n && p ? [{ n, p }] : []; }), [tourIds, nodes, pos]);
  const driftStops = useMemo(() => hubs.slice(0, 6).map((h) => hubPos.get(h)).filter(Boolean) as { x: number; y: number }[], [hubs, hubPos]);
  const stops = mode === "searching" ? driftStops : tourStops.map((t) => t.p);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!stops.length) return;
    if (still) { setStep(mode === "result" ? stops.length - 1 : 0); return; }
    setStep(0);
    const t = setInterval(() => setStep((s) => {
      if (mode === "result" && s >= stops.length - 1) { clearInterval(t); return s; }
      return (s + 1) % stops.length;
    }), mode === "result" ? 1150 : 1900);
    return () => clearInterval(t);
  }, [stops, still, mode]);
  const maxPos = mode === "result" ? (tourStops.length ? stops[Math.min(step, stops.length - 1)] : { x: CX, y: CY }) : (driftStops.length ? driftStops[step % driftStops.length] : { x: CX, y: CY });
  const toPx = (p: { x: number; y: number }) => ({ x: ((p.x * view.k + view.x) / W) * stageW, y: ((p.y * view.k + view.y) / H) * (stageW * (H / W)) });
  const maxPx = maxPos ? toPx(maxPos) : null;
  const labelled = new Set(tourIds.slice(0, 3));
  const zoom = (f: number) => setView((v) => ({ ...v, k: Math.min(3, Math.max(0.5, v.k * f)) }));
  const full = () => { stageRef.current?.requestFullscreen?.().catch(() => {}); };

  return (
    <div>
      <div className={styles.tools}>
        <label className={styles.search}>Search the graph
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Programme, theme or place" />
        </label>
        <span className={styles.count} role="status">{hits ? `${hits.size} of ${nodes.length} nodes match` : `${nodes.length} nodes`}</span>
        <span className={styles.zoomBtns}>
          <button type="button" onClick={() => zoom(1.25)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => zoom(0.8)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })}>Reset view</button>
          <button type="button" onClick={full}>Open full screen</button>
        </span>
      </div>
      <div ref={stageRef} className={styles.stage} tabIndex={0} role="application"
        aria-label={mode === "result" ? "Cluster graph of the funding database with your matched programmes" : "Cluster graph of the funding database while we search"}
        onWheel={(e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 0.9); }}
        onKeyDown={(e) => {
          const pan = 45;
          if (e.key === "ArrowLeft") { e.preventDefault(); setView((v) => ({ ...v, x: v.x + pan })); }
          else if (e.key === "ArrowRight") { e.preventDefault(); setView((v) => ({ ...v, x: v.x - pan })); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setView((v) => ({ ...v, y: v.y + pan })); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setView((v) => ({ ...v, y: v.y - pan })); }
          else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoom(1.2); }
          else if (e.key === "-") { e.preventDefault(); zoom(0.85); }
        }}>
        <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {nodes.map((n) => { const p = pos.get(keyOf(n)); const c = hubPos.get(n.hub); return p && c ? <line key={"e" + keyOf(n)} className={styles.edge} x1={p.x} y1={p.y} x2={c.x} y2={c.y} /> : null; })}
            {mode === "result" && tourStops.map(({ n, p }, i) => (
              <line key={"g" + n.id} className={styles.grow} pathLength={1} style={{ animationDelay: `${i * 160}ms`, animationPlayState: still ? "paused" : undefined, strokeDashoffset: still ? 0 : undefined }} x1={CX} y1={CY} x2={p.x} y2={p.y} />
            ))}
            {mode === "result" && nodes.filter((n) => n.matched).map((n) => { const p = pos.get(keyOf(n)); return p ? <line key={"m" + keyOf(n)} className={styles.companyEdge} x1={CX} y1={CY} x2={p.x} y2={p.y} /> : null; })}
            {hubs.map((h) => { const c = hubPos.get(h)!; const count = nodes.filter((n) => n.hub === h).length; return (
              <g key={h}>
                <circle className={styles.hub} cx={c.x} cy={c.y} r={9 + Math.min(9, count / 14)} />
                <text className={styles.hubLabel} x={c.x} y={c.y - 24} textAnchor="middle">{h}</text>
              </g> ); })}
            {nodes.map((n) => { const p = pos.get(keyOf(n)); if (!p) return null; const dim = hits && !hits.has(n.id); const hit = hits?.has(n.id);
              return (
                <circle key={keyOf(n)} className={`${styles.node} ${styles["heat" + n.heat]} ${n.matched ? styles.matched : ""} ${dim ? styles.dim : ""} ${hit ? styles.hit : ""} ${litId === n.id ? styles.lit : ""} ${selected === n.id ? styles.hit : ""}`}
                  cx={p.x} cy={p.y} r={litId === n.id || hit ? 7 : n.matched ? 5.5 : 3.4} tabIndex={-1} role="button" aria-label={n.title}
                  onClick={() => { setSelected(n.id); onSelect?.(n); }}>
                  <title>{n.title}</title>
                </circle> ); })}
            {labelled.size > 0 && tourStops.filter(({ n }) => labelled.has(n.id)).map(({ n, p }, i) => (
              <text key={"l" + n.id} className={styles.nodeLabel} x={p.x > W / 2 ? p.x - 9 : p.x + 9} y={p.y - 8 + ((i % 3) - 1) * 13} textAnchor={p.x > W / 2 ? "end" : "start"}>{n.title.length > 30 ? n.title.slice(0, 29) + "…" : n.title}</text>
            ))}
            {mode === "result" && companyName && (
              <g>
                <circle className={styles.companyGlow} cx={CX} cy={CY} r={17} />
                <circle className={styles.company} cx={CX} cy={CY} r={9} />
                <text className={styles.companyLabel} x={CX} y={CY - 24} textAnchor="middle">{companyName}</text>
              </g>
            )}
          </g>
        </svg>
        {maxPx && stageW > 0 && (
          <div aria-hidden="true" className={styles.maxWrap} style={{ transform: `translate(${maxPx.x}px, ${maxPx.y}px)`, transition: still ? "none" : undefined }}>
            <span className={styles.maxInner}><Max pose={still || (mode === "result" && step >= stops.length - 1 && stops.length > 0) ? "read" : "run"} size={stageW < 560 ? 42 : 56} /></span>
          </div>
        )}
      </div>
      <ul className={styles.legend} aria-label="Dot colour key">
        <li><span className={`${styles.swatch} ${styles.heat3}`} aria-hidden="true" /> in your result, strongest</li>
        <li><span className={`${styles.swatch} ${styles.heat2}`} aria-hidden="true" /> service word in the title</li>
        <li><span className={`${styles.swatch} ${styles.heat1}`} aria-hidden="true" /> your theme, or a matched theme</li>
        <li><span className={`${styles.swatch} ${styles.heat0}`} aria-hidden="true" /> no keyword closeness, palest</li>
        <li><span className={`${styles.swatch} ${styles.hitSwatch}`} aria-hidden="true" /> search hit or selected (yellow, navy outline)</li>
      </ul>
      <p className={styles.caption}>{caption}</p>
    </div>
  );
}
