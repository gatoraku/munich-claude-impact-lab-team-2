import { englishName } from "./english";
import { beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "calls-"));
process.env.CALLS_FILE = join(dir, "calls.json");
process.env.COMPANIES_FILE = join(dir, "companies.json");
const { answerAll, interestedIn, listCalls, myInterests, publishCall, removeCall, sayInterested, withdrawInterest } = await import("./calls");
const { joinPlatform, leavePlatform } = await import("./registry");
const { default: tenders } = await import("../data/tenders.json");

const draft = { title: "Penetrationstests für die Stadt", office: "Stadt Teststadt", stage: "market consultation", text: "Die Stadt plant Penetrationstests. ".repeat(10), deadline: "2099-01-31", noticeUrl: "https://example.org/notice", mayPublish: true };
const profile = { name: "Zeta Test GmbH", website: "", city: "Bonn", size: "small", services: ["Penetration tests"], about: "", interests: "Security tests", references: [], certificates: [], openToPartners: true, mayPublish: true };
const real = async () => (await listCalls()).filter((c) => !c.example);
const join2 = async (name: string) => { const { company, key } = await joinPlatform({ ...profile, name }); return { companyId: company.id, companyKey: key }; };
beforeEach(() => { Object.assign(globalThis, { publishedCalls: [], joinedCompanies: [] }); });

test("publishes a call, saves it, and never shows the code or who is interested", async () => {
  const { call, key } = await publishCall(draft);
  await sayInterested({ ...(await join2("Zeta Test GmbH")), callId: call.id, question: "Do private references count?" });
  expect(call).toMatchObject({ office: "Stadt Teststadt", official: false, example: false, deadline: "2099-01-31", messages: [] });
  const open = JSON.stringify(await listCalls());
  for (const hidden of [key, "Zeta", "private references", "interested"]) expect(open).not.toContain(hidden);
  expect(JSON.parse(readFileSync(process.env.CALLS_FILE!, "utf8"))).toHaveLength(1);
  expect((await listCalls()).filter((c) => c.example).length).toBeGreaterThanOrEqual(3);
});

test("a call from an official notice takes its facts from our data, once only", async () => {
  const t = tenders[0]!;
  const { call } = await publishCall({ tenderId: t.id, title: "Made up", office: "Made up", mayPublish: true });
  expect(call).toMatchObject({ title: englishName(t), office: t.buyer, official: true, tenderId: t.id, stage: "published tender" });
  await expect(publishCall({ tenderId: t.id, mayPublish: true })).rejects.toThrow("already");
  await expect(publishCall({ tenderId: "nope", mayPublish: true })).rejects.toThrow();
});

test("refuses missing consent, a past deadline, contact details and bad links", async () => {
  for (const bad of [{ mayPublish: false }, { deadline: "2020-01-01" }, { deadline: "soon" }, { office: "Amt, amt@stadt.de" }, { noticeUrl: "javascript:alert(1)" }, { noticeUrl: "http://example.org" }, { text: "short" }, { stage: "secret" }]) {
    await expect(publishCall({ ...draft, ...bad })).rejects.toThrow();
  }
  expect(await real()).toEqual([]);
});

test("keeps calls that are published at the same moment, newest first", async () => {
  await Promise.all(["Call A", "Call B", "Call C"].map((title) => publishCall({ ...draft, title })));
  expect((await real()).map((c) => c.title)).toEqual(["Call C", "Call B", "Call A"]);
});

test("only the office's code removes a call or opens the list", async () => {
  const { call, key } = await publishCall(draft);
  await expect(removeCall({ id: call.id, key: "wrong" })).rejects.toThrow();
  await expect(interestedIn({ id: call.id, key: "wrong" })).rejects.toThrow();
  await expect(interestedIn({ id: call.id })).rejects.toThrow();
  await removeCall({ id: call.id, key });
  expect(await real()).toEqual([]);
});

test("the office sees interested companies from A to Z, each once, with their question", async () => {
  const { call, key } = await publishCall(draft);
  const zeta = await join2("Zeta Test GmbH"), alpha = await join2("Alpha Test GmbH");
  await sayInterested({ ...zeta, callId: call.id });
  await sayInterested({ ...zeta, callId: call.id, question: "Is ISO 27001 needed?" });
  await sayInterested({ ...alpha, callId: call.id });
  const { companies, order } = await interestedIn({ id: call.id, key });
  expect([order, companies.map((c) => [c.name, c.question])]).toEqual(["A to Z", [["Alpha Test GmbH", ""], ["Zeta Test GmbH", "Is ISO 27001 needed?"]]]);
  expect(JSON.stringify(companies)).not.toContain(zeta.companyKey);
  expect(await myInterests(zeta)).toEqual({ callIds: [call.id] });

  await withdrawInterest({ ...zeta, callId: call.id });
  await leavePlatform({ id: alpha.companyId, key: alpha.companyKey });
  expect((await interestedIn({ id: call.id, key })).companies).toEqual([]);
});

test("nobody can be interested for another company, in an example, or with contact details", async () => {
  const { call } = await publishCall(draft);
  const me = await join2("Zeta Test GmbH");
  await expect(sayInterested({ companyId: me.companyId, companyKey: "wrong", callId: call.id })).rejects.toThrow("profile");
  await expect(sayInterested({ companyId: "example-1", companyKey: "", callId: call.id })).rejects.toThrow("profile");
  await expect(sayInterested({ ...me, callId: "example-call-1" })).rejects.toThrow("example");
  await expect(sayInterested({ ...me, callId: "nope" })).rejects.toThrow();
  await expect(sayInterested({ ...me, callId: call.id, question: "Call me: 0151 23456789" })).rejects.toThrow("email");
  await expect(myInterests({ companyId: me.companyId, companyKey: "wrong" })).rejects.toThrow();
});

test("the office answers everyone at once, at most ten times, without contact details", async () => {
  const { call, key } = await publishCall(draft);
  await expect(answerAll({ id: call.id, key: "wrong", text: "Private references count too." })).rejects.toThrow("code");
  await expect(answerAll({ id: call.id, key, text: "Mail me: amt@stadt.de please" })).rejects.toThrow("email");
  await expect(answerAll({ id: call.id, key, text: "Yes" })).rejects.toThrow("10 to 600");
  for (let n = 1; n <= 10; n++) await answerAll({ id: call.id, key, text: `Answer number ${n} for everyone.` });
  await expect(answerAll({ id: call.id, key, text: "One answer too many." })).rejects.toThrow("10 answers");
  const shown = (await real())[0]!.messages;
  expect([shown.length, shown[0]!.text]).toEqual([10, "Answer number 1 for everyone."]);
});
