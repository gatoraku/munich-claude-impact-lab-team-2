// The buyer check as a Markdown file for the office's own records. Plain code, no Claude call.
// The page uses it in the browser, so it must not import anything from buyer.ts except types.
import type { BuyerCheck, Hurdle } from "./buyer";

export const EFFECT = { high: "May keep out most small companies", medium: "May keep out some", low: "Small effect" } as const;
export const SIZE = { micro: "Very small", small: "Small", medium: "Medium", large: "Large", unknown: "Size not stated" } as const;

/** Read on gesetze-im-internet.de on 10 December 2026. Always show both with the list of companies. */
export const COMPANIES_NOTE =
  "These companies won public contracts with similar titles. Names, sizes and links come from public award notices, and a notice can be wrong. Nobody was asked, so we don't know if they want this work or can do it. " +
  "This is not a recommendation to prefer anyone. Others may bid too, and all companies must be treated equally (§ 97 (2) GWB).";
export const EXPLORE_NOTE =
  "An office may explore the market before it starts a tender (§ 28 VgV, for utility companies § 26 SektVO). The tender itself must not be used only to explore the market or to find prices.";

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
    `**Fairer version:** ${text(h.suggestion)}`,
    `**German draft, please check it:**\n\n> ${text(h.wordingDe)}`,
    h.law && `**Law on this topic:** ${link(h.law.name, h.law.url)}. ${h.law.says}`,
  ].filter(Boolean).join("\n\n");
}

/** `chosen` are the rules the office wants in its report. */
export function buyerReport(check: BuyerCheck, chosen: Hurdle[], date: string): { filename: string; markdown: string } {
  const { tender, market, companies } = check;
  const winners = market.winners.small + market.winners.medium + market.winners.large;
  const leftOut = check.hurdles.length - chosen.length;
  const numbers = [
    market.ownHistory && `${percent(market.ownHistory.singleBidShare)} of this office's ${market.ownHistory.lots} past contract lots in our data got only one bid.`,
    market.typicalBids !== null && `${market.typicalBids} bids is typical for similar past contracts.`,
    winners >= 10 && `${market.winners.small} of ${winners} winners of similar contracts with a known size were small companies.`,
  ].filter(Boolean);
  const parts = [
    `# Tender check: ${text(tender.title)}`,
    [tender.buyer && text(tender.buyer), tender.url && link("Official page", tender.url), `Report from ${date}`].filter(Boolean).join(" · "),
    `## Summary\n\n${text(check.summary)}`,
    numbers.length > 0 && `## Numbers from past contracts\n\n${numbers.map((n) => `- ${n}`).join("\n")}`,
    `## Rules that may keep small companies away`,
    ...chosen.map(hurdle),
    check.hurdles.length === 0 && "We found no rule that clearly keeps small companies away.",
    leftOut > 0 && `The office left ${leftOut} of ${check.hurdles.length} points out of this report.`,
    check.alreadyGood.length > 0 && `## Already good for small companies\n\n${check.alreadyGood.map((g) => `- ${text(g.point)} In the tender: "${text(g.quote)}"`).join("\n")}`,
    companies.length > 0 && [
      "## Who could bid?", COMPANIES_NOTE, EXPLORE_NOTE,
      `| Company | Size | City | Similar contract it won |\n|---|---|---|---|\n${companies.map((c) =>
        `| ${text(c.name)} | ${SIZE[c.size]} | ${c.city ? text(c.city) : "Not stated"} | ${link(text(c.contract.title), c.contract.url)}, ${c.contract.publishedAt} |`).join("\n")}`,
    ].join("\n\n"),
    `## Please note\n\n${check.note}`,
  ];
  const slug = tender.title.toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-|-$/g, "");
  return { filename: `tender-check-${slug || "draft"}.md`, markdown: `${parts.filter(Boolean).join("\n\n")}\n` };
}
