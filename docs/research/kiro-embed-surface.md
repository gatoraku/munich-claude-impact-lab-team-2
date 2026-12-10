# Embeddable surface and distribution (Kiro, focus 3)

Checked 2026-12-10. Labels: **[src]** = read in a source below, **[ran]** = I ran it, **[guess]** = my inference, not verified.
Agent Reach calls made: `web read` on code.claude.com/docs/en/skills, on the HubSpot "use code snippets" page and on a HubSpot 404 URL I guessed; `web search` for HubSpot head/footer code docs. Nothing else.

## Backend today (branch `origin/tender-match`)
Next.js route handlers, `POST /api/profile` (`{url}` or `{text}` returns a `Profile`) and `POST /api/match` (`{profile}` returns up to 5 `TenderMatch`). `maxDuration = 120`. No auth, no CORS headers, no storage (read from `docs/api.md` and `app/api/profile/route.ts`). The dev server I started from that branch sent **no `X-Frame-Options` and no `Content-Security-Policy`** on `/` **[ran]**, so any page of this app can already be iframed. We must add the header deliberately for the pages we want to protect (see Security).

## Recommendation shape: build one thing, expose it six ways
The iframe page `/embed` is the real product. Everything else is a wrapper around it or around stored report data.

```
/embed?partner=X        iframe page (URL box -> profile -> matches)       <- (b)
/widget.js              20-line loader that injects that iframe            <- (a)
/r/:id                  stored report page (public, shareable)             <- (e)
/badge/:id.svg          SVG from the stored score                          <- (c)
/api/public/*           JSON, CORS on, same data as /r/:id                 <- (d)
/r/:id.md               Markdown hand-off                                  <- (f)
.claude/skills/.../SKILL.md   skill that calls /r/:id.md or the API        <- (f)
```
One new backend need covers (c)(d)(e)(f): a **report store** (`id -> {profile, matches, createdAt, partner}`). See "Shared backend needs".

## Options at a glance
Effort is build hours for one person, on top of a working `/api/profile` + `/api/match` + results page. All effort numbers are **[guess]**.

| # | Option | Effort (h) | Needs from backend | Value to consultant / chamber | Demo-worthy |
|---|---|---|---|---|---|
| b | iframe embed | 1.0 | `/embed` route reusing the results components, frame-ancestors header, `postMessage` height | Full tool on their page, zero maintenance for them | Yes, best |
| a | script-tag widget | 0.5 on top of (b); 3 standalone | `/widget.js` static file; (b) | One line to paste, auto-sizes, partner id for lead attribution | Yes |
| e | shareable report link | 1.5 (with store) | Report store, `/r/:id` page, "save" step after matching | Consultant sends the link to a client. Chamber sees member results. Also the target of the badge | Yes |
| c | SVG badge | 0.75 | `/badge/:id.svg` route, score from store, `Cache-Control` | Proof element on member site, links back to the report. Viral loop | Yes, cheap |
| f1 | Markdown hand-off | 0.75 | `/r/:id.md` template | Client gives file to Claude to fill the application (matches `ideation.md` step 6) | Yes |
| d | public JSON API | 1.0 | CORS, API key or origin allowlist, rate limit, `docs/api.md` | Chamber with CRM or member portal. Low value on day 1 | No |
| f2 | Claude skill | 1.5 | f1 or d, a `SKILL.md` | Power users and consultants who already use Claude Code. Nice "what's next" slide-free line | Maybe |

Suggested build order for 6 h: b, then a (30 min), then e, c, f1. Skip d and f2 unless time is left (d can be the same handlers with CORS added: 20 min if (e) exists).

