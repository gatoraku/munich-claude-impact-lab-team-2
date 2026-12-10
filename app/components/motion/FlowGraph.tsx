"use client";
import { memo, useLayoutEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Background, BaseEdge, ControlButton, Controls, getSimpleBezierPath, type EdgeProps, Handle, Position, ReactFlow, ViewportPortal, type Edge, type Node, type NodeProps, type ReactFlowInstance } from "@xyflow/react";
import { Search, Orbit, Building2, Scan } from "lucide-react";
import "@xyflow/react/dist/style.css";
import Max, { useStill } from "../max/Max";
import { themeHue, type BackboneEdge, type Programme } from "./analysisData";
import { flowLayout, matchLabelOffsets, type Point } from "./flowLayout";
import s from "./flow.module.css";

const EMPTY_IDS = new Set<string>();
const EMPTY_TOUR: string[] = [];
const TYPES = { g: "Grant", t: "Tender", c: "Cascade call" };
type Mark = Node<{ p?: Programme; label?: string; title?: string; hub?: boolean; company?: boolean }, "mark">;
const Port = ({ target = false }: { target?: boolean }) => <Handle type={target ? "target" : "source"} position={target ? Position.Left : Position.Right} className={s.port} />;

const MarkNode = memo(function MarkNode({ data }: NodeProps<Mark>) {
  if (data.company) return <div className={s.company}><Port /><Building2 size={17} /><strong>{data.title}</strong></div>;
  if (data.hub) return <div className={s.hub} title={data.title}><Port /><Port target /><i /><span>{data.label}</span></div>;
  const p = data.p!;
  return <div title={TYPES[p.type] + " · " + p.title} className={s.target}>
    {p.rowId && <Port target />}
    <i className={s.shape} data-type={p.type} />
    {data.label && <span className={s.label}>{data.label}</span>}
  </div>;
});
function MatchEdge(props: EdgeProps) {
  const [path] = getSimpleBezierPath(props);
  return <BaseEdge id={props.id} path={path} pathLength={1} interactionWidth={0}
    style={props.style} className={props.animated ? s.growing : undefined} />;
}
function ThemeEdge(props: EdgeProps) {
  const [path] = getSimpleBezierPath(props);
  return <g><title>{String(props.data?.description)}</title>
    <BaseEdge id={props.id} path={path} style={props.style} interactionWidth={8} /></g>;
}
const edgeTypes = { match: MatchEdge, theme: ThemeEdge };
const nodeTypes = { mark: MarkNode };
const origin: [number, number] = [0.5, 0.5];
const home = { x: 0, y: 0, zoom: 1 };

const FarField = memo(function FarField({ points, width, height }: { points: (Point & {hit: boolean})[]; width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const cv = ref.current!;
    const scale = Math.min(devicePixelRatio, 2);
    cv.width = width * scale; cv.height = height * scale;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.scale(scale, scale); ctx.fillStyle = "#8198b7";
    for (const p of points) {
      ctx.fillStyle = p.hit ? "#ffe083" : "#8198b7";
      const size = p.hit ? 4 : 1.4;
      ctx.fillRect(p.x, p.y, size, size);
    }
  }, [points, width, height]);
  return <canvas aria-hidden="true" ref={ref} className={s.far} style={{width, height}} />;
});

interface Props {
  programmes: Programme[]; hubs: string[]; backbone: BackboneEdge[]; company: string; built: string;
  source?: string; mode?: "result" | "searching"; active?: Set<string>; tourIds?: string[];
  picked?: string; litId?: string | null; onSelect?: (p: Programme) => void; onLand?: () => void; filters?: ReactNode;
}

