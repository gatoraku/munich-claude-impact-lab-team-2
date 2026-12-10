import { beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const file = join(mkdtempSync(join(tmpdir(), "companies-")), "companies.json");
process.env.COMPANIES_FILE = file;
const { joinPlatform, leavePlatform, listCompanies } = await import("./registry");

const entry = { name: "Test GmbH", website: "test.de/kontakt", city: "Bonn", size: "small", services: ["Websites", "Websites", ""], about: "", interests: "Websites for schools", references: [], certificates: [], openToPartners: true, mayPublish: true };
const joined = async () => (await listCompanies()).filter((c) => !c.example);
beforeEach(() => { (globalThis as { joinedCompanies?: unknown[] }).joinedCompanies = []; });

test("publishes a profile, saves it, and never shows the key", async () => {
  const { company, key } = await joinPlatform(entry);
  expect(company).toMatchObject({ website: "https://test.de", services: ["Websites"], example: false });
  expect(JSON.stringify(await listCompanies())).not.toContain(key);
  expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(1);
});

test("keeps everyone who joins at the same moment, newest first", async () => {
  await Promise.all(["A GmbH", "B GmbH", "C GmbH"].map((name) => joinPlatform({ ...entry, name })));
  expect((await joined()).map((c) => c.name)).toEqual(["C GmbH", "B GmbH", "A GmbH"]);
});

test("refuses contact details, bad links and missing consent", async () => {
  for (const bad of [{ about: "Mail an info@test.de" }, { interests: "Call +49 228 123456" }, { website: "javascript:alert(1)" }, { mayPublish: false }, { services: [] }, { name: "" }]) {
    await expect(joinPlatform({ ...entry, ...bad })).rejects.toThrow();
  }
  await joinPlatform({ ...entry, references: ["Park care, 2023 to 2025", "ISO 27001 audit 2024-2025"] });
  expect(await joined()).toHaveLength(1);
});

test("only the owner's key removes a profile", async () => {
  const { company, key } = await joinPlatform(entry);
  await expect(leavePlatform({ id: company.id, key: "wrong" })).rejects.toThrow();
  await leavePlatform({ id: company.id, key });
  expect(await joined()).toEqual([]);
});
