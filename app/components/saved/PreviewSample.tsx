"use client";
import { useEffect, useMemo, useState } from "react";
import type { PreviewPage } from "@/lib/preview";
import type { Screenshot } from "@/lib/reader";
import { planScan } from "../motion/scan";
import { Stars } from "../Stars";
import SAVED_PREVIEWS from "./previews.json";
import SAVED_SHOTS from "./shots.json";

const SAMPLE_URL = "https://kiutra.com"; // one saved example, shown as a loop so the landing already moves
const shortUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") || u;
const STEP_MS = 420;
const HOLD_STEPS = 6; // beats to rest on the full page before the loop restarts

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

/**
 * Landing hero sample: a saved real screenshot of one example site with the lamp looping down it and a few
 * saved excerpts typing in beside it. Never claimed as live — labelled a saved example. Static under reduced motion.
 */
export function PreviewSample() {
  const reduced = useReducedMotion();
  const shot = (SAVED_SHOTS as Record<string, Screenshot>)[SAMPLE_URL];
  const pages = (SAVED_PREVIEWS as Record<string, PreviewPage[]>)[SAMPLE_URL] ?? [];
  const plan = useMemo(() => planScan(pages, [], 80), [pages]);
  const total = plan.reduce((n, p) => n + p.chunks.length, 0);
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (reduced || !total) return;
    const t = setInterval(() => setAt((a) => (a + 1) % (total + HOLD_STEPS)), STEP_MS);
    return () => clearInterval(t);
  }, [reduced, total]);

  if (!shot || !total) return null;
  const shown = reduced ? total : Math.min(at, total);
  const sweep = reduced ? 1 : Math.min(at, total) / total;
  const ratio = shot.width > 0 ? shot.height / shot.width : 1;

  let n = 0;
  return (
    <figure className="hero-sample" aria-hidden="true">
      <figcaption className="hero-sample-label">Example: how a site is read <span>(saved example, 10 Dec 2026 — not live)</span></figcaption>
      <div className="hero-sample-body">
        <div className="hero-sample-shot" style={{ aspectRatio: `1 / ${Math.min(ratio, 1.1)}` }}>
          <img src={shot.image} alt="" className="hero-sample-img" />
          {!reduced && (
            <>
              {/* image-generation-loader (aceternity, rebuilt): the not-yet-read region below the
                  lamp shimmers as "being read now". Honest — it tracks the same sweep as the chunks,
                  never a fake progress bar; it sits under the lamp and clears as the lamp descends. */}
              <div className="hero-sample-shimmer" style={{ top: `calc(${(sweep * 100).toFixed(1)}%)` }} aria-hidden="true" />
              <div className="hero-sample-lamp" style={{ top: `calc(${(sweep * 100).toFixed(1)}% - 1.1rem)` }}>
                <span className="hero-sample-lamp-stars"><Stars size={22} /></span>
              </div>
            </>
          )}
        </div>
        <div className="hero-sample-text">
          <p className="hero-sample-url num">{shortUrl(SAMPLE_URL)}</p>
          {plan.map((p) => (
            <p key={p.url} className="hero-sample-para">
              {p.chunks.map((parts) => {
                const i = n++;
                return (
                  <span key={i} className={i < shown ? "chunk read" : i === shown && !reduced ? "chunk now" : "chunk"}>
                    {parts.map((x, k) => x.mark === undefined ? x.text
                      : x.mark === "fact" ? <mark key={k} className="fact">{x.text}</mark>
                      : <mark key={k} className="hit">{x.text}</mark>)}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </div>
    </figure>
  );
}
