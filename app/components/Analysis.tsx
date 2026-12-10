"use client";
import { ArrowUp, CalendarClock, CircleHelp, Coins, Compass, FileText, Landmark } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { MatrixRow } from "@/lib/matrix";
import { ClusterGraph, type ClusterNode } from "./motion/ClusterGraph";
import { backboneEdges, matchedThemesForServices, pipelineStats, relevanceTier, themeHubsOf, topLabels, type BackboneEdge, type GraphHubLike, type GraphItemLike, type ItemType } from "./motion/analysisData";

interface GraphFile { built: string; counts: { grants: number; cascade: number; tenders: number }; hubs: GraphHubLike[]; items: GraphItemLike[] }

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

const NODE_CAP = 900;
/** A ghost mark in the far field: every item not in the near-field sample, carrying only its hub for layout. */
export interface GhostNode { id: string; hub: string; type: ItemType }
const typeOf = (it: GraphItemLike): ItemType => (it.k === "t" || it.k === "c" ? it.k : "g");

function buildNodes(data: GraphFile, services: string[], rowById: Map<string, MatrixRow>) {
  const matchedIds = new Set([...rowById.keys()].filter((id) => data.items.some((i) => i.id === id)));
  const matchedHubs = new Set(data.items.filter((i) => matchedIds.has(i.id)).flatMap((i) => themeHubsOf(i, data.hubs)));
  const primary = (it: GraphItemLike) => themeHubsOf(it, data.hubs)[0] ?? "Other supplies & services";
  const allHubs = (it: GraphItemLike) => it.h.map((i) => data.hubs[i]?.label).filter((l): l is string => Boolean(l));
  const groups = new Map<string, GraphItemLike[]>();
  for (const it of data.items) (groups.get(primary(it)) ?? groups.set(primary(it), []).get(primary(it))!).push(it);
  const picked: GraphItemLike[] = []; const seen = new Set<string>();
  const take = (it: GraphItemLike) => { if (picked.length < NODE_CAP && !seen.has(it.id)) { picked.push(it); seen.add(it.id); } };
  // Matched programmes first so their edges always have an endpoint...
  for (const it of data.items.filter((i) => matchedIds.has(i.id))) take(it);
  // ...then round-robin per hub so no theme is silently emptied.
  let added = true;
  while (picked.length < NODE_CAP && added) { added = false; for (const g of groups.values()) { const n = g.find((i) => !seen.has(i.id)); if (n && picked.length < NODE_CAP) { take(n); added = true; } } }
  const nodes: ClusterNode[] = picked.map((it) => {
    const row = rowById.get(it.id);
    return { id: it.id, title: it.t, hub: primary(it), hubs: allHubs(it), type: typeOf(it), funder: it.f, deadline: it.d || null, heat: relevanceTier(it, data.hubs, services, matchedIds, matchedHubs), matched: Boolean(row), fit: row?.fit };
  });
  // Far field: every remaining item as a ghost mark, so all items (not just the sample) stay on stage.
  const ghosts: GhostNode[] = data.items.filter((it) => !seen.has(it.id)).map((it) => ({ id: it.id, hub: primary(it), type: typeOf(it) }));
  // Draw ALL ten theme hubs, in snapshot order, so every backbone edge has both endpoints even if a hub's sampled dots are few.
  const hubLabels = data.hubs.filter((h) => h.kind === "theme").map((h) => h.label);
  const backbone = backboneEdges(data.items, data.hubs);
  return { nodes, ghosts, hubLabels, backbone, inGraph: matchedIds.size };
}

const MARK_WORD: Record<string, string> = { met: "Met", ask: "To confirm", missing: "Not met" };

