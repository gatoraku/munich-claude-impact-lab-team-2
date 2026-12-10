"use client";
import type { ReactNode } from "react";
import { useInView } from "./motion/useInView";
import { PreviewSample } from "./saved/PreviewSample";
import { SAVED_EXAMPLES } from "./saved/examples";
import { Analysis, LookingMap } from "./Analysis";
import { StatusMark } from "./ui";
import { DataSources } from "./DataSources";
import Max from "./max/Max";
import { INDEPENDENCE } from "./max/brand";

// The 7-act scroll: one continuous page that tells HOW THE PRODUCT WORKS and shows the real app
// steps animating as you scroll. It re-sequences components that already exist (Intro-style pile,
// ClusterGraph searching/result, the hero form, the saved Scanner loop, the matrix preview,
// ClaudeHandoff) and drives their reveal with the IntersectionObserver useInView hook.
// No new animation library: transform + opacity + the existing CSS only. Navy+gold register.
// Honesty labels on every saved-data act are kept visible.

const ex = SAVED_EXAMPLES[0]; // kiutra.com — a saved real run, 10 Dec 2026.

// Column layout borrowed from Landing.tsx for the act-5 matrix preview.
type Row = (typeof ex.rows)[number];
const COLS: [keyof Row["expert"], string][] = [["applicant", "Who"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"]];
const met = (r: Row) => COLS.filter(([k]) => r.expert[k].status === "met").length;
const profileLines = [
  ex.profile.city ? "City: " + ex.profile.city + (ex.profile.country ? ", " + ex.profile.country : "") : "",
  ex.profile.services.length ? "Services: " + ex.profile.services.slice(0, 8).join(", ") : "",
].filter(Boolean);

/** One act section: reveals on scroll, carries a small-caps label + heading, then its visual. */
function Act({ n, label, heading, children, wide }: { n: number; label: string; heading: ReactNode; children: ReactNode; wide?: boolean }) {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={"act act-" + n + (wide ? " act-wide" : "") + (inView ? " in-view" : "")} aria-labelledby={"act-" + n + "-h"}>
      <p className="act-label">{label}</p>
      <h2 id={"act-" + n + "-h"} className="act-heading">{heading}</h2>
      <div className="act-body">{children}</div>
    </section>
  );
}

/** Act 1: the paper pile that morphs apart as you scroll (scroll-morph-hero, 21st.dev, rebuilt).
 *  The pile is constrained to a band BEHIND THE HEADLINE only — it never sits over the form or
 *  examples (the old bug). A subtle animated navy grid (background-cubes-grid, aceternity, rebuilt)
 *  sits furthest back. */
function PaperHero({ children }: { children: ReactNode }) {
  const [ref, inView] = useInView<HTMLElement>({ threshold: 0.05 });
  // A compact pile fanning out across the headline band only. Positions are within `.pile-zone`,
  // which is height-capped behind the headline, so sheets can never reach the form below.
  // Scroll-driven where supported (@supports animation-timeline), otherwise the useInView class
  // fans them apart once. Reduced motion lands them in the final spread.
  const sheets = [
    { t: "Funding programme", x: -4, y: 8, r: -8, k: "pdf" },
    { t: "Tender notice (PDF)", x: 14, y: -8, r: 5, k: "paper" },
    { t: "Law & eligibility", x: 38, y: 12, r: -4, k: "paper" },
    { t: "Bank export", x: 62, y: -6, r: 7, k: "clip" },
    { t: "Call for proposals", x: 83, y: 6, r: -6, k: "form" },
  ];
  return (
    <section ref={ref} className={"act act-1 hero-pile" + (inView ? " in-view" : "")} aria-labelledby="act-1-h">
      <span className="story-grid" aria-hidden="true" />
      <div className="pile-zone" aria-hidden="true">
        <div className="pile">
          {sheets.map((s, i) => (
            <span key={s.t} className={"pile-sheet pile-" + s.k} style={{ left: s.x + "%", top: s.y + "%", ["--r" as string]: s.r + "deg", ["--i" as string]: i }}>
              <b>{s.t}</b><i /><i /><i /><i />
            </span>
          ))}
          <span className="pile-bracket" />
        </div>
      </div>
      <div className="hero-inner">{children}</div>
    </section>
  );
}

export function StoryLanding({ heroForm }: { heroForm: ReactNode }) {
  return (
    <div className="story">
      {/* ACT 1 — the pile pulls apart; the differentiated promise. The hero form lives here. */}
      <PaperHero>{heroForm}</PaperHero>

      {/* ACT 2 — Max already read the database (Obsidian-style graph, searching). */}
      <Act n={2} label="HOW IT WORKS" heading={<>Meet Max. He already read them.</>} wide>
        <p className="act-lede">Every programme and tender, mapped by theme and place. Max moves through it so you don&rsquo;t have to.</p>
        <LookingMap company={ex.profile.companyName} services={ex.profile.services} />
        <p className="act-honesty">Dots are a sample grouped by theme &mdash; not a live or current programme count.</p>
      </Act>

      {/* ACT 3 — hand to the user: the website field (repeated here as a call to action). */}
      <Act n={3} label="TRY IT" heading={<>Give us your website. Try it yourself.</>}>
        <p className="act-lede">We read your public pages as plain text. Public websites only &mdash; no login, no confidential details.</p>
        <p className="act-tryit">
          <a className="btn act-cta" href="#start-field">Scroll up to the field, or paste a description</a>
        </p>
      </Act>

      {/* ACT 4 — the read (saved Scanner loop). */}
      <Act n={4} label="STEP 1" heading={<>We read it, out loud.</>} wide>
        <p className="act-lede">The lamp shows where we read. Marked phrases only look like facts &mdash; the profile is filled by the model after reading, and you correct it next.</p>
        <PreviewSample />
      </Act>

      {/* ACT 5 — questions + recommendations (matrix preview, saved). */}
      <Act n={5} label="STEP 2" heading={<>You confirm. Then we check.</>} wide>
        <p className="act-lede">
          Four short questions, then every programme&rsquo;s requirements next to your profile. &ldquo;To confirm&rdquo;
          and &ldquo;Not checked yet&rdquo; never count as a pass &mdash; and the official sentence opens in one click.
        </p>
        <div className="act5-grid">
          <dl className="act5-questions" aria-label="The four questions">
            <div><dt>1</dt><dd>What should be funded?</dd></div>
            <div><dt>2</dt><dd>Has the project already started?</dd></div>
            <div><dt>3</dt><dd>Size, and linked companies?</dd></div>
            <div><dt>4</dt><dd>De-minimis aid in the last three years?</dd></div>
          </dl>
          <div className="act5-matrix" aria-label="Example matrix rows">
            {[...ex.rows].sort((a, b) => met(b) - met(a)).slice(0, 4).map((r, i) => (
              <div key={r.id} className="act5-mrow" style={{ ["--i" as string]: i }}>
                <span className="act5-mtitle">{r.title}</span>
                <span className="act5-marks">
                  {COLS.map(([k, label]) => (
                    <span key={k}><StatusMark cell={r.expert[k]} /><span className="sr-only">{label}</span></span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="act-partner">Missing one requirement? We name a company you could bid with.</p>
        <p className="act-honesty">Examples from a saved run, 10 Dec 2026 &mdash; not a live check.</p>
      </Act>

      {/* ACT 6 — Max pre-filters: lights the few that fit, dims the rest (ClusterGraph result). */}
      <Act n={6} label="STEP 3" heading={<>The few that fit, lit up.</>} wide>
        <p className="act-lede">Max lights the programmes that match your profile and dims the rest. Not a score &mdash; a guide to where to look first.</p>
        <Analysis company={ex.profile.companyName} profileLines={profileLines} rows={ex.rows} />
        <p className="act-honesty">A saved example, 10 Dec 2026. Colour is keyword closeness, never a rating.</p>
      </Act>

      {/* The breadth showcase: vivid data sources & countries. */}
      <DataSources />

      {/* ACT 7's copy is the pinned top bar (rendered by App once a result exists). Here, a closing line. */}
      <section className="story-close">
        <span className="story-close-max max-orb max-orb-happy" aria-hidden="true"><Max pose="happy" look="pip" size={64} /></span>
        <p className="story-close-line">When you have results, a bar at the top offers to take Max to Claude &mdash; you don&rsquo;t have to stay here.</p>
        <p className="story-close-indep">{INDEPENDENCE} Results are a first reading, not advice.</p>
      </section>
    </div>
  );
}
