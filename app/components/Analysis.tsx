"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode, type CSSProperties } from "react";
import type { MatrixRow } from "@/lib/matrix";
import { FlowGraph } from "./motion/FlowGraph";
import { SafeLink } from "./ui";
import { buildGraphView, matchedThemesForServices, pipelineStats, topLabels, type GraphFile, type Programme } from "./motion/analysisData";

function useGraph() {
  const [data, setData] = useState<GraphFile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/data/graph.json")
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: GraphFile) => { if (live) setData(d); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  return { data, failed };
}

const EMPTY_ROWS: MatrixRow[] = [];
const EMPTY_SERVICES: string[] = [];

const MARK_WORD: Record<string, string> = { met: "Met", ask: "To confirm", missing: "Not met" };

/** The cluster stage: the whole snapshot, the company node, its growing edges, and Max landing on the strongest matches. */
export function Analysis({ company, profileLines = [], rows, litId = null, onLit, filteredRows = rows, filters, onLand, source = "Saved result" }: { filteredRows?: MatrixRow[]; filters?: ReactNode; onLand?: () => void; source?: string; company: string; profileLines?: string[]; rows: MatrixRow[]; litId?: string | null; onLit?: (id: string | null) => void }) {
  const { data, failed } = useGraph();
  const [selected, setSelected] = useState<Programme | null>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { if (selected) panel.current?.focus(); }, [selected]);
  const stats = pipelineStats(rows);
  const servicesLine = profileLines.find((l) => l.startsWith("Services:"));
  const serviceList = useMemo(() => servicesLine ? servicesLine.slice("Services:".length).split(",").map((x) => x.trim()).filter(Boolean) : EMPTY_SERVICES, [servicesLine]);
  const topServices = serviceList.slice(0, 3);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const view = useMemo(() => (data ? buildGraphView(data, serviceList, rows, source === "Demo result") : null), [data, serviceList, rows, source]);
  const tourRows = useMemo(() => topLabels(filteredRows, 3), [filteredRows]);
  const active = useMemo(() => new Set(filteredRows.map(r => r.id)), [filteredRows]);
  const tourIds = useMemo(() => tourRows.map(r => r.id), [tourRows]);
  const selRow = selected?.rowId ? rowById.get(selected.rowId) : undefined;

  return (
    <section className="analysis" aria-labelledby="analysis-head">
      <h2 id="analysis-head" className="rule-title"><span>How we analysed it</span></h2>
      <p className="analysis-companyline">
        <strong>{company || "Your company"}</strong>
        {profileLines.filter((l) => l !== servicesLine).map((l) => <span key={l}> · {l}</span>)}
        {topServices.length > 0 && <span> · Top services: {topServices.join(", ")}</span>}
      </p>
      {failed && <p role="alert">The database graph data could not be loaded. The table below still holds every result.</p>}
      {!data && !failed && <p role="status">Loading the database graph…</p>}
      {data && view && (
        <>
          <FlowGraph {...view} company={company} tourIds={tourIds} active={active} source={source}
            litId={litId} picked={selected?.id} onSelect={setSelected} onLand={onLand} filters={filters} built={data.built} />
          {selected && (
            <aside ref={panel} tabIndex={-1} className="analysis-panel" aria-label="Programme in the graph">
              <h3>{selected.title}</h3>
              <p className="analysis-row-meta">{selected.funder || "Funder not named"} · {selected.external ? "Matrix result outside the snapshot" : selected.hub || "No theme assigned"} · {selected.deadline ? `Deadline ${selected.deadline}` : "No deadline given"}</p>
              {selected.url && <p><SafeLink href={selected.url}>Programme source</SafeLink></p>}
              {selRow ? (
                <>
                  <p><strong>Why it relates:</strong> {selRow.headline}. From your result row:</p>
                  {selRow.marks.length > 0 ? (
                    <ul className="analysis-lines">{selRow.marks.slice(0, 8).map((m, i) => <li key={i}>{m.requirement} — {MARK_WORD[m.status] ?? m.status}</li>)}</ul>
                  ) : <p>No requirements were verified for this row.</p>}
                  <p><a href="#matrix-table">See it in the table below</a></p>
                </>
              ) : <p>Not in your shortlist. It is part of the database snapshot, so it was in the field that was searched.</p>}
              <button type="button" className="btn btn-quiet" onClick={() => setSelected(null)}>Close panel</button>
            </aside>
          )}
          {tourRows.length > 0 && (
            <div className="match-stack" aria-label="Strongest matches Max lands on">
              <p className="match-stack-head">Strongest {tourRows.length === 1 ? "match" : "matches"} in this selection</p>
              <div className="match-stack-cards">
                {tourRows.map((r, i) => (
                  <article key={r.id} className="match-card" style={{ "--stack-i": i } as CSSProperties}
                    onMouseEnter={() => onLit?.(r.id)} onMouseLeave={() => onLit?.(null)}>
                    <p className="match-card-kind">{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? ` · ${r.level}` : ""} · {r.org}</p>
                    <h3>{r.title}</h3>
                    <p>{r.headline}</p>
                    <p className="match-card-meta">{r.deadline ? `Deadline ${r.deadline}` : "No deadline given"} · <a href="#matrix-table">See it in the table</a></p>
                  </article>
                ))}
              </div>
            </div>
          )}
          <details className="analysis-textalt">
            <summary>Matched programmes as a text list ({rows.length})</summary>
            <ol className="analysis-rows">
              {rows.map((r) => (
                <li key={r.kind + ":" + r.id} onMouseEnter={() => onLit?.(r.id)} onMouseLeave={() => onLit?.(null)} onFocus={() => onLit?.(r.id)} onBlur={() => onLit?.(null)} tabIndex={0}>
                  <span className="analysis-row-title">{r.title}</span>
                  <span className="analysis-row-meta">{r.headline} · {view.programmes.some(n => n.rowId === r.id && !n.external) ? "in the snapshot" : "separate result record"}</span>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
      <ol className="analysis-steps" aria-label="How the result was built">
        <li><strong>1. Profile approved</strong><span>{company || "Your company"}{topServices.length ? " — " + topServices.join(", ") : ""}</span></li>
        <li><strong>2. Database searched</strong><span className="num">{data ? `${data.counts.grants.toLocaleString("en-GB")} grants, ${data.counts.cascade} cascade calls, ${data.counts.tenders} tenders in the snapshot` : "snapshot counts loading"}</span></li>
        <li><strong>3. Shortlist read</strong><span className="num">{stats.rows} {stats.rows === 1 ? "programme" : "programmes"} in the table</span></li>
        <li><strong>4. Requirements checked</strong><span className="num">{stats.marks} checked · {stats.verified} verified · {stats.toConfirm} still to confirm · {stats.notMet} not met</span></li>
      </ol>
      <p className="analysis-note">Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice.</p>
    </section>
  );
}

/** Loading stage B: the same cluster, Max searching. Only real events move this screen; the graph shows no progress. */
export function LookingMap({ company, services }: { company?: string; services?: string[] }) {
  const { data, failed } = useGraph();
  const [stored, setStored] = useState<{ company: string; services: string[] } | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("matrix-session");
      const p = raw ? JSON.parse(raw)?.profile : null;
      if (p && typeof p.companyName === "string" && Array.isArray(p.services)) setStored({ company: p.companyName, services: p.services.filter((x: unknown): x is string => typeof x === "string") });
    } catch { /* storage unavailable: the unmarked field below still shows where we look */ }
  }, []);
  const svc = services ?? stored?.services ?? EMPTY_SERVICES;
  const view = useMemo(() => (data ? buildGraphView(data, svc, EMPTY_ROWS) : null), [data, svc]);
  const matched = useMemo(() => (data ? matchedThemesForServices(svc, data.hubs) : []), [data, svc]);
  if (failed) return <p className="analysis-note">The database graph data could not be loaded. The check continues without the picture.</p>;
  if (!data || !view) return <p role="status">Loading the database graph…</p>;
  return (
    <div className="analysis-looking">
      <p className="load-caption">Where we are looking</p>
      <FlowGraph {...view} company={company ?? stored?.company ?? "Your company"} mode="searching" built={data.built} />
      <p className="analysis-note">Max is exploring the snapshot while the check runs. {matched.length > 0 && "Themes matching your services include " + matched.join(", ") + "."}</p>
    </div>
  );
}
