# OpenCode — Technical feasibility & live API tests

Checked 2026-12-10. Focus: can we scrape a SME/startup URL and analyse it in <2 h of build, and which grant data sources actually answer today. Everything below is measured live (curl / tool calls) unless marked **from docs** or **vendor claim**. No API keys were read or printed (none were present in the environment).

## TL;DR recommendation (details below)

1. **Scrape** with `r.jina.ai` (no key, bypasses bot walls) → **fallback** plain `fetch` + a tiny readability strip. Skip Playwright/Cloudflare/Firecrawl for the demo.
2. **Extract** the company profile with **Anthropic Claude, `claude-haiku`** (fast, <10 s), structured JSON via tool-use schema, streamed to the UI.
3. **Grants data**: seed a **static curated JSON** (~30 programmes). **TED API v3** and the **EU F&T SEDIA API** both work live today (no auth) if we want a live tender feed. **Förderdatenbank des Bundes is bot-walled** — not usable today.
4. **Stack**: **Next.js + Vercel** (public URL in ~1 min), one API route, no database.

---

## 1. URL → clean text in under 2 hours

Test URLs (real, mixed DE/EN, mixed static/JS-heavy):

| # | URL | Type | Notes |
|---|---|---|---|
| 1 | hofpfisterei.de | DE SME, static PHP | bakery chain |
| 2 | kern.ai | EN startup, JS SPA | redirects to accompio.com |
| 3 | celonis.com | EN, JS-heavy | process-mining vendor |
| 4 | sipgate.de | DE tech SME | cloud telephony |
| 5 | quantum-systems.com | DE startup, Cloudflare | drone maker |

### 1a. Measured results (live, 2026-12-10)

**Plain `curl` (fetch, `-L`, browser UA):**

| URL | status | time | HTML size | text chars* |
|---|---|---|---|---|
| hofpfisterei.de | 200 | 0.44 s | 40 KB | ~3.4 K |
| kern.ai | 200 | 2.80 s | 344 KB | ~16.9 K |
| celonis.com | 200 | 0.29 s | 20 KB | ~6.5 K |
| sipgate.de | 200 | 0.42 s | 255 KB | ~10.2 K |
| quantum-systems.com | **403** | 0.32 s | 4.5 KB | ~0.8 K |

\* text chars = visible text after stripping `<script>/<style>` and tags (measured with a Python one-liner, saved under `scratch/opencode/`).

**Jina Reader `https://r.jina.ai/<url>` (no API key):**

| URL | status | time | markdown size |
|---|---|---|---|
| hofpfisterei.de | 200 | 1.1 s | 8.2 KB |
| kern.ai | 200 | 10.9 s | 48 KB (redirected to accompio.com) |
| celonis.com | 200 | 2.8 s | 5.4 KB |
| sipgate.de | 200 | 4.7 s | 37 KB |
| quantum-systems.com | **200** | 5.9 s | 29 KB |

**Claude web-fetch tool (`webfetch`, this session):** quantum-systems.com and hofpfisterei.de both returned clean, link-rich markdown (bypassed the 403).

### 1b. Comparison table

| Approach | Setup time | Free tier | JS-heavy sites | Speed | Failure modes (measured/docs) |
|---|---|---|---|---|---|
| **Plain fetch + readability** | 15 min (npm `@mozilla/readability`) | unlimited | poor — SPA shells, often empty | fastest (0.3–2.8 s) | 403 bot walls (quantum-systems), no JS execution, cookie walls |
| **Jina Reader `r.jina.ai`** | 0 min (one GET) | **20 req/min no key** (vendor claim); 200/mo free credits with key | good — renders JS | 1–11 s (kern.ai was slow) | slow on heavy SPAs, wrong final URL on redirects, token cap |
| **Firecrawl** | 10 min (SDK + key) | 500 credits free (vendor claim) | good | ~3–10 s | needs API key (not in our env), paid for scale |
| **Playwright** | 30–45 min (install Chromium) | unlimited (self-host) | best (real browser) | slow (3–10 s/page) | heavy deps, CI/dev setup, overkill for demo |
| **Cloudflare Browser Rendering** | 20 min + account | limited free tier | good | 2–8 s | needs CF account + Workers, more infra |
| **Claude web-fetch tool** | 0 min (built-in) | n/a (model call) | good | 2–5 s | only inside Claude sessions, not a public API route |

