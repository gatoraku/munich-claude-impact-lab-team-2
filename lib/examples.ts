import type { FirstLook } from "./first-look";
import type { CoachResponse } from "./coach";
import type { TenderHistory } from "./history";
import type { PartnersResponse } from "./partners";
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
  partners: Record<string, PartnersResponse>; // by tender id, as from /api/partners, for the first two tenders with open points
  coach: Record<string, CoachResponse>; // by tender id, as from /api/coach, for the same tenders
}
