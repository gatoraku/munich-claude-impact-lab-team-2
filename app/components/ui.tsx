"use client";
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Cell } from "@/lib/matrix";

/** Spinner appears only after 200 ms, and once shown stays at least 400 ms, so fast answers do not flash. */
function useSpinner(busy: boolean) {
  const [shown, setShown] = useState(false);
  const [since, setSince] = useState(0);
  useEffect(() => {
    if (busy && !shown) {
      const t = setTimeout(() => { setShown(true); setSince(Date.now()); }, 200);
      return () => clearTimeout(t);
    }
    if (!busy && shown) {
      const t = setTimeout(() => setShown(false), Math.max(0, 400 - (Date.now() - since)));
      return () => clearTimeout(t);
    }
  }, [busy, shown, since]);
  return shown;
}

export function Button({ busy = false, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  const spin = useSpinner(busy);
  return (
    <button {...rest} className={"btn " + className} aria-busy={busy || undefined} aria-disabled={busy || undefined}
      onClick={busy ? (e) => e.preventDefault() : rest.onClick}>
      {children}
      {spin && <span className="spinner" aria-hidden="true" />}
    </button>
  );
}

const LABEL: Record<Cell["status"], string> = { met: "Met", ask: "To confirm", missing: "Not met", info: "Info" };
const GLYPH: Record<Exclude<Cell["status"], "info">, string> = { met: "✓", ask: "?", missing: "✕" };

/** One cell: a shape plus an accessible name, never colour alone. The reason shows on hover (title) and in the expanded row. */
export function StatusMark({ cell }: { cell: Cell }) {
  // "Not checked yet" (no marks) must never look like a pass, nor like a real open question.
  if (cell.note === NOT_CHECKED) return <span className="mark mark-none" role="img" aria-label={NOT_CHECKED} title={NOT_CHECKED}><span aria-hidden="true">–</span></span>;
  if (cell.status === "info") return <span className="mark mark-info" title={cell.note}><span className="sr-only">Info: </span>{cell.note}</span>;
  return (
    <span className={"mark mark-" + cell.status} role="img" aria-label={LABEL[cell.status] + ": " + cell.note} title={cell.note}>
      <span aria-hidden="true">{GLYPH[cell.status]}</span>
    </span>
  );
}

export function statusLabel(cell: Cell) { return cell.note === NOT_CHECKED ? NOT_CHECKED : LABEL[cell.status]; }

const NOT_CHECKED = "Not checked yet";

/** API strings are rendered as text by React; a URL becomes a link only with an http or https scheme. */
export function SafeLink({ href, children }: { href: string | null | undefined; children: ReactNode }) {
  return href && /^https?:\/\//i.test(href.trim()) ? <a href={href.trim()} target="_blank" rel="noreferrer noopener">{children}</a> : <>{children}</>;
}

/** Replaces query keys without a server round trip. Next keeps useSearchParams in sync with history calls. */
export function setQuery(patch: Record<string, string | null>, push = false) {
  const q = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(patch)) v === null ? q.delete(k) : q.set(k, v);
  const url = "?" + q.toString();
  push ? window.history.pushState(null, "", url) : window.history.replaceState(null, "", url);
}
