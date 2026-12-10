# Market and go-to-market — URL in, profile or score out

Checked 2026-12-10. Branch `research/grok`. Prices are what a page showed that day, or a named secondary page. Vendor marketing lines are marked **vendor claim**. This is not a decision to build grants. It is the commercial map around "paste a company URL, get a profile, a score, or a recommendation."

Question from the handoff: who already does this, who pays, how they reach people, what a customer can install, and which lens a 6-hour build can credibly occupy.

## How to read the money

Three businesses share the input and almost nothing else.

| Business | Buyer | What "paste a URL" is for | What they will not give you |
|---|---|---|---|
| Sales enrichment | GTM engineer, SDR, agency | A row in a list: firmographics, email, tech, a reason to write | A public page a founder can correct |
| Website grader | Marketer, dev, agency pitching a client | A number and a fix list, often before signup | What the company does, or what it can apply for |
| Grant finder | SME, nonprofit, Verein, Förderberater | Programmes that might fit | A free, account-less URL flow in German. The closest ones gate it |

Paid demand is loudest in sales enrichment. Launch noise in the last 90 days is almost all graders. The open seat in this room is funding, packaged like a grader.

## 1. Enrichment (domain or URL to a company record)

| Tool | Input | Output | Who pays | Price (source) | How they reach people | What the customer installs |
|---|---|---|---|---|---|---|
| Clearbit / HubSpot Breeze | Domain or CRM record | 100+ B2B fields **(vendor claim)**; visitor reveal on some plans | Marketing and sales teams already on HubSpot | No standalone checkout. Secondary writeups (6 Nov 2026, [sponasales](https://sponasales.com/blog/clearbit-pricing); 2 Oct 2026, [supered.io](https://www.supered.io/blog/clearbit-pricing/)) say `clearbit.com/pricing` redirects home and enrichment ships inside paid Hubs. Per-credit dollars disagree across those articles, so none are quoted here | HubSpot sales and the HubSpot product. Not a public paste box | HubSpot tracking script on the customer's site (visitor ID). Not a "your score" badge |
| Apollo | Domain, website URL, or LinkedIn company URL | Company record. API docs: 1 credit per company ([docs](https://docs.apollo.io/reference/organization-enrichment), page dated 1 Dec 2026 in search) | SDR / recruiter seats | **Not opened by me.** Three secondary reads of `apollo.io/pricing` agree: Free; Basic $49/seat/mo annual or $65 monthly; Professional $79 or $99. Org tier went custom by late Nov 2026. Sources: [PulseSignal](https://getpulsesignal.com/pricing/apollo) checked 9 Dec 2026; [noon.ai](https://www.noon.ai/blog/articles/430-apollo-io-pricing-2026) 23 Oct 2026; [ReachStream](https://resources.reachstream.com/apollo-io-pricing/) 5 Dec 2026 | Self-serve, free plan, 14-day trial on paid | Inbound add-on (visitor ID, form enrich) quoted by noon.ai at $119/mo annual. Not re-opened |
| Diffbot | URL to Extract, or a Knowledge Graph query | Structured page or org entity | Developers and data teams | **Not opened by me.** Aggregators of `diffbot.com/pricing` agree: Free 10k credits/mo; Startup $299/mo; Plus $899/mo; Enterprise custom. [PulseSignal](https://getpulsesignal.com/pricing/diffbot) checked 7 Dec 2026; [UMA](https://umatechnology.org/platforms/diffbot/pricing/) says 7 Oct 2026 | Self-serve API, docs, free tier | API only. Nothing for the analysed company's own site |
| Apify actors | List of domains | Firmographics, emails, tech, sometimes hiring/ATS. Quality unknown | Whoever runs the actor (often a GTM freelancer) | Store prices in search snippets, 10 Dec 2026, not full page reads: [rt-solutions](https://apify.com/rt-solutions/company-enrichment-by-domain) from $1.75–2.50 / 1,000; [swillz](https://apify.com/swillz/company-website-enrichment) from $0.65 / 1,000; [forevertools](https://apify.com/forevertools/company-website-enrichment) $2 / 1,000; [inovaflow](https://apify.com/inovaflow/company-enrichment/pricing) from $10 / 1,000. Actor user counts in those snippets are tiny (0–7) | Apify Store marketplace. Free Apify credit (~$5/mo) is the trial | Actor API. No widget |

## 2. Sales-research agents

Clay's own pricing page was opened 10 Dec 2026: <https://www.clay.com/pricing>.

| Plan on the card | Shown price | Included at the low end of the card |
|---|---|---|
| Free | $0 | 500 actions/mo, 100 data credits/mo, Claygent, bring-your-own API key, unlimited seats |
| Flex | $50/mo, monthly only | 3,000 actions, 500 data credits |
| Launch | $167/mo on the annual toggle | FAQ on the **same page** says Launch starts at $185/mo. $185 × 0.9 = $166.50, so $167 is the annual figure. 15k actions, 2,500 data credits at the start of the tier |
| Growth | $446/mo on the annual toggle | FAQ says from $495/mo. Same 10% reading. Adds CRM sync, webhooks, HTTP API, **website de-anonymization** |
| Enterprise | Custom | SSO, credit budgets, strategist |

Claygent (web research on a row) is on every plan, including Free. Website de-anonymization, webhooks and HTTP API start at Growth. A Clay Agent plugin (API / CLI / MCP) is listed on every plan. There is no "embed our score on your marketing site." The script, if de-anonymization uses one, sits on the **seller's** site to name visitors. Install method was not opened.

| Tool | Input | Output | Who pays | Price | Reach | Install |
|---|---|---|---|---|---|---|
| Clay | Domain column, then Claygent reads the site | Custom columns, fit notes, sequencer | GTM team or the agency that runs Clay for them | See table. Unlimited seats. Data credits are the meter; own API keys skip data credits and still spend actions (FAQ on the pricing page) | Self-serve trial, then a heavy operator community (X workflows, agencies). Not a consumer paste box | Webhook + HTTP API on Growth. MCP/CLI. No public report page |
| Unify | Prompt, plus their company graph | Lists, sequences, signals | Seller seats | **Not opened.** [Revexa](https://revexa.io/en/blog/unify-vs-clay) 15 Oct 2026, citing Unify's pricing page: Base $20 and Pro $60 per seat/mo; Business custom. Relaunch as "Claude for outbound" dated there as 24 Jun 2026, **outside** the last 90 days. Website intent called out as Business-only | Self-serve seats; signal plays on the sales tier | Not verified. Likely a site script for intent, only on the custom plan per that article |
| Origami | Plain-English prompt; can run inside Claude, ChatGPT, Grok | Lead lists and outreach | Small sales team | **Not opened.** [digitalmarketingsupermarket](https://digitalmarketingsupermarket.com/blog/origami-vs-clay-apollo-instantly-lemlist-heyreach-amplemarket/) 8 Dec 2026: $99 / $299 / $499 per month, unlimited members, usage on top, 7-day card trial. MCP and API claimed | Self-serve plus inside the model chats | MCP/API. No customer-site widget described |

X, 9 Dec 2026: Kenny Damian (@Kenny_GTM) describes a Clay workflow whose competitor check is "a Claygent reads their website." The quoted article post shows 35,228 views. Sales people still teach each other to point an agent at the site. <https://x.com/Kenny_GTM/status/2130772704160878893>

## 3. Website graders and audit widgets

| Tool | Input | Output | Who pays | Price | Reach | Install |
|---|---|---|---|---|---|---|
| PageSpeed Insights | URL, no account | Lab scores and diagnostics | Nobody. Google funds it | Free. Page opened 10 Dec 2026: headline "Make your web pages fast on all devices", field "Enter a valid URL", button "Analyze". <https://pagespeed.web.dev/> | Google's own docs and every dev who screenshots a score | None. The report URL is the share object |
| HubSpot Website Grader | URL | Speed / SEO style report | HubSpot, via the email | `https://website.grader.com/` returned the title "Website Grader - Check your Pages for Speed and SEO". The form did not render in a text fetch (JS). Treat the live UI as **not verified** | Classic lead magnet. A 2026 sibling, AI Search Grader, is described as free in exchange for an email ([techunit.io](https://techunit.io/blog/hubspot-ai-search-grader), no publish date on the extract) | The paid product's tracking script is separate. The grader itself is a hosted report |
| BuiltWith | Domain | Tech profile, current and historical **(vendor pattern)** | Sales and agency teams who need lists, not the one-off lookup | **Not opened.** [positioniseverything](https://www.positioniseverything.net/tools/builtwith/pricing/) says builtwith.com on 29 Sep 2026: Free (10 detailed lookups/day), Advanced $144/yr, Basic $295/mo, Pro $495/mo, Team $995/mo | Free lookup + Chrome extension, then a list product | Extension and API on paid. No badge |
| Wappalyzer | URL or extension | Tech list | Same buyer as BuiltWith | **Not opened.** [DEV.to](https://dev.to/justaduck_246c07523b5cd0d/what-does-it-cost-to-detect-the-tech-stack-of-10000-websites-builtwith-vs-apify-tools-2026-3pi5) 8 Dec 2026: 50 free lookups/mo; $250/mo for 5,000; $450/mo for 20,000 plus API credits | Extension + self-serve | Extension, API |
| Hunter Domain Search | Domain | Emails found on or inferred for that domain | SDR, founder, agency | Search extract of <https://hunter.io/pricing> (several Nov 2026 writeups quote the same grid): Free 50 credits/mo; Starter $49/mo or $34 annual; Growth $149 or $104; Scale $299 or $209. 1 credit per email found, 0.5 to verify. **Page not opened by me** | Self-serve, unlimited users, API, Chrome. The free lookup is the ad | API. Bulk domain search. Not a widget on the target's site |
| 2026 micro-graders | URL, usually no account | Score, roast, or fix list | Almost no one yet. A few charge for the long report | See the 90-day list | Product Hunt, X reply threads, "paste yours below" | Public report link. Paid PDF on some. No script-tag business |

## 4. Grant finders

| Tool | Input | Output | Who pays | Price (opened unless noted) | Reach | Install |
|---|---|---|---|---|---|---|
| Granter QuickMatch / Grants Radar | **Company website** for the free sample. Then a sales call | A few opportunities; paid tier adds eligibility and deadline alerts | SME, association, or the consultant who watches clients | Opened <https://granter.ai/grants-radar> 10 Dec 2026. QuickMatch: Free, "Just enter your company website", "see a few opportunities". Grants Radar: **€100/month**, contact sales, up to 3 users and 3 projects. AI Grant Consultant **€1,500 + success fee** is from the search extract of <https://granter.ai/pricing> the same day, **page not fully read** | Free URL sample, then sales. Page explicitly sells to consultants and accountants who track calls per client | None seen. No script, badge, or Zapier |
| GrantBite | Account, then website crawl is a named feature | Search, match, writer, tracker. Database "10,000+ funding programs" **(vendor claim)** | Founder or the funding team | Opened <https://www.grantbite.com/en/pricing> 10 Dec 2026. Annual toggle: Starter **$69/mo**, Professional **$179/mo**, Scale **$719/mo**, excl. VAT. Monthly list prices on the same page: $89 / $229 / $899. Credits 600 / 2,000 / 6,000. Extra credits $32.90 / 1,000 on the higher tiers. Feature names on the page include "Website crawl & program matching" and "Website crawl & summary". Which plan unlocks crawl was **not marked** in the extract | Self-serve signup. Professional has "Start free trial" | None seen |
| Reflecta Fördermittelkompass | **Not a URL.** FAQ: legal form, field, location, project text. Search profile per organisation | Match buckets (recommended / partial / no), then an application draft | Verein, commune, company, or a Berater with one profile per client | Opened <https://foerdermittelkompass.reflecta.org/> 10 Dec 2026. Companies: Basic **€75/mo** or €750/yr; Pro **€150/mo** or €1,500/yr; Navigator **€285/mo** billed as €2,850/yr only. Gemeinnützig: €35 / €60 / €95 per month on the same cards. +19% VAT. 14-day trial, no card. **Vendor claim:** 14,000+ programmes DE/AT/EU. The 70% time and 40% success lines are "Nutzer:innen berichten"; the FAQ says they do not measure every submitted application | Self-serve, plus an info session **today** (10 Dec 2026, 11:00, Eventbrite link on the page). Consultant motion is a first-class audience: one Suchprofil per Mandant, share by link or PDF | Link share and PDF on Pro and Navigator. Not a script tag. Basic has sharing off |
| GrantFlow (name collision) | Varies | Varies | Varies | Three different products showed up. [grantflow.ca](https://www.grantflow.ca/) Canadian matcher, price not on the extract. [grantflow.ai](https://grantflow.ai/) researcher drafts, waitlist, GitHub repo archived 20 Mar 2026. [ohiograntflow.com](https://ohiograntflow.com/) US, plans from $10/mo in a 28 Oct 2026 page. [grantflowtemplates.com](http://grantflowtemplates.com) via X @GrantFlowHQ: templates at $19/mo. **None is a German URL-to-grant tool** | — | — |
| US/UK grant SaaS (context only) | Org profile or a pasted solicitation, rarely a company URL | Drafts and trackers | Nonprofits and SBIR founders | Secondary, 16 Oct–2 Nov 2026: Instrumentl from about $299/mo annual ([quillify](https://quillify.ai/best-grant-writing-software)); Grantable from $50/mo; Granted AI from $29/mo ([aitoolsbakery](https://aitoolsbakery.com/blog/best-ai-grant-tools-for-startups/)). Not DACH SME tools | Self-serve or sales | Grantable agency add-on cited at $300/mo in a pricing index. Not re-opened |

Official German finder (Förderdatenbank des Bundes) was **not opened** in this pass. The team's ideation note says filter finders only help if you already know the programme. That is a team claim, not re-checked here.

Reflecta's own page is the cleanest local comparable, and it refuses the URL shortcut: the AI "needs" a written organisation and a written project. Granter is the one that invites the URL, then hands you to sales.

## 5. Last 90 days (11 Sep 2026 – 10 Dec 2026)

No new German "paste your URL, get grants" product showed up in this sweep. What launched is graders.

| When | What | Source |
|---|---|---|
| 22 Sep 2026 | nuking.site on Product Hunt. Paste URL, Lighthouse plus a roast, full report $10. Maker asks commenters to paste a URL | <https://www.producthunt.com/products/nuking-site> |
| 16 Oct 2026 | A.S.S. Score on Product Hunt. Paste URL, 0–100 "AI slop" score, full report $6 | <https://www.producthunt.com/products/a-s-s-score> |
| 21 Nov 2026 | StitchSEO on Product Hunt. 49 checks, A–F, no signup, includes whether AI crawlers are allowed | <https://www.producthunt.com/posts/1325525> |
| 4 Dec 2026 | DreamingAisles SEO and Website Audit on Product Hunt. No signup, 10 free audits/day, AI-search checks (`llms.txt`, bots) | <https://www.producthunt.com/posts/1342599> |
| ~8 Dec 2026 | Show HN: BotZero. Domain in, which AI bots `robots.txt` blocks; $9/mo to block them. "2 days ago" on the HN page when searched 10 Dec | <https://news.ycombinator.com/item?id=50788719> |
| 8 Dec 2026 | LaunchIt lists "Website Grader by Toolsbox", no signup, AI-crawler checks | X @launchitfast, post 2130093752631083462 |
| 9 Dec 2026 | Founder Roast. "Paste your URL… brutal 45-second conversion audit… Roast yours free (no signup)" | X @gideon_dacritic, post 2130662610102358253 |
| 10 Dec 2026 | Reflecta runs a public info session, "Passende Fördermöglichkeiten finden in Minuten" | Eventbrite link on the Reflecta homepage |
| 9 Dec 2026 | GRANTfinder promoted as a **library database** webinar (British Library / BIPC), not a URL tool | X @TheFundingGame, post 2130733704624697346 |

Older but still the pattern people copy: Show HN threads from 2025 (outside the window) for investor matchers that accept a deck **or a site** (Evalyze, Investor Match) and for LeadsFromURL (product URL to Reddit intent). They did not become category leaders in this search. Mira, an open-source company-research agent, was Show HN on 29 Sep 2025, also outside the window. <https://news.ycombinator.com/item?id=45417064>

## 6. Complaints people actually wrote

| Complaint | Where | What it means for us |
|---|---|---|
| Clay as a data reseller burns credits; bring your own key or scrape the site first | Reddit r/coldemail, 16 Feb 2026, <https://www.reddit.com/r/coldemail/comments/1r6jymv/is_clays_waterfall_enrichment_actually_worth_it> and 29 Nov 2025, <https://www.reddit.com/r/coldemail/comments/1p9l89h/how_you_can_get_verified_emails_for_000075_each/>. A 26 Aug 2025 post "Clay was too expensive" sits at score 415, outside the window, same complaint | The sales lens is not "nobody built it." It is "the good tool feels expensive." A hackathon clone will not win on price against people who already bring their own model key |
| Clay's FAQ spends a section on credit anxiety | clay.com/pricing, opened 10 Dec 2026: plans "sized… to reduc[e] anxiety about how usage impacts spend" | Vendor confirms the complaint |
| Funders are tired of AI-written applications. "Relying on AI to offer grant expertise is a risky proposition." | Reddit r/grants, 28 Oct 2026, thread on grantible.co, <https://www.reddit.com/r/grants/comments/1xi1qcf/comment/19rtnvongvfnm/> | Do not demo an application writer. Match and explain. Let a human file |
| Grader makers say the same thing: people bounce off 40-page PDFs and signup walls | PH maker comments for nuking.site, StitchSEO, SiteGrader (SiteGrader launch is Apr 2026, outside the window) | The result has to be one screen, before an account |

Not found in this pass: a Reddit or HN thread that names GrantBite, Granter, or Reflecta and says the matches were wrong. Absence is not a clean record. Also not found: a viral X post in the last 90 days of a German founder pasting a URL into a grant tool.

## 7. Five "paste a URL, get a result" tools, and why they spread

These five are the distribution pattern. Granter QuickMatch has the right input and does not spread this way.

| # | Tool | Why it spreads |
|---|---|---|
| 1 | PageSpeed Insights | Google is the channel. No account. One score a freelancer can drop in a redesign pitch. Opened live today |
| 2 | BuiltWith (and Wappalyzer's extension) | One qualifying fact (the stack) that an SDR or agency repeats all day. Free single lookup, Chrome Web Store, paid only when you want the list. Prices are secondary, behaviour is the point |
| 3 | Hunter Domain Search | Domain in, emails out, 50 free credits. The result is usable in the next hour, so people show colleagues. API lets other tools resell the same gesture |
| 4 | HubSpot grader family | The number is the ad. Email comes after the score, and a partner network re-runs it on client sites. The 2026 text fetch of website.grader.com did not prove the form still works; the pattern is older than this repo and still copied by every PH grader below |
| 5 | The 2026 roast graders (nuking.site, A.S.S. Score, StitchSEO, DreamingAisles, Founder Roast) | They spread **on launch day** because the maker replies to anyone who pastes a URL, the score is slightly mean, and there is no signup. Individual products are small (PH follower counts in the snippets are 0–3). The mechanic is proven anyway |

Shared mechanics, in the order they matter:

1. The result arrives before the account.
2. There is one number, or one short list, that survives a screenshot.
3. The person pasting is often not the economic buyer. They are a dev, an agency, or an SDR running the tool on someone else's site.
4. Distribution sits somewhere the vendor does not own: Google, the Chrome Web Store, a reply thread, a HubSpot partner.

Granter QuickMatch (opened today) is the funding product that copied step 1 only. The next button is "Contact sales" at €100/month. That is why it is a sales demo, not a thing people paste in a chat.

## 8. What a customer can put on their own site

Almost none of these products let the **analysed** company embed the analysis.

| Surface | Who actually has it | Use in a 6-hour build |
|---|---|---|
| Script on the customer's site | HubSpot / Breeze and Apollo inbound, for **identifying visitors**, not for showing a grant score. Clay website de-anonymization on Growth, install steps not opened | Skip. Wrong job, and a tracking pixel is a GDPR conversation |
| Public report URL | PageSpeed, the roast graders, Reflecta link-share on Pro (€150/mo) | **This is the embed.** A link the audience can open |
| PDF / Markdown handoff | Reflecta (PDF). Ideation doc already wants Markdown for a human or for Claude | Nice if the report page has a download. Not the demo |
| Badge ("scored by us") | Claimed by old SEO widgets. Not seen on Granter, GrantBite, or Reflecta | Skip |
| iframe widget | Not found in this sweep | Skip |
| API | Diffbot, Apollo, Hunter, Apify, Clay Growth, Origami (claimed) | Skip for the demo. A route that returns JSON is ten minutes if the page already exists; a developer programme is not |
| Zapier / marketplace | Apify Store; Clay's integration directory | Skip |
| Plugin inside Claude / ChatGPT / Grok | Origami (claimed MCP). Clay's MCP/CLI. Ideation already lists a downloadable skill as later | Mention in "what's next." Do not build the marketplace listing today |

## 9. Three gaps a 6-hour build can fill

| Gap | Why it is real | Why 6 hours can touch it | What not to pretend |
|---|---|---|---|
| 1. URL to a German company card the user can correct, then 3 programmes with why / what's missing / deadline | Reflecta, the strongest local product, starts from a form, not a URL. Granter starts from a URL and stops at a sales form. GrantBite crawls but charges from $69/mo and sits behind an account. Filter databases assume you know the programme name (team ideation; Förderdatenbank not re-opened) | One fetch, one model call, a confirm step, a hardcoded shortlist the team can defend on stage | "10,000 programmes" or an eligibility verdict. GrantBite and Reflecta already claim the database. You will lose a comparison on coverage |
| 2. A public link a Berater can open in the meeting | Graders spread because the report is the share. Reflecta already sells link and PDF share, but only after the profile is typed and, for sharing, on Pro at €150/mo. The missing moment is: client says the domain, the card is on screen | The report route is the whole product surface. No login for the demo | A script tag, badge, iframe, or Zapier. Section 8 is the reason |
| 3. Forschungszulage as a separate yes/no on that same card | US grant SaaS (Instrumentl, Grantable, Granted) does not know it. SEO graders do not know it. German finders bury tax credits under filters. The team has done Fördermittel work since 2009 (ideation.md) | A handful of questions the page can or cannot answer (R&D words, tech hire, location), plus a written "this is a screen, not tax advice" | A benefit calculator or a filed application. Reddit's grant readers already punish AI that sounds like advice |

### Which lens has the demand

| Lens | Demand evidence | Supply | 6-hour call |
|---|---|---|---|
| Sales signals (enrichment, hiring-as-a-trigger, visitor ID) | **Most money.** Clay's pricing page, Apollo's seat prices, Hunter's credit grid, and a 9 Dec X post still teaching Claygent-on-the-website. Complaints are about the bill | Crowded and defended by data contracts | Do not build. You would be a worse Clay row |
| Tech stack | BuiltWith and Wappalyzer price lists, Apify actors, Chrome extensions | Crowded. Free for one site | Do not build. A side column at most ("site runs WordPress") if the fetch already shows it |
| Website / SEO / AI-crawler grade | **Most launches** in the last 90 days. Six products in section 5 | Flooded with free no-signup clones this quarter | Do not lead with this. Steal the packaging only |
| Compliance (cookies, imprint, AI Act) | Real German agency work, but Cookiebot / Usercentrics already own the embed | Mature widgets | Out of scope for the demo. A disclaimer line is enough |
| Hiring signals | Clay sells job-change signals from Launch up. Needs job boards, not the homepage | Data vendors | Skip |
| **Funding** | **Least public noise, best fit.** Local prices are €75–285/mo (Reflecta) or €100/mo plus a €1,500 success-fee engagement (Granter extract) or $69–719 (GrantBite). Buyers in the Reflecta copy include the Berater, the SME, and the Verein. The complaint worth designing for is "AI grant text gets binned", not "there is no tool" | URL-first, account-less, German, confirmable: not found | **Build this lens.** Package it like PageSpeed: one card, no account, a link you can hold up |

## Recommendation for the 6-hour build

1. Demo one lens: funding. Sales enrichment has more budget and more incumbents. Graders have more launches and no wedge. The room has a Fördermittel consultant and a 2-minute live URL.
2. Copy Granter's input (the website) and Reflecta's output shape (fits / partial / does not fit, and a reason), and stop before their application writer. Reddit r/grants (28 Oct 2026) is the reason: funders treat AI applications as slop.
3. The distribution object is a public report link with a score or three matches, no login. That is how PageSpeed and the 2026 graders move. Script tags, badges, iframes, Zapier and a Claude plugin are a later slide, not this afternoon.
4. If someone asks about price, the honest comparables are Reflecta from €75/mo for companies, Granter QuickMatch free then €100/mo and a sales call, GrantBite from $69/mo. Charge nothing today. Do not imply you cover 14,000 programmes.
5. Put Forschungszulage on the card as a screen with a disclaimer, fed by what the site actually says. It is the line US tools and SEO graders do not have, and it uses the expertise already in the team.

## Ran and saw

- Opened Clay pricing and read Free / Flex / Launch / Growth / Enterprise, including the FAQ that quotes $185 and $495 against cards showing $167 and $446. <https://www.clay.com/pricing>
- Opened Granter Grants Radar: QuickMatch is free and asks for the company website; Grants Radar is €100/month via contact sales. <https://granter.ai/grants-radar>
- Opened GrantBite pricing: $69 / $179 / $719 per month on the annual toggle, website crawl named as a feature. <https://www.grantbite.com/en/pricing>
- Opened Reflecta Fördermittelkompass: form-based profile, not a URL; company prices €75 / €150 / €285 per month; link and PDF share; info session dated 10 Dec 2026. <https://foerdermittelkompass.reflecta.org/>
- Opened PageSpeed Insights: URL field, no account, score promise. <https://pagespeed.web.dev/>
- Fetched `https://website.grader.com/`: title only, form not in the text response.
- Searched the web, Product Hunt and Hacker News pages, Reddit threads cited above, and X posts since 2026-09-11 (keyword pass returned the Clay, GRANTfinder, Founder Roast and LaunchIt posts quoted).

## Inferred

- $167 and $446 on Clay's cards are the annual rates, because the same page's FAQ says $185 and $495 and the product advertises 10% off annual. Not confirmed by toggling the UI.
- GrantBite's crawl feature is available on paid plans generally. The extract did not show a per-plan lock.
- The grader launches are a commodity wave. Follower counts in the PH snippets are a weak popularity measure, but six similar launches in one quarter is enough to call the category crowded.
- Funding is the right lens for **this** team and **this** demo. It is not the largest market. Sales enrichment is.
- A Berater channel is the later go-to-market, because Reflecta and Granter already sell that way and the team has done the work since 2009. The hackathon itself only needs the live URL.

## Not verified

- Apollo, Diffbot, BuiltWith, Wappalyzer, Hunter, Unify and Origami pricing pages were not opened. Figures are from the secondary URLs dated in the tables.
- Granter's €1,500 + success fee page was not fully read.
- Förderdatenbank des Bundes was not opened.
- Whether Clay's "website de-anonymization" is a script tag.
- Whether GrantBite's website crawl works on a German SME site, or what it costs in credits.
- Match quality for Granter, GrantBite or Reflecta. No user complaint thread was found, and no product was run.
- Live UI of website.grader.com beyond the HTML title.
- Any revenue, traffic, or "14,000 programmes" figure. Those are vendor claims.
- Legal fitness of scraping a prospect's site. That is the other research file's job.
