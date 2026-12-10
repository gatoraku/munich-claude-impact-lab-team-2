import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export const MODEL = process.env.CLAUDE_MODEL ?? "claude-haiku-5-5"; // Haiku or Sonnet only: never Opus. Set CLAUDE_MODEL=claude-sonnet-5-5 for harder checks

/** An error whose message is safe to show to the user. */
export class UserError extends Error {}

/** One structured answer from Claude. Tests pass their own `AskJson` instead. */
export type AskJson = <S extends z.ZodType>(args: {
  schema: S;
  system: string;
  user: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}) => Promise<z.infer<S>>;

let client: Anthropic | undefined;
export function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new UserError("The Claude API key is not set up on this server yet.");
  return (client ??= new Anthropic({ maxRetries: 2 }));
}

// One limit for a call including its retries. Matching makes two calls in a row and has 120 seconds in total.
const CALL_MS = 50_000;

const askClaude: AskJson = async ({ schema, system, user, effort = "low", maxTokens = 16000 }) => {
  const format = zodOutputFormat(schema);
  const signal = AbortSignal.timeout(CALL_MS);
  // Not messages.parse(): it throws on a cut-off answer before we can see why it stopped.
  const res = await getClient().messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
    output_config: { effort, format },
  }, { signal }).catch((error) => {
    if (signal.aborted) throw new UserError("Claude took too long to answer. Please try again.");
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
