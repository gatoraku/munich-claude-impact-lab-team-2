# Funding logic – how an expert checks a grant

> **DRAFT** – written from the team discussion on 10 Dec 2026. To be completed and confirmed by our funding expert. Items marked **[open]** need their input.

This is the rule set the matching should follow. It is the expert's working method, turned into steps the product can implement.

## The core idea: a grant is a legal question

Funding programmes are law: a statute (e.g. FZulG for the Forschungszulage), an ordinance (*Verordnung*) or a funding guideline (*Förderrichtlinie*). Whether a company gets money is a question of **subsumption**: does *what the company wants funded* fall under the programme's rule?

Consequences for the product:

- **The company profile alone is not enough.** It tells us whether the company is *allowed to apply*, not whether a *specific project* is fundable.
- **The purpose (*Förderzweck* / *Vorhaben*) is decisive.** Grants are always for a specific purpose: R&D, investment, consulting, hiring, market entry, digitalisation, energy efficiency … The same company can fit one programme and not another depending on what it wants to do.
- **Competition is mostly irrelevant for grants.** The office checks the application against the rule, not against other applicants. Exception: competitive calls with a fixed budget and ranking (e.g. EIC Accelerator, many EU calls). → "Who else applied" is a tender feature, not a grant feature.

## The check, step by step

