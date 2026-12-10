"use client";
import { useEffect, useState, type CSSProperties } from "react";

// Opening intro: a pile of placeholder papers fills the screen, then slides off to both sides and the landing shows.
// Decoration only (aria-hidden, no pointer events). Transform and opacity only, about 2.2 s.
// Shown once per tab; skipped for reduced motion, for ?demo=1 (unless ?intro=1), and by any click or key.
const KEY = "grantmax-intro";
type Kind = "paper" | "pdf" | "clip" | "form";
// [left %, top %, rotation deg, kind, placeholder title]
const SHEETS: [number, number, number, Kind, string][] = [
  [-4, -6, -7, "paper", "Call for proposals"], [20, -8, 5, "pdf", "Programme guidelines"], [44, -5, -4, "clip", "Funding news"], [68, -7, 8, "form", "Application form"], [90, -4, -6, "paper", "Tender notice"],
  [-6, 24, 6, "clip", "Tender news"], [16, 20, -8, "form", "Eligibility check"], [38, 22, 4, "paper", "Notice of award"], [60, 24, -5, "pdf", "Call text (PDF)"], [84, 20, 7, "paper", "Deadline list"],
  [-3, 50, -5, "pdf", "Funding rules"], [22, 48, 8, "paper", "Open call"], [46, 50, -7, "form", "Registration form"], [68, 48, 5, "clip", "Grant news"], [92, 52, -4, "pdf", "Tender documents"],
  [8, 72, 6, "paper", "Call for tenders"], [32, 76, -6, "clip", "Funding digest"], [56, 74, 4, "paper", "Programme update"], [80, 72, -8, "form", "Budget form"],
];

function shouldPlay(): boolean {
  if (typeof window === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const q = new URLSearchParams(location.search);
  if (q.get("intro") === "1") return true;
  if (q.get("demo") === "1") return false;
  try { return !sessionStorage.getItem(KEY); } catch { return false; }
}

export function Intro() {
  const [on, setOn] = useState(shouldPlay);
  useEffect(() => {
    if (!on) return;
    try { sessionStorage.setItem(KEY, "1"); } catch { /* private mode: plays again, harmless */ }
    const end = () => setOn(false);
    window.addEventListener("pointerdown", end);
    window.addEventListener("keydown", end);
    const t = setTimeout(end, 3000); // safety net if animationend never fires (hidden tab)
    return () => { window.removeEventListener("pointerdown", end); window.removeEventListener("keydown", end); clearTimeout(t); };
  }, [on]);
  if (!on) return null;
  return (
    <>
      <div className="gi" aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setOn(false); }}>
        {SHEETS.map(([x, y, r, kind, title], i) => (
          <div key={i} className={"gi-sheet gi-" + kind} style={{ left: x + "%", top: y + "%", "--r": r + "deg", "--i": i, "--dx": (x + 12 < 50 ? "-130vw" : "130vw") } as CSSProperties}>
            <b>{title}</b><i /><i /><i /><i /><i /><i />
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-quiet gi-skip" onClick={() => setOn(false)}>Skip intro</button>
    </>
  );
}
