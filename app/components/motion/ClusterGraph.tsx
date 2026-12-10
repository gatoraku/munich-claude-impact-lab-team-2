"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./cluster.module.css";
import Max, { useStill } from "../max/Max";
import { setQuery } from "../ui";
import { themeHue, type BackboneEdge, type Heat, type ItemType } from "./analysisData";

export interface ClusterNode {
  id: string; title: string; hub: string; hubs: string[]; type: ItemType; funder?: string; deadline?: string | null;
  heat: Heat; matched?: boolean; fit?: "likely" | "possible" | "unlikely" | "unknown";
}
/** A faint far-field mark: an item not sampled into the near-field, kept on stage so all items read. */
export interface GhostNode { id: string; hub: string; type: ItemType }
export interface ClusterGraphProps {
  nodes: ClusterNode[];
  ghosts?: GhostNode[];
  backbone?: BackboneEdge[];
  hubs: string[];
  companyName?: string;
  /** Strongest matched ids, in landing order, for Max. */
  tourIds?: string[];
  mode?: "result" | "searching";
  litId?: string | null;
  totalItems?: number;
  /** The honest pre-filter the lit sub-web represents, written to the matrix URL params as the fade lands. */
  chipSync?: { fit: string; type: string } | null;
  onSelect?: (node: ClusterNode) => void;
  caption: string;
}

const W = 1000, H = 700, CX = W / 2, CY = H / 2;

/**
 * Deterministic cluster layout, computed once per data set: theme hubs on a ring, every dot
 * (near-field and far-field) placed around its hub by golden angle, no simulation. The far-field
 * dots continue the same per-hub index so they fan out beyond the crisp sample without overlapping it.
 */
function layout(nodes: ClusterNode[], ghosts: GhostNode[], hubs: string[]) {
  const hubPos = new Map(hubs.map((h, i) => {
    const a = (i / Math.max(1, hubs.length)) * Math.PI * 2 - Math.PI / 2;
    return [h, { x: CX + Math.cos(a) * 350, y: CY + Math.sin(a) * 235 }] as const;
  }));
  const perHub = new Map<string, number>();
  const place = (hub: string) => {
    const c = hubPos.get(hub) ?? { x: CX, y: CY };
    const j = perHub.get(hub) ?? 0; perHub.set(hub, j + 1);
    const a = j * 2.399963, r = 14 + Math.sqrt(j) * 9;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) * 0.78 };
  };
  const pos = new Map<string, { x: number; y: number }>();
  for (const n of nodes) pos.set(n.id + "::" + n.hub, place(n.hub));
  const ghostPos = ghosts.map((g) => ({ ...place(g.hub) }));
  return { hubPos, pos, ghostPos };
}

/** The dot shape per programme type, sized by a base radius. Circle = grant, square = tender, triangle = cascade. */
function shapeProps(type: ItemType, x: number, y: number, r: number) {
  if (type === "t") { const s = r * 1.6; return { tag: "rect" as const, attrs: { x: x - s / 2, y: y - s / 2, width: s, height: s, rx: Math.max(0.6, r * 0.22) } }; }
  if (type === "c") { const s = r * 1.9; return { tag: "polygon" as const, attrs: { points: `${x},${y - s * 0.62} ${x - s * 0.55},${y + s * 0.42} ${x + s * 0.55},${y + s * 0.42}` } }; }
  return { tag: "circle" as const, attrs: { cx: x, cy: y, r } };
}

/** Phases of the result-mode narration, driven by the real result-present event, not a clock. */
type Phase = "rest" | "select" | "fade" | "land";

