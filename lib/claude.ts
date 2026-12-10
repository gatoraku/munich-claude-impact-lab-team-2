import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-5-5";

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
  return (client ??= new Anthropic({ timeout: 60_000, maxRetries: 1 }));
}

export const askJson: AskJson = async ({ schema, system, user, effort = "low", maxTokens = 16000 }) => {
  const res = await getClient().messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
    output_config: { effort, format: zodOutputFormat(schema) },
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new UserError("Claude could not answer this one. Please try again.");
  return res.parsed_output as never;
};
