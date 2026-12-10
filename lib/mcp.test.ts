import { expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { GET, POST } from "../app/api/mcp/route";
import { savedTenders } from "./first-look";

// A real MCP client talks to the real route, only without a network.
const connect = async () => {
  const client = new Client({ name: "test", version: "1" });
  const fetch = async (url: string | URL, init?: RequestInit) => {
    const req = new Request(url, init);
    return req.method === "POST" ? POST(req) : GET();
  };
  await client.connect(new StreamableHTTPClientTransport(new URL("http://localhost:3000/api/mcp"), { fetch }));
  return client;
};
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const res = await (await connect()).callTool({ name, arguments: args });
  return { error: !!res.isError, text: (res.content as { text: string }[])[0]!.text };
};

test("an AI app sees our tools, and all of them only read", async () => {
  const { tools } = await (await connect()).listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(["ask_office", "check_application", "find_companies", "find_grants", "find_tenders", "get_grant", "get_tender", "list_open_calls"]);
  for (const t of tools) expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
});

test("finds UK tenders, then opens one with its official link", async () => {
  const found = JSON.parse((await call("find_tenders", { what: "office cleaning", country: "UK" })).text);
  expect(found.credit).toContain("Open Government Licence");
  if (!found.tenders.length) return; // the saved tenders have all closed
  const one = JSON.parse((await call("get_tender", { id: found.tenders[0].id })).text);
  expect(one.officialNotice).toStartWith("https://");
  expect(JSON.stringify(one)).not.toContain("€");
});

test("opens a German tender with past winners, and says that they were not asked", async () => {
  const { text } = await call("get_tender", { id: savedTenders[0]!.id });
  expect(JSON.parse(text).similarContracts.note).toContain("not asked");
});

test("writes a question to the office, and only with words that are in the notice", async () => {
  if (!savedTenders.some((t) => t.id === "826634-2026")) return; // the saved tender has closed
  const rule = { rule: "One reference in English", quote: "innerhalb der Europäischen Union als auch in englischer Sprache erbracht wurde" };
  const asked = JSON.parse((await call("ask_office", { id: "826634-2026", rules: [rule], company: "Muster GmbH" })).text);
  expect(asked.question).toContain("Nachweise über die Englischkenntnisse"); // the fairer wording of our saved office check
  expect(asked.question).toContain("Muster GmbH");
  expect(await call("ask_office", { id: "826634-2026", rules: [{ ...rule, quote: "mindestens 900 Mitarbeitende" }] })).toEqual({ error: true, text: expect.stringContaining("not in the notice") });
});

test("invented companies are marked, and no key is shown", async () => {
  const { text } = await call("find_companies");
  expect(text).toContain("inventedExample");
  expect(text).not.toContain('"key"');
});

test("an unknown id gives a helpful error", async () => {
  expect(await call("get_tender", { id: "nope" })).toEqual({ error: true, text: expect.stringContaining("find_tenders") });
  expect((await GET()).status).toBe(405);
});

test("checks an application against the confirmed facts and shows the official requirements", async () => {
  const tender = savedTenders.find((t) => t.selectionCriteria.length)!;
  const { text } = await call("check_application", { id: tender.id, facts: "25 staff", fields: [{ label: "Team", text: "We are 40 people. Client: [name]" }] });
  const got = JSON.parse(text);
  expect(got.fields[0].problems).toEqual(["Still open: [name]", "Number not confirmed by the company: 40"]);
  expect(got.officialRequirements.length).toBeGreaterThan(0);
  expect(got.officialNotice).toStartWith("https://");
});