**Key finding:** plain `fetch` fails on bot-protected sites (403 on quantum-systems), while `r.jina.ai` and the Claude fetch tool both returned clean text for all 5. **`r.jina.ai` is the only one with no key and a public HTTP API we can call from our own server.**

### 1c. Recommended scraping path (for the demo)

1. `GET https://r.jina.ai/<url>` → markdown (no key). Add `?x-no-cache=1` to bypass their cache on a retry.
2. If it errors or returns junk, fall back to plain `fetch` + `@mozilla/readability` server-side.
3. Cap the markdown to ~8–10 K chars before sending to Claude (cost + speed).

---

## 2. Claude structured output for a company profile

Target: <15 s for the demo, streaming progress to the UI. **Not tested live** — no `ANTHROPIC_API_KEY` was present in the environment, so the call itself is unverified. The pattern below is the standard, documented one.

### 2a. Model choice (from docs / vendor pricing, not measured)

- **`claude-haiku` (4.x)** — cheapest/fastest; ~0.5–2 s for 1–2 K tokens out. Recommended for a <15 s demo. **Vendor claim.**
- **`claude-sonnet` (4.x)** — better extraction quality, ~2–5 s. Fallback if Haiku misses fields.
- 3.5-era Haiku/Sonnet also fine; any current Haiku beats the time budget.

### 2b. Working code pattern — TypeScript (Next.js API route)

```ts
import Anthropic from "@anthropic-ai/sdk";
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }); // never print

const stream = await anthropic.messages.stream({
  model: "claude-haiku-4-5", // check current model id via /v1/models
  max_tokens: 1024,
  system: "You extract a funding profile from a company website. Output only JSON.",
  messages: [{ role: "user", content: `Site text:\n\n${markdown.slice(0, 9000)}` }],
});

// stream text deltas to the UI (e.g. SSE)
for await (const event of stream) {
  if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
    res.write(event.delta.text);
  }
}
const msg = await stream.finalMessage();
const profile = JSON.parse(msg.content[0].text);
```

**Python (FastAPI) equivalent:**

```python
from anthropic import Anthropic
client = Anthropic()  # reads ANTHROPIC_API_KEY from env

with client.messages.stream(
    model="claude-haiku-4-5",
    max_tokens=1024,
    system="Extract a funding profile. Output only JSON.",
    messages=[{"role": "user", "content": f"Site text:\n\n{markdown[:9000]}"}],
) as s:
    for text in s.text_stream:
        yield text  # SSE chunk to the UI
    msg = s.get_final_message()
profile = json.loads(msg.content[0].text)
```

### 2c. Structured-output schema (JSON, with confidence + evidence)

For reliability, prefer **tool-use / JSON-schema** (`tools` param) over "parse the prose". Recommended fields align with Kiro's taxonomy:

```json
{
  "name": "string",
  "sector": "string (NACE-ish guess)",
  "technology_rnd_intensity": "low|medium|high",
  "stage": "seed|early|growth|established",
  "size_estimate": "micro|small|medium|large",
  "location": "string (city/state)",
  "target_markets": ["..."],
  "sustainability_angle": "string|null",
  "hiring_signals": ["..."],
  "confidence": "low|medium|high",
  "evidence": ["short quote/URL per field"]
}
```

Streaming for the UI: emit a progress line ("reading site…", "building profile…") then stream the JSON deltas; render the profile live. Keep the confirm/edit step so users fix wrong guesses (also de-risks hallucinations for the demo).

**Not verified live:** the actual SDK call, exact current model id string, and real end-to-end latency. Verify with one small test call on build day before wiring the UI.

---

## 3. Grant & funding data sources (tested live)

### 3a. Förderdatenbank des Bundes — **NOT usable today**

- URL: `https://www.foerderdatenbank.de/`
- `curl` → **302** → `https://validate.perfdrive.com/...` (Radware bot-manager JS challenge). Measured.
- No public machine-readable search endpoint that survives bot detection; the "webservice" path also 302s to the challenge.
- **Verdict: blocked by bot protection.** For the demo, seed grants manually (curated list), do not scrape this live. A CSV/PDF open-data export may exist (**from docs** — I did not download/verify one).

### 3b. EU Funding & Tenders — SEDIA search API — **usable (needs filter)**

