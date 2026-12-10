"use client";
import { useEffect, useState } from "react";
import type { PreviewPage } from "@/lib/preview";
import type { Screenshot } from "@/lib/reader";
import type { Profile } from "@/lib/types";
import { ClipboardCheck, Database, FileText, Filter, ListChecks, Table2, X, type LucideIcon } from "lucide-react";
import Max from "./max/Max";
import { Icon } from "../ui/Icon";
import { Scanner, SLOT_ICONS, SLOTS } from "./motion/Scanner";
import { LookingMap } from "./Analysis";

// Timed lists say what we usually do, in the present tense. Nothing here is marked done: only the preview and the profile arriving are real events.
const PAGES = ["We try the home page", "We try the imprint (Impressum)", "We try an about page", "We try a products or services page", "We try a careers page"];
const STEPS_B: [LucideIcon, string, string][] = [
  [ClipboardCheck, "Your profile", "We use what you approved"],
  [Database, "Database", "1,531 grants and 1,786 tenders"],
  [Filter, "First choice", "By topic, region and size"],
  [FileText, "Official texts", "Claude reads the best ones"],
  [ListChecks, "Requirements", "Each one next to your profile"],
  [Table2, "Your table", "With the proof for each point"],
];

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
export function Loading({ stage, address, seconds, filled, pages, shot, onCancel }: { stage: "A" | "B"; address?: string; seconds: number; filled?: Profile | null; pages?: PreviewPage[] | null; shot?: Screenshot | null; onCancel: () => void }) {
  const reduced = useReducedMotion();

  // pages: undefined = still coming, null = failed or nothing usable. The scanner shows only text that really arrived.
  const scan = stage === "A" && (pages ? pages.length > 0 : pages === undefined && !filled && seconds < SLOW_PREVIEW_S);
  const sentence = stage === "A"
    ? filled ? "Filling in what we found."
      : scan && pages ? `We read ${pages.length} ${pages.length === 1 ? "page" : "pages"}. Claude is drafting your profile.`
      : scan ? "Opening the pages."
      : "Trying the pages a company site usually has."
    : "Claude compares the official requirements with your profile.";
  return (
    <section className="loading" aria-label="What happens now">
      <div className="work">
        <Max pose={filled ? "wave" : "think"} look="pip" size={72} />
        <div className="work-text">
          <h1>{stage === "A" ? (filled ? "Your profile is ready" : "Reading your website") : "Looking for your best fits"}</h1>
          <p role="status" aria-live="polite">{sentence}</p>
        </div>
        <div className="work-side">
          <span className="num work-time"><strong>{seconds} s</strong> of about 10 to 20</span>
          <button type="button" className="btn btn-quiet" onClick={onCancel}><Icon of={X} size={16} /> Cancel</button>
        </div>
        <span className="work-bar" aria-hidden="true"><i /></span>
      </div>

      {scan ? <Scanner address={address ?? ""} pages={pages ?? undefined} shot={shot ?? undefined} filled={filled ?? null} reduced={reduced} /> : stage === "A" ? (
        <div className="pair">
          <div className="load-panel">
            <p className="browser-bar num">{address || "https://example.com"}</p>
            <p className="load-caption">What we usually do</p>
            <ul className="load-steps">
              {PAGES.map((p) => <li key={p}><span>{p}</span></li>)}
            </ul>
            {filled && <div className="reader-sweep"><p className="sweep-text">{filled.summary}</p></div>}
          </div>
          <div className="load-panel">
            <p className="load-caption">Your profile</p>
            <dl className="slots">
              {SLOTS.map(([label, get], i) => {
                const value = filled ? get(filled) : "";
                return (
                  <div key={label} className="slot-row" style={{ transitionDelay: (i * 60) + "ms" }}>
                    <dt><Icon of={SLOT_ICONS[i]!} size={17} /> {label}</dt>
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
        <>
          <ol className="work-steps" aria-label="What we do">
            {STEPS_B.map(([icon, title, text]) => <li key={title}><span className="work-icon"><Icon of={icon} size={20} /></span><span><strong>{title}</strong>{text}</span></li>)}
          </ol>
          <div className="load-panel"><LookingMap /></div>
        </>
      )}
    </section>
  );
}
