// The buyer check as a Markdown file for the office's own records. Plain code, no Claude call.
// The page uses it in the browser, so it must not import anything from buyer.ts except types.
import type { BuyerCheck, Hurdle } from "./buyer";
import type { BestFits, JoinedFit } from "./buyer-fits";

export const EFFECT = { high: "Strong effect", medium: "Some effect", low: "Small effect" } as const;
export const SIZE = { micro: "Very small", small: "Small", medium: "Medium", large: "Large", unknown: "Size not stated" } as const;
export const LEVEL = { "good possible fit": "Good possible fit", "some points open": "Some points open" } as const;

/** Always show this with the companies. */
export const EQUAL_NOTE = "This only helps to make the tender known. Treat all companies equally.";
/** Read on gesetze-im-internet.de on 10 December 2026: § 97 (2) GWB, § 28 VgV, § 26 SektVO. */
export const LIST_NOTES = [
  "Joined companies wrote their own profiles. We did not check them.",
  "The other names, sizes and links come from public award notices. Notices can be wrong.",
  "Nobody asked these past winners. Other companies may fit too.",
  "Small and medium past winners come first.",
  "The law asks for equal treatment (§ 97 (2) GWB).",
  "You may explore the market before a tender (§ 28 VgV, utility companies § 26 SektVO).",
  "A tender only to explore the market or prices is not allowed.",
];

/** Outside text as one line in which Markdown and HTML do nothing. */
const text = (value: string) => value.replace(/\s+/g, " ").trim().replace(/[\\`*_[\]~|<>]/g, "\\$&").replace(/^([#+=-]|\d+[.)])/, "\\$1");
const link = (label: string, url: string) => (/^https:\/\/[^\s()<>]+$/.test(url) ? `[${label}](${url})` : label);
const percent = (share: number) => `${Math.round(share * 100)}%`;

function hurdle(h: Hurdle, i: number): string {
  return [
    `### ${i + 1}. ${text(h.requirement)}`,
    `**${EFFECT[h.effect]}.** ${text(h.why)}`,
    `In the tender: "${text(h.quote)}"`,
    h.turnoverTimesValue !== null && `The turnover asked for is ${h.turnoverTimesValue} times the estimated contract value.`,
    `**Suggested change:** ${text(h.suggestion)}`,
    `**German text, please check it:**\n\n> ${text(h.wordingDe)}`,
    h.law && `**Law on this topic:** ${link(h.law.name, h.law.url)}. ${h.law.says}`,
  ].filter(Boolean).join("\n\n");
}

function joinedCompany(c: JoinedFit): string {
  return [
    `### ${c.website ? link(text(c.name), c.website) : text(c.name)}${c.example ? " (example, not a real company)" : ""}`,
    [LEVEL[c.level], SIZE[c.size], text(c.city), c.openToPartners && "Open to partners"].filter(Boolean).join(" · "),
    text(c.why),
    [...c.fits.map((p) => `- Fits: ${text(p.requirement)}. Tender: "${text(p.quote)}". Company: "${text(p.wrote)}"`), ...c.open.map((p) => `- Please ask: ${text(p.requirement)}. Tender: "${text(p.quote)}"`)].join("\n"),
  ].join("\n\n");
}

/** `chosen` are the rules the office wants in its report. */
export function buyerReport(check: BuyerCheck, chosen: Hurdle[], fits: BestFits | null, date: string): { filename: string; markdown: string } {
  const { tender, market } = check;
  const winners = market.winners.small + market.winners.medium + market.winners.large;
  const leftOut = check.hurdles.length - chosen.length;
  const numbers = [
    market.ownHistory && `${percent(market.ownHistory.singleBidShare)} of this office's ${market.ownHistory.lots} past lots in our data got one bid.`,
    market.typicalBids !== null && `${market.typicalBids} bids are typical for similar contracts.`,
    winners >= 10 && `${market.winners.small} of ${winners} past winners with a known size were small companies.`,
  ].filter(Boolean);
  const parts = [
    `# Tender check: ${text(tender.title)}`,
    [tender.buyer && text(tender.buyer), tender.url && link("Official page", tender.url), `Report from ${date}`].filter(Boolean).join(" · "),
    `## Summary\n\n${text(check.summary)}`,
    numbers.length > 0 && `## Numbers from past contracts\n\n${numbers.map((n) => `- ${n}`).join("\n")}`,
    `## Rules to check`,
    ...chosen.map(hurdle),
    check.hurdles.length === 0 && "We found no rule that clearly limits small companies.",
    leftOut > 0 && `The office left ${leftOut} of ${check.hurdles.length} points out of this report.`,
    check.alreadyGood.length > 0 && `## Already open\n\n${check.alreadyGood.map((g) => `- ${text(g.point)} In the tender: "${text(g.quote)}"`).join("\n")}`,
    fits && (fits.joined.length > 0 || fits.notAsked.length > 0) && `## Companies that fit\n\n${EQUAL_NOTE}\n\n${LIST_NOTES.map((n) => `- ${n}`).join("\n")}`,
    ...(fits?.joined ?? []).map(joinedCompany),
    fits && fits.notAsked.length > 0 && `### Not asked yet: past winners of similar contracts\n\n| Company | Size | City | Contract |\n|---|---|---|---|\n${fits.notAsked.map((c) =>
      `| ${text(c.name)} | ${SIZE[c.size]} | ${c.city ? text(c.city) : "Not stated"} | ${link(text(c.contract.title), c.contract.url)}, ${c.contract.publishedAt} |`).join("\n")}`,
    `## Please note\n\n${check.note}`,
  ];
  const slug = tender.title.toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-|-$/g, "");
  return { filename: `tender-check-${slug || "draft"}.md`, markdown: `${parts.filter(Boolean).join("\n\n")}\n` };
}
