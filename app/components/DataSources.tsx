"use client";
import { useInView } from "./motion/useInView";

// Vivid "data sources & countries" showcase: a logo-and-flag constellation modelled on Funnel's
// "600+ sources" grid, but in the app's navy+gold register. Every source and every number below
// comes from data/README.md and public/data/graph.json — none is invented. UK/US/Canada are
// labelled BETA honestly, as data/README.md states. Flags are emoji (no third-party logo assets).

interface Source { name: string; note?: string }
interface Country { code: string; flag: string; name: string; beta?: boolean; sources: Source[] }

/** A cheap SVG arc "globe" motif (aceternity 3d-globe, rebuilt flat): the five source regions as
 *  points on a stylised meridian grid, each joined by a gold arc to the central search node. No 3D
 *  library, pure SVG; decorative only (aria-hidden) — the country facts live in the grid below. */
function ArcGlobe() {
  // Hand-placed points on a 320x180 field, roughly west->east: US, CA, UK, EU, DE.
  const hub = { x: 160, y: 150 };
  const pts: { x: number; y: number; code: string; beta?: boolean }[] = [
    { x: 54, y: 70, code: "US", beta: true },
    { x: 92, y: 44, code: "CA", beta: true },
    { x: 188, y: 40, code: "UK", beta: true },
    { x: 226, y: 58, code: "EU" },
    { x: 262, y: 78, code: "DE" },
  ];
  const arc = (p: { x: number; y: number }) => {
    const mx = (hub.x + p.x) / 2, my = (hub.y + p.y) / 2 - 46; // lift the control point for a globe-like curve
    return `M${hub.x} ${hub.y} Q${mx} ${my} ${p.x} ${p.y}`;
  };
  return (
    <svg className="ds-globe" viewBox="0 0 320 180" aria-hidden="true" role="presentation">
      {/* stylised meridians/parallels — a hint of a globe, not a map */}
      <g className="ds-globe-grid">
        <ellipse cx="160" cy="92" rx="138" ry="78" />
        <ellipse cx="160" cy="92" rx="92" ry="78" />
        <ellipse cx="160" cy="92" rx="46" ry="78" />
        <line x1="22" y1="92" x2="298" y2="92" />
        <path d="M22 92 Q160 20 298 92" />
        <path d="M22 92 Q160 164 298 92" />
      </g>
      {pts.map((p, i) => (
        <path key={"a" + p.code} className="ds-globe-arc" pathLength={1} style={{ ["--i" as string]: i }} d={arc(p)} />
      ))}
      {pts.map((p) => (
        <circle key={"p" + p.code} className={"ds-globe-pt" + (p.beta ? " ds-globe-beta" : "")} cx={p.x} cy={p.y} r={p.beta ? 3 : 4} />
      ))}
      <circle className="ds-globe-hub" cx={hub.x} cy={hub.y} r="5.5" />
    </svg>
  );
}

// Real sources, grouped by country exactly as data/README.md lists them.
const COUNTRIES: Country[] = [
  {
    code: "DE", flag: "🇩🇪", name: "Germany",
    sources: [
      { name: "Förderdatenbank des Bundes", note: "federal funding programmes" },
      { name: "TED", note: "EU tenders, German contracts" },
      { name: "oeffentlichevergabe.de", note: "national tender notices" },
    ],
  },
  {
    code: "EU", flag: "🇪🇺", name: "European Union",
    sources: [
      { name: "EU Funding & Tenders Portal", note: "grants and calls" },
      { name: "EU-institution tenders", note: "tenders of EU bodies" },
      { name: "Cascade-funding calls", note: "run by EU-funded projects" },
    ],
  },
  {
    code: "UK", flag: "🇬🇧", name: "United Kingdom", beta: true,
    sources: [
      { name: "Find a Tender", note: "open tenders" },
      { name: "Contracts Finder", note: "contracts and awards" },
      { name: "GOV.UK", note: "Find a Grant, Innovate UK" },
    ],
  },
  {
    code: "US", flag: "🇺🇸", name: "United States", beta: true,
    sources: [
      { name: "SAM.gov", note: "federal contract opportunities" },
      { name: "USAspending.gov", note: "past award winners" },
      { name: "Grants.gov", note: "open federal grants" },
    ],
  },
  {
    code: "CA", flag: "🇨🇦", name: "Canada", beta: true,
    sources: [
      { name: "CanadaBuys", note: "tender and award notices" },
    ],
  },
];

// Counts verified against public/data/graph.json (built 2026-12-10): grants 1531, tenders 452, cascade 60.
const STATS: { value: string; label: string }[] = [
  { value: "1,531", label: "grants" },
  { value: "452", label: "tenders" },
  { value: "60", label: "cascade calls" },
  { value: "5", label: "countries & the EU" },
];

export function DataSources() {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={"ds" + (inView ? " in-view" : "")} aria-labelledby="ds-head">
      <p className="ds-kicker">WHERE WE LOOK</p>
      <h2 id="ds-head" className="ds-head">Grants and public tenders, across borders.</h2>
      <p className="ds-sub">
        One search over the official sources of Germany, the EU and three beta countries &mdash; not a
        single portal, and not a reseller.
      </p>

      <ArcGlobe />

      <ul className="ds-stats" aria-label="What is in the snapshot">
        {STATS.map((s, i) => (
          <li key={s.label} style={{ ["--i" as string]: i }}>
            <span className="ds-stat-value num">{s.value}</span>
            <span className="ds-stat-label">{s.label}</span>
          </li>
        ))}
      </ul>

      <ul className="ds-grid" aria-label="Data sources by country">
        {COUNTRIES.map((c, ci) => (
          <li key={c.code} className={"ds-country ds-" + c.code.toLowerCase()} style={{ ["--i" as string]: ci }}>
            <div className="ds-country-head">
              <span className="ds-flag" aria-hidden="true">{c.flag}</span>
              <span className="ds-country-name">{c.name}</span>
              {c.beta && <span className="ds-beta">BETA</span>}
            </div>
            <ul className="ds-sources">
              {c.sources.map((s) => (
                <li key={s.name} className="ds-source">
                  <span className="ds-source-name">{s.name}</span>
                  {s.note && <span className="ds-source-note">{s.note}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <p className="ds-note">
        Data as of 10 Dec 2026, a saved snapshot, not a live count. UK, USA and Canada are a beta:
        a limited selection, not every open programme. Sources are not partners or endorsers; this is
        an independent service.
      </p>
    </section>
  );
}