/** The cluster stage: the whole snapshot, the company node, its growing edges, and Max landing on the strongest matches. */
export function Analysis({ company, profileLines = [], rows, litId = null, onLit }: { company: string; profileLines?: string[]; rows: MatrixRow[]; litId?: string | null; onLit?: (id: string | null) => void }) {
  const { data, failed } = useGraph();
  const [selected, setSelected] = useState<ClusterNode | null>(null);
  const stats = pipelineStats(rows);
  const servicesLine = profileLines.find((l) => l.startsWith("Services:"));
  const serviceList = servicesLine ? servicesLine.slice("Services:".length).split(",").map((x) => x.trim()).filter(Boolean) : [];
  const topServices = serviceList.slice(0, 3);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const view = useMemo(() => (data ? buildNodes(data, serviceList, rowById) : null), [data, serviceList, rowById]);
  const tourIds = useMemo(() => topLabels(rows.filter((r) => view?.nodes.some((n) => n.id === r.id)), 3).map((r) => r.id), [rows, view]);
  const tourRows = useMemo(() => tourIds.map((id) => rowById.get(id)).filter((r): r is MatrixRow => Boolean(r)), [tourIds, rowById]);
  const selRow = selected ? rowById.get(selected.id) : undefined;

  // The pre-filter the lit sub-web represents, honest: Fit → "fits" only if every matched row is likely/possible;
  // Type → stays "all" when the result has both grants and tenders, else the single kind. Never a state the result does not satisfy.
  const chipSync = useMemo(() => {
    if (!view || view.inGraph === 0) return null;
    const inGraph = rows.filter((r) => view.nodes.some((n) => n.id === r.id));
    const fits = inGraph.length > 0 && inGraph.every((r) => r.fit === "likely" || r.fit === "possible");
    const kinds = new Set(inGraph.map((r) => r.kind));
    const type = kinds.size === 1 ? [...kinds][0] : "all";
    return { fit: fits ? "fits" : "all", type };
  }, [rows, view]);

  return (
    <section className="analysis" aria-labelledby="analysis-head">
      <h2 id="analysis-head" className="rule-title"><span>How we analysed it</span></h2>
      <p className="analysis-companyline">
        <strong>{company || "Your company"}</strong>
        {profileLines.filter((l) => l !== servicesLine).map((l) => <span key={l}> · {l}</span>)}
        {topServices.length > 0 && <span> · Top services: {topServices.join(", ")}</span>}
      </p>
      {failed && <p role="alert">The database graph data could not be loaded. The table above still holds every result.</p>}
      {!data && !failed && <p role="status">Loading the database graph…</p>}
      {data && view && (
        <>
          <ClusterGraph
            nodes={view.nodes} ghosts={view.ghosts} backbone={view.backbone} hubs={view.hubLabels} companyName={company || "Your company"} tourIds={tourIds} litId={litId}
            totalItems={data.items.length} chipSync={chipSync}
            onSelect={setSelected}
            caption={`${view.inGraph} of your ${rows.length} results, among ${data.items.length.toLocaleString("en-GB")} saved programmes. Faded dots are not in your result.`}
          />
          {tourRows.length > 0 && (
            <div className="match-stack" aria-label="Strongest matches Max lands on">
              <p className="match-stack-head"><Compass size={20} aria-hidden="true" />Look here first</p>
              <div className="match-stack-cards">
                {tourRows.map((r, i) => (
                  <article key={r.id} className="match-card" style={{ "--stack-i": i } as CSSProperties}
                    onMouseEnter={() => onLit?.(r.id)} onMouseLeave={() => onLit?.(null)}>
                    <p className="mc-top"><span className="mc-no">{i + 1}</span><span className="mc-tag">{r.kind === "grant" ? <Coins size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? `, ${r.level}` : ""}</span></p>
                    <h3>{r.title}</h3>
                    <ul className="mc-facts">
                      <li><Landmark size={16} aria-hidden="true" />{r.org}</li>
                      <li><CircleHelp size={16} aria-hidden="true" />{r.headline}</li>
                      <li><CalendarClock size={16} aria-hidden="true" />{r.deadline ? `Deadline ${r.deadline}` : "No deadline given"}</li>
                    </ul>
                    <a className="mc-go" href="#matrix-table">See it in the table<ArrowUp size={16} aria-hidden="true" /></a>
                  </article>
                ))}
              </div>
            </div>
          )}
          {selected && (
            <aside className="analysis-panel" aria-label="Programme in the graph">
              <h3>{selected.title}</h3>
              <p className="analysis-row-meta">{selected.funder || "Funder not named"} · Theme: {selected.hub} · Hubs: {selected.hubs.join(", ") || "none"}{selected.deadline ? ` · Deadline ${selected.deadline}` : ""}</p>
              {selRow ? (
                <>
                  <p><strong>Why it relates:</strong> {selRow.headline}. From your result row:</p>
                  {selRow.marks.length > 0 ? (
                    <ul className="analysis-lines">{selRow.marks.slice(0, 8).map((m, i) => <li key={i}>{m.requirement} — {MARK_WORD[m.status] ?? m.status}</li>)}</ul>
                  ) : <p>No requirements were verified for this row.</p>}
                  <p><a href="#matrix-table">See it in the table</a></p>
                </>
              ) : <p>Not in your shortlist. It is part of the database snapshot, so it was in the field that was searched.</p>}
              <button type="button" className="btn btn-quiet" onClick={() => setSelected(null)}>Close panel</button>
            </aside>
          )}
          <details className="analysis-textalt">
            <summary>Matched programmes as a text list ({rows.length})</summary>
            <ol className="analysis-rows">
              {rows.map((r) => (
                <li key={r.kind + ":" + r.id} onMouseEnter={() => onLit?.(r.id)} onMouseLeave={() => onLit?.(null)} onFocus={() => onLit?.(r.id)} onBlur={() => onLit?.(null)} tabIndex={0}>
                  <span className="analysis-row-title">{r.title}</span>
                  <span className="analysis-row-meta">{r.headline} · {view.nodes.some((n) => n.id === r.id) ? "in the snapshot, edge drawn" : "not in the snapshot, no edge"}</span>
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
  const svc = services ?? stored?.services ?? [];
  const view = useMemo(() => (data ? buildNodes(data, svc, new Map()) : null), [data, svc]);
  const matched = useMemo(() => (data ? matchedThemesForServices(svc, data.hubs) : []), [data, svc]);
  if (failed) return <p className="analysis-note">The database graph data could not be loaded. The check continues without the picture.</p>;
  if (!data || !view) return <p role="status">Loading the database graph…</p>;
  return (
    <div className="analysis-looking">
      <p className="load-caption">Where we are looking</p>
      <ClusterGraph
        nodes={view.nodes} ghosts={view.ghosts} backbone={view.backbone} hubs={view.hubLabels} mode="searching" totalItems={data.items.length}
        caption={company ? "" : `Max looks through ${data.items.length.toLocaleString("en-GB")} saved programmes while the real check runs. This picture doesn’t show the progress.${matched.length ? " Themes close to your services: " + matched.join(", ") + "." : ""}`}
      />
    </div>
  );
}
