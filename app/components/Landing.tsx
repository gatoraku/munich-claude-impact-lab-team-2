import type { Ref } from "react";
import { SAVED_EXAMPLES } from "./saved/examples";
import { StatusMark } from "./ui";
import MaxScene from "./max/MaxScene";
import { BRAND } from "./max/brand";

// Landing story around the address field: a hero band and three short sections (Read, Check, Match).
// Visuals use a saved real example (kiutra.com, 10 Dec 2026). Max is decoration only.
const ex = SAVED_EXAMPLES[0];
const COLS: [keyof (typeof ex.rows)[number]["expert"], string][] = [["applicant", "Who"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"]];
const met = (r: (typeof ex.rows)[number]) => COLS.filter(([k]) => r.expert[k].status === "met").length;

export function LandingHero({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <section className="lp-hero" aria-label={BRAND}>
      <MaxScene look="pip">
        <h1 className="lp-title" ref={headingRef} tabIndex={-1}>Win public contracts you can&rsquo;t win alone.</h1>
        <p className="lp-sentence">Enter your website. We find the tenders and grants that fit, show the one requirement you&rsquo;re missing, and name a company you could bid with to close it.</p>
      </MaxScene>
    </section>
  );
}

export function LandingStory() {
  const p = ex.profile;
  return (
    <section className="lp-story" aria-label="How it works">
      <article className="lp-step">
        <h2><span className="lp-n num">1</span> Read</h2>
        <p>We read your home page and a few pages such as the imprint, as plain text.</p>
        <div className="lp-visual" aria-label={"Example: what was read from " + ex.address.replace("https://", "")} role="img">
          <div className="lp-lines" aria-hidden="true"><i /><i /><i className="s" /><i /><i className="s" /></div>
          <ul className="lp-chips">{p.services.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </article>
      <article className="lp-step">
        <h2><span className="lp-n num">2</span> Check</h2>
        <p>You correct the drafted profile before anything is compared.</p>
        <dl className="lp-visual lp-slots" aria-label="Example profile">
          <div><dt>Company</dt><dd>{p.companyName}</dd></div>
          <div><dt>Place</dt><dd>{p.city ?? "Not found"}</dd></div>
          <div className="open"><dt>To confirm</dt><dd>{p.openQuestions[0]}</dd></div>
        </dl>
      </article>
      <article className="lp-step">
        <h2><span className="lp-n num">3</span> Match</h2>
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