| # | Question | Source | Can the website answer it? |
|---|---|---|---|
| 1 | **Who is the company?** Size (EU SME definition, incl. partner/linked companies), legal form (some programmes need non-profit/NGO status), seat/federal state, age, not an *undertaking in difficulty* | Profile | Partly (Impressum, About). Size and group structure: ask |
| 2 | **What does it want funded?** The project/purpose, in its own words | User | Only as a guess ("you seem to do R&D in X") → user must confirm |
| 3 | **Does the purpose fall under the programme rule?** Match purpose to the programme's *Fördergegenstand* | Programme text | – |
| 4 | **Entitlement or discretion?** *Anspruch* (legal right, e.g. Forschungszulage) vs. *Ermessen* (no right; depends on budget and the authority's decision) | Programme | – |
| 5 | **Is the programme open right now?** Budgets run out; programmes are stopped at short notice (ZIM: application stop July 2026 after too many applications) | Programme status | – |
| 6 | **State-aid limits:** de-minimis cap €300,000 per member state in 3 years per *single undertaking* (all companies linked by control, Art. 2(2) Reg. (EU) 2023/2831; not the same as the SME partner/linked test), AGVO/GBER, cumulation with other aid | User | No → ask |
| 7 | **Timing:** project must usually **not have started** before applying (*vorzeitiger Maßnahmebeginn*); deadlines | User / programme | No → ask |

Steps 1 + 2 are inputs. Steps 3–7 are the engine.

## Decisions (10 Dec 2026, by our funding expert)

- **Scope:** grants and public tenders are **equal** – one company profile, two result lists.
- **Geography:** **not only Bavaria.** Germany (federal + all federal states) and the **EU level** from the start; think European, so other EU countries' national programmes can be added later.
- **The app always asks these four things** (the website cannot answer them reliably):
  1. **Purpose / project** – what should be funded
  2. **Already started?** – project begun or contracts signed (*vorzeitiger Maßnahmebeginn*)
  3. **Size + group** – staff, turnover/balance sheet, linked or partner companies (SME status)
  4. **De-minimis received** – aid in the last 3 years (cap €300,000 per *single undertaking*, i.e. all companies linked by control)
- **Purpose picker – 9 purposes:** Research & development · Investment/equipment · Digitalisation · Energy/environment · Consulting · Hiring/staff · Founding · Market entry/export · Training
- **Standard check – always shown, for every company:** Forschungszulage · BAFA consulting grant · KfW/LfA (or the state bank of the company's federal state) loans · the state digitalisation grant of the company's federal state (Bavaria: Digitalbonus). On top of that, **all programmes** in the database are matched.

## Paused and upcoming programmes: the watch list

Programmes are stopped at short notice and reopen later. They are still valuable: the company can **prepare now** and apply on day one.

- **ZIM** (*Zentrales Innovationsprogramm Mittelstand*): application stop since **7 Jul 2026**, reopening targeted for **early 2027**, depending on the 2027 federal budget (reported by secondary sources, not in the official notice). Exempt from the stop: applications in open bilateral/multilateral international ZIM calls. Show as **"Prepare now – expected to reopen"**, never as "apply now". Lower score, but never excluded.
- Same treatment for closed recurring calls (e.g. BIK, BayVFP Digitalisierung, LIFE): status **upcoming**, with the last known cut-off.
- Later: "notify me when it reopens".

## Recommendations: how to become fundable

Like "improve your CV" on a job site: besides the matches, the app tells the company what would open up **more** funding. Each recommendation has a trigger, an action and the programmes it unlocks.

| # | Recommendation | Trigger (from profile) | What to do | Unlocks |
|---|---|---|---|---|
| 1 | **Do research – and make it visible** | Technical product, but few R&D signals on the website | Run development as projects with a plan, a novelty claim and a technical risk; document them. Show it publicly: tech blog, publications, patents, researchers in the team. | Forschungszulage (needs systematic R&D), ZIM, KMU-innovativ, EIC – and our own profile then detects it |
| 2 | **Think European** | Company has R&D, but no international partner | Find a partner in another European country; check EU calls alongside German ones. EU funding does not depend on the German federal budget. | **Eurostars**, EIC, Horizon Europe calls |
| 3 | **Cooperate with a university or research institute** | No research partner visible | Bring in a university, Fraunhofer/Max Planck institute or other research partner. | ZIM cooperation projects (when reopened), Innovationsgutschein (Bavaria; other states have similar vouchers **[open]**), KMU-innovativ collaborative projects; contract research counts 70% in the Forschungszulage; EXIST/FLÜGGE for spin-offs |
| 4 | **Apply first, then start** | Project planned, contracts not yet signed | Do not sign supply or service contracts before the application (*vorzeitiger Maßnahmebeginn*); use a "subject to funding" clause or ask for early-start approval. | Keeps almost all grants and promotional loans open (exception: Forschungszulage can be claimed afterwards) |
| 5 | **Combine funding** | More than one match | Stack grant + promotional loan + Forschungszulage for the same company; check cumulation rules first (same costs cannot be funded twice beyond the limits). | Higher total funding |
| 6 | **Plan your de-minimis budget** | De-minimis programmes in the matches | Use the €300,000 / 3 years (per *single undertaking*, Art. 3(2) Reg. (EU) 2023/2831) deliberately for the programmes that pay most, instead of using it up on small ones. | Larger de-minimis programmes later |
| 7 | **Protect your inventions** | R&D or a novel product, no patents visible | File patents or utility models; funding for the patent process exists. | WIPANO; patents also count as R&D evidence for recommendation 1 |
| 8 | **Claim the Forschungszulage retroactively** | R&D in past financial years | The credit can be claimed for R&D already done. Claims for **financial year 2022 (calendar-year FY) must reach the tax office by 31 Dec 2026** (4-year assessment period, AO; a pending JStG 2026 rule on BSFZ applications is not law yet) – show this as an urgent card while the deadline is near. Refer to a tax adviser for the claim itself (StBerG). | Forschungszulage for past years (source: `research/04-forschungszulage.md`) |
| 9 | **Sort out a crisis first** | Signs of financial difficulty (losses eating up equity, restructuring, insolvency) – ask, never infer from the website alone | An *undertaking in difficulty* is excluded from most aid under the GBER/AGVO (Art. 1(4)(c), definition Art. 2(18)). Exceptions exist, e.g. aid schemes for start-ups; SMEs younger than 3 years are not "in difficulty" because of lost equity alone. Note: the current GBER applies until 31 Dec 2026 (Art. 59); check the successor regulation from 2027 **[open]**. Stabilise or restructure first, then apply. Refer to a restructuring adviser. | Keeps the company from wasting time on applications that must fail |
| 10 | **A rejection is not the end** | User reports a rejected application | Most grants are discretionary (*Ermessen*): no right to the money, but a right to a decision free of discretionary errors, and equal treatment through the authority's own practice (*Selbstbindung der Verwaltung*, Art. 3(1) GG; § 40 VwVfG). Get the reasons in writing and have them checked by a lawyer (objection or action, depending on the authority). Entitlements (*Anspruch*, e.g. Forschungszulage) can be enforced directly. | Second chance on rejected applications |
| 11 | **After approval: document everything** | Any approved grant | Keep timesheets, invoices and the project log from day one; meet reporting deadlines; answer the funding body's questions on time; submit the proof of use (*Verwendungsnachweis*). Statements relevant to the subsidy must be correct (§ 264(1), (9) StGB, subsidy fraud); errors can lead to repayment. → The "digital secretary": deadlines and questions dashboard (later). | Keeping the money |
| … | **[open]** further recommendations from the expert | | | |

### Eurostars

European R&D programme (Eureka, co-funded by the EU) for innovative SMEs. Project led by an R&D-performing SME, **at least two independent partners from at least two different Eurostars countries**. Each partner is funded by its own country; in Germany by the BMFTR via DLR-PT, and large companies may take part at their own cost but are not funded. Usually two cut-offs a year; next **4 Mar 2027** (call 12). German funding: grant of up to 50 % of eligible costs for companies, up to 100 % for universities and research institutes, max. €500,000 for German participants in a project (whether per partner or for all German partners together: **[open]**). Sources: [Förderdatenbank](https://www.foerderdatenbank.de/FDB/Content/DE/Foerderprogramm/Bund/BMBF/eurostars-3.html), `research/03-seed-programmes.csv`.

## What this means for the user flow

1. **Website → profile** (step 1, with confidence). No extra input needed for a first look.
2. **Four short questions** (see Decisions): purpose (9-item picker, pre-selected from the website, plus free text), already started?, size + group, de-minimis. Without the purpose, results are only "programmes this company may apply to", not "programmes that fit your project".
3. **Results** per programme (plus a **Recommendations** block and the **watch list** below the matches): fit on eligibility (step 1), fit on purpose (step 3), *Anspruch*/*Ermessen* label, status (open / paused / upcoming), deadline, and the blocking checks (steps 6–7) as "before you apply".

## Expert knowledge to add **[open]**

- [ ] The expert's question list for a first client conversation (what exactly is asked, in which order)
- [ ] Typical purposes (*Förderzwecke*) as a fixed list for the UI, mapped to programme types
- [ ] The prompts the expert uses today to find possible programmes
- [ ] Rules of thumb: which programmes almost every SME should check (e.g. Forschungszulage, regional investment grants, consulting grants)
- [ ] Common mistakes that kill an application (see also `research/07-application-checklist.md`)
- [ ] For tenders (*Vergaberecht*): which eligibility criteria (*Eignungskriterien*) matter most for small IT companies

## Related

- Research: `research/02-data-model.md` (database), `research/04-forschungszulage.md`, `research/07-application-checklist.md`, `research/08-legal-guardrails.md`
- Product scope and the tenders + grants direction: GitHub issue #3
