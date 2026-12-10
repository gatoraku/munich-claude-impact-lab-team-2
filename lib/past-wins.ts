// Public contracts the company has already won, from the award notices we keep (data/awards.json, from TED).
// A won contract is the best reference a tender can ask for, and it is a fact, not a claim from the company's own site.
import awardData from "../data/awards.json";
import { companyKey, withoutLegalForm } from "./competition";
import type { Award, Reference } from "./types";

const MAX_WINS = 5;
const MIN_KEY = 4; // shorter names, such as "IT AG", would match strangers

/** Newest first. Matches the company's name with and without its legal form ("AWARE7 GmbH" = "Aware7"). */
export function pastWins(companyName: string, awards: Award[] = awardData as Award[]): Award[] {
  const full = companyKey(companyName), bare = withoutLegalForm(companyName);
  if (bare.length < MIN_KEY) return [];
  return awards
    .filter((a) => a.winners.some((w) => companyKey(w.name) === full || withoutLegalForm(w.name) === bare))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, MAX_WINS);
}

/** The wins as profile references, so tender checks can count them as public-sector experience. */
export const winsAsReferences = (wins: Award[]): Reference[] =>
  wins.map((a) => ({ client: a.buyer, description: `Won the public contract "${a.title}" (award notice ${a.publishedAt.slice(0, 4)}, ${a.url})`, publicSector: true }));
