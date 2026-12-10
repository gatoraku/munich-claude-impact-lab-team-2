/** Shared handoff between the matrix screen and the database map page. No network, no storage beyond this key. */

export const COMPANY_KEY = "matrix-company";

export interface CompanyMarker {
  name: string;
  /** Ids of the company's top matched programme rows, in the graph's item ids. */
  ids: string[];
}

function clean(value: unknown): CompanyMarker | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.name !== "string" || !v.name.trim()) return null;
  if (!Array.isArray(v.ids)) return null;
  const ids = v.ids.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 50);
  return { name: v.name.trim(), ids };
}

/**
 * The one line the matrix screen must call after a match run:
 * `setMatrixCompany({ name: profile.companyName, ids: rows.slice(0, 5).map((r) => r.id) })`
 */
export function setMatrixCompany(marker: CompanyMarker): void {
  const cleaned = clean(marker);
  if (!cleaned) return;
  try {
    sessionStorage.setItem(COMPANY_KEY, JSON.stringify(cleaned));
  } catch {
    // Storage may be unavailable (private mode); the map then falls back to the demo companies.
  }
}

/** Query string wins (`?company=<name>&matches=<id,id,...>`), then sessionStorage, else null. */
export function readMatrixCompany(search?: string): CompanyMarker | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(search ?? window.location.search);
  const name = params.get("company");
  if (name) {
    const ids = (params.get("matches") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const fromQuery = clean({ name, ids });
    if (fromQuery) return fromQuery;
  }
  try {
    const raw = sessionStorage.getItem(COMPANY_KEY);
    return raw ? clean(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