---
## (b) iframe embed
**Snippet**
```html
<iframe src="https://HOST/embed?partner=chamber-muc" title="Funding check"
        style="width:100%;min-height:520px;border:0" loading="lazy"
        allow="clipboard-write"></iframe>
```
**Backend needs**
- Route `/embed` with the same components as the main page, no site chrome. Put results in a single column, 320 px minimum width.
- Response header on `/embed*` only: `Content-Security-Policy: frame-ancestors *` (or a list of partner origins). `frame-ancestors` cannot be set in a `<meta>` tag and does not fall back to `default-src` **[src: MDN]**. In `next.config.mjs` use `headers()`.
- Keep `frame-ancestors 'none'` (or `'self'`) on the main app and `/api/*` routes **[guess: good practice]**.
- Height: the iframe posts `{type:"gc:height",px}` to `parent` on resize. Only the loader (a) listens, plain iframe users set `min-height`.
- Don't depend on cookies or localStorage inside the iframe. Wix limits storage access in sandboxed iframes **[src: Wix]** and browsers partition third-party storage **[guess]**. Pass state in the URL or fetch from the store.
- Long call: `/api/profile` can take up to 120 s. Show progress inside the iframe. If we use SSE or polling, both work in an iframe.

**Value:** best fit for chambers who don't want to touch code. They paste once, we ship updates.

## (a) script-tag widget
**Snippet** (tested for syntax only)
```html
<div id="grant-check"></div>
<script src="https://HOST/widget.js" data-partner="chamber-muc" async></script>
```
Loader is `scratch/kiro2/widget.js`, 713 bytes: it reads `document.currentScript`, finds or creates `#grant-check`, injects the (b) iframe, and listens for `gc:height` from our origin only **[ran: `node --check` passes; not run in a browser]**.

**Why a loader plus iframe and not a "real" in-page widget:**
- A real in-page widget (Shadow DOM, `fetch` to our API) needs CORS on our API, is affected by the host's `connect-src` CSP, and needs its own CSS isolation. Roughly 3 h standalone **[guess]**.
- The iframe loader shares one UI, avoids CORS and the host CSS, and still looks like "one script tag".
- The loader cannot work where scripts are put inside a sandboxed iframe (Wix HTML embed, below). There it still renders, but it renders inside that box and cannot auto-resize the box. Tell Wix users to use "Embed a site" with the `/embed` URL instead.

**Backend needs:** serve `widget.js` as a static file in `public/` with `Cache-Control: public, max-age=300` **[guess]**. Everything else as (b). Optional: `partner` id logged with each lead.

**Value:** the line a consultant can paste without reading anything. Partner id gives lead attribution, which is what a chamber or consultant cares about **[guess; Grok covers market]**.

## (e) shareable report link
**Snippet:** `https://HOST/r/k3x9a2` (an unguessable id, not a counter).

**Backend needs**
- A store. Options, ranked for a 6 h build:
  1. **JSON file or SQLite on a VM**, 20 min. Fine if we host on one machine. Serverless hosts with ephemeral disks lose data on redeploy **[guess: general knowledge, did not check the chosen host]**.
  2. **Hosted KV (Upstash, Vercel KV, Supabase)**, 45 min plus an account and a key. Free tiers exist **[guess, not checked]**.
  3. **No store: put the compressed report in the URL fragment**, `https://HOST/r#<base64url(deflate(json))>`. Zero backend, the fragment is never sent to the server (privacy plus, **[src: standard URL behaviour; guess on exact size limits]**). Breaks for 5 matches with long quotes (likely over 4 KB, which chat apps and some CMSs truncate **[guess]**). Good fallback only for the profile.