export function FlowGraph({ programmes, hubs, backbone, company, built, source = "Database snapshot", mode = "result",
  active = EMPTY_IDS, tourIds = EMPTY_TOUR, litId, picked, onSelect, onLand, filters }: Props) {
  const still = useStill();
  const holder = useRef<HTMLDivElement>(null);
  const api = useRef<ReactFlowInstance<Mark, Edge> | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = holder.current!;
    const resize = () => setSize({width: el.clientWidth, height: el.clientHeight});
    resize();
    const observer = new ResizeObserver(resize); observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const {width, height} = size;
  const small = width < 600;
  const layout = useMemo(() => flowLayout(programmes, hubs, width, height), [programmes, hubs, width, height]);
  const [query, setQuery] = useState("");
  const q = query.toLowerCase().trim();
  const flowId = useId();
  const [step, setStep] = useState(0);
  const [arrivals, setArrivals] = useState(0);
  const [drift, setDrift] = useState(0);
  const result = mode === "result";
  // A sequence belongs to the arriving result. Filter changes update the scene in place.
  useLayoutEffect(() => {
    if (!result) {
      if (still) return;
      const timer = setInterval(() => setDrift(i => i + 1), 1900);
      return () => clearInterval(timer);
    }
    if (still) { setStep(5); onLand?.(); return; }
    setStep(0); setArrivals(0);
    const timers = [500, 930, 1360, 1810, 2420].map((ms, i) => setTimeout(() => {
      setStep(i + 1);
      if (i === 3) onLand?.();
    }, ms));
    for (let i = 0; i < 3; i++) timers.push(setTimeout(() => setArrivals(i + 1), 850 + i * 430));
    return () => timers.forEach(clearTimeout);
  }, [result, still, onLand, programmes]);
  const phase = result && still ? 5 : step;
  const faded = result && phase >= 4;
  const matches = layout.points.filter(({p}) => p.rowId && active.has(p.rowId));
  const tour = tourIds.flatMap(id => matches.find(({p}) => p.rowId === id) ?? []);
  const destination = result ? (phase >= 5 ? tour[0] : tour[Math.min(phase, tour.length) - 1])?.pos
    : layout.centres.get(hubs[drift % hubs.length]);
  const maxPos = destination ?? layout.centre;
  const fields = useMemo(() => {
    const hits = new Set<string>();
    const far: (Point & {hit: boolean})[] = [];
    let promoted = 0;
    const near = layout.points.filter(({p, near, pos}) => {
      const hit = q && [p.title, p.funder, ...p.hubs].join(" ").toLowerCase().includes(q);
      if (hit) hits.add(p.id);
      if (near) return true;
      if (hit && promoted < 120) { promoted++; return true; }
      far.push({...pos, hit: !!hit});
      return false;
    });
    return {near, far, hits};
  }, [layout, q]);
  const flowNodes = useMemo((): Mark[] => {
    const anchors: Mark[] = [...layout.centres].map(([hub, position]) => ({
      id: hub, type: "mark", position, width: 12, height: 12, zIndex: 4, data: { hub: true, title: hub, label: small ? hub.split(" ")[0] : hub },
      style: {color: themeHue(hub)},
    }));
    anchors.push({id: "company", type:"mark", position:layout.centre, width:32, height:32, zIndex:5, data:{company:true, title: company}});
    const labelOffsets = matchLabelOffsets(layout, tourIds, small);
    return anchors.concat(fields.near.map(({p, pos}) => {
      const rank = tourIds.indexOf(p.rowId ?? "");
      const selected = !!p.rowId && active.has(p.rowId) && (faded || (rank >= 0 && arrivals > rank));
      const hit = fields.hits.has(p.id) || picked === p.id || (litId && litId === p.rowId);
      const tint = hit ? "#ffe083" : selected ? ["#75b4fd","#98caff","#c2e5ff","#c2e5ff"][p.heat] : themeHue(p.hub);
      return {id:p.id, type:"mark" as const, position:pos, width:14, height:14, zIndex: selected || hit ? 6 : 1,
        className:[selected && s.selected, hit && s.hit, q && !hit && s.dim, faded && !selected && !hit && s.faded].filter(Boolean).join(" "),
        style: {"--label-dy": (labelOffsets.get(p.id) ?? 0) + "px", "--ink-dot":tint, "--wave":Math.round(Math.hypot(pos.x-width/2,pos.y-height/2)*0.7)+"ms"} as CSSProperties,
        ariaLabel:TYPES[p.type] + " · " + p.title, data:{p, label:selected && rank >= 0 ? p.title : undefined}};
    }));
  }, [layout, small, company, fields, tourIds, active, picked, litId, faded, arrivals, q, width, height]);
  const edges: Edge[] = backbone.filter(e => !small || e.weight >= 20).map(e => ({
    id:e.a+"~"+e.b, source:e.a, target:e.b, type:"theme", data:{description:e.weight+" programmes share "+e.a+" and "+e.b},
    style:{stroke:"#849cc2", strokeOpacity: faded ? 0.16 : 0.3, strokeWidth:0.45 + Math.sqrt(e.weight)*0.12},
  }));
  for (const {p} of matches) {
    if (!result) continue;
    edges.push({id:"match-"+p.id, source:"company", target:p.id, type:"match",
      animated: !still && phase < 5, style:{stroke:"#86bdff",strokeWidth:1.9}});
  }
  const total = programmes.filter(p => !p.external).length;
  const extra = matches.filter(({p}) => p.external).length;
  const select = (p: Programme) => onSelect?.(p);
  return <section className={s.atlas} aria-label="Funding database graph" data-phase={result ? phase : "searching"}>
    <header className={s.header}><div><h3><Orbit size={23} />Funding atlas</h3><p>{total.toLocaleString("en-GB")} programmes · {hubs.length} themes · {backbone.length} connections</p></div>
      <label className={s.search}><Search size={16} /><input type="search" placeholder="Find a programme or theme" aria-label="Search funding graph" value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") { const first = fields.near.find(v => fields.hits.has(v.p.id)); if (first) select(first.p); } }} /></label></header>
    <div ref={holder} className={s.stage} tabIndex={0} role="region" aria-label="Programme map. Arrow keys pan the map."
      onKeyDown={e => {
        if (e.target !== e.currentTarget || !api.current) return;
        const offsets: Record<string, Point> = { ArrowLeft:{x:50,y:0}, ArrowRight:{x:-50,y:0}, ArrowUp:{x:0,y:50}, ArrowDown:{x:0,y:-50} };
        const delta = offsets[e.key];
        if (!delta) return;
        e.preventDefault();
        const v = api.current.getViewport();
        api.current.setViewport({...v, x:v.x + delta.x, y:v.y + delta.y});
      }}>
      {width > 0 && <ReactFlow<Mark, Edge> id={flowId} edgeTypes={edgeTypes} nodes={flowNodes} edges={edges} nodeTypes={nodeTypes} nodeOrigin={origin}
        onlyRenderVisibleElements nodesConnectable={false} nodesDraggable={false} nodesFocusable={false} edgesFocusable={false} elementsSelectable={false}
        minZoom={0.45} maxZoom={5} onInit={instance => { api.current = instance; }} onNodeClick={(_, n) => { if (n.data.p) select(n.data.p); }}>
        <Background gap={24} size={1} color="#304460" />
        <ViewportPortal><FarField width={width} height={height} points={fields.far} />
          <div className={s.guide} style={{transform:`translate(${maxPos.x}px, ${maxPos.y}px)`}}><Max pose={result ? phase === 5 ? "read" : phase ? "run" : "idle" : "think"} size={small ? 34 : 46} /></div>
        </ViewportPortal>
        <Controls orientation="horizontal" showInteractive={false} showFitView={false}>
          <ControlButton aria-label="Reset graph view" title="Reset graph view" onClick={() => api.current?.setViewport(home, {duration:still ? 0 : 240})}>
            <Scan size={15} />
          </ControlButton>
        </Controls>
      </ReactFlow>}
      <span className={s.source}>{source}</span>
      <output className={s.status}>{q ? fields.hits.size + " search hits" : !result ? "Exploring themes" : faded ? matches.length + " in your result" : phase ? "Connecting matches" : "Full snapshot"}</output>
    </div>
    {filters && <div className={s.filters}>{filters}</div>}
    <div className={s.legend}><div className={s.keys}>{(["g","t","c"] as const).map(type => <span key={type}><i className={s.shape} data-type={type} />{TYPES[type]}</span>)}<span className={s.heat}>Blue · in result</span></div>
      <p>Theme colours group the database. Brighter blues mark closer service keywords within the result. Grey programmes are outside this selection. Fit is checked in the table.</p>
      <small>Snapshot {built} · {fields.near.filter(({p}) => !p.external).length} in focus{extra > 0 && ` · ${extra} result records outside the snapshot`}</small></div>
  </section>;
}
