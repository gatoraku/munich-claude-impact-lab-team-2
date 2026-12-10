"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PreviewPage } from "@/lib/preview";
import type { Screenshot } from "@/lib/reader";
import type { Profile } from "@/lib/types";
import { Stars } from "../Stars";
import { Award, Building2, CircleHelp, ListChecks, MapPin, Users, type LucideIcon } from "lucide-react";
import { Icon } from "../../ui/Icon";
import { planScan } from "./scan";

export const SLOTS: [string, (p: Profile) => string, (p: Profile) => string[]][] = [
  ["Company", (p) => p.companyName, (p) => [p.companyName]],
  ["City", (p) => p.city ?? "", (p) => (p.city ? [p.city] : [])],
  ["Services", (p) => p.services.join(", "), (p) => p.services],
  ["Size", (p) => p.size === "unknown" ? "" : p.size, () => []],
  ["Certifications", (p) => p.certifications.join(", "), (p) => p.certifications],
  ["Open questions", (p) => p.openQuestions.length ? p.openQuestions.length + " open" : "", () => []],
];
export const SLOT_ICONS: LucideIcon[] = [Building2, MapPin, ListChecks, Users, Award, CircleHelp]; // same order as SLOTS
const STEP_MS = 400; // one chunk (about a line) of real text per step
const shortUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") || u;

interface Box { x: number; y: number; w: number; h: number }
interface Wire { x1: number; y1: number; x2: number; y2: number }

/**
 * The website being read: a plain browser frame showing the real page — its screenshot when one arrives,
 * the real excerpts typeset as a page otherwise — with our star arc as a lamp passing over it. Beside or
 * below, the real text excerpts under "What we read (plain text)". The lamp is decoration paced by the text;
 * the profile slots are filled only by the model's answer (`filled`), and a slot is wired to the text only
 * where its exact value is found.
 */
