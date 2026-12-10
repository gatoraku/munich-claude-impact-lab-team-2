// Where the two sides meet: an office publishes a call, companies say "interested", the office sees who, and answers everyone at once.
// No accounts yet. The office gets a key when it publishes, a company has the key of its profile. Nobody is checked, so every screen must say so.
import { englishName } from "./english";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import exampleData from "../data/example-calls.json";
import { readBuyerRequest } from "./buyer";
import { UserError } from "./claude";
import { hasContact, listCompanies, ownProfile, type Company } from "./registry";

export type CallStage = "market consultation" | "published tender";

/** One answer from the office. Everyone sees every answer, and none can be changed later. */
export interface CallMessage { text: string; at: string }

/** What everyone may see of a call. Never who is interested, and never how many: that would tell bidders how much competition to expect. */
export interface Call {
  id: string;
  title: string;
  office: string; // as typed by whoever published it; not checked
  stage: CallStage;
  excerpt: string; // the first 400 characters of the text
  deadline: string | null; // YYYY-MM-DD
  noticeUrl: string | null; // where to bid; we take no bids
  official: boolean; // title, office, deadline and link come from an official notice in our data. Who published it here is still not checked
  tenderId: string | null; // the notice in our data, so a tender card can link to its call
  example: boolean; // invented by us, to show how it works
  messages: CallMessage[]; // oldest first
  createdAt: string;
}

/** What the office sees of a company that is interested. */
export interface InterestedCompany extends Pick<Company, "id" | "name" | "city" | "size" | "website" | "services" | "openToPartners"> {
  question: string; // only the office sees it; "" when there is none
  at: string;
}

interface Interest { companyId: string; question: string; at: string }
type Stored = Omit<Call, "excerpt"> & { text: string; key: string; interested: Interest[] };


/** Read when it is needed, so that a test can choose its own file. */
const place = () => process.env.CALLS_FILE || join(process.cwd(), "data/local/calls.json");
const MAX_CALLS = 100;
const MAX_MESSAGES = 10;
const MAX_INTERESTED = 300;

// The same way as lib/registry.ts: in memory, saved to a file after every change, one change at a time.
const memory = globalThis as typeof globalThis & { publishedCalls?: Stored[]; callQueue?: Promise<unknown> };

async function read(): Promise<Stored[]> {
  return (memory.publishedCalls ??= await readFile(place(), "utf8").then((text) => JSON.parse(text) as Stored[]).catch(() => []));
}

function change<T>(edit: (all: Stored[]) => { next: Stored[]; result: T }): Promise<T> {
  const run = (memory.callQueue ?? Promise.resolve()).catch(() => {}).then(async () => {
    const { next, result } = edit(await read());
    memory.publishedCalls = next;
    const file = place();
    try {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(`${file}.new`, JSON.stringify(next, null, 1));
      await rename(`${file}.new`, file);
    } catch (error) {
      console.error("Calls are only kept in memory:", (error as Error).message);
    }
    return result;
  });
  memory.callQueue = run;
  return run;
}

const show = ({ key: _, interested: __, text, ...call }: Stored): Call => ({ ...call, excerpt: text.slice(0, 400) });
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

/** Newest first, our invented examples last. */
export async function listCalls(): Promise<Call[]> {
  return [...(await read()).map(show).reverse(), ...(exampleData as Call[])];
}

// ---------- The office ----------

const line = (max: number) => z.string().trim().max(max);
const Draft = z.object({
  title: line(300).min(3), office: line(120).min(2), text: line(40_000).min(200),
  stage: z.enum(["market consultation", "published tender"]),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(), noticeUrl: line(300).nullish(),
});
const NewCall = z.union([z.object({ tenderId: z.string().max(100) }), Draft]).and(z.object({ mayPublish: z.literal(true) }));

function link(text: string | null | undefined): string | null {
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol === "https:" && url.hostname.includes(".") && !url.username) return url.href;
  } catch { /* the message below */ }
  throw new UserError("Please check the link to the official notice. It must start with https://");
}

/** Publishes a call. With `tenderId`, the facts come from the official notice in our data, not from the caller. */
export async function publishCall(body: unknown): Promise<{ call: Call; key: string }> {
  const input = NewCall.safeParse(body);
  if (!input.success) {
    const consent = (body as { mayPublish?: unknown } | null)?.mayPublish !== true;
    throw new UserError(consent ? "Please confirm that we may publish this." : "Please choose a tender, or give a title, your office, the stage and at least 200 characters of text.");
  }
  let facts: Pick<Stored, "title" | "office" | "stage" | "text" | "deadline" | "noticeUrl" | "official" | "tenderId">;
  if ("tenderId" in input.data) {
    const t = readBuyerRequest({ tenderId: input.data.tenderId });
    facts = { title: englishName(t), office: t.buyer, stage: "published tender", text: [...t.descriptions, ...t.selectionCriteria].join("\n").slice(0, 40_000), deadline: t.deadline || null, noticeUrl: t.url || null, official: true, tenderId: t.id };
  } else {
    const { title, office, text, stage, deadline = null, noticeUrl } = input.data;
    if (hasContact(`${title} ${office}`)) throw new UserError("Please leave out email addresses and phone numbers. Link to the official notice instead.");
    if (deadline && (Number.isNaN(Date.parse(deadline)) || deadline < today())) throw new UserError("The deadline is in the past. Please check the date.");
    facts = { title, office, stage, text, deadline, noticeUrl: link(noticeUrl), official: false, tenderId: null };
  }
  const call: Stored = { ...facts, id: randomUUID(), example: false, messages: [], createdAt: new Date().toISOString(), key: randomUUID(), interested: [] };
  return change((all) => {
    if (all.length >= MAX_CALLS) throw new UserError("The platform is full for today.");
    if (call.tenderId && all.some((c) => c.tenderId === call.tenderId)) throw new UserError("This tender is already on the platform.");
    return { next: [...all, call], result: { call: show(call), key: call.key } };
  });
}

