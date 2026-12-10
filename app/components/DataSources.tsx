"use client";
import { Database, FileText, Gavel, Globe, HandCoins, History, MapPin, Plug, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useInView } from "./motion/useInView";

// The countries and sources we cover. The numbers are counted in data/ and public/data.

interface Source { name: string; note?: string }
interface Country { code: string; flag: string; name: string; beta?: boolean; count: string; sources: Source[] }

/** A cheap SVG arc "globe" motif (aceternity 3d-globe, rebuilt flat): the five source regions as
 *  points on a stylised meridian grid, each joined by an arc to the central search node. No 3D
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
      {pts.map((p) => <text key={"t" + p.code} x={p.x} y={p.y - 9} textAnchor="middle">{p.code}</text>)}
      <circle className="ds-globe-hub" cx={hub.x} cy={hub.y} r="5.5" />
    </svg>
  );
}

// Real sources, grouped by country exactly as data/README.md lists them.
const COUNTRIES: Country[] = [
  {
    code: "DE", flag: "🇩🇪", name: "Germany", count: "1,309 grants, 1,685 tenders",
    sources: [
      { name: "Förderdatenbank des Bundes", note: "federal funding programmes" },
      { name: "TED", note: "EU tenders, German contracts" },
      { name: "oeffentlichevergabe.de", note: "national tender notices" },
    ],
  },
  {
    code: "EU", flag: "🇪🇺", name: "European Union", count: "222 grant calls, 101 tenders",
    sources: [
      { name: "EU Funding & Tenders Portal", note: "grants and calls" },
      { name: "EU-institution tenders", note: "tenders of EU bodies" },
      { name: "Cascade-funding calls", note: "run by EU-funded projects" },
    ],
  },
  {
    code: "UK", flag: "🇬🇧", name: "United Kingdom", count: "168 grants, 1,569 tenders", beta: true,
    sources: [
      { name: "Find a Tender", note: "open tenders" },
      { name: "Contracts Finder", note: "contracts and awards" },
      { name: "GOV.UK", note: "Find a Grant, Innovate UK" },
    ],
  },
  {
    code: "US", flag: "🇺🇸", name: "United States", count: "167 grants, 1,000 tenders", beta: true,
    sources: [
      { name: "SAM.gov", note: "federal contract opportunities" },
      { name: "USAspending.gov", note: "past award winners" },
      { name: "Grants.gov", note: "open federal grants" },
    ],
  },
  {
    code: "CA", flag: "🇨🇦", name: "Canada", count: "678 tenders", beta: true,
    sources: [
      { name: "CanadaBuys", note: "tender and award notices" },
    ],
  },
];

// Counted in data/ on 10 Dec 2026, all countries together.
const STATS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "5,033", label: "public tenders", icon: Gavel },
  { value: "1,866", label: "grants and calls", icon: HandCoins },
  { value: "23,414", label: "past contracts", icon: History },
  { value: "4 + EU", label: "countries", icon: MapPin },
];

/** Counts up to the number once it is in view. The first render (and the server HTML) is the final number;
 *  the count starts at 60% of it, never at 0, and is skipped with prefers-reduced-motion. */
function CountUp({ value, run }: { value: string; run: boolean }) {
  const end = /^[\d,]+$/.test(value) ? Number(value.replace(/,/g, "")) : null;
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (!run || end === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 900);
      setShown(Math.round(end * (0.6 + 0.4 * (1 - Math.pow(1 - k, 3)))).toLocaleString("en-US"));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); setShown(value); };
  }, [run, end, value]);
  return <>{shown}</>;
}

export function DataSources() {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={"ds" + (inView ? " in-view" : "")} id="countries" aria-labelledby="ds-head">
      <p className="ds-kicker"><Database size={14} aria-hidden="true" /> WHERE WE LOOK</p>
      <h2 id="ds-head" className="ds-head">Grants and public tenders, across borders.</h2>
      <p className="ds-sub">We cover Germany, the EU, the United Kingdom, the United States and Canada, from official sources.</p>

      <ArcGlobe />

      <ul className="ds-stats" aria-label="What is in the snapshot">
        {STATS.map((s, i) => (
          <li key={s.label} style={{ ["--i" as string]: i }}>
            <s.icon size={22} aria-hidden="true" />
            <span className="ds-stat-value num"><CountUp value={s.value} run={inView} /></span>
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
            <p className="ds-count num">{c.count}</p>
            <p className="ds-where">{c.beta ? <Plug size={16} aria-hidden="true" /> : <Globe size={16} aria-hidden="true" />}{c.beta ? "In Claude" : "On this website and in Claude"}</p>
            <ul className="ds-sources">
              {c.sources.map((s) => (
                <li key={s.name} className="ds-source">
                  <FileText size={14} aria-hidden="true" />
                  <span className="ds-source-name">{s.name}</span>
                  {s.note && <span className="ds-source-note">{s.note}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
