"use client";
import { useEffect, useRef, type CSSProperties, type Ref } from "react";
import { SAVED_EXAMPLES } from "./saved/examples";
import { StatusMark } from "./ui";
import Max from "./max/Max";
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
        <h1 className="lp-title" ref={headingRef} tabIndex={-1}>Find your website. Find the best grants.</h1>
        <p className="lp-sentence">Give us your website: we read it, draft a profile you correct, and check it against 1,531 grants and 1,786 tenders.</p>
      </MaxScene>
    </section>
  );
}

// Scroll story: one pinned stage per step. Each element has a window [a, b] (0 to 1) of its step's scroll travel.
// Browsers with CSS scroll-driven animations use them (see globals.css); elsewhere the listener below sets --p per step.
// Phone width and reduced motion: no pinning, no motion, every step stacked in its final state.
const win = (a: number, b: number) => ({ "--a": a, "--b": b }) as CSSProperties;
const STATIC = "(max-width: 760px), (prefers-reduced-motion: reduce)";
const LINES = [92, 78, 86, 64, 90, 72, 84, 58, 76];

export function LandingStory() {
  const root = useRef<HTMLElement>(null);
  const p = ex.profile;
  const rows = [...ex.rows].sort((x, y) => met(y) - met(x)).slice(0, 3);

  useEffect(() => {
    if (CSS.supports("animation-timeline", "view()") || matchMedia(STATIC).matches) return;
    const tracks = [...root.current!.querySelectorAll<HTMLElement>(".ss-step")];
    let raf = 0;
    const update = () => {
      raf = 0;
      for (const t of tracks) {
        const r = t.getBoundingClientRect();
        const travel = r.height - innerHeight;
        t.style.setProperty("--p", String(travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 1));
      }
    };
    const on = () => { raf ||= requestAnimationFrame(update); };
    update();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  const tryIt = () => {
    const input = document.querySelector<HTMLInputElement>('input[type="url"]');
    input?.scrollIntoView({ block: "center" });
    input?.focus({ preventScroll: true });
  };

  return (
    <section className="ss" ref={root} aria-label="How it works">
      <article className="ss-step">
        <div className="ss-stage">
          <div className="ss-side" aria-hidden="true"><Max look="pip" pose="read" size={88} className="sa sa-down" /></div>
          <div className="ss-text">
            <h2><span className="lp-n num">1</span> Read</h2>
            <p>We read your home page and a few pages such as the imprint, as plain text.</p>
          </div>
          <div className="ss-visual" role="img" aria-label={"Example: a page being read, then the services found on " + ex.address.replace("https://", "")}>
            <div className="ss-page">
              <b className="ss-page-title" />
              {LINES.map((w, i) => <i key={i} className="sa sa-ink" style={{ width: w + "%", ...win(0.04 + i * 0.07, 0.14 + i * 0.07) }} />)}
              <span className="ss-scan sa sa-scan" style={win(0.02, 0.72)} />
            </div>
            <ul className="lp-chips">{p.services.slice(0, 3).map((t, i) => <li key={t} className="sa sa-rise" style={win(0.72 + i * 0.08, 0.84 + i * 0.08)}>{t}</li>)}</ul>
          </div>
        </div>
      </article>
      <article className="ss-step">
        <div className="ss-stage">
          <div className="ss-side" aria-hidden="true"><Max look="pip" pose="think" size={88} className="sa sa-down" /></div>
          <div className="ss-text">
            <h2><span className="lp-n num">2</span> Check</h2>
            <p>You correct the drafted profile before anything is compared.</p>
          </div>
          <dl className="ss-visual lp-slots" aria-label="Example profile">
            <div className="sa sa-rise" style={win(0.05, 0.25)}><dt>Company</dt><dd>{p.companyName}</dd></div>
            <div className="sa sa-rise" style={win(0.23, 0.43)}><dt>Place</dt><dd>{p.city ?? "Not found"}</dd></div>
            <div className="sa sa-rise" style={win(0.41, 0.61)}><dt>Services</dt><dd>{p.services[0]}</dd></div>
            <div className="open sa sa-rise" style={win(0.62, 0.84)}><dt>To confirm</dt><dd>{p.openQuestions[0]}</dd></div>
          </dl>
        </div>
      </article>
      <article className="ss-step">
        <div className="ss-stage">
          <div className="ss-side" aria-hidden="true"><Max look="pip" pose="happy" size={88} className="sa sa-down" /></div>
          <div className="ss-text">
            <h2><span className="lp-n num">3</span> Match</h2>
            <p>Each programme&rsquo;s requirements next to your profile, with a link to the original.</p>
            <button type="button" className="btn ss-cta" onClick={tryIt}>Try it with your website</button>
          </div>
          <div className="ss-visual lp-mini" role="img" aria-label="Example matrix from a saved run, 10 Dec 2026">
            {rows.map((r, i) => (
              <div key={r.id} className="lp-mrow sa sa-rise" style={win(0.05 + i * 0.2, 0.2 + i * 0.2)}>
                <span className="lp-mtitle">{r.title}</span>
                <span className="lp-marks">{COLS.map(([k], j) => <span key={k} className="sa sa-pop" style={win(0.2 + i * 0.2 + j * 0.04, 0.32 + i * 0.2 + j * 0.04)}><StatusMark cell={r.expert[k]} /></span>)}</span>
              </div>
            ))}
            <p className="lp-note">Saved run, 10 Dec 2026.</p>
          </div>
        </div>
      </article>
    </section>
  );
}
