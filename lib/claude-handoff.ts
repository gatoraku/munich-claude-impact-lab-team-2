// Builds the first message for a Claude chat after the matrix: who the company is, the best fits, and what to ask. Pure, no network.
import type { MatrixRow } from "./matrix";
import type { Profile } from "./types";

export const MCP_ADDRESS = "https://grantmax.vercel.app/api/mcp";
const MAX_CHARS = 1800; // the whole prompt goes into a web address, so keep it short

const one = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s).replace(/\s+/g, " ").trim();

export function handoffPrompt(profile: Pick<Profile, "companyName" | "website" | "city" | "country" | "services">, rows: MatrixRow[], today: string): string {
  const best = rows.filter((r) => r.fit === "likely" || r.fit === "possible").slice(0, 5);
  const lines = [
    `I used GrantMax on ${today} to check which grants and tenders may fit my company. Use the GrantMax connector (${MCP_ADDRESS}) to read the details.`,
    "",
    `Company: ${one(profile.companyName, 80)}${profile.website ? " (" + one(profile.website, 80) + ")" : ""}`,
    profile.city ? `Place: ${one(profile.city, 60)}${profile.country ? ", " + one(profile.country, 40) : ""}` : "",
    profile.services.length ? `Services: ${profile.services.slice(0, 6).map((x) => one(x, 60)).join("; ")}` : "",
    "",
    best.length ? "Possible fits from the first reading (not checked by a person):" : "No programme looked like a fit in the first reading.",
    ...best.map((r, i) => `${i + 1}. ${one(r.title, 110)} (${r.kind}, ${one(r.org, 50)}) ${r.url}`),
    "",
    "Please: 1) read the official notices through the connector and tell me what is still open or missing for my company; 2) rank the fits and say why; 3) for the best one, help me prepare an application draft and a checklist. You cannot file or send anything for me. I will submit it myself on the official page. Never say I am entitled to anything.",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "");
  let text = lines.join("\n");
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS - 1) + "…";
  return text;
}

export const claudeChatUrl = (prompt: string) => "https://claude.ai/new?q=" + encodeURIComponent(prompt);
