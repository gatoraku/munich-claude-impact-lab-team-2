# Profile taxonomy, analysis lenses and legal guardrails (Kiro)

Branch `research/kiro`. All source checks dated **2026-12-10**. Legal text below is research for a prototype, **not legal advice**. Items marked **(guess)** come from my memory or inference and were not checked against a source today.

Source key (used as [S#]):

| ID | Source | How I read it |
|---|---|---|
| S1 | https://www.gesetze-im-internet.de/ddg/__5.html (DDG §5, Impressum duty) | full text |
| S2 | https://www.gesetze-im-internet.de/urhg/__44b.html (UrhG §44b, text and data mining) | full text |
| S3 | OLG Hamburg 5 U 104/24, 10 Dec 2025 (LAION), = GRUR 2026, 398: https://staemmler.legal/rechtsprechung/olg-hamburg-5-u-104-24/ | read full case summary via Agent Reach |
| S4 | https://gdpr-info.eu/art-14-gdpr/ (GDPR Art. 14) | full text |
| S5 | https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50 (AI Act Art. 50) | full text |
| S6 | Art. 50 timing: https://digital-strategy.ec.europa.eu/en/policies/guidelines-ai-transparency-obligations and https://www.bakerbotts.com/thought-leadership/publications/2026/september/eu-ai-act-article-50-transparency-obligations-go-live | search snippets only |
| S7 | EDPB Guidelines 03/2026 on web scraping (draft, consultation to 30 Oct 2026). PDF read via Agent Reach: https://www.dirittobancario.it/wp-content/uploads/2026/07/EDPB-guidelines-web-scraping.pdf ; law-firm summary: https://asshoff.legal/artikel/edpb-guidelines-03-2026-webscraping-generative-ki-dsgvo.html | read PDF body |
| S11 | W3C TDM Reservation Protocol (TDMRep) Community Group: https://github.com/w3c/tdm-reservation-protocol | read repo README via Agent Reach |
| S8 | CJEU C-30/14 Ryanair v PR Aviation: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex:62014CJ0030 | search snippets only |
| S9 | Handelsregister 60 requests/hour: https://www.ihk.de/koeln/hauptnavigation/recht-steuern/gefahr-missbrauch-registerdaten-5644100 | search snippet |
| S10 | My probe: `docs/research/scratch/kiro/probe-output.txt` | ran it |

---

## 1. What can be extracted (signal catalogue)

Reliability = how likely the value is correct *as a statement about the company today*: **H** legally required or machine-observable, **M** marketing claim, usually right but unverified, **L** often stale, ambiguous or absent. PII: **P** = may contain personal data (see section 4).

| # | Signal | Where it appears | Rel. | PII | Feeds lens |
|---|---|---|---|---|---|
| 1 | Legal name, legal form, address, register court + number, VAT ID | Impressum. Mandatory for business sites under DDG §5 [S1] | H | – | core, funding, compliance |
| 2 | Authorised representatives (Geschäftsführer) | Impressum, mandatory for legal entities [S1] | H | **P** | core (needed for application forms) |
| 3 | Contact channels, DPO contact | Impressum, privacy policy, footer | H | P | compliance, positioning |
| 4 | One-liner / value proposition | Home hero, `<title>`, meta description, OpenGraph, JSON-LD `Organization` | M | – | positioning, core |
| 5 | Products / services / features | Product pages, nav, docs | M | – | positioning, rnd, funding |
| 6 | Target customers, industries, segments | Solutions pages, case studies | M | – | positioning |
| 7 | Customer proof: logos, case studies, testimonials | Home, customers page | L (logos outlive contracts) | P (named quotes) | positioning |
| 8 | Pricing model and numbers | Pricing page. Often "contact sales" in B2B | H when shown, often absent | – | positioning |
| 9 | Founding year, story, mission, location(s) | About page, footer "©", Impressum | M | – | core, funding |
| 10 | Team size and roles | Team page, About. Names/photos/bios are personal data | L (stale cards) | **P** | growth, funding (SME size), rnd (PhDs) |
| 11 | Headcount band | Rarely stated. Inferred from team page, careers, LinkedIn badge text | L | aggregate | funding (SME class), growth |
| 12 | Open roles: title, function, seniority, location, remote, named tools | Careers page, embedded ATS (Personio, Greenhouse, Lever ...) | H for "currently posted" | – | growth, tech, rnd |
| 13 | Blog / news: topics, dates, cadence | Blog, newsroom, RSS | M | P (author names) | rnd, growth, positioning |
| 14 | Press and awards | Press page, "as seen in" strip | M | – | funding, positioning |
| 15 | Public funding mentions ("gefördert durch", EXIST, BMWK/BMBF, Horizon logos, EU emblem) | Footer, About, project pages, press | H when present | – | funding, rnd |
| 16 | Investors, funding rounds | About, press, investors page | M | – | funding, growth |
| 17 | Research output: publications, patents, whitepapers, open-source repos | Research/blog pages, GitHub link | M-H | P (author names) | rnd |
| 18 | Research or industry partners (universities, institutes, consortia) | Partners page, press, project pages | M | – | rnd, funding |
| 19 | Tech stack signals: HTTP headers, `generator` meta, script/CDN URLs, cookies, MX/SPF DNS records | HTTP response, HTML source, DNS | H for what is visible, says nothing about the backend | – | tech |
| 20 | Developer surface: docs, API reference, status page, changelog, SDKs | `/docs`, `status.`, `/changelog` | H | – | tech, rnd |
| 21 | Security/compliance claims: ISO 27001, SOC 2, trust center, DPA, sub-processor list | Footer badges, `/security`, `/trust` | M (badge is not an audit) | – | compliance, positioning |
| 22 | Privacy policy: processors, analytics tools, transfers outside EU, retention | Datenschutzerklärung | H that it *says* so, correctness unknown | – | compliance, tech |
| 23 | Cookie banner / consent tool, third-party trackers loaded | Observable in page load | H | – | compliance, tech |
| 24 | AI usage statements: AI features, chatbot, "powered by <model>", AI policy | Product pages, FAQ, policy pages | M | – | compliance, tech, positioning |
| 25 | Terms (AGB): B2B vs B2C, jurisdiction, SLA, liability | AGB/Terms | M | – | compliance, positioning |
| 26 | Accessibility statement | Footer link | M | – | compliance |
| 27 | Markets: languages, `hreflang`, currencies, shipping countries | HTML, nav | H | – | positioning, funding (region) |
| 28 | Social links (LinkedIn, X, GitHub, YouTube) | Footer, header | H as a link, nothing more | – | growth, tech |
| 29 | Site freshness: sitemap `lastmod`, copyright year, newest post date | Sitemap, footer, blog | M | – | **all** (scales confidence down) |
| 30 | **Off-site** registry data: Handelsregister, Bundesanzeiger, DPMA patents, public funding catalogues | Outside the website | H | P (officers) | funding, rnd. **Phase 2**, see rate/ToS limits in section 4 |

Observed in my probe [S10] (3 Munich company sites, 10 paths each): one site answered every path with **429** to a polite, identified bot; one was unreachable from here (status 000); one served `robots.txt` (a short Disallow list, nothing AI-specific), a sitemap and `/legal`, while `/impressum` and `/imprint` were 404. None served `llms.txt`, `ai.txt` or `/.well-known/tdmrep.json`. **Design consequence:** the Impressum path is not predictable, so find it by following footer links (anchor text "Impressum", "Imprint", "Legal Notice"), and plan a "paste text / upload PDF" fallback for blocked sites. n=3, so this is an anecdote, not a rate.

---

## 2. Analysis lenses

One shared "core" block (rows 1, 2, 4, 9, 11) feeds every lens. Proposed lenses, in the order I would build them. Keys are `facts` keys from the schema in section 3.

| Lens | Question it answers | Who cares |
|---|---|---|
| **A. Funding & grants fit** | Which public programmes could fit, and what is missing? | Founders, SME owners, Förder-consultants, Hub/accelerator staff (the team's original idea) |
| **B. R&D & innovation** | Is there real R&D that could qualify for Forschungszulage or R&D grants? | Same as A, plus tax advisers, innovation managers |
| **C. Compliance surface (GDPR, AI Act, sector)** | What does the public site *say* about data protection and AI use, and what is not visible? | Founders, DPOs, buyers doing vendor due diligence |
| **D. Hiring & growth signals** | Is the company growing, in which functions? | Investors, recruiters, partners, competitors |
| **E. Tech stack & digital maturity** | What tools and maturity level are visible? | Vendors (sales), IT service providers, digitisation programmes |
| **F. Sales & positioning** | How clear is the offer, who is it for, what proof exists? | Founders (self-check), marketers, sales teams doing account research |

### A. Funding & grants fit
| Field key | Type | Source rows | User sees |
|---|---|---|---|
| `core.founded_year` | number | 9 | "Company age: 2 years" (young-company criteria) |
| `core.headcount_band` | enum | 10, 11 | SME size class guess, **user must confirm** (turnover/balance sheet are not on the site) |
| `core.location_state` | enum | 1 | Federal state (Bavaria/Munich programmes) |
| `positioning.sector` | list | 4, 5 | NACE-like sector tags |
| `rnd.rnd_activity` | string | 5, 13, 17 | One-sentence "what is new here" |
| `funding.public_funding_mentions` | list | 15 | Programmes already named on the site (avoid double-funding trap, **guess**: many programmes restrict cumulation) |
| `funding.investors` | list | 16 | Private funding raised (de-minimis/state-aid context, **guess**) |
| `funding.stage` | enum | 9, 16 | pre-seed / seed / growth / established |
Screen: "grant CV" card with confirm/edit per field, then the matcher result. Output is an *indication*, never "eligible".

### B. R&D & innovation
| Field key | Type | Source rows | User sees |
|---|---|---|---|
| `rnd.rnd_activity` | string | 5, 13 | Summary of technical novelty claims |
| `rnd.tech_novelty_claims` | list | 4, 5 | Quoted claims ("first", "patented", "own model") with evidence |
| `rnd.publications_patents` | list | 17 | Count + links |
| `rnd.research_partners` | list | 18 | Universities/institutes named |
| `rnd.rnd_roles_share` | number | 12 | Share of open roles in engineering/research |
| `rnd.open_source_presence` | boolean | 17, 28 | Repo link found yes/no |
| `rnd.forschungszulage_indication` | enum low/med/high | derived | Traffic-light with reasons. Needs user input on actual R&D projects. **Guess:** the legal test (Forschungszulagengesetz) is about project-level criteria that a website rarely shows |

### C. Compliance surface
| Field key | Type | Source rows | User sees |
|---|---|---|---|
| `compliance.impressum_complete` | enum | 1-3 | Checklist against DDG §5 [S1], wording: "fields found / not found" |
| `compliance.privacy_policy_present` | boolean | 22 | Found + link |
| `compliance.trackers_detected` | list | 23 | Third-party trackers loaded before consent (observation, not verdict) |
| `compliance.consent_tool` | string | 23 | CMP name if detected |
| `compliance.security_claims` | list | 21 | ISO/SOC badges *claimed* |
| `compliance.ai_disclosure` | boolean | 24 | Whether AI use is disclosed on the page |
| `compliance.ai_act_role_hint` | enum | 24 | provider / deployer / unclear. **Guess:** only a prompt for the user to think, never a classification |
| `compliance.accessibility_statement` | boolean | 26 | Found yes/no |
Screen: "What your site tells visitors" checklist. Wording rule: "not found on the pages we read", never "missing" or "non-compliant" (section 4.7).

### D. Hiring & growth signals
| Field key | Type | Source rows | User sees |
|---|---|---|---|
| `growth.open_roles` | object | 12 | Count by function |
| `growth.seniority_mix` | object | 12 | Junior/senior/lead split |
| `growth.locations` | list | 12, 27 | Where it hires |
| `growth.remote_policy` | enum | 12 | onsite/hybrid/remote |
| `growth.content_cadence` | number | 13, 29 | Posts per quarter |
| `growth.recent_news` | list | 13, 14 | Last 3 dated items |
| `growth.team_listed_count` | number | 10 | Number only, no names (aggregate) |
Screen: small dashboard, "hiring in: engineering 3, sales 1". Caveat: a snapshot, no trend without repeat visits (a re-scan would add history).

### E. Tech stack & digital maturity
| Field key | Type | Source rows | User sees |
|---|---|---|---|
| `tech.detected_stack` | list | 19 | Framework, CDN, CMS, analytics, CRM tags |
| `tech.hosting_region_hint` | string | 19 | CDN/host hint (weak, **guess** it is often misleading behind CDNs) |
| `tech.developer_surface` | list | 20 | Docs/API/status/changelog found |
| `tech.named_tools_in_jobs` | list | 12 | Tools named in job ads (stronger than header sniffing) |
| `tech.email_stack` | string | 19 | MX provider (Google/Microsoft/other) |
| `tech.ai_features` | list | 24 | AI features advertised |
| `tech.digital_maturity` | enum low/med/high | derived | Rough band with reasons, labelled "visible on the website only" |
Screen: tag cloud + maturity band. Who pays: vendors prospecting, digitisation-grant eligibility.

### F. Sales & positioning
| Field key | Type | Source rows | User sees |
|---|---|---|---|
| `positioning.one_liner` | string | 4 | Verbatim + a rewritten plain-language version |
| `positioning.customer_segments` | list | 6 | Who it says it serves |
| `positioning.proof_points` | list | 7, 14 | Logos, case studies, numbers with evidence |
| `positioning.pricing_model` | enum | 8 | free / subscription / usage / contact-sales / not shown |
| `positioning.markets` | list | 27 | Languages/countries |
| `positioning.differentiators` | list | 5 | Claimed differences |
| `positioning.clarity_score` | number 0-1 | derived | "Does a visitor get what/who/why in 10 s" (LLM judgement, **guess**: noisy, show reasons) |
Screen: positioning card with gaps ("no pricing, no named customers"). Easiest lens to demo to a non-expert audience (**guess**).

---

## 3. One JSON profile contract (v0.1)

Design rules: one flat `facts` map keyed `section.name`, every fact has the same envelope, lenses only *read* facts and write `lenses[]`. Lens-specific outputs (for example grant matches) go in a separate `extensions` object that is not part of this contract. Facts that appear in several lenses are stored once and tagged with every lens that uses them.

Confidence rubric (**guess**: my proposal, not calibrated, tune on 5 real sites):

| Confidence | Meaning |
|---|---|
| 0.90-1.00 | Verbatim on a legally mandated page (Impressum, register number) |
| 0.70-0.89 | Explicit statement on an official page, not legally mandated |
| 0.40-0.69 | Inferred from one clear signal (job ad text, script URL) |
| 0.20-0.39 | Weak inference or conflicting pages. Show greyed out |
| < 0.20 | Do not show. `basis: not_found` is capped at 0.5 and means "not seen on the pages read", not "does not exist" |

Rules enforced by the schema: any `stated`, `inferred` or `external` fact needs at least one evidence item. Quotes max 200 characters. `not_found` facts must have `value: null`. If the user edits, keep the machine `value`, put the edit in `user_value` and `edited_at`; the UI shows `user_value` when present.

Schema (JSON Schema 2020-12, validated, file: `docs/research/scratch/kiro/schema.json`):

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "CompanyProfile v0.1",
  "type": "object",
  "required": ["schema_version", "subject", "generated_by", "facts"],
  "properties": {
    "schema_version": {"const": "0.1"},
    "subject": {
      "type": "object",
      "required": ["url", "fetched_at", "mode", "pages"],
      "properties": {
        "url": {"type": "string"},
        "fetched_at": {"type": "string"},
        "mode": {"enum": ["own_company", "third_party"]},
        "pages": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["url", "page_type", "status", "robots_allowed"],
            "properties": {"url": {"type": "string"}, "page_type": {"enum": ["home", "about", "team", "careers", "pricing", "legal", "privacy", "blog", "press", "product", "other"]}, "status": {"type": "integer"}, "robots_allowed": {"type": "boolean"}}
          }
        }
      }
    },
    "generated_by": {"type": "object", "required": ["ai", "model", "disclaimer_id"], "properties": {"ai": {"const": true}, "model": {"type": "string"}, "disclaimer_id": {"type": "string"}}},
    "facts": {"type": "object", "propertyNames": {"pattern": "^[a-z_]+\\.[a-z_]+$"}, "additionalProperties": {"$ref": "#/$defs/Fact"}},
    "lenses": {"type": "array", "items": {"$ref": "#/$defs/LensResult"}}
  },
  "$defs": {
    "Evidence": {"type": "object", "required": ["url", "quote", "fetched_at"], "properties": {"url": {"type": "string"}, "quote": {"type": "string", "maxLength": 200}, "fetched_at": {"type": "string"}}},
    "Fact": {
      "type": "object",
      "required": ["value", "type", "confidence", "basis", "evidence", "editable", "pii", "lenses"],
      "properties": {
        "value": {},
        "type": {"enum": ["string", "number", "boolean", "enum", "date", "list", "object"]},
        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
        "basis": {"enum": ["stated", "inferred", "external", "user", "not_found"]},
        "evidence": {"type": "array", "items": {"$ref": "#/$defs/Evidence"}},
        "editable": {"type": "boolean"},
        "user_value": {},
        "edited_at": {"type": "string"},
        "pii": {"enum": ["none", "aggregate", "personal"]},
        "lenses": {"type": "array", "items": {"enum": ["core", "funding", "rnd", "compliance", "growth", "tech", "positioning"]}}
      },
      "allOf": [{"if": {"properties": {"basis": {"enum": ["stated", "inferred", "external"]}}}, "then": {"properties": {"evidence": {"minItems": 1}}}}, {"if": {"properties": {"basis": {"const": "not_found"}}}, "then": {"properties": {"value": {"const": null}, "confidence": {"maximum": 0.5}}}}]
    },
    "LensResult": {
      "type": "object",
      "required": ["lens", "headline", "indicators", "caveats"],
      "properties": {
        "lens": {"enum": ["funding", "rnd", "compliance", "growth", "tech", "positioning"]},
        "headline": {"type": "string"},
        "indicators": {"type": "array", "items": {"type": "object", "required": ["label", "level", "reason", "fact_keys"], "properties": {"label": {"type": "string"}, "level": {"enum": ["low", "medium", "high", "unknown"]}, "reason": {"type": "string"}, "fact_keys": {"type": "array", "items": {"type": "string"}}}}},
        "next_steps": {"type": "array", "items": {"type": "string"}},
        "caveats": {"type": "array", "items": {"type": "string"}}
      }
    }
  }
}
```

Example profile for a fictional Munich startup (domain `.example` is reserved and cannot exist; file: `docs/research/scratch/kiro/example.json`). I validated it against the schema with `jsonschema`, and four deliberately broken variants (confidence 1.4, no evidence, `not_found` with a value, a bad key) were all rejected (`scratch/kiro/validate-output.txt`).

```json
{
  "schema_version": "0.1",
  "subject": {
    "url": "https://isarvolt.example",
    "fetched_at": "2026-12-10T10:15:00Z",
    "mode": "own_company",
    "pages": [
      {"url": "https://isarvolt.example/", "page_type": "home", "status": 200, "robots_allowed": true},
      {"url": "https://isarvolt.example/impressum", "page_type": "legal", "status": 200, "robots_allowed": true},
      {"url": "https://isarvolt.example/team", "page_type": "team", "status": 200, "robots_allowed": true},
      {"url": "https://isarvolt.example/jobs", "page_type": "careers", "status": 200, "robots_allowed": true}
    ]
  },
  "generated_by": {"ai": true, "model": "claude-sonnet-5.5", "disclaimer_id": "proto-v1"},
  "facts": {
    "core.legal_name": {"value": "Isarvolt GmbH", "type": "string", "confidence": 0.98, "basis": "stated", "evidence": [{"url": "https://isarvolt.example/impressum", "quote": "Isarvolt GmbH, Musterstraße 1, 80331 München", "fetched_at": "2026-12-10T10:15:02Z"}], "editable": true, "pii": "none", "lenses": ["core", "funding"]},
    "core.founded_year": {"value": 2024, "type": "number", "confidence": 0.7, "basis": "stated", "evidence": [{"url": "https://isarvolt.example/about", "quote": "Founded in Munich in 2024", "fetched_at": "2026-12-10T10:15:03Z"}], "editable": true, "pii": "none", "lenses": ["core", "funding"]},
    "core.headcount_band": {
      "value": "6-10",
      "type": "enum",
      "confidence": 0.4,
      "basis": "inferred",
      "evidence": [{"url": "https://isarvolt.example/team", "quote": "6 team cards listed (names not stored)", "fetched_at": "2026-12-10T10:15:05Z"}],
      "editable": true,
      "user_value": "11-25",
      "edited_at": "2026-12-10T10:17:40Z",
      "pii": "aggregate",
      "lenses": ["core", "funding", "growth"]
    },
    "positioning.one_liner": {
      "value": "Battery health analytics for e-bike fleet operators",
      "type": "string",
      "confidence": 0.9,
      "basis": "stated",
      "evidence": [{"url": "https://isarvolt.example/", "quote": "Know which batteries fail before they do.", "fetched_at": "2026-12-10T10:15:02Z"}],
      "editable": true,
      "pii": "none",
      "lenses": ["core", "positioning", "funding"]
    },
    "rnd.rnd_activity": {
      "value": "ML models for battery degradation prediction (own model development)",
      "type": "string",
      "confidence": 0.6,
      "basis": "inferred",
      "evidence": [{"url": "https://isarvolt.example/", "quote": "our degradation models trained on 2M charge cycles", "fetched_at": "2026-12-10T10:15:02Z"}],
      "editable": true,
      "pii": "none",
      "lenses": ["rnd", "funding"]
    },
    "funding.public_funding_mentions": {"value": ["EXIST-Gründerstipendium"], "type": "list", "confidence": 0.85, "basis": "stated", "evidence": [{"url": "https://isarvolt.example/about", "quote": "Supported by the EXIST programme", "fetched_at": "2026-12-10T10:15:03Z"}], "editable": true, "pii": "none", "lenses": ["funding"]},
    "growth.open_roles": {"value": {"total": 4, "engineering": 3, "sales": 1}, "type": "object", "confidence": 0.8, "basis": "stated", "evidence": [{"url": "https://isarvolt.example/jobs", "quote": "4 open positions", "fetched_at": "2026-12-10T10:15:06Z"}], "editable": false, "pii": "none", "lenses": ["growth", "rnd"]},
    "tech.detected_stack": {"value": ["Next.js", "Cloudflare", "HubSpot"], "type": "list", "confidence": 0.75, "basis": "inferred", "evidence": [{"url": "https://isarvolt.example/", "quote": "script src=_next/static; header server: cloudflare", "fetched_at": "2026-12-10T10:15:02Z"}], "editable": true, "pii": "none", "lenses": ["tech"]},
    "compliance.ai_disclosure": {"value": null, "type": "boolean", "confidence": 0.3, "basis": "not_found", "evidence": [], "editable": true, "pii": "none", "lenses": ["compliance"]}
  },
  "lenses": [
    {
      "lens": "funding",
      "headline": "Early-stage Munich software company with R&D indications; 3 programme families look worth checking.",
      "indicators": [
        {"label": "Early-stage / young company criterion", "level": "high", "reason": "Founded 2024 per About page", "fact_keys": ["core.founded_year"]},
        {"label": "R&D tax credit (Forschungszulage) indication", "level": "medium", "reason": "Own ML model development described; no project documentation visible", "fact_keys": ["rnd.rnd_activity", "growth.open_roles"]},
        {"label": "Size class (SME)", "level": "unknown", "reason": "Headcount inferred 6-10, user corrected to 11-25; turnover not on site", "fact_keys": ["core.headcount_band"]}
      ],
      "next_steps": ["Confirm turnover and balance-sheet total", "Check programme guidelines before applying"],
      "caveats": ["Screening indication, not an eligibility decision.", "Only public pages were read."]
    }
  ]
}
```

---

## 4. Legal and ethical guardrails (Germany / EU)

Not legal advice. The team has legal expertise on board, so treat this as a checklist for them to confirm.

### 4.1 Design choices at a glance
| # | Choice | Why |
|---|---|---|
| 1 | Fetch only pages of the URL the user typed, same host, max ~15 pages, 1 request/second, identifiable User-Agent with a contact URL | Proportionate, reversible, easy to explain |
| 2 | Honour `robots.txt`, `<meta name="robots">`, `X-Robots-Tag` and the TDMRep signals (`/.well-known/tdmrep.json`, `tdm-reservation` HTTP header, or HTML metadata) [S11]. If blocked: say so and offer "paste text or upload PDF" | Machine-readable reservation matters legally (4.2) |
| 3 | Keep raw HTML only for the request (or at most 24 h). Persist extracted facts and quotes of ≤ 200 characters | UrhG §44b(2) says delete copies once no longer needed [S2] |
| 4 | **No names, photos, personal emails or phone numbers stored by default.** Team data stored as counts and role mix | Data minimisation, 4.3 |
| 5 | Strip emails/phones with regex and drop team-card text *before* sending page text to the LLM | Less personal data to a third-country processor |
| 6 | No scraping of LinkedIn, Xing, Google, Crunchbase, Northdata or similar. Social links are stored as links only | Their ToS forbid it (typically, **guess**) and it pulls in personal data |
| 7 | Every output claim carries evidence URL + quote + fetch time. No evidence, no claim | Defence against defamation-type claims and hallucination |
| 8 | Label all generated text "AI-generated" in UI and exports, add `generated_by` in JSON/Markdown | AI Act Art. 50 transparency [S5] |
| 9 | Shared report links: random token, `noindex`, expire after 7 days, deletable by creator | Limits the profile of a third party spreading |
| 10 | Embeddable widget analyses **only the host domain it is embedded on** (check `Origin`), and sets no cookies | Stops the widget becoming a competitor-snooping tool; avoids cookie consent duty (TDDDG §25, **guess**) |
| 11 | Mode switch `own_company` / `third_party` in the profile. Third-party mode shows a stricter notice and hides person-related fields | Different risk, different wording |
| 12 | Treat page content as untrusted input (prompt injection): schema-constrained output, no tool access for the extraction call | Security, not legal, but cheap |
| 13 | Take-down contact + "delete this profile" button | Needed for GDPR objection and goodwill |

### 4.2 robots.txt, copyright, database right, ToS
| Topic | What I found | Design implication |
|---|---|---|
| Text and data mining | UrhG §44b permits copies of lawfully accessible works for TDM, unless the rights holder reserved it, and for online works the reservation is only effective if machine-readable. Copies must be deleted when no longer needed [S2] | Choice 2 and 3 |
| Court view on reservations | OLG Hamburg (LAION, 5 U 104/24, 10 Dec 2025, = GRUR 2026, 398) held that for online works a reservation is effective only in machine-readable form, that a natural-language reservation in terms or Impressum does not suffice, and that building the dataset was applied research covered by §44b and §60d even though commercial providers can later use the dataset [S3]. The case is on appeal to the BGH (I ZR 281/25, ruling expected 17.12.2026), so it is not final. It concerned dataset building by a non-profit, not a commercial product | Do not rely on it to ignore robots.txt; our analysis use is a weaker case (**guess**). Implement reservations we respect, and watch the BGH ruling |
| robots.txt and EU data law | The EDPB scraping draft (PDF read in full [S7]) lists excluding sources that oppose scraping via robots.txt or CAPTCHA as a data-minimisation measure, and (per the summary) says a missing robots.txt is not consent | Respect it. Absence is not permission |
| Contract / ToS | CJEU C-30/14 held that site terms can restrict use of a database that has no copyright or database-right protection [S8, snippets] | A "no automated access" clause in a site's terms can matter contractually. For a prototype: skip sites that say so, check the AGB link for words like "scraping", "automated" (cheap regex) |
| Public registers | Handelsregister portal terms: max 60 searches/calls per hour [S9] | Do not bulk-query. For the demo use the register number from the Impressum and at most a few manual lookups, or skip. Use a licensed/open dataset later (**not verified** which are usable) |

### 4.3 GDPR and personal data
| Topic | Rule | Design implication |
|---|---|---|
| What is personal data here | Company facts about a GmbH are not personal data. Names, photos, bios, roles of team members, Geschäftsführer names, a sole trader's name and address, author names, testimonial names are | Field-level `pii` flag in the schema (`none`/`aggregate`/`personal`) |
| Legal basis | Realistic basis is legitimate interest, Art. 6(1)(f), with a documented three-step test: legitimate interest, necessity, balancing. The EDPB PDF confirms these three cumulative conditions for scraping in a gen-AI training context [S7]. Our case is analysis, not training, so it applies only by analogy (**guess**) | Write a 1-page balancing note in the repo (purpose: self-check/screening; safeguards: choices 3-5, 9, 13) |
| Duty to inform | Art. 14 requires informing people whose data was not collected from them, with an exception for impossible or disproportionate effort provided the information is made public and safeguards are applied [S4]. The EDPB PDF applies exactly this Art. 14(5)(b) exception to mass scraping [S7] | Publish a short "How this tool processes public data" page, and avoid storing person data, so the exception is rarely needed |
| Special categories (Art. 9) | Banned in principle; the EDPB PDF confirms a derogation under Art. 9(2) is needed on top of an Art. 6 basis [S7]. Names and photos must not be used to infer ethnicity, gender, religion, health, politics | Schema has no such fields. Prompt must forbid them. No face analysis at all |
| Data minimisation | Regex-filter emails/phones/IDs before processing [S7] | Choice 5 |
| Third-country transfer | Page text sent to an LLM API provider is a transfer to a processor | Need a data processing agreement and transfer basis with the provider. **Not verified** for our account, check with the team lawyer |
| Impressum data | DDG §5 requires publishing these items so that providers can be identified and contacted [S1]. That is the stated purpose. Reuse for another purpose (e.g. cold outreach) needs its own legal basis (**guess**; also UWG rules on unsolicited B2B contact, **not checked**) | Use Impressum for identification and eligibility only. No contact-list export, no email harvesting |

### 4.4 AI Act
| Topic | Status | Design implication |
|---|---|---|
| Art. 50 transparency | Applies since 2 Aug 2026. The AI Omnibus (Reg. 2026/1744 per [S6]) postponed high-risk rules to 2 Dec 2027 but left Art. 50 in place. Sources conflict on a grace period to 2 Dec 2026 for generative systems already on the market before August [S6] | New prototype: assume Art. 50 applies now |
| Art. 50(1) | Systems interacting directly with people must tell them it is AI, unless obvious [S5] | If we add a chat box, label it |
| Art. 50(2) | Providers of systems generating synthetic text must mark outputs in a machine-readable, detectable way, as far as technically feasible [S5] | We may count as provider of our app (**guess**; Anthropic is provider of the model). Cheap compliance: visible label + `generated_by` metadata field in every JSON/Markdown export |
| High-risk classification | Annex III lists employment/worker evaluation and creditworthiness of natural persons among others (**guess**, from memory, not re-read today) | Keep lenses descriptive. No scores of individuals. No "creditworthiness" or "investment grade" output. Hiring lens counts roles, it never rates people |
| Prohibited practices | Emotion recognition in the workplace and untargeted face scraping are prohibited (**guess**, Art. 5) | Matches choice 4 and the no-face-analysis rule |

### 4.5 Liability and wording
| Risk | Design implication |
|---|---|
| False statements about a company can create claims (defamation, competition law, harm to credit; BGB §824 and UWG, **guess**, from memory, not checked) | Say "not found on the pages we read", not "does not have". Show evidence next to every statement |
| Compliance lens may look like legal advice (RDG, **guess**) | Title it "Public information check", add "no legal assessment" in the disclaimer. Never say "violates", "illegal", "non-compliant" |
| Funding lens may be read as a promise | Say "may fit", never "eligible". Always link the programme's own guidelines and deadline. Tell user the result is a screening |
| Stale or wrong data | Show `fetched_at` and page date. Allow edits. Lower confidence when site freshness (row 29) is low |
| Wrong URL / look-alike company | Show legal name + register number from the Impressum and make the user confirm it is the right company before showing lenses |

### 4.6 Disclaimer text for the prototype
English:
> **Prototype. Not advice.** This report was generated by an AI system (Claude) from publicly available pages of the website you entered, read on [date/time]. It may contain errors, outdated or missing information. "Not found" means we did not see it on the pages we read, not that it does not exist. The results are indications for orientation only. They are not legal, tax, funding or financial advice, and not a decision on eligibility or compliance. Please check the sources linked next to each statement and consult a qualified adviser before acting. We respect robots.txt, store no names or photos of individuals, and delete fetched page content after processing. To correct or delete this profile, contact [email].

Deutsch:
> **Prototyp. Keine Beratung.** Dieser Bericht wurde von einem KI-System (Claude) aus öffentlich zugänglichen Seiten der eingegebenen Website erstellt (Abruf: [Datum/Uhrzeit]). Er kann Fehler sowie veraltete oder fehlende Angaben enthalten. „Nicht gefunden" heißt: auf den gelesenen Seiten nicht gesehen, nicht: nicht vorhanden. Die Ergebnisse sind Orientierungshinweise. Sie sind keine Rechts-, Steuer-, Förder- oder Finanzberatung und keine Entscheidung über Förderfähigkeit oder Rechtskonformität. Bitte prüfen Sie die bei jeder Aussage verlinkten Quellen und holen Sie vor Entscheidungen fachkundigen Rat ein. Wir beachten robots.txt, speichern keine Namen oder Fotos einzelner Personen und löschen abgerufene Seiteninhalte nach der Verarbeitung. Zur Berichtigung oder Löschung: [E-Mail].

Also needed on the site (**guess**, standard German duties): own Impressum and Datenschutzerklärung for the public demo page (DDG §5 applies to us too [S1]).

---

## Recommendation for the 6-hour build
1. Build against the single `facts` envelope in section 3 now (copy `schema.json`). Everything else (UI, matcher, widget) reads `facts`, so four people can work in parallel.
2. Ship three lenses in the demo: **A Funding** (the stated goal), **B R&D** (Forschungszulage hook) and **F Positioning** (easy to show to any audience). C, D, E are the same extraction pass with more keys, add if time remains.
3. Always render evidence quote + confidence + edit button per fact. The "confirm or correct" step from `ideation.md` is the `user_value` field.
4. Apply guardrail choices 1-5, 7, 8 and 13 (small code, large risk reduction) and show the disclaimer on every result screen. Ask the team lawyer to confirm 4.3 (legal basis, LLM transfer) before the public demo.
5. Have a fallback for blocked or unreachable sites (paste text or PDF), because 2 of 3 sites in my probe did not serve the full path set.

## Ran and saw
- Fetched full text of DDG §5, UrhG §44b, GDPR Art. 14 and AI Act Art. 50 (Commission service desk) on 2026-12-10.
- Searched and read snippets for CJEU C-30/14, Handelsregister 60/h limit, and AI Act Art. 50 timing/Omnibus.
- Via Agent Reach: read the full OLG Hamburg LAION case summary [S3], the EDPB Guidelines 03/2026 PDF body [S7], and the W3C TDMRep repo README [S11]. These confirmed the machine-readable-reservation holding (on appeal to BGH I ZR 281/25), the three-part legitimate-interest test, the Art. 14(5)(b) exception, the Art. 9 derogation requirement, robots.txt as a minimisation measure, and TDMRep's three signals (HTTP header / well-known file / HTML metadata).
- Probed 3 company sites with 10 paths each at 1 request/second with an identifying User-Agent (`scratch/kiro/probe.sh`, `probe-output.txt`): results as stated in section 1.
- Validated `example.json` against `schema.json` with `jsonschema` (Draft 2020-12), plus four negative controls that were rejected.
- Agent Reach calls made: `agent-reach channels`; `agent-reach web read` on the staemmler.legal LAION page, the heise LAION article, and the EDPB guidelines PDF; `agent-reach github read w3c/tdm-reservation-protocol`; `agent-reach github search "tdmrep ..."`.

## Inferred
- Lens grouping, field lists, the confidence rubric, and which lenses demo best are my proposals, not tested on real sites.
- How DDG §5, UrhG §44b, Art. 14 and Art. 50 apply to this tool is my interpretation, and "own company" mode lowering risk is a judgement. The H/M/L reliability ratings in section 1 are from general experience, except the probe observations.

## Not verified
- Full original text of OLG Hamburg 5 U 104/24 and CJEU C-30/14 (I relied on a detailed case summary and search snippets). The EDPB guidelines are a draft under consultation (to 30 Oct 2026) and target gen-AI training, so they apply to our analysis use only by analogy. The LAION holding is on appeal; the BGH could change it on 17.12.2026.
- Remaining items marked **(guess)**: TDDDG §25 for widgets, UWG/BGB §824/RDG exposure, AI Act Annex III and Art. 5 details, cumulation of funding, Forschungszulage test, EU SME definition thresholds, Impressum reuse for outreach.
- Whether the LLM provider terms give us a valid data-processing agreement and transfer basis.
- Whether any site's ToS in the demo forbids automated access.
- Which free, licence-compatible registry or funding-catalogue data sources exist (OpenCode's feasibility file should cover live API status).
- Probe sample is 3 sites, one unreachable and one rate-limiting, so it says little about the SME population.
