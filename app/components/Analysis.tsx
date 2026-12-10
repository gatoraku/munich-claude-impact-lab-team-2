"use client";
import { useEffect, useMemo, useState } from "react";
import type { MatrixRow } from "@/lib/matrix";
import { ClusterGraph, type ClusterNode } from "./motion/ClusterGraph";
import { matchedThemesForServices, pipelineStats, relevanceTier, themeHubsOf, topLabels, type GraphHubLike, type GraphItemLike } from "./motion/analysisData";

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

const NODE_CAP = 850;
function buildNodes(data: GraphFile, services: string[], rowById: Map<string, MatrixRow>) {
  const matchedIds = new Set([...rowById.keys()].filter((id) => data.items.some((i) => i.id === id)));
  const matchedHubs = new Set(data.items.filter((i) => matchedIds.has(i.id)).flatMap((i) => themeHubsOf(i, data.hubs)));
  const primary = (it: GraphItemLike) => themeHubsOf(it, data.hubs)[0] ?? "Other supplies & services";
  const allHubs = (it: GraphItemLike) => it.h.map((i) => data.hubs[i]?.label).filter((l): l is string => Boolean(l));
  const groups = new Map<string, GraphItemLike[]>();
  for (const it of data.items) (groups.get(primary(it)) ?? groups.set(primary(it), []).get(primary(it))!).push(it);
  const picked: GraphItemLike[] = []; const seen = new Set<string>();
  const take = (it: GraphItemLike) => { if (picked.length < NODE_CAP && !seen.has(it.id)) { picked.push(it); seen.add(it.id); } };
  for (const it of data.items.filter((i) => matchedIds.has(i.id))) take(it);
  let added = true;
  while (picked.length < NODE_CAP && added) { added = false; for (const g of groups.values()) { const n = g.find((i) => !seen.has(i.id)); if (n && picked.length < NODE_CAP) { take(n); added = true; } } }
  const nodes: ClusterNode[] = picked.map((it) => {
    const row = rowById.get(it.id);
    return { id: it.id, title: it.t, hub: primary(it), hubs: allHubs(it), funder: it.f, deadline: it.d || null, heat: relevanceTier(it, data.hubs, services, matchedIds, matchedHubs), matched: Boolean(row), fit: row?.fit };
  });
  const hubLabels = data.hubs.filter((h) => h.kind === "theme").map((h) => h.label).filter((l) => nodes.some((n) => n.hub === l));
  return { nodes, hubLabels, inGraph: matchedIds.size };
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
  const selRow = selected ? rowById.get(selected.id) : undefined;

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
          <ClusterGraph
            nodes={view.nodes} hubs={view.hubLabels} companyName={company || "Your company"} tourIds={tourIds} litId={litId} showEdges
            hubEdges={[...new Set(view.nodes.filter((n) => n.matched).map((n) => n.hub))]}
            onSelect={setSelected}
            caption={`The graph opens calm, nodes only; because this analysis is finished, edges have grown from your company to its matches and the colour has graded in. The whole snapshot as one cluster: ${view.nodes.length} of ${data.items.length.toLocaleString("en-GB")} programme nodes drawn (snapshot built ${data.built}: ${data.counts.grants.toLocaleString("en-GB")} grants, ${data.counts.cascade} cascade calls, ${data.counts.tenders} tenders), grouped around their theme hubs. Your company node sits in the middle; edges grow to the ${view.inGraph} of ${rows.length} matched programmes in the snapshot, then to the themes your services match. Dot colour grades keyword closeness to your services, strongest for programmes in your result; it is not the checked fit in the table, and pale dots were still searched. Max lands on the three strongest matches; he is a guide, never a rating. Snapshot, not a live count.`}
          />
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
                  <p><a href="#matrix-table">See it in the table below</a></p>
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
  const knownName = company ?? stored?.company;
  const view = useMemo(() => (data ? buildNodes(data, svc, new Map()) : null), [data, svc]);
  const matched = useMemo(() => (data ? matchedThemesForServices(svc, data.hubs) : []), [data, svc]);
  if (failed) return <p className="analysis-note">The database graph data could not be loaded. The check continues without the picture.</p>;
  if (!data || !view) return <p role="status">Loading the database graph…</p>;
  return (
    <div className="analysis-looking">
      <p className="load-caption">Where we are looking</p>
      <ClusterGraph
        nodes={view.nodes} hubs={view.hubLabels} mode="searching" companyName={knownName} showEdges hubEdges={matched}
        caption={`The graph opens calm, nodes only; because the analysis is running, edges grow from your company node to the themes your services match, then the colour grades in. Max is looking through the snapshot cluster (${view.nodes.length} nodes drawn from ${data.items.length.toLocaleString("en-GB")}, built ${data.built}) while the real check runs. This picture shows where we look, not how far the check has got: nothing here is progress. ${matched.length ? "Themes matched by your service words: " + matched.join(", ") + "." : "No theme matched your service words by keyword; the search still covers every theme."}`}
      />
    </div>
  );
}