export function Scanner({ address, pages, shot, filled, reduced }: { address: string; pages: PreviewPage[] | undefined; shot?: Screenshot | undefined; filled: Profile | null; reduced: boolean }) {
  const plan = useMemo(() => planScan(pages ?? [], filled ? SLOTS.map(([, , find]) => find(filled)) : []), [pages, filled]);
  const total = plan.reduce((n, p) => n + p.chunks.length, 0);
  const [at, setAt] = useState(0);
  const done = reduced || !!filled || at >= total;
  const shown = done ? total : at;

  useEffect(() => {
    if (!total || reduced || filled) return;
    const t = setInterval(() => setAt((a) => (a < total ? a + 1 : a)), STEP_MS);
    return () => clearInterval(t);
  }, [total, reduced, filled]);

  // Measure the current chunk for the lamp, and the slot-to-phrase wires once the profile is in.
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const docRef = useRef<HTMLDivElement | null>(null);
  const [lamp, setLamp] = useState<Box | null>(null);
  const [wires, setWires] = useState<Wire[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((t) => t + 1);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  useLayoutEffect(() => {
    const doc = docRef.current, wrap = wrapRef.current;
    if (!doc || !wrap) return;
    const d = doc.getBoundingClientRect();
    // The page area scrolls inside the frame: follow the lamp, and once filled, bring the first found value into view.
    const first = filled && doc.querySelector<HTMLElement>("mark.hit");
    if (first) doc.scrollTop += first.getBoundingClientRect().top - d.top - doc.clientHeight / 3;
    const cur = doc.querySelector<HTMLElement>(`[data-chunk="${Math.min(shown, total - 1)}"]`);
    const block = cur?.closest<HTMLElement>(".scan-page");
    if (cur && block && !done) {
      const c = cur.getBoundingClientRect(), b = block.getBoundingClientRect();
      const y = c.top - d.top + doc.scrollTop;
      setLamp({ x: b.left - d.left, y: y - 3, w: b.width, h: c.height + 6 });
      doc.scrollTo({ top: Math.max(0, y - doc.clientHeight / 3), behavior: reduced ? "auto" : "smooth" });
    } else setLamp(null);
    // Wires only side by side, where they stay short: from the slot to the edge of the page, level with the phrase,
    // so they never cross the text. Stacked, the numbered badges carry the link.
    if (!filled || window.innerWidth < 900) { setWires([]); return; }
    const w = wrap.getBoundingClientRect();
    const panel = wrap.querySelector<HTMLElement>(".scan-slots")?.getBoundingClientRect();
    const out: Wire[] = [];
    wrap.querySelectorAll<HTMLElement>("[data-slot-value]").forEach((slot) => {
      const mark = doc.querySelector<HTMLElement>(`mark[data-slot="${slot.dataset.slotValue}"]`);
      if (!mark) return;
      const m = mark.getBoundingClientRect(), s = (slot.querySelector(".hit-badge") ?? slot).getBoundingClientRect();
      if (m.bottom < d.top || m.top > d.bottom) return;
      out.push({ x1: (panel?.left ?? s.left) - w.left, y1: s.top + s.height / 2 - w.top, x2: d.right - w.left, y2: m.top + m.height / 2 - w.top });
    });
    setWires(out);
  }, [shown, total, done, filled, plan, tick, reduced]);

  let n = 0; // running chunk index across pages
  // How far the lamp has swept, 0..1, so the band over the picture keeps pace with the text being read.
  const sweep = total ? (done ? 1 : shown / total) : (done ? 1 : 0);
  // Keep the picture's shape so the frame never distorts the page; cap how tall it may get.
  const shotRatio = shot && shot.width > 0 && shot.height > 0 ? shot.height / shot.width : null;
  return (
    <div className={"scan" + (shot ? " scan-has-shot" : "") + (filled ? " scan-filled" : "") + (reduced ? " scan-still" : "")} ref={wrapRef}>
      <figure className="scan-browser">
        <div className="scan-bar" aria-hidden="true">
          <span className="scan-dots"><i /><i /><i /></span>
          <span className="scan-address num">{address || "Website"}</span>
        </div>
        {shot ? (
          <div className="scan-shot" style={shotRatio ? { aspectRatio: `1 / ${Math.min(shotRatio, 1.15)}` } : undefined}>
            {/* The real picture of the page; the lamp band sweeps down it in step with the text. */}
            <img className="scan-shot-img" src={shot.image} alt={`Screenshot of ${shortUrl(address)}`} />
            {!reduced && (
              <>
                <div className="shot-shimmer" aria-hidden="true" />
                <div className="shot-lamp" aria-hidden="true" style={{ top: `calc(${(sweep * 100).toFixed(2)}% - 1.25rem)` }}>
                  <span className="shot-lamp-stars"><Stars size={26} /></span>
                </div>
              </>
            )}
          </div>
        ) : (
        <div className="scan-doc" ref={docRef} tabIndex={pages ? 0 : undefined} aria-label={pages ? "Text read from the website" : undefined} role={pages ? "region" : undefined}>
          {!pages ? (
            <div className="scan-page scan-skeleton">
              <span className="scan-url">{shortUrl(address)}</span>
              <span className="scan-skel-title" />
              {Array.from({ length: 7 }, (_, i) => <span key={i} className="scan-skel-line" style={{ width: [96, 88, 92, 70, 94, 84, 52][i] + "%" }} />)}
              <p className="scan-skel-word">Fetching the page</p>
            </div>
          ) : plan.map((p) => (
            <article key={p.url} className="scan-page">
              <p className="scan-url num">{shortUrl(p.url)}</p>
              {p.title && <h3 className="scan-title">{p.title}</h3>}
              <p className="scan-text">
                {p.chunks.map((parts) => {
                  const i = n++;
                  return (
                    <span key={i} data-chunk={i} className={i < shown ? "chunk read" : i === shown && !done ? "chunk now" : "chunk"}>
                      {parts.map((x, k) => x.mark === undefined ? x.text
                        : x.mark === "fact" ? <mark key={k} className="fact">{x.text}</mark>
                        : <mark key={k} className="hit" data-slot={x.mark}>{x.text}<span className="hit-badge" aria-hidden="true">{x.mark + 1}</span></mark>)}
                    </span>
                  );
                })}
              </p>
            </article>
          ))}
          {lamp && !reduced && (
            <div className="lamp" aria-hidden="true" style={{ transform: `translate(${lamp.x}px, ${lamp.y}px)`, width: lamp.w, height: lamp.h }}>
              <span className="lamp-stars"><Stars size={30} /></span>
            </div>
          )}
        </div>
        )}
        <figcaption className="scan-caption">
          {pages || shot
            ? <>Claude fills in the profile after reading{done && !filled ? " and is still working" : ""}.</>
            : <>Fetching the pages of this website. Their text appears here as it arrives.</>}
        </figcaption>
      </figure>

      {shot && (
        <div className="scan-read">
          <p className="scan-read-label">What we read <span>(plain text)</span></p>
          <div className="scan-read-doc" ref={docRef} tabIndex={pages ? 0 : undefined} aria-label={pages ? "Text read from the website" : undefined} role={pages ? "region" : undefined}>
            {!pages ? (
              <div className="scan-page scan-skeleton">
                <span className="scan-skel-title" />
                {Array.from({ length: 5 }, (_, i) => <span key={i} className="scan-skel-line" style={{ width: [96, 88, 92, 70, 84][i] + "%" }} />)}
                <p className="scan-skel-word">Reading the text</p>
              </div>
            ) : plan.map((p) => (
              <article key={p.url} className="scan-page">
                <p className="scan-url num">{shortUrl(p.url)}</p>
                {p.title && <h3 className="scan-title">{p.title}</h3>}
                <p className="scan-text">
                  {p.chunks.map((parts) => {
                    const i = n++;
                    return (
                      <span key={i} data-chunk={i} className={i < shown ? "chunk read" : i === shown && !done ? "chunk now" : "chunk"}>
                        {parts.map((x, k) => x.mark === undefined ? x.text
                          : x.mark === "fact" ? <mark key={k} className="fact">{x.text}</mark>
                          : <mark key={k} className="hit" data-slot={x.mark}>{x.text}<span className="hit-badge" aria-hidden="true">{x.mark + 1}</span></mark>)}
                      </span>
                    );
                  })}
                </p>
              </article>
            ))}
            {lamp && !reduced && (
              <div className="lamp" aria-hidden="true" style={{ transform: `translate(${lamp.x}px, ${lamp.y}px)`, width: lamp.w, height: lamp.h }}>
                <span className="lamp-stars"><Stars size={30} /></span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="scan-slots load-panel">
        <p className="load-caption">Your profile</p>
        <dl className="slots">
          {SLOTS.map(([label, get], i) => {
            const value = filled ? get(filled) : "";
            const hit = filled && plan.some((p) => p.chunks.some((c) => c.some((x) => x.mark === i)));
            return (
              <div key={label} className="slot-row" style={{ animationDelay: i * 60 + "ms" }}>
                <dt><Icon of={SLOT_ICONS[i]!} size={17} /> {label}</dt>
                {filled
                  ? <dd className={value ? "slot-filled" : "slot-missing"} data-slot-value={hit ? i : undefined}>
                      {hit && <span className="hit-badge" aria-hidden="true">{i + 1}</span>}{value || "Not found on the site, please check"}
                    </dd>
                  : <dd className="slot"><span className="sr-only">waiting</span></dd>}
              </div>
            );
          })}
        </dl>
        {filled && <p className="scan-note">Numbered values were found word for word in the page text.</p>}
      </div>

      {wires.length > 0 && (
        <svg className="scan-wires" aria-hidden="true" focusable="false">
          {wires.map((l, i) => (
            <g key={i} style={{ animationDelay: i * 60 + "ms" }}>
              <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} pathLength={1} style={{ animationDelay: i * 60 + "ms" }} />
              <circle cx={l.x1} cy={l.y1} r={3} /><circle cx={l.x2} cy={l.y2} r={3} />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
