// Same job as Claude's askJson, through OpenRouter, so cheap or free models can run the pipeline. Switch on with LLM_PROVIDER=openrouter.
import { z } from "zod";
import { UserError, type AskJson } from "./claude";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const CALL_MS = 60_000;
// Tried in order. Free models are slow or rate-limited at times, so there is a fallback list.
const models = () => (process.env.OPENROUTER_MODELS ?? "nvidia/nemotron-3.5-super-vl:free,meta/muse-ember-1.1:free").split(",").map((m) => m.trim()).filter(Boolean);

export const askOpenRouter: AskJson = async ({ schema, system, user, maxTokens = 4000 }) => {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new UserError("The OpenRouter key is not set up on this server yet.");
  const jsonSchema = z.toJSONSchema(schema);
  let last = "no model configured";
  for (const model of models()) {
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(CALL_MS),
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: Math.min(maxTokens, 6000),
          messages: [{ role: "system", content: `${system}\n\nAnswer as JSON.` }, { role: "user", content: user }],
          response_format: { type: "json_schema", json_schema: { name: "answer", strict: false, schema: jsonSchema } },
        }),
      });
      if (!res.ok) { last = `${model}: HTTP ${res.status}`; continue; }
      const text: string = (await res.json()).choices?.[0]?.message?.content ?? "";
      const parsed = schema.safeParse(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
      if (parsed.success) return parsed.data as never;
      last = `${model}: answer did not match the schema`;
    } catch (error) {
      last = `${model}: ${error instanceof Error ? error.name : "error"}`;
    }
  }
  console.error("OpenRouter gave no usable answer:", last);
  throw new UserError("The model could not answer this one. Please try again.");
};
