# QA: the app with no keys (port 3401)

Branch `build/muse-qa-nokey`, base `fbf03ec`. Every command ran with
`env -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY -u JINA_API_KEY -u LLM_PROVIDER`:
the server and the tests had no model key and no Jina key. No files were changed
apart from the three new ones this lane owns.

## What I ran

```
env -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY -u JINA_API_KEY -u LLM_PROVIDER PORT=3401 bun run dev
env -u ... PORT=3401 bun scripts/qa-nokey.ts
env -u ... bun test lib/matrix-route.test.ts
env -u ... bun test
env -u ... bun run typecheck
```

Dev server: Next.js 16.5.1 (Turbopack), bun 1.3.14, `bun install` clean, no
lockfile change. Server stopped after the runs; only the process I started was stopped.

## Reader results (`scripts/qa-nokey.ts` part a, `readSite`)

| Site | Pages | Chars | Impressum | Seconds |
|---|---|---|---|---|
| kiutra.com | 4 (home, impressum, company, products/l-type-rapid-cryostat) | 20000 | yes | 1.8 |
| wilhelm-bauschlosserei.de | 4 (home, impressum, leistungen, jobs) | 20000 | yes | 18.5 |
| comena.ai | 4 (home, impressum, en/, en/produkt/auftragserfassung) | 20000 | yes | 1.1 |
| sitefire.ai | 2 (home, impressum) | 7662 | yes | 2.7 |
| yasp.ai | 2 (home + 1) | 12051 | yes | 5.8 (retry) |

Notes: 20000 chars is the `MAX_CHARS` cap in `lib/reader.ts`, so the three
big sites were truncated. Yasp failed once with `reader HTTP 429` (Jina rate
limit) and succeeded on retry. All five sites yielded an Impressum page, via
link or fallback path.

## Matrix results (`scripts/qa-nokey.ts` part b, no-key fallback)

All POSTs to `POST /api/matrix` on port 3401, HTTP 200.

| Profile (goal) | Rows | Notes |
|---|---|---|
| AWARE7 GmbH (penetration testing and IT security) | 3 | grants keyword note + tenders note |
| Hallo Welt! GmbH (Intranet) | 0 | tenders note only, see bug 2 |
| DataKustik GmbH (software for noise mapping and environmental data) | 2 | grants keyword note + tenders note |
| Munich metalwork, hand-written (city Munich, country Germany, size small, services metal railings; goal: metal railings for a new factory extension) | 2 | grants keyword note + tenders note |

First 3 rows (top rows for AWARE7):

1. Förderung im Rahmen von Mittelstand Innovativ & Digital (MID) im
   Teilbereich MID-Digitale Sicherheit | level=state score=null fit=unknown |
   topic=ask region=met size=met timing=ask type=info
2. Förderung im Rahmen von Mittelstand Innovativ & Digital (MID) im
   Teilprogramm MID-Digitalisierung | level=state score=null fit=unknown |
   topic=ask region=met size=met timing=ask type=info
3. ERP-Förderkredit Digitalisierung | level=federal score=null fit=unknown |
   topic=ask region=met size=met timing=ask type=info

DataKustik: Digitalbonus Bayern (state), ERP-Förderkredit Digitalisierung
(federal), both score=null fit=unknown, same cell pattern. Munich metalwork:
ERP-Förderkredit für KMU ohne Haftungsfreistellung and GRW (both federal),
same pattern. In the fallback every row has score=null and fit=unknown, so
`topic=ask` always, and every expert cell says "Not checked yet" (marks are
empty). The notes match the spec: "The model could not check the grants, so
these come from keywords only." plus "Tenders could not be checked just now."

`bun test`: 195 pass, 0 fail, 11626 expect() calls, 14 files (includes the 5
new route tests). `bun run typecheck`: passes (exit 0).

## Bugs and oddities (not fixed, per this lane)

1. **Saved examples have no `profile`.** `data/examples.json` was saved
   without a key, so every entry has `"profile": null` (and
   `matches`/`grants` null). Repro: `curl http://localhost:3401/api/examples`
   then read `examples[0].profile` -> `null`. The brief step "POSTs each saved
   example profile" cannot run literally; the script builds the smallest valid
   `Profile` from the saved `input` (`summary`/`services` from `purpose`,
   city from `input.city`). `scripts/save-examples.ts` only fills `profile`
   when `ANTHROPIC_API_KEY` is set.

2. **Empty grants with no fallback note for "Intranet".** Hallo Welt!
   (Regensburg, purpose Intranet) returns 200 with `rows: 0` and notes
   `["Tenders could not be checked just now."]` — no grants note at all.
   Repro: the third POST in `scripts/qa-nokey.ts`, or
   `rankGrants` for that profile returns 0 (checked with `bun -e`: "ranked
   count 0"). Cause: `shortlistGrants` in `lib/grants.ts` returns `[]` before
   calling the model when there are no candidates, so `matchGrants` is
   fulfilled-empty and the keyword fallback plus its note never run. The user
   sees an empty table that looks model-checked.

3. **Tenders are a dead end without a key, at a cost.** Every no-key POST
   still runs the live TED search first (`matchProfile` in `lib/pipeline.ts`),
   then the model shortlist throws ("The Claude API key is not set up"), then
   the route adds "Tenders could not be checked just now." Each POST took
   1.5-4.6s. By spec this is accepted, but it means the tender column of the
   table is always empty in the demo fallback and the live search time is
   wasted on every request.

4. **Expert view is empty in the fallback.** The keyword fallback casts rows
   with `score: null`, `marks: []`, `summary: ""` (`app/api/matrix/route.ts`),
   so every expert cell renders "Not checked yet" and every keyword `topic`
   cell is "ask". Correct per spec, but the expert view shows only question
   marks and the table cannot be sorted meaningfully (all scores null).

5. **Reader 429 is a hard failure for `readSite`.** yasp.ai failed once with
   `reader HTTP 429` on the home-page read. `fetchSiteBest` would fall back to
   the built-in reader, but `readSite` alone throws and the route surfaces an
   error. The retry succeeded, so this is transient Jina throttling, not a
   code regression.

6. **Sandbox networking (run condition, not app bug).** With the default
   sandbox the reader failed instantly with `getaddrinfo ENOTFOUND` (no
   network) and the dev server could not bind (`listen EPERM`). Both needed
   the escalated sandbox (`require_escalated`). Outbound reader calls and
   listening sockets are blocked otherwise.

7. **Rate limit is shared in-memory state.** `lib/http.ts` allows 20 requests
   per 10 minutes per `x-forwarded-for` (default "local"), per process. My
   ~9 POSTs across script and tests shared one bucket and hit no 429, but a
   full QA day plus a demo from one laptop would. Not a bug for the demo,
   worth knowing.

## What I could not test without a key

- Model-checked grants and tenders: real marks, scores, fit, summaries, and
  the expert view on real model output. The fallback's empty expert view is
  all the no-key path can prove.
- Profile building (`POST /api/profile`), the tender and grant checks
  (`/api/match`, `/api/grants` beyond the fallback), and the application pack
  (`/api/pack`).
- Shortlist quality: whether the model picks sensible programmes, and per-item
  check failures that silently drop rows (spec gate finding 7).
- Latency with a key: the spec notes 5-14s model latency, unmeasured for the
  matrix; no-key POSTs above (1.5-4.6s) do not cover it.
