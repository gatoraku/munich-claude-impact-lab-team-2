"use client";
import { useEffect, useMemo, useState } from "react";
import type { MatrixRow } from "@/lib/matrix";
import { DatabaseMap, type MapProgramme } from "./motion/DatabaseMap";
import { matchedThemesForServices, pipelineStats, sampleMemberships, type GraphHubLike, type GraphItemLike } from "./motion/analysisData";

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

const FIT_WORD: Record<MatrixRow["fit"], string> = { likely: "likely fit", possible: "possible fit", unlikely: "unlikely fit", unknown: "fit not known yet" };

/** "How we analysed it": the approved profile, the snapshot dot field, and the matched rows drawn onto it. */
export function Analysis({ company, profileLines = [], rows }: { company: string; profileLines?: string[]; rows: MatrixRow[] }) {
  const { data, failed } = useGraph();
  const stats = pipelineStats(rows);
  const servicesLine = profileLines.find((l) => l.startsWith("Services:"));
  const topServices = servicesLine ? servicesLine.slice("Services:".length).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3) : [];
  const otherLines = profileLines.filter((l) => l !== servicesLine);

  const view = useMemo(() => {
    if (!data) return null;
    const graphIds = new Set(data.items.map((i) => i.id));
    const matchedIds = new Set(rows.filter((r) => graphIds.has(r.id)).map((r) => r.id));
    const sampled = sampleMemberships(data.items, data.hubs, matchedIds, 600);
    const programmes: MapProgramme[] = sampled.map((m) => ({ id: m.item.id, title: m.item.t, theme: m.hub, funder: m.item.f, deadline: m.item.d || null }));
    const present = new Set(sampled.map((m) => m.hub));
    const themes = data.hubs.filter((h) => h.kind === "theme" && present.has(h.label)).map((h) => h.label);
    const matchedThemes = [...new Set(sampled.filter((m) => matchedIds.has(m.item.id)).map((m) => m.hub))];
    const highlights = rows.filter((r) => matchedIds.has(r.id)).map((r) => ({ id: r.id, fit: r.fit, title: r.title }));
    return { graphIds, inGraph: matchedIds.size, sampled, programmes, themes, matchedThemes, highlights };
  }, [data, rows]);

  return (
    <section className="analysis" aria-labelledby="analysis-head">
      <h2 id="analysis-head" className="rule-title"><span>How we analysed it</span></h2>
      <div className="analysis-grid">
        <div className="analysis-company">
          <h3>{company || "Your company"}</h3>
          <p className="analysis-sub">From the profile you approved</p>
          {otherLines.length > 0 && <ul className="analysis-lines">{otherLines.map((l) => <li key={l}>{l}</li>)}</ul>}
          {topServices.length > 0 && (
            <>
              <p className="analysis-sub">Top services</p>
              <ul className="analysis-lines">{topServices.map((s) => <li key={s}>{s}</li>)}</ul>
            </>
          )}
        </div>
        <div className="analysis-map">
          {failed && <p role="alert">The database map data could not be loaded. The table below still holds every result.</p>}
          {!data && !failed && <p role="status">Loading the database map…</p>}
          {data && view && (
            <DatabaseMap
              programmes={view.programmes}
              themes={view.themes}
              matchedThemes={view.matchedThemes}
              companyLabel={company || "Your company"}
              highlights={view.highlights}
              caption={`Snapshot built ${data.built}: ${data.counts.grants.toLocaleString("en-GB")} grants, ${data.counts.cascade} cascade calls and ${data.counts.tenders} tenders, drawn as ${view.sampled.length} dots (at most 600). One dot is one programme at one theme hub, so a programme can appear more than once. ${view.inGraph} of ${rows.length} matched programmes are in the map snapshot; the rest are listed beside the map. Snapshot, not a live count.`}
            />
          )}
        </div>
        <div className="analysis-matched">
          <h3>Matched programmes</h3>
          <ul className="analysis-legend" aria-label="Line key">
            <li><span className="analysis-swatch analysis-swatch-likely" aria-hidden="true" /> likely fit, strongest line</li>
            <li><span className="analysis-swatch analysis-swatch-possible" aria-hidden="true" /> possible fit</li>
            <li><span className="analysis-swatch analysis-swatch-unlikely" aria-hidden="true" /> unlikely fit, thinnest line</li>
            <li><span className="analysis-swatch analysis-swatch-unknown" aria-hidden="true" /> fit not known yet</li>
          </ul>
          <ol className="analysis-rows">
            {rows.map((r) => (
              <li key={r.kind + ":" + r.id}>
                <span className="analysis-row-title">{r.title}</span>
                <span className="analysis-row-meta">{r.headline} · {data ? (view?.graphIds.has(r.id) ? "in the map snapshot, line drawn" : "not in the map snapshot, no line") : "map loading"}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <ol className="analysis-steps" aria-label="How the result was built">
        <li><strong>1. Profile approved</strong><span>{company || "Your company"}{topServices.length ? " — " + topServices.join(", ") : ""}</span></li>
        <li><strong>2. Database searched</strong><span className="num">{data ? `${data.counts.grants.toLocaleString("en-GB")} grants, ${data.counts.cascade} cascade calls, ${data.counts.tenders} tenders in the snapshot` : "snapshot counts loading"}</span></li>
        <li><strong>3. Shortlist read</strong><span className="num">{stats.rows} {stats.rows === 1 ? "programme" : "programmes"} in the table</span></li>
        <li><strong>4. Requirements checked</strong><span className="num">{stats.marks} checked · {stats.verified} verified · {stats.toConfirm} still to confirm · {stats.notMet} not met</span></li>
      </ol>
      <p className="analysis-note">Lines join the company marker to each matched programme in the snapshot. Line weight follows the fit word in the table ({Object.values(FIT_WORD).join(", ")}); it is not a score and not a rating.</p>
    </section>
  );
}

/** Loading stage B: the same dot field, before any result exists. Keyword match only, no fake progress. */
export function LookingMap({ company, services }: { company?: string; services?: string[] }) {
  const { data, failed } = useGraph();
  const [stored, setStored] = useState<{ company: string; services: string[] } | null>(null);
  useEffect(() => {
    // The approved profile lives in this tab's session storage (the app keeps it there); demo mode never writes it.
    try {
      const raw = sessionStorage.getItem("matrix-session");
      const p = raw ? JSON.parse(raw)?.profile : null;
      if (p && typeof p.companyName === "string" && Array.isArray(p.services)) setStored({ company: p.companyName, services: p.services.filter((x: unknown): x is string => typeof x === "string") });
    } catch { /* storage unavailable: the unmarked field below still shows where we look */ }
  }, []);
  const name = company ?? stored?.company ?? "Your company";
  const svc = services ?? stored?.services ?? [];
  const view = useMemo(() => {
    if (!data) return null;
    const sampled = sampleMemberships(data.items, data.hubs, new Set(), 600);
    const programmes: MapProgramme[] = sampled.map((m) => ({ id: m.item.id, title: m.item.t, theme: m.hub, funder: m.item.f, deadline: m.item.d || null }));
    const present = new Set(sampled.map((m) => m.hub));
    const themes = data.hubs.filter((h) => h.kind === "theme" && present.has(h.label)).map((h) => h.label);
    return { programmes, themes, matched: matchedThemesForServices(svc, data.hubs), dots: sampled.length };
  }, [data, svc]);
  if (failed) return <p className="analysis-note">The database map data could not be loaded. The check continues without the picture.</p>;
  if (!data || !view) return <p role="status">Loading the database map…</p>;
  return (
    <div className="analysis-looking">
      <p className="load-caption">Where we are looking</p>
      <DatabaseMap
        programmes={view.programmes}
        themes={view.themes}
        matchedThemes={view.matched}
        companyLabel={name}
        caption={`Where we are looking: ${view.dots} dots from the snapshot of ${data.built} (${data.counts.grants.toLocaleString("en-GB")} grants, ${data.counts.cascade} cascade calls, ${data.counts.tenders} tenders), grouped by theme. The company marker lands on a theme only when a word in your services matches the theme name. No result is known yet, so no line is a finding.`}
      />
      <p className="analysis-note">{view.matched.length > 0
        ? <>Themes matched by your service words: {view.matched.join(", ")}. Keyword match only, not a check.</>
        : svc.length > 0
          ? "No theme matched your service words by keyword, so the company marker is not placed. The search still covers every theme."
          : "Your service words are not on this screen, so the company marker is not placed. The search still covers every theme."}</p>
    </div>
  );
}
