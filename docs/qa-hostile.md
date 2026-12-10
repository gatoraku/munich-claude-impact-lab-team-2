# QA: hostile and broken input (lane 2)

Ran with no model keys (`env -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY -u JINA_API_KEY -u LLM_PROVIDER`),
dev server on port 3402, plus the tests in `lib/reader-hostile.test.ts` and `lib/http-hostile.test.ts`.
`bun run typecheck` passes. `bun test`: 200 pass, 3 todo, 0 fail, 203 tests.

## Reader and URL checks

`readSite` must refuse or fail safely, with no network request to a private target.

| Input | Expected | Actual | Verdict |
|---|---|---|---|
| `127.0.0.1` | refuse, no network | `normalizeUrl` accepts; `readSite` refuses in `assertPublic` (isIP check) before lookup/fetch, 3 ms | pass |
| `[::1]` (`http://[::1]/`) | refuse, no network | refused before lookup/fetch, 1 ms | pass |
| `10.0.0.5` | refuse, no network | refused before lookup/fetch, <1 ms | pass |
| `169.254.169.254` (cloud metadata) | refuse, no network | refused before lookup/fetch, <1 ms | pass |
| `localhost` | refuse, no network | `normalizeUrl` refuses (no dot) | pass |
| `foo.internal` | refuse, no network | `normalizeUrl` refuses (`.internal` suffix) | pass |
| `foo.local` | refuse, no network | `normalizeUrl` refuses (`.local` suffix) | pass |
| `user:pass@example.com` | refuse, no network | `normalizeUrl` refuses (userinfo) | pass |
| `example.com:8080` | refuse, no network | `normalizeUrl` refuses (non-default port) | pass |
| `file:///etc/passwd` | refuse, no network | `normalizeUrl` refuses (scheme) | pass |
| `javascript:alert(1)` | refuse, no network | `normalizeUrl` refuses (scheme) | pass |
| empty string | refuse, no network | `normalizeUrl` refuses | pass |
| 5,000-character host (no dot) | refuse, no network | `normalizeUrl` refuses (no dot) | pass |
| bare word, no dot (`intranet`) | refuse, no network | `normalizeUrl` refuses (no dot) | pass |
| URL with a newline (`https://example.com\n@evil.com`) | refuse, no network | `normalizeUrl` refuses (newline+`@` becomes userinfo) | pass |
| newline inside host (`exam\nple.com`) | refuse, no network | accepted after URL-parser cleaning as `https://example.com/`; the cleaned URL is what `assertPublic` checks | safe (cleaned before any check) |
| 5,000-character host with a dot (`a…a.b…b`) | refuse, no network | `normalizeUrl` accepts; `readSite` fails only after a real DNS lookup (`getaddrinfo ENOTFOUND`, 5 ms) | **bug**: network touched before refusing (see below) |

Note: `readSite("exam\nple.com")` was deliberately not called here; it would send the cleaned public
host to Jina. The safe property proved by test is that no newline form reaches a private target in
any non-cleaned shape.

## API checks (real `POST /api/matrix` handler, in-process and live-server curl)

| Input | Expected | Actual | Verdict |
|---|---|---|---|
| body over 100,000 characters | 413 | 413 (`{"error":"That is too much text."}`) | pass |
| invalid JSON (`{not json`) | 400 | 400 (`{"error":"The request was not valid JSON."}`) | pass |
| JSON array (`[]`) | clean error, never 500 | 422 (`{"error":"The company profile or search goal is incomplete."}`) | pass |
| JSON `null` | clean error, never 500 | 422, same message | pass |
| profile at schema maximum (60 strings of 2,000 chars in `services`) | accepted | 413 (body is 120,430 characters); Codex's expectation of 413 is **true** | **bug** (finding 6) |
| `<script>`, HTML and prompt-injection strings in profile fields | JSON strings only, 200 or 422 | 200, `application/json`, body `{"rows":[],"notes":[…]}` with no keys (keyword fallback); hostile strings never reflected as markup | pass |
| 25 quick requests, same `x-forwarded-for` | 429 after 20 | 422 x 20 (invalid-profile bodies still count), then 429 x 5 | pass |
| 25 requests, rotating `x-forwarded-for` | 429 | 422 x 25, no 429 | **bug**: known bypass (finding 4) |

## Bugs (do not fix in this lane; owners in brackets)

1. **A valid profile can exceed the 100,000-character body cap** [Vahid, `lib/requests.ts` and
   `lib/http.ts`, finding 6]. Repro: `{profile:{…, services:[60 strings of 2,000 characters]}}`
   is schema-valid (120,430 characters) and returns 413 before the schema runs. Codex's expectation
   of 413 is confirmed. Safe to demo with normal profiles; must be fixed before real long
   profiles are matched.
2. **The rate limit trusts `x-forwarded-for`** [Vahid, `lib/http.ts` and issue #6, finding 4].
   Repro: 25 requests that each rotate `x-forwarded-for` never get 429; the limit only counts one
   header value at a time. Safe to demo from one client; must be fixed before any public host.
3. **`normalizeUrl` has no host-length cap** [our files, `lib/website.ts`]. Repro:
   `readSite("a"×2500 + "." + "b"×2497)` is accepted by `normalizeUrl` and only fails after a real
   DNS lookup (`getaddrinfo ENOTFOUND`). No private target is reached and there is no crash; the
   fix is a length cap (253 characters) in `normalizeUrl`. Safe to demo.

## Codex findings 3–6: confirmation status

| # | Finding | Status |
|---|---|---|
| 3 | IP literals and redirects reach the reader | **Confirmed fixed for literals**: all IP/metadata inputs refused before any network. Redirects *inside* Jina are the spec's accepted risk and cannot be verified from here. |
| 4 | Up to 14 model calls per matrix request and `x-forwarded-for` trusted | **Confirmed**: `LIMIT = 5` bounds a request to at most 12 calls (2 shortlists + 2×5 checks); the `x-forwarded-for` bypass is confirmed (bug 2 above). |
| 5 | Reader reads whole pages, no total deadline | **Could not confirm behaviorally**: code shows the fix (80,000-byte cap per page, one 40-second deadline), but proving it needs a giant or slow page through real Jina, which tests must not do. |
| 6 | Valid profiles can exceed the 100,000-character body cap | **Confirmed**: max-size valid profile returns 413 (bug 1 above); Codex's expectation of 413 is true. |
