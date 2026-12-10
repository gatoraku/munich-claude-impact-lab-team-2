"use client";
import type { ReactNode } from "react";
import { useInView } from "./motion/useInView";
import { PreviewSample } from "./saved/PreviewSample";
import { SAVED_EXAMPLES } from "./saved/examples";
import { Analysis } from "./Analysis";
import { StatusMark } from "./ui";
import { DataSources } from "./DataSources";
import { WaysToUse } from "./WaysToUse";
import { ArrowRight, BadgeCheck, Database, ExternalLink, FileSearch, Info, ListOrdered, Workflow, Globe, ListChecks, MapPin, PencilLine, Plug, Rocket, ScanText } from "lucide-react";
import Max from "./max/Max";
import css from "./StoryLanding.module.css";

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
function Act({ n, label, heading, children, wide }: { n: number; label: ReactNode; heading: ReactNode; children: ReactNode; wide?: boolean }) {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={"act act-" + n + (wide ? " act-wide" : "") + (inView ? " in-view" : "")} aria-labelledby={"act-" + n + "-h"}>
      <p className="act-label">{label}</p>
      <h2 id={"act-" + n + "-h"} className="act-heading">{heading}</h2>
      <div className="act-body">{children}</div>
    </section>
  );
}

// The hero's product moment, built from the saved kiutra.com run: one official sentence, checked
// against the profile. One point is met, one stays open. Nothing here is invented.
const grant = ex.rows.find((r) => r.title.startsWith("Eurostars")) ?? ex.rows[0];
const shown = [grant.marks.find((m) => m.status === "met"), grant.marks.find((m) => m.status === "ask")].filter((m): m is NonNullable<typeof m> => !!m);
const host = ex.address.replace("https://", "");

function HeroMoment() {
  return (
    <figure className={css.moment} aria-label="Example: one requirement, checked against a company profile">
      <div className={css.bar}><Globe size={16} aria-hidden="true" />{host}<span>Read by Claude</span></div>
      <ul className={css.read} aria-label="What we read">
        <li style={{ ["--i" as string]: 0 }}>{ex.profile.companyName}</li>
        {ex.profile.city && <li style={{ ["--i" as string]: 1 }}>{ex.profile.city}</li>}
        <li style={{ ["--i" as string]: 2 }}>Cryostats for quantum devices</li>
      </ul>
      <p className={css.link}><ScanText size={16} aria-hidden="true" /> checked against</p>
      <p className={css.grant}>{grant.title}</p>
      {shown.map((m, i) => (
        <div key={m.requirement} className={css.check} style={{ ["--i" as string]: 3 + i * 2 }}>
          <StatusMark cell={{ status: m.status, note: m.requirement } as Parameters<typeof StatusMark>[0]["cell"]} />
          <p className={css.req}>{m.requirement}</p>
          <blockquote className={css.quote} lang="de">&bdquo;{m.quote}&ldquo;</blockquote>
          <p className={css.ev}><b>{m.status === "met" ? "Your profile: " : "Still open: "}</b>{m.evidence}</p>
        </div>
      ))}
      <figcaption className={css.foot}>
        <span>Saved example, 10 December 2026.</span>
        <a href={grant.url} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" /> Official source</a>
      </figcaption>
    </figure>
  );
}

const STEPS = [
  { icon: FileSearch, title: "We read your website", text: "Claude reads your public pages and drafts a company profile." },
  { icon: PencilLine, title: "You correct it", text: "Fix the draft and answer four short questions. Nothing is compared before that." },
  { icon: ListChecks, title: "We check every point", text: "Each requirement sits next to your profile, with the official sentence and a link. Open points stay open." },
];

export function StoryLanding({ heroForm }: { heroForm: ReactNode }) {
  return (
    <div className={"story " + css.root}>
      <section className={css.hero} aria-label="Start">
        <div className={css.heroGrid}>
          <div className={css.heroForm + " hero-pile"}>
            {heroForm}
            <div className={css.intro}>
              <p className={css.what}>GrantMax finds public grants and tenders for small companies. You see the official sentence behind every point.</p>
              <ol className={css.flow} aria-label="How it works, in short">
                <li><span><Globe size={20} aria-hidden="true" /></span><b>Your website</b></li>
                <li><span><PencilLine size={20} aria-hidden="true" /></span><b>A profile you correct</b></li>
                <li><span><ListChecks size={20} aria-hidden="true" /></span><b>Grants and tenders that fit</b><small>each with the official source</small></li>
              </ol>
            </div>
            <ul className={css.facts} aria-label="At a glance">
              <li><Database size={16} aria-hidden="true" /> 1,531 grants and 1,786 tenders from Germany and the EU</li>
              <li><a href="#countries"><MapPin size={16} aria-hidden="true" /> UK, US and Canada in Claude (beta)</a></li>
              <li><a href="#ways"><Plug size={16} aria-hidden="true" /> Also inside Claude</a></li>
              <li><BadgeCheck size={16} aria-hidden="true" /> No login needed</li>
            </ul>
          </div>
          <HeroMoment />
        </div>
      </section>

      <Act n={5} label={<><Workflow size={14} aria-hidden="true" /> HOW IT WORKS</>} heading={<>Three steps. You stay in charge.</>} wide>
        <ol className={css.steps}>
          {STEPS.map(({ icon: I, title, text }, i) => (
            <li key={title}>
              <span className={css.icon}><I size={22} aria-hidden="true" /></span>
              <small>Step {i + 1}</small>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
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
        <p className="act-honesty"><Info size={16} aria-hidden="true" /><span>Saved example, 10 December 2026. An open point never counts as a pass.</span></p>
      </Act>

      <Act n={6} label={<><ListOrdered size={14} aria-hidden="true" /> YOUR RESULT</>} heading={<>The few that may fit, first.</>} wide>
        <p className="act-lede">Max, our guide, puts the closest grants and tenders at the top, so you know where to look first.</p>
        <Analysis company={ex.profile.companyName} profileLines={profileLines} rows={ex.rows} />
        <p className="act-honesty"><Info size={16} aria-hidden="true" /><span>Saved example, 10 December 2026. The colour shows similar words, not a rating.</span></p>
      </Act>

      <DataSources />
      <WaysToUse />

      <section className={css.close} aria-labelledby="close-h">
        <p className={css.closeLabel}><Rocket size={14} aria-hidden="true" /> TRY IT</p>
        <span aria-hidden="true"><Max pose="wave" look="pip" size={72} /></span>
        <h2 id="close-h">Give us your website. Try it yourself.</h2>
        <p>We read your public pages as plain text. No login needed.</p>
        <a href="#start-field"><Globe size={18} aria-hidden="true" /> Enter your website <ArrowRight size={18} aria-hidden="true" /></a>
      </section>
    </div>
  );
}