export function ClusterGraph({ nodes, ghosts = [], backbone = [], hubs, companyName, tourIds = [], mode = "result", litId = null, totalItems, chipSync = null, onSelect, caption }: ClusterGraphProps) {
  const still = useStill();
  const [query, setQueryState] = useState("");
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageW, setStageW] = useState(0);
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const update = () => setStageW(el.clientWidth);
    update(); const ro = new ResizeObserver(update); ro.observe(el); return () => ro.disconnect();
  }, []);
  const { hubPos, pos, ghostPos } = useMemo(() => layout(nodes, ghosts, hubs), [nodes, ghosts, hubs]);
  const small = stageW > 0 && stageW < 560;
  const q = query.trim().toLowerCase();
  const hits = useMemo(() => q ? new Set(nodes.filter((n) => (n.title + " " + n.hubs.join(" ")).toLowerCase().includes(q)).map((n) => n.id)) : null, [nodes, q]);
  const keyOf = (n: ClusterNode) => n.id + "::" + n.hub;
  const matchedSet = useMemo(() => new Set(nodes.filter((n) => n.matched).map((n) => n.id)), [nodes]);
  const tourStops = useMemo(() => tourIds.flatMap((id) => { const n = nodes.find((x) => x.id === id); const p = n ? pos.get(keyOf(n)) : undefined; return n && p ? [{ n, p }] : []; }), [tourIds, nodes, pos]);
  const driftStops = useMemo(() => hubs.slice(0, 6).map((h) => hubPos.get(h)).filter(Boolean) as { x: number; y: number }[], [hubs, hubPos]);

  // --- the staged result sequence: rest -> select (tour nodes, strongest first) -> fade -> land ---
  // Driven by the result being present (this component only mounts in result mode with rows),
  // runs once per result set, and lasts about 2.4 s. The tour is the 3 strongest matches;
  // every other in-result node lights with the fade, so a large result cannot stretch the tour.
  const [phase, setPhase] = useState<Phase>(mode === "result" ? "rest" : "rest");
  const [selectStep, setSelectStep] = useState(0); // how many tour nodes Max has reached
  const seqKey = `${mode}|${tourIds.join(",")}|${matchedSet.size}|${chipSync?.fit ?? ""}|${chipSync?.type ?? ""}|${still}`;
  useEffect(() => {
    if (mode !== "result") { setPhase("rest"); setSelectStep(0); return; }
    if (still) {
      // Reduced motion: jump straight to the final state and sync the chips once, no animation.
      setPhase("land"); setSelectStep(Math.max(1, tourStops.length));
      if (chipSync) setQuery({ fit: chipSync.fit === "all" ? null : chipSync.fit, type: chipSync.type === "all" ? null : chipSync.type });
      return;
    }
    setPhase("rest"); setSelectStep(0);
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setPhase("select"), 200));
    const n = Math.max(1, tourStops.length);
    for (let i = 0; i < n; i++) timers.push(setTimeout(() => setSelectStep(i + 1), 200 + i * 180));
    const selectEnd = 200 + n * 180;
    // the fade of the unselected overlaps the tail of the select, and the chips land with it
    timers.push(setTimeout(() => {
      setPhase("fade");
      if (chipSync) setQuery({ fit: chipSync.fit === "all" ? null : chipSync.fit, type: chipSync.type === "all" ? null : chipSync.type });
    }, Math.max(800, selectEnd + 100)));
    timers.push(setTimeout(() => setPhase("land"), 2100));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seqKey]);

  // Max drifts in searching mode; follows the select order in result mode.
  const [drift, setDrift] = useState(0);
  useEffect(() => {
    if (mode !== "searching" || still || !driftStops.length) return;
    const t = setInterval(() => setDrift((s) => (s + 1) % driftStops.length), 1900);
    return () => clearInterval(t);
  }, [mode, still, driftStops.length]);

  const maxPos = mode === "searching"
    ? (driftStops.length ? driftStops[drift % driftStops.length] : { x: CX, y: CY })
    : (tourStops.length ? tourStops[Math.min(Math.max(0, selectStep - 1), tourStops.length - 1)].p : { x: CX, y: CY });
  const toPx = (p: { x: number; y: number }) => ({ x: ((p.x * view.k + view.x) / W) * stageW, y: ((p.y * view.k + view.y) / H) * (stageW * (H / W)) });
  const maxPx = maxPos ? toPx(maxPos) : null;
  const maxPose = still || (mode === "result" && phase === "land") ? "read" : mode === "searching" ? "think" : phase === "rest" ? "idle" : "run";

  // Which near-field nodes are "selected" so far (lit to heat); the rest fade from the fade phase on.
  const reached = useMemo(() => new Set(tourStops.slice(0, selectStep).map((t) => t.n.id)), [tourStops, selectStep]);
  const faded = mode === "result" && (phase === "fade" || phase === "land");
  const labelled = new Set(tourIds.slice(0, 3));

  // --- far-field ghost: one canvas layer, repainted on layout/size change only ---
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || stageW <= 0) return;
    const h = stageW * (H / W);
    const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    cv.width = Math.round(stageW * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stageW, h);
    const sx = stageW / W, sy = h / H;
    ctx.fillStyle = "#14213D"; ctx.globalAlpha = 0.1;
    for (const p of ghostPos) {
      const x = (p.x * view.k + view.x) * sx, y = (p.y * view.k + view.y) * sy;
      ctx.beginPath(); ctx.arc(x, y, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [ghostPos, stageW, view]);

  // --- hub label placement: radial side by angle + a deterministic downward collision sweep ---
  const hubLabels = useMemo(() => {
    const raw = hubs.map((h) => {
      const c = hubPos.get(h)!;
      const ang = Math.atan2(c.y - CY, c.x - CX);
      const side: "start" | "middle" | "end" = Math.abs(c.x - CX) < 60 ? "middle" : c.x < CX ? "end" : "start";
      const above = c.y <= CY;
      const dx = side === "end" ? -14 : side === "start" ? 14 : 0;
      const dy = above ? -22 : 30;
      const text = small ? shortHub(h) : h;
      return { h, text, x: c.x + dx, y: c.y + dy, side, ang };
    }).sort((a, b) => a.y - b.y);
    // Nudge any overlapping label down (10 labels, O(n^2) is trivial and stable).
    const LINE = 17, approxW = (t: string) => t.length * (small ? 5.4 : 7.2);
    const placed: typeof raw = [];
    for (const l of raw) {
      let y = l.y;
      for (const p of placed) {
        const overlapX = Math.abs((p.x) - l.x) < (approxW(p.text) + approxW(l.text)) / 2;
        if (overlapX && Math.abs(p.y - y) < LINE) y = p.y + LINE;
      }
      // clamp into the viewBox so no label clips the stage edge, by text-anchor
      const wpx = approxW(l.text), halfW = wpx / 2;
      const lo = l.side === "start" ? 4 : l.side === "end" ? wpx + 4 : halfW + 4;
      const hi = l.side === "start" ? W - wpx - 4 : l.side === "end" ? W - 4 : W - halfW - 4;
      const x = Math.min(hi, Math.max(lo, l.x));
      placed.push({ ...l, x, y });
    }
    return placed;
  }, [hubs, hubPos, small]);

  const zoom = (f: number) => setView((v) => ({ ...v, k: Math.min(3, Math.max(0.5, v.k * f)) }));
  const full = () => { stageRef.current?.requestFullscreen?.().catch(() => {}); };

  // node labels (≤3): side-flip + a sweep that nudges the label off the nearest hub labels (hubs are the stable anchors)
  const nodeLabels = useMemo(() => {
    const picks = tourStops.filter(({ n }) => labelled.has(n.id));
    const LINE = 15, approxW = (t: string) => t.length * 5.6;
    return picks.map(({ n, p }, i) => {
      const anchor: "start" | "end" = p.x > W / 2 ? "end" : "start";
      const text = n.title.length > 30 ? n.title.slice(0, 29) + "…" : n.title;
      let y = p.y - 8 + ((i % 3) - 1) * 13;
      const lx = anchor === "end" ? p.x - 9 : p.x + 9;
      // yield to any hub label whose box overlaps this one: drop below the node instead
      for (const hl of hubLabels) {
        const overlapX = Math.abs(hl.x - lx) < (approxW(hl.text) + approxW(text)) / 2;
        if (overlapX && Math.abs(hl.y - y) < LINE + 4) y = p.y + 22;
      }
      return { id: n.id, x: lx, y, anchor, text };
    });
  }, [tourStops, labelled, hubLabels]);

  // backbone stroke width on a sqrt scale; drop the light pairs on the small canvas
  const maxWeight = backbone.length ? backbone[0].weight : 1;
  const shownBackbone = backbone.filter((e) => !small || e.weight >= 20);
  const litThemes = useMemo(() => new Set(nodes.filter((n) => reached.has(n.id)).flatMap((n) => n.hubs)), [nodes, reached]);

  // fill for a near-field node: theme hue at rest; blue heat once Max reaches it, and for
  // every in-result node once the fade lands. Before that, in-result nodes still show their theme.
  const isLit = (n: ClusterNode) => (mode === "result" && n.matched && (faded || reached.has(n.id)));
  const statusText = mode === "searching"
    ? "Searching the database — Max is looking, nothing is selected yet"
    : phase === "rest" ? `Full database${totalItems ? ` — ${totalItems.toLocaleString("en-GB")} programmes` : ""}`
    : phase === "select" ? `Selecting matches — Max reached ${selectStep} of ${tourStops.length} strongest`
    : phase === "fade" ? "Narrowing to your result — the rest fade, not rejected"
    : `Done — ${matchedSet.size} in your result, shown in blue; the rest were searched and are not in this result`;
  const working = !still && (mode === "searching" || phase === "select" || phase === "fade");
  // dynamic-island phase for the status pill (cult-ui, rebuilt): searching -> selecting -> done.
  const islandPhase = mode === "searching" ? "searching" : phase === "rest" || phase === "select" ? "selecting" : phase === "fade" ? "selecting" : "done";

  return (
    <div>
      <div className={styles.tools}>
        <label className={styles.search}>Search the graph
          <input type="search" value={query} onChange={(e) => setQueryState(e.target.value)} placeholder="Programme, theme or place" />
        </label>
        <span className={styles.count} role="status">{hits ? `${hits.size} of ${nodes.length} nodes match` : totalItems ? `${nodes.length} in focus of ${totalItems.toLocaleString("en-GB")}` : `${nodes.length} nodes`}</span>
        <span className={styles.zoomBtns}>
          <button type="button" onClick={() => zoom(1.25)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => zoom(0.8)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => setView({ k: 1, x: 0, y: 0 })}>Reset view</button>
          <button type="button" onClick={full}>Open full screen</button>
        </span>
      </div>
      <p className={`${styles.statusPill} ${styles["island_" + islandPhase]} ${working ? styles.statusWorking : ""}`} role="status" aria-live="polite" data-phase={islandPhase}>
        <span className={styles.statusDot} aria-hidden="true" />
        <span className={styles.statusText}>{statusText}</span>
      </p>
      <div ref={stageRef} className={styles.stage} tabIndex={0} role="application"
        aria-label={mode === "result" ? "Cluster graph of the funding database with your matched programmes" : "Cluster graph of the funding database while we search"}
        onKeyDown={(e) => {
          const pan = 45;
          if (e.key === "ArrowLeft") { e.preventDefault(); setView((v) => ({ ...v, x: v.x + pan })); }
          else if (e.key === "ArrowRight") { e.preventDefault(); setView((v) => ({ ...v, x: v.x - pan })); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setView((v) => ({ ...v, y: v.y + pan })); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setView((v) => ({ ...v, y: v.y - pan })); }
          else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoom(1.2); }
          else if (e.key === "-") { e.preventDefault(); zoom(0.85); }
        }}>
        <canvas ref={canvasRef} className={styles.ghost} aria-hidden="true" />
        <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {/* backbone: aggregated cross-theme edges, hub-centroid to hub-centroid, weight-scaled, drawn first */}
            {mode === "result" && shownBackbone.map((e) => {
              const a = hubPos.get(e.a), b = hubPos.get(e.b); if (!a || !b) return null;
              const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
              const cx = mx + (CX - mx) * 0.22, cy = my + (CY - my) * 0.22;
              const bothLit = litThemes.has(e.a) && litThemes.has(e.b);
              const anyFaded = faded && !bothLit;
              return (
                <path key={"bb" + e.a + e.b} className={`${styles.backbone} ${bothLit ? styles.backboneLit : ""} ${anyFaded ? styles.backboneFaded : ""}`}
                  d={`M${a.x} ${a.y}Q${cx} ${cy} ${b.x} ${b.y}`} style={{ strokeWidth: 0.4 + Math.sqrt(e.weight / maxWeight) * 2 }}>
                  <title>{`${e.weight} programmes sit in both ${e.a} and ${e.b}`}</title>
                </path>
              );
            })}
            {/* hub spokes: layout scaffolding, very faint */}
            {nodes.map((n) => { const p = pos.get(keyOf(n)); const c = hubPos.get(n.hub); return p && c ? <line key={"e" + keyOf(n)} className={styles.edge} x1={p.x} y1={p.y} x2={c.x} y2={c.y} /> : null; })}
            {/* company -> matched edges that grow as Max reaches each */}
            {mode === "result" && tourStops.map(({ n, p }, i) => {
              const grown = still || i < selectStep;
              return (
                <line key={"g" + n.id} className={styles.grow} pathLength={1}
                  style={still ? { animation: "none", strokeDashoffset: 0 } : grown ? undefined : { animation: "none", strokeDashoffset: 1 }}
                  x1={CX} y1={CY} x2={p.x} y2={p.y} />
              );
            })}
            {mode === "result" && faded && nodes.filter((n) => n.matched && !tourIds.includes(n.id)).map((n) => { const p = pos.get(keyOf(n)); return p ? <line key={"m" + keyOf(n)} className={styles.companyEdge} x1={CX} y1={CY} x2={p.x} y2={p.y} /> : null; })}
            {hubs.map((h) => { const c = hubPos.get(h)!; const count = nodes.filter((n) => n.hub === h).length; return (
              <circle key={h} className={styles.hub} cx={c.x} cy={c.y} r={9 + Math.min(9, count / 14)} /> ); })}
            {/* near-field nodes: shape by type, theme hue at rest, blue heat when in-result, fade when unselected */}
            {nodes.map((n) => { const p = pos.get(keyOf(n)); if (!p) return null;
              const dimSearch = hits && !hits.has(n.id); const hit = hits?.has(n.id);
              const lit = isLit(n); const dropped = faded && !lit && !hit;
              const r = (litId === n.id || hit) ? 7 : lit ? 5.5 : 3.4;
              const sp = shapeProps(n.type, p.x, p.y, r);
              const cls = `${styles.node} ${lit ? styles["heat" + n.heat] : styles.rest} ${dropped ? styles.faded : ""} ${n.matched && lit ? styles.matched : ""} ${dimSearch ? styles.dim : ""} ${hit ? styles.hit : ""} ${litId === n.id ? styles.lit : ""} ${selected === n.id ? styles.hit : ""}`;
              const fill = lit || hit || litId === n.id ? undefined : themeHue(n.hub);
              const typeWord = n.type === "t" ? "Tender" : n.type === "c" ? "Cascade call" : "Grant";
              // the fade recedes as a wave outward from the company node, not as one switch
              const waveMs = dropped && !still ? Math.round(Math.min(550, Math.hypot(p.x - CX, p.y - CY) * 0.9)) : 0;
              const common = { key: keyOf(n), className: cls, style: { ...(fill ? { fill } : {}), transitionDelay: waveMs ? `${waveMs}ms` : undefined }, tabIndex: -1, role: "button", "aria-label": `${typeWord}: ${n.title}`, onClick: () => { setSelected(n.id); onSelect?.(n); } } as const;
              const title = <title>{`${typeWord}: ${n.title}`}</title>;
              if (sp.tag === "rect") return <rect {...common} {...sp.attrs}>{title}</rect>;
              if (sp.tag === "polygon") return <polygon {...common} {...sp.attrs}>{title}</polygon>;
              return <circle {...common} {...sp.attrs}>{title}</circle>;
            })}
            {nodeLabels.map((l) => (
              <text key={"l" + l.id} className={styles.nodeLabel} x={l.x} y={l.y} textAnchor={l.anchor}>{l.text}</text>
            ))}
            {/* hub labels last, with anti-collision placement + halo */}
            {hubLabels.map((l) => (
              <text key={"h" + l.h} className={styles.hubLabel} x={l.x} y={l.y} textAnchor={l.side}>{l.text}</text>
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
            <span className={styles.maxInner}><Max pose={maxPose} size={small ? 42 : 56} /></span>
          </div>
        )}
      </div>
      <div className={styles.legend}>
        <p className={styles.legendRow}><strong>Shape = type:</strong>
          <span className={styles.key}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="var(--muted)" /></svg> grant</span>
          <span className={styles.key}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="1.4" fill="var(--muted)" /></svg> tender</span>
          <span className={styles.key}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><polygon points="6,1.5 10.5,10 1.5,10" fill="var(--muted)" /></svg> cascade call</span>
        </p>
        <p className={styles.legendRow}><strong>Colour at rest = theme family</strong>
          {["Digital & IT", "Research & innovation", "Energy & environment", "Consulting & services", "Training & education", "Founding", "Investment & equipment", "Hiring & staff", "Export & markets", "Other supplies & services"].map((t) => (
            <span key={t} className={styles.key}><span className={styles.sw} style={{ background: themeHue(t) }} /> {t.replace(" & ", " and ")}</span>
          ))}
          <span className={styles.keyMeta}>grouping, not a ranking</span>
        </p>
        <p className={styles.legendRow}><strong>Colour in your result = closeness to your services</strong>
          <span className={styles.key}><span className={`${styles.sw} ${styles.heat3}`} /> in the result</span>
          <span className={styles.key}><span className={`${styles.sw} ${styles.heat2}`} /> service word in title</span>
          <span className={styles.key}><span className={`${styles.sw} ${styles.heat1}`} /> your theme / a matched theme</span>
          <span className={styles.key}><span className={`${styles.sw} ${styles.heat0}`} /> no keyword closeness</span>
          <span className={styles.key}><span className={`${styles.sw} ${styles.hitSwatch}`} /> search hit or selected</span>
        </p>
        <p className={styles.legendNote}>Colour is keyword closeness plus in-your-result. It is never the checked fit in the table, and pale or faded dots were still searched — faded means not in your result, not rejected.</p>
      </div>
      <p className={styles.caption}>{caption}</p>
    </div>
  );
}

/** Short hub label for the 390 px breakpoint: first word only (labels never clip; x is clamped to the viewBox). */
function shortHub(h: string): string {
  const first = h.split(/[ &]/)[0];
  return first.length ? first : h;
}
