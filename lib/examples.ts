import type { FirstLook } from "./first-look";
import type { TenderHistory } from "./history";
import type { GrantsResponse, Profile, TenderMatch } from "./types";

/** Saved results for the demo. Always show savedAt, so nobody takes them for a live search. */
export interface SavedExample {
  input: { companyName: string; website: string; city: string; purpose: string; durationMonths: number | null };
  savedAt: string;
  firstLook: FirstLook;
  profile: Profile | null; // these three are null until the examples are saved with an API key
  matches: TenderMatch[] | null;
  grants: GrantsResponse | null; // the full answer of /api/grants
  history: Record<string, TenderHistory>; // earlier rounds by tender id, as from /api/history
}