- Endpoint: `https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=<query>&pageSize=<n>&language=en`
- Method: **POST**. GET → 405; `text` is a **query param**; the filter is a **multipart `query` part** with `Content-Type: application/json`. Measured.
- Working curl (free text, no filter):

```bash
curl -s -X POST \
  "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=artificial%20intelligence&pageSize=5&language=en"
```

- Working curl (grant topics only, type=1, status Open=31094502):

```bash
curl -s -X POST \
  "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=climate&pageSize=5&language=en" \
  -F 'query={"bool":{"must":[{"terms":{"type":["1"]}},{"terms":{"status":["31094502"]}}]}};type=application/json'
```

- Measured: raw search **200**, 2.6 s, 2.2 MB, `totalResults=65335` (mostly FAQs). With `type=1` filter: `totalResults=24794`, results are `topicDetails/…` grant topics. With `type=1` + `status=31094502` (Open): `totalResults=1808`.
- Facet codes (verified live + Pipeworx docs): `type` **1** = grant topics, **2** = tenders/external action; `status` **31094501** = Forthcoming, **31094502** = Open, **31094503** = Closed.
- **Gotcha (measured):** the "Open" filter still returns stale topics with past deadlines (e.g. a "climate" topic `deadlineDate=2025-02-10`). Filter client-side by `deadlineDate >= today`. `metadata` values are single-element arrays (`metadata.title === ["…"]`); `descriptionByte`/`topicConditions` are raw HTML. `range` queries are silently ignored (no server-side date window).
- `apiKey=SEDIA` is a **public key** (not secret). **Rate limits not published** (not verified). Licence: EC content, reuse per Decision 2011/833/EU (**from docs**).
- Old `/info/funding-tenders/opportunities/api/search` → **404** (deprecated). Measured.
- **Shortcut option:** `pipeworx-io/mcp-eu-funding-tenders` (MIT, independent) wraps this API and already fixes the stale-open bug; callable keyless over HTTP at `POST https://gateway.pipeworx.io/v1/tools/eu_search_calls` (50 calls/day anonymous). Source: github.com/pipeworx-io/mcp-eu-funding-tenders (read 2026-12-10).

### 3c. TED (Tenders Electronic Daily) API v3 — **usable, best for tenders**

- Endpoint: `https://api.ted.europa.eu/v3/notices/search`
- Method: **POST**; body requires `query` + `fields` (a whitelist of 1833 field names — the API returns the full list on a bad request). Measured.
- Working curl:

```bash
curl -s -X POST "https://api.ted.europa.eu/v3/notices/search" \
  -H "Content-Type: application/json" \
  -d '{"query":"FT~\"artificial intelligence\"","limit":3,"fields":["publication-number","notice-title","organisation-country-buyer","publication-date","deadline-receipt-tender-date-lot","notice-type"]}'
```

- Measured: **200**, 2.25 s, 24 KB, returns `{ notices[], totalNoticeCount, iterationNextToken, timedOut }`. No auth.
- Fields returned (verified): `publication-number`, `notice-title`, `organisation-country-buyer`, `publication-date`, `notice-type`, `links.xml/pdf`, `deadline-receipt-tender-date-lot`.
- **Rate limits: not published** (not verified). Licence: TED notices are open data, reusable (Commission Decision 2011/833/EU, **from docs**).

### 3d. Summary verdict

| Source | Usable today? | Auth | Why |
|---|---|---|---|
| Förderdatenbank des Bundes | **No** | blocked | Radware bot challenge (302 → perfdrive) |
| EU F&T SEDIA search API | **Yes** | public `apiKey=SEDIA` | live, JSON; needs topic filter |
| TED API v3 | **Yes** | none | live, JSON, best for tenders |

For a 6-hour build: **curate ~30 grants by hand into a JSON file** (from the Kiro seed list) and optionally pull live tenders from TED. Don't build a scraper for Förderdatenbank.

---

## 4. Minimal stack — deployable in 45 minutes

**Recommendation: Next.js (App Router) on Vercel, one API route, no DB.**

- **Framework:** Next.js 15 (TypeScript). One page (paste URL) + one API route (`/api/profile`) + one static `grants.json`.
- **Scraping:** `r.jina.ai` (no key) with plain-`fetch` + `readability` fallback, in the API route.
- **Extraction:** `@anthropic-ai/sdk`, `claude-haiku`, streaming via SSE back to the page.
- **Grants:** static `data/grants.json` (~30 curated programmes), scored in-memory. **No database.**
- **Hosting:** Vercel (free tier, instant public HTTPS URL).