const Owner = z.object({ id: z.string(), key: z.string() });
const NOT_YOURS = "We could not find this call, or the code is wrong.";

/** Changes one call, if the key is the office's. */
function asOffice<T>(body: unknown, schema: z.ZodType<{ id: string; key: string }>, edit: (call: Stored) => { call: Stored | null; result: T }): Promise<T> {
  const input = schema.safeParse(body);
  return change((all) => {
    const mine = input.success ? all.find((c) => c.id === input.data.id && c.key === input.data.key) : undefined;
    if (!mine) throw new UserError(NOT_YOURS);
    const { call, result } = edit(mine);
    return { next: all.flatMap((c) => (c !== mine ? [c] : call ? [call] : [])), result };
  });
}

export function removeCall(body: unknown): Promise<{ removed: true }> {
  return asOffice(body, Owner, () => ({ call: null, result: { removed: true as const } }));
}

/** Who is interested, from A to Z. Only for the office. Profiles that were removed since are left out. */
export async function interestedIn(body: unknown): Promise<{ companies: InterestedCompany[]; order: "A to Z" }> {
  const input = Owner.safeParse(body);
  const call = input.success ? (await read()).find((c) => c.id === input.data.id && c.key === input.data.key) : undefined;
  if (!call) throw new UserError(NOT_YOURS);
  const profiles = new Map((await listCompanies()).map((c) => [c.id, c]));
  const companies = call.interested.flatMap(({ companyId, question, at }): InterestedCompany[] => {
    const c = profiles.get(companyId);
    return c ? [{ id: c.id, name: c.name, city: c.city, size: c.size, website: c.website, services: c.services, openToPartners: c.openToPartners, question, at }] : [];
  });
  return { companies: companies.sort((a, b) => a.name.localeCompare(b.name, "de")), order: "A to Z" };
}

/** One answer for everyone. It is public and stays, so that all companies have the same information. */
export async function answerAll(body: unknown): Promise<{ messages: CallMessage[] }> {
  const input = Owner.extend({ text: line(600).min(10) }).safeParse(body);
  if (input.success && hasContact(input.data.text)) throw new UserError("Please leave out email addresses and phone numbers. Everyone can read this answer.");
  if (!input.success && Owner.safeParse(body).success) throw new UserError("Please write an answer of 10 to 600 characters.");
  return asOffice(body, Owner, (call) => {
    if (call.messages.length >= MAX_MESSAGES) throw new UserError(`A call can have ${MAX_MESSAGES} answers. Please use the official notice for more.`);
    const messages = [...call.messages, { text: input.data!.text, at: new Date().toISOString() }];
    return { call: { ...call, messages }, result: { messages } };
  });
}

// ---------- The company ----------

const Mine = z.object({ companyId: z.string(), companyKey: z.string() });
const Signal = Mine.extend({ callId: z.string(), question: line(200).optional() });

/** Only the browser that published a profile has its key, so nobody can say "interested" for another company. */
async function company(body: unknown, schema: typeof Mine | typeof Signal = Mine) {
  const input = schema.safeParse(body);
  const profile = input.success ? await ownProfile(input.data.companyId, input.data.companyKey) : null;
  if (!input.success || !profile) throw new UserError("Please publish your company profile first, in this browser.");
  return { profile, ...(input.data as z.infer<typeof Signal>) };
}

function inCall<T>(callId: string, edit: (call: Stored) => { call: Stored; result: T }): Promise<T> {
  return change((all) => {
    const found = all.find((c) => c.id === callId);
    if (!found) throw new UserError((exampleData as Call[]).some((c) => c.id === callId) ? "This call is an invented example. Please choose a real one." : "We could not find this call.");
    const { call, result } = edit(found);
    return { next: all.map((c) => (c === found ? call : c)), result };
  });
}

/** Sending it again only updates the question. */
export async function sayInterested(body: unknown): Promise<{ interested: true }> {
  const { profile, callId, question = "" } = await company(body, Signal);
  if (hasContact(question)) throw new UserError("Please leave out email addresses and phone numbers. The office answers here, for everyone.");
  return inCall(callId, (call) => {
    const others = call.interested.filter((i) => i.companyId !== profile.id);
    if (others.length >= MAX_INTERESTED) throw new UserError("This call is full for today.");
    return { call: { ...call, interested: [...others, { companyId: profile.id, question, at: new Date().toISOString() }] }, result: { interested: true as const } };
  });
}

export async function withdrawInterest(body: unknown): Promise<{ interested: false }> {
  const { profile, callId } = await company(body, Signal);
  return inCall(callId, (call) => ({ call: { ...call, interested: call.interested.filter((i) => i.companyId !== profile.id) }, result: { interested: false as const } }));
}

/** The calls this company is interested in, so that the page can show it after a reload. */
export async function myInterests(body: unknown): Promise<{ callIds: string[] }> {
  const { profile } = await company(body);
  return { callIds: (await read()).filter((c) => c.interested.some((i) => i.companyId === profile.id)).map((c) => c.id) };
}
