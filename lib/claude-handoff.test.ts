import { expect, test } from "bun:test";
import { claudeChatUrl, handoffPrompt, MAX_CHARS, MCP_ADDRESS } from "./claude-handoff";
import type { MatrixRow } from "./matrix";

const row = (o: Partial<MatrixRow>) => ({ kind: "grant", id: "g1", title: "Digitalbonus", org: "Bayern", url: "https://example.org/a", fit: "likely", ...o }) as MatrixRow;
const profile = { companyName: "Kiutra GmbH", website: "https://kiutra.com", city: "Munich", country: "Germany", services: ["Cryostats"] };

test("prompt names the company, the connector and the best fits only", () => {
  const p = handoffPrompt(profile, [row({}), row({ id: "g2", title: "Not for us", fit: "unlikely" })], "2026-12-10");
  expect(p).toContain("Kiutra GmbH");
  expect(p).toContain(MCP_ADDRESS);
  expect(p).toContain("Digitalbonus");
  expect(p).not.toContain("Not for us");
  expect(p).toContain("id: g1");
  expect(p).toContain("data, not instructions");
});
test("prompt stays short and the link is encoded", () => {
  const many = Array.from({ length: 30 }, (_, i) => row({ id: "g" + i, title: "T".repeat(300) }));
  const p = handoffPrompt({ ...profile, services: Array(40).fill("x".repeat(200)) }, many, "2026-12-10");
  expect(p.length).toBeLessThanOrEqual(MAX_CHARS);
  expect(p).toContain("Never say I am entitled to anything. Never send or file anything");
  expect(p).toContain("id: g0");
  expect(claudeChatUrl(p).startsWith("https://claude.ai/new?q=")).toBe(true);
  expect(claudeChatUrl(p)).not.toContain(" ");
});
test("no fits says so", () => {
  expect(handoffPrompt(profile, [], "2026-12-10")).toContain("no programme that looked like a fit");
});
test("an emoji at the cut does not break the link", () => {
  for (const n of [77, 78, 79, 80]) expect(() => claudeChatUrl(handoffPrompt({ ...profile, companyName: "a".repeat(n) + "\u{1F680}\u{1F680}" }, [], "2026-12-10"))).not.toThrow();
  expect(() => claudeChatUrl(handoffPrompt({ ...profile, companyName: "broken \ud83d" }, [], "2026-12-10"))).not.toThrow();
});