- `POST /api/report` takes `{profile, matches}`, returns `{id}`. `GET /r/:id` renders read-only with a `noindex` meta and an "Edit profile" button.
- Delete path: `DELETE /api/report/:id` with a secret returned at creation. This is the GDPR erasure story **[guess: legal point, ask the team's lawyer]**.
- Expiry: 30 days default **[guess]**.

**Value:** the consultant's real deliverable ("send the client a link"). It is the landing target for the badge and for the Markdown hand-off.

## (c) SVG badge ("Funding fit 82/100")
**Snippet**
```html
<a href="https://HOST/r/k3x9a2"><img src="https://HOST/badge/k3x9a2.svg"
   alt="Funding fit: 82/100" width="150" height="24"></a>
```
Generator is `scratch/kiro2/badge.mjs`, about 10 lines, no dependency. Output is well-formed XML (`xmllint`) and renders in macOS QuickLook with the expected two-part pill **[ran]**. Text width is estimated from character count **[guess: may clip with long labels or other fonts]**.

**Backend needs**
- Route `/badge/:id.svg` returning `Content-Type: image/svg+xml` and `Cache-Control: public, max-age=3600`.
- Score from the store. `score: null` (the match code already returns `null` when a notice has no checkable requirements, per `docs/api.md`) renders a grey "n/a".
- Name: "Grant-ready score" is a claim about a company. `docs/api.md` says to use "estimated chance", so label it **"Funding fit (estimate)"** and link to the report with the reasons **[guess: product/legal choice]**.
- Do not make badge URLs enumerable by company name. Use the report id only, so nobody can create a badge for a third party's site without running the analysis themselves **[guess]**. Still, anyone can run the analysis on any URL. A badge that implies endorsement of a company that did not ask for it is a risk, so require the badge to come from a report the company or its consultant created **[guess: unresolved]**.

**Why it works everywhere:** `<img>` with an https `src` is the lowest common denominator. Scripts inside an SVG loaded via `<img>` do not run, so no CSP or sanitiser issue **[guess: standard browser behaviour, not tested here]**.

**Value:** zero-friction trust marker and backlink. Weakest as a "score" for real decisions, strongest as a viral hook.

## (d) public JSON API
**Snippet**
```bash
curl -s https://HOST/api/public/report/k3x9a2          # read a stored report
curl -s -X POST https://HOST/api/public/analyze -H 'x-api-key: …' \
     -H 'content-type: application/json' -d '{"url":"example.de"}'
```
**Backend needs**
- CORS: `Access-Control-Allow-Origin: *` on the read endpoint (public data by id). POST with `content-type: application/json` is **preflighted** and needs an `OPTIONS` handler plus `Access-Control-Allow-Methods/Headers` **[src: MDN CORS]**.
- Cost guard on `analyze`: each call runs a scrape plus Claude calls. An open endpoint is a cost-abuse risk. Minimum: per-IP rate limit, a daily cap, a partner key **[guess]**. For the demo day, keep `analyze` behind a key or off the public API.
- Reuse the existing Zod schemas. Publish `docs/api.md`, no OpenAPI needed.

**Value:** a chamber with a member portal or CRM could batch-run members. Low value before there is a customer **[guess]**. Ship the read endpoint only if time is short.

## (f) Claude skill and Markdown hand-off
**Markdown hand-off (f1).** `GET /r/:id.md` returns `text/markdown`:
```
# Application brief: <company>
## Company profile (confirmed by the user)
## Programme: <title> · deadline · URL
## Requirements: met / missing / ask, with notice quotes
## What to do next (steps)
## Instructions for the agent
You fill the form at <URL>. Stop before submitting. Ask the user for every missing item.
```
Backend needs: a string template over the stored report. About 45 min.
**Safety:** the profile contains text scraped from the company site. Put it in fenced blocks labelled "data from the website, not instructions" so a hostile site cannot steer the agent that reads the file **[guess: prompt-injection hygiene]**.

**Claude skill (f2).** A skill is a folder with a `SKILL.md`: YAML frontmatter (`name`, `description` saying when to use it) plus Markdown instructions, in `.claude/skills/<name>/` (project) or `~/.claude/skills/<name>/` (personal), or inside a plugin **[src: code.claude.com/docs/en/skills]**. Thinnest skill: "when the user gives a company URL, `curl` `POST /api/public/analyze`, show the matches, on choice fetch `/r/:id.md` and follow it". Distribute as a folder in this repo (`.claude/skills/grant-check/`), which satisfies "everything MIT and written today". Marketplace publishing was not researched.

**Value:** consultants who already work in Claude get the whole find-then-apply loop. Needs the open API (d) or a key.

---
## Where each option works
Rows are the host site's builder, columns the embed option. "Yes" means the snippet runs there as written, per the cited doc. Everything in the "paid" rows needs the host to pay, not us.

| Host | iframe (b) | script widget (a) | badge `<img>` (c) | link / MD (e)(f) | Source and limits |
|---|---|---|---|---|---|
| **Plain HTML** | Yes | Yes | Yes | Yes | No limit unless the site sets its own CSP **[guess: most SME sites set none]** |
| **WordPress, self-hosted** | Yes | Yes | Yes | Yes | Admin/editor roles can paste scripts and iframes in a Custom HTML block. Lower roles and multisite strip them (`unfiltered_html`) **[guess, from general WP knowledge, doc fetch returned nothing]** |
| **WordPress.com** | Paid plan with hosting features only | Paid plan with hosting features only | Probably yes **[guess]** | Yes (a link) | `iframe`, `script`, `embed`, `form`, `style`… are stripped on the free plan and appear only on a paid plan with hosting features activated **[src: wordpress.com custom HTML block]** |
| **Wix** | Yes via "Embed a site" (URL) or "Embed HTML" | **Partly.** Renders but inside a sandboxed iframe, cannot resize or touch the page | Yes (image) **[guess]** | Yes | Both Wix embeds are iframes, HTTPS only, not responsive, no page access, some sites refuse embedding **[src: support.wix.com embedding article, Wix HTML element docs, Usercentrics note]**. Site-wide head/body custom code exists **[src]**, plan requirement **not verified** |
| **Webflow** | Yes | Yes (runs in the page) | Yes | Yes | Code Embed and custom code need a paid Site plan or a paid Workspace plan **[src: help.webflow.com custom code embed]**. The Webflow page I wanted (`33961332609811`) returned 404 or 403, I used the search-result snippets |
| **HubSpot CMS** | Yes | Yes | Yes | Yes | Scripts and iframes can go in Custom HTML or rich-text source view, or in per-page head/footer HTML **[src: HubSpot community answer, not the official doc]**. Official page confirms page-level and domain-level code snippets exist, availability varies by subscription and content type **[src: knowledge.hubspot.com use-code-snippets]** |

## CSP and iframe-blocking limits
| Limit | Who sets it | Effect | What we do |
|---|---|---|---|
| `X-Frame-Options` / `frame-ancestors` on **our** page | Us | If set to deny or same-origin, every iframe embed shows a blank box | Don't set `X-Frame-Options` on `/embed`. Set `frame-ancestors *` or a partner list. Verified we send neither header today **[ran]** |
| `frame-src` / `child-src` / `default-src` on the **host** site | Host | Host blocks any iframe from `HOST` | Tell partner to allow our origin. Wix says some sites can't be embedded and there is no workaround inside Wix **[src]** |
| `script-src` on the host | Host | `widget.js` blocked | Same. Offer the iframe as fallback |
| `connect-src` on the host | Host | Only matters for an in-page widget that `fetch`es our API. The iframe path avoids it | Prefer iframe loader |
| `img-src` on the host | Host | Badge blocked | Same. Rare **[guess]** |
| Mixed content | Host is https | An `http` demo origin is blocked | Demo must run on https (Vercel, ngrok, Cloudflare tunnel). Wix shows only HTTPS **[src]** |
| Third-party storage partitioning | Browser | Cookies and localStorage in the iframe may not persist | Stateless iframe, state in URL or store **[guess]** |
| Ad blockers | User | Might block a third-party script, name it neutrally | **[guess]**, not tested |

## Shared backend needs (summary)
| Need | Used by | Hours |
|---|---|---|
| Report store + `POST /api/report` + `GET /r/:id` | e, c, f, d(read) | 1.25 |
| Headers via `next.config.mjs`: frame-ancestors on `/embed*`, CORS on `/api/public/*` | a, b, d | 0.25 |
| Rate limit + daily cap on anything that calls Claude | a, b, d | 0.5 |
| `partner` query/param carried into the report and logs | a, b, e | 0.25 |
| `/embed` layout with `postMessage` height | a, b | included in b |

## Security, privacy, abuse (short)
- Every public analyze call spends Claude money and scrapes a third-party site. Add the rate limit **before** sharing a widget link. **[guess: not measured; cost per run is OpenCode's focus]**
- Reports hold scraped business data. Make ids random, set `noindex`, add delete, expire. Whether a page about a sole trader is personal data under GDPR depends on the site content. That is a legal call for the team **[guess]**.
- The widget loads from our origin on a third-party page: the partner should mention it in their privacy notice. We set no cookies and run no tracking **[design choice, not built]**.
- The badge is a public statement about a company. Label it an estimate and link the reasons.

## Sources (checked 2026-12-10)
- Wix, embed a site or widget: https://support.wix.com/en/article/wix-editor-embedding-a-site-or-a-widget
- Wix, HTML element is a sandboxed iframe: https://support.wix.com/en/article/wix-code-working-with-the-html-element and https://dev.wix.com/docs/velo/velo-only-apis/$w/html-component/introduction (search snippet only)
- Wix, iframe sandboxing update: https://support.wix.com/en/article/updates-to-iframes-and-custom-elements
- Usercentrics note on Wix HTML embeds: https://wix-support.usercentrics.com/hc/en-us/articles/26257829539356-How-can-I-open-the-CMP-from-an-HTML-Embed (snippet only)
- WordPress.com Custom HTML block: https://wordpress.com/support/wordpress-editor/blocks/custom-html-block/
- Webflow custom code embed: https://help.webflow.com/hc/en-us/articles/33961332238611-Custom-code-embed (snippet only, page itself not readable)
- HubSpot code snippets: https://knowledge.hubspot.com/website-and-landing-pages/use-code-snippets-with-hubspot-content (read via Agent Reach)
- HubSpot community, scripts/iframes: https://community.hubspot.com/t/embedding-elements-from-other-websites-into-hubspot/11263 (snippet only, vendor community, not official)
- MDN `frame-ancestors`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors
- MDN CORS: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
- Claude Code skills: https://code.claude.com/docs/en/skills (read via Agent Reach)
- Our backend shape: `origin/tender-match` files `docs/api.md`, `app/api/profile/route.ts` (commit 4cfc56e)

## Recommendation for the 6-hour build
1. Build `/embed` first (iframe page, `frame-ancestors *` on that route only). It is the widget, the Wix path and the demo screen at once.
2. Add the 20-line `widget.js` loader (`scratch/kiro2/widget.js` is a working start) and show the partner's page pasting one `<script>` line in the demo.
3. Add the report store and `/r/:id` before the badge. Badge, Markdown hand-off and API read all hang off it.
4. Ship the SVG badge (`scratch/kiro2/badge.mjs`, 10 lines) labelled "Funding fit (estimate)", linking to the report.
5. Put rate limit and daily cap on every endpoint that calls Claude before any public link goes out. Skip the open API and the Claude skill unless an hour is left.

## Ran and saw
- Fetched `origin`. Read `HANDOFF.md`, `CLAUDE.md`, `docs/ideation.md`, and `docs/api.md` plus the profile route from `origin/tender-match`.
- Exported `tender-match` to `/tmp`, `bun install` (41 packages), started `next dev`. `curl -D -` on `/` returned 200 with no `X-Frame-Options` and no `Content-Security-Policy` header. Dev mode only.
- Badge generator: 4 SVGs written, all pass `xmllint --noout`. QuickLook rendering of the 82/100 badge showed a two-colour pill with legible text (a faint seam where the two rects meet, cosmetic).
- `widget.js` passes `node --check`.
- Read the Wix, WordPress.com, MDN and Claude Code skills pages, and the HubSpot code-snippets page via Agent Reach.

## Inferred
- Wix `<script>` in an Embed HTML box runs in a sandboxed iframe, so the loader renders inside the box and cannot resize it. Based on Wix's doc that these elements are iframes without page access.
- iframe-as-widget is cheaper than an in-page widget because it avoids CORS and host CSS.
- Effort hours throughout. Chamber and consultant value statements.
- WordPress.com free plan allows `<img>` (the doc excerpt was truncated). Self-hosted WordPress behaviour for admins versus lower roles.
- Fragment-encoded reports exceed practical URL length for 5 matches.

## Not verified
- Nothing was rendered in a real browser inside Wix, Webflow, WordPress or HubSpot. No test iframe or script was loaded on any host page.
- `widget.js` was only syntax-checked, not run. The `gc:height` message is not emitted by any page yet.
- Production Next.js headers (I tested `next dev`).
- Webflow's official page (404/403) and the HubSpot Custom HTML claim (community post, snippet only). Wix site-wide custom code plan requirement.
- Hosting choice and whether its disk persists. Free-tier limits of any KV store.
- Anything legal (GDPR for public reports about sole traders, badge as endorsement).
- Whether ad blockers or host CSPs block `HOST`. No partner site was available to test.
- Skill marketplace distribution.
