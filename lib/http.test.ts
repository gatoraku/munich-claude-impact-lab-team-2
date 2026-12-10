import { expect, test } from "bun:test";
import { respond } from "./http";

const post = (body: BodyInit, headers: Record<string, string> = {}) => new Request("http://localhost/api/test", { method: "POST", body, headers });
const echo = async (body: unknown) => body;

test("refuses a huge upload before reading all of it", async () => {
  let sent = 0;
  const endless = new ReadableStream({ pull(c) { sent++; c.enqueue(new Uint8Array(64_000).fill(97)); } });
  expect((await respond(post(endless), echo)).status).toBe(413);
  expect(sent).toBeLessThan(20);
});

test("counts visitors by the address the host reports, not by one they can make up", async () => {
  const ask = (n: number) => respond(post("{}", { "x-vercel-forwarded-for": "1.2.3.4", "cf-connecting-ip": `8.8.8.${n}`, "x-forwarded-for": `9.9.9.${n}` }), echo, { max: 2 });
  expect([(await ask(1)).status, (await ask(2)).status, (await ask(3)).status]).toEqual([200, 200, 429]);
});

test("answers the same request from memory, unless it must be fresh", async () => {
  let runs = 0;
  const count = async () => ++runs;
  const ask = (fresh: boolean) => respond(post('{"a":1}'), count, { fresh }).then((r) => r.json());
  expect([await ask(false), await ask(false), await ask(true)]).toEqual([1, 1, 2]);
});
