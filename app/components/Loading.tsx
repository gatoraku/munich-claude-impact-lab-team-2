"use client";
import { useEffect, useState } from "react";
import type { PreviewPage } from "@/lib/preview";
import type { Profile } from "@/lib/types";
import { Stars } from "./Stars";
import { Scanner, SLOTS } from "./motion/Scanner";

const PAGES = ["Home page", "Imprint (Impressum)", "About", "Products or services", "Careers"];
const STEPS_B = ["Profile approved", "Funding database (1,531 grants and 351 tenders)", "Pre-filter by region, size and topic", "Read each programme's requirements", "Check each requirement against your profile", "Build the table"];

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = () => setReduced(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

const SLOW_PREVIEW_S = 15; // no pages by then: the plain list below, without an error

/** Show the work, honestly: real elapsed time, steps that always happen, real data only when it arrives. */
export function Loading({ stage, address, seconds, filled, pages }: { stage: "A" | "B"; address?: string; seconds: number; filled?: Profile | null; pages?: PreviewPage[] | null }) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const steps = stage === "A" ? PAGES : STEPS_B;
  useEffect(() => {
    if (reduced || filled) { setStep(steps.length - 1); return; }
    setStep(0);
    const t = setInterval(() => setStep((s) => (s < steps.length - 1 ? s + 1 : s)), stage === "A" ? 1200 : 1400);
    return () => clearInterval(t);
  }, [reduced, filled, stage, steps.length]);

  const clock = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  // pages: undefined = still coming, null = failed or nothing usable. The scanner shows only text that really arrived.
  const scan = stage === "A" && (pages ? pages.length > 0 : pages === undefined && !filled && seconds < SLOW_PREVIEW_S);
  const sentence = stage === "A"
    ? filled ? "The profile has arrived. Filling in what the site gave us."
      : scan && pages ? `Read ${pages.length} ${pages.length === 1 ? "page" : "pages"} of the website. The model is drafting the profile.`
      : scan ? "Fetching the pages of the website."
      : "Reading the website. Trying the pages a company site usually has."
    : "Checking the profile against the funding database.";
  const verb = stage === "A" ? "reading the pages" : "comparing requirements";
  const ends: [string, string] = stage === "A" ? ["Website", "Profile"] : ["Profile", "Funding database"];
  const lit = filled ? 7 : Math.min(7, step + 1);

  return (
    <section className="loading" aria-label="What happens now">
      <div className="loading-status">
        <strong>What happens now</strong>
        <span role="status" aria-live="polite">{sentence}</span>
        <span className="num">Working for {clock}</span>
      </div>

      <div className="flow-path" aria-hidden="true">
        <span className="flow-end">{ends[0]}</span>
        <svg viewBox="0 0 300 20" className="flow-line" focusable="false"><line x1="0" y1="10" x2="300" y2="10" stroke="currentColor" strokeDasharray="2 8" strokeLinecap="round" strokeWidth="3" /></svg>
        <span className="flow-end">{ends[1]}</span>
        <span className="verb-chip">{verb}</span>
      </div>

      {scan ? <Scanner address={address ?? ""} pages={pages ?? undefined} filled={filled ?? null} reduced={reduced} /> : stage === "A" ? (
        <div className="pair">
          <div className="load-panel">
            <p className="browser-bar num">{address || "https://example.com"}</p>
            <p className="load-caption">Pages usually tried</p>
            <ol className="load-steps">
              {PAGES.map((p, i) => (
                <li key={p} aria-current={!filled && i === step ? "step" : undefined} className={filled || i < step ? "step-done" : i === step ? "step-now" : ""}>
                  <span>{p}</span><span className="step-word">{filled || i < step ? "read" : i === step ? "reading" : "waiting"}</span>
                </li>
              ))}
            </ol>
            {filled && <div className="reader-sweep"><p className="sweep-text">{filled.summary}</p></div>}
          </div>
          <div className="load-panel">
            <div className="load-stars"><Stars size={90} lit={reduced ? 7 : lit} /></div>
            <p className="load-caption">Profile</p>
            <dl className="slots">
              {SLOTS.map(([label, get], i) => {
                const value = filled ? get(filled) : "";
                return (
                  <div key={label} className="slot-row" style={{ transitionDelay: (i * 60) + "ms" }}>
                    <dt>{label}</dt>
                    {filled
                      ? <dd className={value ? "slot-filled" : "slot-missing"}>{value || "Not found on the site, please check"}</dd>
                      : <dd className="slot" aria-label="waiting"><span className="sr-only">waiting</span></dd>}
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      ) : (
        <div className="load-panel">
          <div className="load-stars"><Stars size={90} lit={reduced ? 7 : lit} /></div>
          <ol className="load-steps load-steps-b">
            {STEPS_B.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined} className={i < step ? "step-done" : i === step ? "step-now" : ""}>
                <span>{s}</span><span className="step-word">{i < step ? "done" : i === step ? "now" : "waiting"}</span>
              </li>
            ))}
          </ol>
          <figure className="sample-rows">
            <div className="sample" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <p key={i} className="sample-row"><span className="sample-line" /> checking <span className="sample-ticks">✓ ? ✕</span></p>
              ))}
            </div>
            <figcaption>Example rows, not your results. Each row stands for a programme being checked. <a href="/imprint#privacy">How we check</a></figcaption>
          </figure>
        </div>
      )}
    </section>
  );
}
