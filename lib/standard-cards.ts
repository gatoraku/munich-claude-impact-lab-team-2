// The standard check and the watch list in a few words each, for the strip above the table. All rules are in lib/funding.ts.
import { standardCheck, watchList, type StandardCheck } from "./funding";
import { homeState } from "./grants";
import type { Profile, SearchGoal } from "./types";

export interface StandardCard {
  id: StandardCheck["id"];
  name: string;
  status: StandardCheck["status"];
  word: string; // the status in one or two words
  reason: string;
  amount: string | null;
  link: string;
}
export interface WatchCard { id: string; name: string; when: string; link: string }
/** What the result screen shows above the table. */
export interface Overview { checked: string; standard: StandardCard[]; watch: WatchCard[] }

const NAMES: Partial<Record<StandardCheck["id"], string>> = { "research-allowance": "R&D tax credit", "bafa-consulting": "Consulting grant (BAFA)" };
/** From the official terms in lib/funding.ts. */
const AMOUNTS: Partial<Record<StandardCheck["id"], string>> = {
  "research-allowance": "25% of eligible costs, smaller firms can ask for 10 points more",
  "bafa-consulting": "Up to €1,750, in some regions €2,800",
  "promotional-loan": "A loan, to be repaid",
};
const WATCH_NAMES: Record<string, string> = {
  zim: "ZIM, R&D grants for smaller firms", "bremen-digital": "Bremen digital grant", "sachsen-anhalt-digital": "Digital Innovation, Saxony-Anhalt",
  bik: "BIK, climate projects in industry", "bayvfp-digital": "BayVFP, joint digital research in Bavaria", life: "LIFE, EU environment projects", "ipcei-cic": "IPCEI-CIC, for cloud and edge infrastructure",
};

/** Only for some trades, so it is left out for all others. */
const ONLY_FOR: Record<string, RegExp> = { "ipcei-cic": /data cent|hosting|\bcloud\b|edge comput|rechenzentr/i };

const word = (c: StandardCheck) =>
  c.status === "fits" ? "Basics match" : c.status === "ask" ? "To confirm" : /^No open/.test(c.reason) ? "Not open" : /^We could not confirm/.test(c.reason) ? "None found" : "Does not fit";

function card(c: StandardCheck): StandardCard {
  const loan = /KfW or (.*?)(?: \(|$)/.exec(c.name)?.[1];
  const name = NAMES[c.id] ?? (c.id === "promotional-loan" ? (loan ? `Loan from KfW or ${loan}` : "Promotional loan (KfW)") : c.name.replace(/ \([^)]*\)/, ""));
  const amount = c.status === "does not fit" ? null : AMOUNTS[c.id] ?? c.terms[0]?.split(/\. (?=[A-Z])/)[0]!.replace(/EUR /g, "€").replace(/\.$/, "") ?? null;
  return { id: c.id, name, status: c.status, word: word(c), reason: c.reason, amount, link: c.link };
}

/** Works without Claude, so it is there even when the grants could not be checked. */
export function overview(profile: Profile, goal: SearchGoal | undefined, checked: string): Overview {
  const state = homeState(profile);
  return {
    checked,
    standard: standardCheck(profile, goal).map(card),
    watch: watchList().filter((w) => !w.regions.length || (state !== null && w.regions.includes(state)))
      .filter((w) => ONLY_FOR[w.id]?.test(profile.services.join(" ")) ?? true)
      .map((w) => ({ id: w.id, name: WATCH_NAMES[w.id] ?? w.name, when: w.certainty === "no date published" ? "no date yet" : `aims for ${w.expected[0]!.toLowerCase()}${w.expected.slice(1)}`, link: w.source })),
  };
}
