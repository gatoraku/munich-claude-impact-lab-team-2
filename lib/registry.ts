// The company side of the platform: profiles that companies publish so that public offices can find them.
// No database yet: profiles are kept in a file on the machine that runs the app. Where that is not possible, only until the next restart.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import exampleData from "../data/example-companies.json";
import { UserError } from "./claude";
import { isSameCompany } from "./competition";

const line = (max: number) => z.string().trim().max(max);
const list = (items: number) => z.array(line(160)).max(items).transform((all) => [...new Set(all.filter(Boolean))]);

const Entry = z.object({
  name: line(120).min(2), website: line(200), city: line(80), size: z.enum(["micro", "small", "medium", "large"]),
  services: list(10).pipe(z.array(z.string()).min(1)), about: line(400), interests: line(300).min(3),
  references: list(6), certificates: list(8), openToPartners: z.boolean(),
});

export interface Company extends z.infer<typeof Entry> {
  id: string;
  example: boolean; // invented by us, to show how it works
  createdAt: string;
}
type Stored = Company & { key: string }; // the key lets the browser that published a profile remove it


/** Read when it is needed, so that a test can choose its own file. */
const place = () => process.env.COMPANIES_FILE || join(process.cwd(), "data/local/companies.json");
const MAX_COMPANIES = 300;

// Kept on globalThis, because Next.js may load this file once per route.
const memory = globalThis as typeof globalThis & { joinedCompanies?: Stored[]; companyQueue?: Promise<unknown> };

async function read(): Promise<Stored[]> {
  return (memory.joinedCompanies ??= await readFile(place(), "utf8").then((text) => JSON.parse(text) as Stored[]).catch(() => []));
}

/** One change at a time, so two companies that join together are both kept. */
function change<T>(edit: (all: Stored[]) => { next: Stored[]; result: T }): Promise<T> {
  const run = (memory.companyQueue ?? Promise.resolve()).catch(() => {}).then(async () => {
    const { next, result } = edit(await read());
    memory.joinedCompanies = next;
    const file = place();
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(`${file}.new`, JSON.stringify(next, null, 1));
      await rename(`${file}.new`, file);
    } catch (error) {
      console.error("Profiles are only kept in memory:", (error as Error).message);
    }
    return result;
  });
  memory.companyQueue = run;
  return run;
}

const show = ({ key: _, ...company }: Stored): Company => company;

/** Newest first, our invented examples last. */
export async function listCompanies(): Promise<Company[]> {
  return [...(await read()).map(show).reverse(), ...(exampleData as Company[])];
}

const CONTACT = /[\w.+-]+@[\w-]+\.\w{2,}|[\w.+-]+\s*[([{]\s*at\s*[)\]}]\s*[\w-]+|(?:\+|\b00|\b0)\d[\d\s()/-]{6,}\d/i;
const MONTH = /\b\d{1,2}\/(?:19|20)\d{2}\b/g; // "01/2023 - 12/2024" in a reference is a time span, not a phone number

/** Is there an email address or a phone number in this text? Everything here is public. */
export const hasContact = (text: string) => CONTACT.test(text.replace(MONTH, " "));

function webAddress(text: string): string {
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (/^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username) return url.origin;
  } catch { /* the message below */ }
  throw new UserError("Please check the website address.");
}

export async function joinPlatform(body: unknown): Promise<{ company: Company; key: string }> {
  const input = Entry.extend({ mayPublish: z.literal(true) }).safeParse(body);
  if (!input.success) {
    const field = String(input.error.issues[0]?.path[0] ?? "");
    const hint: Record<string, string> = { name: "Please add the company name.", services: "Please add at least one service.", interests: "Please say what interests you.", mayPublish: "Please confirm that we may publish this." };
    throw new UserError(hint[field] ?? "Please check your details. Some are missing or too long.");
  }
  const { mayPublish: _, ...entry } = input.data;
  if (hasContact(JSON.stringify({ ...entry, website: "" }))) throw new UserError("Please leave out email addresses and phone numbers. This profile is public.");
  const company: Stored = { ...entry, website: webAddress(entry.website), id: randomUUID(), example: false, createdAt: new Date().toISOString(), key: randomUUID() };
  return change((all) => {
    if (all.length >= MAX_COMPANIES) throw new UserError("The platform is full for today.");
    // We cannot check who is typing, so a name can be used once only. Nobody can add a second profile under a name that is already there.
    if ([...all, ...(exampleData as Company[])].some((c) => isSameCompany(c.name, company.name))) throw new UserError("A company with this name has already joined.");
    return { next: [...all, company], result: { company: show(company), key: company.key } };
  });
}

/** The profile, if this key belongs to it. This is the only proof that a request comes from the company. */
export async function ownProfile(id: unknown, key: unknown): Promise<Company | null> {
  const found = (await read()).find((c) => c.id === id && c.key === key);
  return found ? show(found) : null;
}

export async function leavePlatform(body: unknown): Promise<{ removed: true }> {
  const input = z.object({ id: z.string(), key: z.string() }).safeParse(body);
  return change((all) => {
    const next = all.filter((c) => !(input.success && c.id === input.data.id && c.key === input.data.key));
    if (next.length === all.length) throw new UserError("We could not find this profile.");
    return { next, result: { removed: true as const } };
  });
}
