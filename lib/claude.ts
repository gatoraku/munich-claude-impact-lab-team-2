import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5"; // Haiku or Sonnet only: never Opus. Set CLAUDE_MODEL=claude-haiku-5-5 for a cheaper, slower run

/** For picking from a list: reads much, writes a few ids, at a twentieth of the price per token. The checks themselves stay on MODEL. */
export const LIGHT_MODEL = process.env.CLAUDE_LIGHT_MODEL || "claude-haiku-5-5";

/** An error whose message is safe to show to the user. */
export class UserError extends Error {}

/** One structured answer from Claude. Tests pass their own `AskJson` instead. */
export type AskJson = <S extends z.ZodType>(args: {
  schema: S;
  system: string;
  user: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  /** Limit for this call including its retries. A step the user waits for passes a short one. */
  timeoutMs?: number;
  /** Use LIGHT_MODEL. If it fails, MODEL answers instead. */
  light?: boolean;
}) => Promise<z.infer<S>>;

let client: Anthropic | undefined;
export function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new UserError("The Claude API key is not set up on this server yet.");
  return (client ??= new Anthropic({ maxRetries: 2 }));
}

/** Stops a script or a forgotten tab from spending the whole credit. Counted per server process, so also set a spend limit in the Claude Console. */
const CALLS_PER_DAY = process.env.CLAUDE_CALLS_PER_DAY ? Number(process.env.CLAUDE_CALLS_PER_DAY) || 0 : 1500; // one full check is about 15 calls
let day = "";
let callsToday = 0;
function countCall() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) [day, callsToday] = [today, 0];
  if (++callsToday > CALLS_PER_DAY) throw new UserError("We have reached today's limit for new checks. Please look at the saved examples.");
}

const status = (error: unknown) => (error instanceof Anthropic.APIError ? error.status : undefined);

// The longest any call may take, including its retries. Steps the user waits for pass a shorter `timeoutMs`.
const CALL_MS = 50_000;

const askClaude: AskJson = async ({ schema, system, user, effort = "low", maxTokens = 16000, timeoutMs = CALL_MS, light = false }) => {
  const format = zodOutputFormat(schema);
  const signal = AbortSignal.timeout(timeoutMs);
  // Not messages.parse(): it throws on a cut-off answer before we can see why it stopped.
  const anthropic = getClient();
  countCall();
  const send = (speed: "fast" | "standard", model = MODEL) => anthropic.messages.create({
    model,
    speed,
    max_tokens: maxTokens,
    // Storing a prompt costs extra, so only rules that every company shares are stored, not a list picked for one company.
    system: [{ type: "text", text: system, ...(!light && { cache_control: { type: "ephemeral" as const } }) }],
    messages: [{ role: "user", content: user }],
    output_config: { effort, format },
  }, { signal, maxRetries: speed === "fast" ? 0 : 2 });
  // Fast mode is the same model with quicker output, at double the price. It has its own rate limit, so fall back to normal speed.
  // Only Opus has it.
  const first = light
    ? send("standard", LIGHT_MODEL).catch((error) => { if (signal.aborted) throw error; console.error(error); return send("standard"); })
    : send(MODEL.includes("opus") ? "fast" : "standard");
  const res = await first.catch((error) => {
    if (signal.aborted || !MODEL.includes("opus") || status(error) === 401 || /credit balance|usage limits/i.test(String(error))) throw error;
    return send("standard");
  }).catch((error) => {
    if (signal.aborted) throw new UserError("Claude took too long to answer. Please try again.");
    if (status(error) === 429 || status(error) === 529) throw new UserError("Claude is very busy right now. Please try again in a minute.");
    if (status(error) === 401 || /credit balance|usage limits/i.test(String(error))) {
      console.error(error);
      throw new UserError("New checks are not available right now. Please look at the saved examples.");
    }
    throw error;
  });
  const text = res.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  if (res.stop_reason === "end_turn" && text) {
    try {
      return format.parse(text) as never;
    } catch {
      // falls through to the message below
    }
  }
  console.error(`Claude gave no usable answer: stop_reason ${res.stop_reason}, ${res.usage.output_tokens} output tokens`);
  throw new UserError("Claude could not answer this one. Please try again.");
};

/** Claude by default. LLM_PROVIDER=openrouter sends the same questions to OpenRouter models instead. */
export const askJson: AskJson = async (args) =>
  process.env.LLM_PROVIDER === "openrouter" ? (await import("./openrouter")).askOpenRouter(args) : askClaude(args);
