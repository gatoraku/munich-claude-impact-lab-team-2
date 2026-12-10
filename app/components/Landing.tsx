import { Globe, ListChecks, MapPin, Plug, Target } from "lucide-react";
import type { Ref } from "react";
import { SAVED_EXAMPLES } from "./saved/examples";
import { StatusMark } from "./ui";
import Max from "./max/Max";
import { BRAND } from "./max/brand";

// Landing story around the address field: a hero band and three short sections (Read, Check, Match).
// Visuals use a saved real example (kiutra.com, 10 Dec 2026). Max is decoration only.
const ex = SAVED_EXAMPLES[0];
const COLS: [keyof (typeof ex.rows)[number]["expert"], string][] = [["applicant", "Who"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"]];
const met = (r: (typeof ex.rows)[number]) => COLS.filter(([k]) => r.expert[k].status === "met").length;

export function LandingHero({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <section className="lp-hero" aria-label={BRAND}>
      <Max look="pip" pose="wave" size="clamp(72px, 9vw, 120px)" />
      <div>
        <h1 className="lp-title" ref={headingRef} tabIndex={-1}>Give us your website. Find the best grants.</h1>
        <p className="lp-sentence">We read it, draft a profile you correct, and check it against 1,531 grants and 1,786 tenders from Germany and the EU.</p>
        <p className="lp-where"><Globe size={16} aria-hidden="true" /><span>We cover <b>Germany, the EU, the UK, the US and Canada</b>. <a href="#countries">What is where</a></span></p>
      </div>
    </section>
  );
}

// Counts from data/ on 10 Dec 2026. The website searches Germany and the EU; the others are in the connector only (lib/countries.ts).
const COVERAGE = [
  { place: "Germany and the EU", what: "1,531 grants, 1,786 tenders", sources: "Förderdatenbank, EU Funding & Tenders Portal, TED", where: "On this website" },
  { place: "United Kingdom", what: "168 grants, 1,569 tenders", sources: "Find a Tender, Contracts Finder", where: "In Claude, beta" },
  { place: "United States", what: "167 grants, 1,000 tenders", sources: "Grants.gov, SAM.gov", where: "In Claude, beta" },
  { place: "Canada", what: "678 tenders", sources: "CanadaBuys", where: "In Claude, beta" },
];

export function Coverage() {
  return (
    <section className="cover" id="countries" aria-labelledby="countries-title">
      <h2 id="countries-title" className="rule-title"><span>Countries we cover</span></h2>
      <ul>
        {COVERAGE.map((c, i) => (
          <li key={c.place}>
            <h3><MapPin size={18} aria-hidden="true" />{c.place}</h3>
            <p className="num">{c.what}</p>
            <p className="cover-sources">{c.sources}</p>
            <p className="cover-where">{i ? <Plug size={16} aria-hidden="true" /> : <Globe size={16} aria-hidden="true" />}{c.where}</p>
          </li>
        ))}
      </ul>
      <p className="sources-line">For the UK, the US and Canada, <a href="https://github.com/gatoraku/munich-claude-impact-lab-team-2#readme">add our connector to Claude</a>. Data as of 10 Dec 2026. Sources are not partners or endorsers.</p>
    </section>
  );
}

export function LandingStory() {
  const p = ex.profile;
  return (
    <section className="lp-story" aria-label="How it works">
      <article className="lp-step">
        <h2><span className="lp-n num">1</span> <Globe size={20} aria-hidden="true" /> Read</h2>
        <p>We read your home page and a few pages such as the imprint, as plain text.</p>
        <div className="lp-visual" aria-label={"Example: what was read from " + ex.address.replace("https://", "")} role="img">
          <div className="lp-lines" aria-hidden="true"><i /><i /><i className="s" /><i /><i className="s" /></div>
          <ul className="lp-chips">{p.services.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </article>
      <article className="lp-step">
        <h2><span className="lp-n num">2</span> <ListChecks size={20} aria-hidden="true" /> Check</h2>
        <p>You correct the drafted profile before anything is compared.</p>
        <dl className="lp-visual lp-slots" aria-label="Example profile">
          <div><dt>Company</dt><dd>{p.companyName}</dd></div>
          <div><dt>Place</dt><dd>{p.city ?? "Not found"}</dd></div>
          <div className="open"><dt>To confirm</dt><dd>{p.openQuestions[0]}</dd></div>
        </dl>
      </article>
      <article className="lp-step">
        <h2><span className="lp-n num">3</span> <Target size={20} aria-hidden="true" /> Match</h2>
        <p>Each programme&rsquo;s requirements next to your profile, with a link to the original.</p>
        <div className="lp-visual lp-mini" aria-label="Example matrix">
          {[...ex.rows].sort((a, b) => met(b) - met(a)).slice(0, 3).map((r) => (
            <div key={r.id} className="lp-mrow">
              <span className="lp-mtitle">{r.title}</span>
              <span className="lp-marks">{COLS.map(([k, label]) => <span key={k}><StatusMark cell={r.expert[k]} /><span className="sr-only">{label}</span></span>)}</span>
            </div>
          ))}
        </div>
      </article>
      <p className="lp-note">Examples from a saved run, 10 Dec 2026.</p>
    </section>
  );
}
