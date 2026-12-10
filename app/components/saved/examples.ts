import type { MatrixRow } from "@/lib/matrix";
import type { Overview } from "@/lib/standard-cards";
import type { Profile, SearchGoal } from "@/lib/types";
import aware7 from "./aware7-de.json";
import kiutra from "./kiutra-com.json";
import wilhelm from "./wilhelm-bauschlosserei-de.json";

/** A real profile, goal and matrix rows from a live run, saved 10 Dec 2026. Offline backup for the demo. */
export interface SavedExample {
  id: string;
  address: string;
  profile: Profile;
  goal: SearchGoal;
  rows: MatrixRow[];
  notes: string[];
  overview?: Overview | null;
}

interface SavedFile { profile: Profile; goal: SearchGoal; rows: MatrixRow[]; notes: string[]; overview?: Overview | null }

const asSaved = (data: unknown): SavedFile => data as SavedFile;

export const SAVED_LABEL = "(saved example, 10 Dec 2026)";

export const SAVED_EXAMPLES: SavedExample[] = [
  { id: "kiutra-com", address: "https://kiutra.com", ...asSaved(kiutra) },
  { id: "wilhelm-bauschlosserei-de", address: "https://wilhelm-bauschlosserei.de", ...asSaved(wilhelm) },
  { id: "aware7-de", address: "https://aware7.de", ...asSaved(aware7) },
];