**Deploy steps (measured assumptions, standard Vercel flow):**

1. `npx create-next-app@latest` (defaults, TS + App Router) — ~1 min.
2. `npm i @anthropic-ai/sdk @mozilla/readability` — ~30 s.
3. Add `ANTHROPIC_API_KEY` to `.env.local` (never commit) and to Vercel env vars.
4. Write `/api/profile` (jina fetch → claude-haiku stream) + `data/grants.json` + the page — ~30 min.
5. `git push` to a GitHub repo → **Import in Vercel** → auto-deploys, public URL in ~1–2 min.

Alternative if Vercel sign-up is blocked on the day: a single **Python FastAPI** on **Render** or **Railway** (also ~1 min to a public URL), same flow with the Python SDK pattern above.

---

## 5. Where every number came from

| Number | Source |
|---|---|
| All status codes / times / sizes in §1, §3 | **measured live** (curl + webfetch, 2026-12-10) |
| Jina free "20 req/min" | **vendor claim** (r.jina.ai docs) |
| Firecrawl "500 free credits" | **vendor claim** |
| Claude Haiku/Sonnet latency estimates | **vendor claim** (not measured) |
| TED/SEDIA licence (Decision 2011/833/EU) | **from docs** (EC reuse policy) |
| TED/SEDIA rate limits | **not verified** (not published) |
| Model id `claude-haiku-4-5` | **from docs**, verify via `/v1/models` |

---

## Recommendation for the 6-hour build

1. **Scrape with `r.jina.ai`** (no key, bypasses bot walls — proven on quantum-systems 403) + plain-fetch fallback.
2. **Extract with Claude Haiku**, structured JSON (tool-use schema), streamed to the UI; keep the confirm/edit step.
3. **Seed grants as a curated JSON file** (~30 programmes, from Kiro's list); do **not** scrape Förderdatenbank (bot-walled).
4. **Pull live tenders from TED API v3** only if time remains (POST, no auth, verified working).
5. **Ship Next.js on Vercel** — one API route, no DB, public URL in ~1 min.

## Ran and saw

- Plain `curl` on 5 URLs: hofpfisterei 200/0.44 s, kern.ai 200/2.8 s, celonis 200/0.29 s, sipgate 200/0.42 s, quantum-systems **403** (Cloudflare).
- `r.jina.ai` on the same 5: all **200**, markdown returned, quantum-systems bypassed the 403; kern.ai slow (10.9 s) and redirected to accompio.com.
- Claude `webfetch` on quantum-systems + hofpfisterei: clean markdown, no 403.
- Förderdatenbank: **302 → validate.perfdrive.com** (Radware bot-manager).
- EU F&T SEDIA API: **200**, raw `totalResults=65335` (FAQs); `type=1` filter → 24794 grant topics; `type=1` + `status=31094502` → 1808 (but stale "open" deadlines remain). Old `/api/search` → **404**.
- TED API v3: **200**, `totalNoticeCount`, notices with publication-number/title/buyer/date (POST + `fields`).
- Agent Reach: `github read pipeworx-io/mcp-eu-funding-tenders` and `web read https://r.jina.ai/` (both 2026-12-10).

## Inferred

- `r.jina.ai` renders JS server-side and is the only keyless HTTP API we can call from our own backend; plain fetch alone is unreliable (bot walls, SPA shells).
- Förderdatenbank is effectively off-limits for programmatic access in a hackathon — seed grants manually instead.
- The exact `claude-haiku` id string and end-to-end latency are unverified; the SDK streaming pattern is standard and low-risk.

## Not verified

- Live Anthropic SDK call (no key in env) — model id, latency, and JSON parsing end-to-end.
- Firecrawl, Playwright, Cloudflare Browser Rendering (need keys/accounts/installs I did not set up).
- TED/SEDIA rate limits and exact licence text (not published / not read live).
- Förderdatenbank open-data export (mentioned from docs, not downloaded).
- Jina Reader free-tier request cap: `r.jina.ai/` homepage returned no rate-limit text; "20 req/min" remains a vendor-claim placeholder.

## Agent Reach calls made

`github read pipeworx-io/mcp-eu-funding-tenders` (SEDIA filter/status codes, stale-open bug) · `web read https://r.jina.ai/` (rate limit — returned no number). No other Agent Reach calls.
