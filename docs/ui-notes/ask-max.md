# Ask Max chat widget (build/story-chat)

In-app grounded chat on the results/matrix screen. Complements, does not replace, "Continue in Claude".

## What shipped
- Floating Max bubble (bottom-right) opens a chat panel: Max avatar (blue star, `read`/`happy`/`think` poses), message list, suggested questions, input + send. Navy + gold tokens only.
- `POST /api/ask` — Zod-validated `{ question (≤600), profile, rows (titles/fits only, ≤30), history (≤10), demo? }`. Calls Claude through the existing `askJson` path (daily cap in `lib/claude.ts` applies), `respond(..., { fresh: true, max: 30 })` from `lib/http.ts`.
- Scope: system prompt + wrapped blocks (`<user_results>`, `<chat_history>`, `<user_question>`, same anti-close `wrap()` pattern as `lib/profile.ts`). Max names only programmes in the rows, never invents one, and refuses legal/off-topic asks with one honest line.
- Fallbacks: demo mode, missing `ANTHROPIC_API_KEY`, daily-cap/busy `UserError` → deterministic saved answer built only from the rows, returned as `{ source: "saved" }` with HTTP 200. Never a raw crash.
- Client cap: 12 questions per visit, then the input is replaced by a cap note pointing at the results and Continue in Claude.
- Honesty footer (always visible): "Max gives an estimate from your results, not legal advice. The buyer or funding body decides." Plus a source line: live vs saved stays explicit.
- A11y: focus moves into the input on open, Tab traps inside the panel, Esc closes and returns focus to the bubble, `aria-live` on messages, 44px targets, reduced-motion disables the panel animation, full-width sheet under 640px.

## Verified 2026-12-10 (PORT=3406, no API key in env)
- `bun run typecheck` clean. `bun test --timeout 30000`: 517 pass, 0 fail (includes 9 new `lib/ask.test.ts` tests; the noted `pack.test.ts` 5s-timeout issue did not fail here).
- Real headless-Chrome run on `/?demo=1&step=matrix`: bubble present, grounded answer names only fixture rows (Digitalbonus Bayern et al.), off-topic/legal question gets the refusal, footer + "Saved answer" source line visible, 12-question cap message appears, Esc closes and focus returns to the bubble.
- `POST /api/ask` non-demo with no key returns the saved next-steps answer with 200.

## Screenshots
`docs/ui-notes/ask-max-shots/` — closed/open/answered/refusal at 1440 and 390 px.

## Not verified
- Live Claude answer quality (no `ANTHROPIC_API_KEY` in this env; live path is code-reviewed and shares `askJson` with `/api/matrix` and `/api/profile`).
- No new dependency added (`lucide-react` already present).
