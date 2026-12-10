"use client";
import { Database, FileText, Gavel, Globe, HandCoins, History, Info, MapPin, Plug, type LucideIcon } from "lucide-react";
import { useInView } from "./motion/useInView";

// The countries and sources we cover. The numbers are counted in data/ and public/data.

interface Source { name: string; note?: string }
interface Country { code: string; flag: string; name: string; beta?: boolean; count: string; sources: Source[] }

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

export function DataSources() {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={"ds" + (inView ? " in-view" : "")} id="countries" aria-labelledby="ds-head">
      <p className="ds-kicker"><Database size={14} aria-hidden="true" /> WHERE WE LOOK</p>
      <h2 id="ds-head" className="ds-head">Grants and public tenders, across borders.</h2>
      <p className="ds-sub">We cover Germany, the EU, the United Kingdom, the United States and Canada, from official sources.</p>

      <ul className="ds-stats" aria-label="What is in the snapshot">
        {STATS.map((s, i) => (
          <li key={s.label} style={{ ["--i" as string]: i }}>
            <s.icon size={22} aria-hidden="true" />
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

      <p className="ds-note"><Info size={16} aria-hidden="true" /><span>Saved on 10 December 2026, not a live count. The UK, the US and Canada are a beta: they work through our Claude connector, not in the search on this website. Sources are not partners or endorsers.</span></p>
    </section>
  );
}
