"use client";
import type { ReactNode } from "react";
import { useInView } from "./motion/useInView";
import { FlowLine } from "./motion/FlowLine";
import { ReaderSweep } from "./motion/ReaderSweep";
import { PreviewSample } from "./saved/PreviewSample";
import { SAVED_EXAMPLES } from "./saved/examples";
import { Analysis } from "./Analysis";
import { StatusMark } from "./ui";
import { DataSources } from "./DataSources";
import { WaysToUse } from "./WaysToUse";
import { ArrowRight, ExternalLink, FileSearch, ListOrdered, Workflow, Globe, ListChecks, PencilLine, Rocket } from "lucide-react";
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

// Words to tint in the official sentences. A phrase that is not in the sentence is skipped.
const TINTS = [{ text: "innovativen Produkts" }, { text: "zivilen Zwecken" }];

function HeroMoment() {
  return (
    <figure className={css.moment} aria-label="Example: one requirement, checked against a company profile">
      <div className={css.bar}><Globe size={16} aria-hidden="true" />{host}<span>Max reads the website</span></div>
      <div className={css.reading}><PreviewSample /></div>
      <div className={css.join}><FlowLine from={ex.profile.companyName} to="Official text" verb="Checked against" /></div>
      <p className={css.grant}>{grant.title}</p>
      {shown.map((m, i) => (
        <div key={m.requirement} className={css.check} style={{ ["--i" as string]: 3 + i * 2 }}>
          <StatusMark cell={{ status: m.status, note: m.requirement } as Parameters<typeof StatusMark>[0]["cell"]} />
          <p className={css.req}>{m.requirement}</p>
          {m.status === "met"
            ? <div className={css.quote} lang="de"><ReaderSweep text={m.quote} phrases={TINTS} /></div>
            : <p className={css.ev}>Still open: team size, turnover and owners.</p>}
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

// A subtle paper pile that sits behind the headline region only (never over the form). Three
// sheets fan from a tucked stack to a gentle spread on scroll-in. Decorative, aria-hidden.
const HEAD_SHEETS: { cls: string; r: number; dx: string; b: string }[] = [
  { cls: "gi-pdf", r: -7, dx: "-15rem", b: "Förderprogramm" },
  { cls: "gi-clip", r: 5, dx: "15rem", b: "Public tender" },
  { cls: "", r: -2, dx: "0rem", b: "Grant call" },
];
function HeadlinePile() {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={"story-head-pile" + (inView ? " in-view" : "")} aria-hidden="true">
      {HEAD_SHEETS.map((s, i) => (
        <div key={i} className={"gi-sheet " + s.cls} style={{ ["--i" as string]: i, ["--r" as string]: s.r + "deg", ["--dx" as string]: s.dx }}>
          <b>{s.b}</b><i /><i /><i /><i />
        </div>
      ))}
    </div>
  );
}

export function StoryLanding({ heroForm }: { heroForm: ReactNode }) {
  return (
    <div className={"story " + css.root}>
      <section className={css.hero} aria-label="Start">
        <span className={css.grid} aria-hidden="true" />
        <HeadlinePile />
        <div className={css.heroGrid}>
          <div className={css.heroForm + " hero-pile"}>
            {heroForm}
            <div className={css.intro}>
              <p className={css.what}>GrantMax finds public grants and tenders for small companies. You see the official sentence behind every point.</p>
            </div>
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
      </Act>

      <Act n={6} label={<><ListOrdered size={14} aria-hidden="true" /> YOUR RESULT</>} heading={<>The few that may fit, first.</>} wide>
        <p className="act-lede">Max, our guide, puts the closest grants and tenders at the top, so you know where to look first.</p>
        <Analysis company={ex.profile.companyName} profileLines={profileLines} rows={ex.rows} />
      </Act>

      <DataSources />
      <WaysToUse />

      <section className={css.close} aria-labelledby="close-h">
        <p className={css.closeLabel}><Rocket size={14} aria-hidden="true" /> TRY IT</p>
        <span className={css.orb} aria-hidden="true"><Max pose="wave" look="pip" size={72} /></span>
        <h2 id="close-h">Give us your website. Try it yourself.</h2>
        <p>We read your public pages as plain text. No login needed.</p>
        <a href="#start-field"><Globe size={18} aria-hidden="true" /> Enter your website <ArrowRight size={18} aria-hidden="true" /></a>
      </section>
    </div>
  );
}
