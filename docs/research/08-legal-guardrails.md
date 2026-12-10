# 08 – Legal guardrails for the grant navigator (DE/EU)

_Research note, 10 Dec 2026. Not legal advice. For review by the team's lawyer. Items marked **[unverified]** could not be checked against the primary source today. Items marked **[assessment]** are our own reading, not settled law._

## TL;DR

1. **GDPR:** Company websites hold personal data (team pages, Impressum, sole traders). Process only what the profile needs. Rely on Art. 6(1)(f) GDPR, drop names and contacts before the LLM call where you can, store nothing by default, and publish a short privacy notice. Art. 14 (informing people named on the site) is the weak spot, so minimise.
2. **AI Act:** Not high-risk. Annex III 5(a) covers public authorities assessing *natural persons* for public benefits, and 5(b) covers credit scoring. The Art. 50 transparency duties have applied since 2 Aug 2026 (the Digital Omnibus did not postpone them), so label AI output clearly. Art. 4 AI literacy still applies, in softened form.
3. **RDG:** Grant matching is mostly economic analysis, not a legal check of the individual case. § 5(2) No. 3 RDG explicitly allows *Fördermittelberatung* (funding advice) to include legal services as an ancillary service. A generic, rule-based "possible fit" tool with no legal conclusions stays on the safe side ([BGH Smartlaw](https://www.lto.de/recht/juristen/b/bgh-urteil-izr11320-vertragsgenerator-smartlaw-keine-unzulaessige-rechtsdienstleistung-rak-hamburg-rdg-legal-tech), I ZR 113/20).
4. **StBerG:** The Forschungszulage counts as a *Steuervergütung* (§ 12 FZulG), so § 2 StBerG ("Hilfeleistung in Steuersachen") applies, paid or free. Show only a generic, formula-based **indicative estimate** with the statutory rate and cap. Do not fill in or prepare the tax-office application, and point users to a Steuerberater. RDG § 5 gives **no** cover for tax matters.
5. **Liability:** A free tool that gives "Rat/Empfehlung" has limited liability (§ 675(2) BGB), but contract, tort and UWG claims remain. Never promise eligibility. Show sources, deadlines "as of [date]" and a disclaimer next to every result. Do not use the word "Beratung" (advice) in marketing.

---

## 1. GDPR – processing website content with personal data

### 1.1 Is it personal data at all?
- Information about **legal persons** (GmbH, AG) is not protected by the GDPR (Recital 14 GDPR).
- But company websites routinely contain **personal data of natural persons**: managing directors in the Impressum (required by § 5 DDG), team pages with names, photos and roles, email addresses, and founder bios. For **sole traders, freelancers and "personal domains"**, essentially the whole profile is personal data.
- Our pipeline (fetch → LLM → profile) is therefore "processing" (Art. 4(2) GDPR) as soon as such content is fetched or sent to the model.

### 1.2 Roles
- **Our app/team = controller** (Art. 4(7)) for the fetch and profile generation.
- **Anthropic (Claude API) = processor**, provided we use the commercial API under Anthropic's Commercial Terms with their Data Processing Addendum (Art. 28 GDPR). Check that the DPA is accepted for the account used **[unverified for our account]**. Third-country transfer: covered by the DPA/SCCs and/or the EU-US Data Privacy Framework (Art. 45/46 GDPR) **[unverified: check Anthropic's current DPF listing]**.
- If the user pastes a URL of a *third-party* company, that company's employees are data subjects who have no relationship with us.

### 1.3 Legal basis
- **Art. 6(1)(f) GDPR (legitimate interest).** The interest is helping a company find funding. Necessity: the profile needs *business* facts, not people. Balancing: the data is publicly published business-contact data, the processing is low-impact and ephemeral, and people can reasonably expect business data on a company site to be read by business tools **[assessment]**.
- The EDPB stresses that legitimate interest is not a default basis for AI processing. It requires the three-step test (interest, necessity, balancing) and a look at **reasonable expectations** ([EDPB Opinion 28/2024](https://edpb.europa.eu/system/files/2024-12/edpb_opinion_202428_ai-models_en.pdf)). Our use is inference only, with no model training, which strengthens the balancing.
- Commercial interests can be legitimate interests (CJEU C-621/22, *KNLTB*, 4 Oct 2024) **[case cited from memory, not re-fetched today]**.
- **Digital Omnibus on data/GDPR** (Commission proposal Nov 2025, incl. a new AI-specific legitimate-interest rule, "Art. 88c"): according to secondary sources it is **still in the legislative process** as of late 2026 (Council position Oct 2026, trilogues pending). **Do not rely on it** ([overview](https://myriad.ai/resources/digital-omnibus-on-data-what-the-council-changed-in-the-gdpr-cookie-rules-and-ai-provisions), [status note](https://questreviewcenter.com/tech-news/eu-ai-data-rules-head-for-trilogue-with-legitimate-interest-still-unresolved/)) **[unverified against Council/EP primary sources]**.

### 1.4 Principles and duties that bite
| Provision | What it means for us |
|---|---|
| Art. 5(1)(b) purpose limitation | Use fetched content only to build the funding profile. No lead lists, no marketing. |
| Art. 5(1)(c) data minimisation | Do not crawl `/team`, `/impressum`, `/karriere` unless needed. Strip emails, phone numbers and personal names before the LLM call. Keep company name, sector, products, size signals and location. |
| Art. 5(1)(e) storage limitation | Default: no persistence. If profiles are stored, store only the user-confirmed profile, and with a deletion option. |
| Art. 13 | Privacy notice for **our users** (who enter URLs and edit profiles). |
| Art. 14 | Information duty towards persons named on the scraped site. Art. 14(5)(b) (disproportionate effort) is arguable for ephemeral, minimised processing, but **only if** we minimise and publish the notice. Best fix: do not process their data at all **[assessment]**. |
| Art. 22 | Not triggered. The output concerns companies, has no legal effect, and a human decides. |
| Art. 25 | Privacy by design: the measures in this table are exactly that. |
| Art. 30 | A short record of processing activities if this goes beyond a prototype. |

Primary text: [GDPR, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj) (EUR-Lex could not be fetched automatically today, so articles are cited from the consolidated text as known).

### 1.5 Other website-fetch issues (brief)
- Respect `robots.txt` and the site's terms, fetch only a few pages, and use an honest user agent.
- Copyright text and data mining (§ 44b UrhG, machine-readable opt-out) mainly concerns *training/mining*. For transient analysis of a URL the user supplied, the risk is low, but respect opt-outs anyway **[assessment]**.
- For our own deployed site: Impressum (§ 5 DDG) and no non-essential cookies without consent (§ 25 TDDDG).

---

## 2. AI Act – Regulation (EU) 2024/1689

### 2.1 Timeline as of 10 Dec 2026
| Date | What applies |
|---|---|
| 1 Aug 2024 | Entry into force |
| 2 Feb 2025 | Prohibited practices (Art. 5) and AI literacy (Art. 4) |
| 2 Aug 2025 | GPAI model obligations, governance and penalties |
| **2 Aug 2026** | General application, **incl. Art. 50 transparency** |
| 2 Dec 2026 | Art. 50(2) marking deadline for generative systems placed on the market *before* 2 Aug 2026 (new Art. 111(4), Omnibus). New prohibitions Art. 5(1)(ba)/(bb) (non-consensual intimate imagery, CSAM) |
| 2 Dec 2027 | High-risk obligations for **Annex III** systems (postponed by the Omnibus, originally 2 Aug 2026) |
| 2 Aug 2028 | High-risk obligations for **Annex I** (product-embedded) systems |

**Digital Omnibus on AI** = Regulation (EU) **2026/1744** of 8 July 2026. Provisional deal 7 May 2026, EP vote 16 June 2026, Council adoption 29 June 2026, OJ 24 July 2026, in force 27 July 2026 ([AI Act Explorer – Digital Omnibus](https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/), [Fontvera](https://fontvera.eu/intelligence/ai-act-omnibus-delay-failed), [Stephenson Harwood](https://www.stephensonharwood.com/post/102msaw/eu-digital-omnibus-deal-simplification-of-ai-act-and-postponed-deadlines/)). **[Dates verified via secondary sources only. The EUR-Lex text of 2026/1744 could not be fetched today, so the lawyer should confirm in the OJ.]**

Also changed by the Omnibus: **Art. 4 AI literacy** is softened. Providers and deployers "shall take measures to support the development of AI literacy" and need not guarantee a specific level. There is also SME/small-mid-cap relief (simplified documentation and quality management, capped fines).

### 2.2 Risk classification of our tool
- **Not prohibited** (Art. 5).
- **Not high-risk** **[assessment]**:
  - Annex III No. 5(a) covers systems "used by public authorities or on behalf of public authorities to evaluate the eligibility of **natural persons** for essential public assistance benefits". We are a private tool, the users are companies, and the output is a non-binding pointer. ([Annex III](https://artificialintelligenceact.eu/annex/3/))
  - Annex III No. 5(b) covers creditworthiness of natural persons. Not applicable.
  - Caveat: if a **funding body** or a mandated agency ever used the tool to pre-screen applicants (especially sole traders), reassess 5(a) and Art. 6(3).
- So we fall in the **"limited/minimal risk"** tier. The relevant duties are Art. 50 and Art. 4.

### 2.3 Roles and transparency duties (Art. 50, applicable since 2 Aug 2026)
- We integrate a GPAI model (Claude) into our own system and offer it under our name, which makes us a **provider** of an AI system (Art. 3(3)) and also its **deployer** (Art. 3(4)). Anthropic carries the GPAI-model duties (Art. 53 ff.).
- **Art. 50(1):** If users interact directly with the system (chat, "confirm/correct your profile" dialogue), they must be informed that they are interacting with AI, "unless this is obvious". → Show a visible "AI-generated" label.
- **Art. 50(2):** Providers of systems generating synthetic **text** must mark outputs in a **machine-readable** format as AI-generated. → Add metadata to exports, e.g. front-matter `generator: AI (Claude), not reviewed` in the Markdown export and an HTML `meta` tag / data attribute on result cards. The Commission's code of practice on marking and labelling sets the expected technique **[check the latest code-of-practice text before go-live]**.
- **Art. 50(4)** (AI text published to inform the public on matters of public interest) does not apply to private, user-specific results.
- **Art. 50(5):** Information must be given "in a clear and distinguishable manner at the latest at the time of the first interaction". ([Art. 50](https://artificialintelligenceact.eu/article/50/))
- **Hackathon prototype:** Art. 2(8) excludes research, testing and development *before* placing on the market or putting into service. A live public demo URL is a grey zone **[assessment]**, so just comply with Art. 50. It costs one label.

---

## 3. Regulated advice

### 3.1 Rechtsdienstleistungsgesetz (RDG, Legal Services Act)
- **§ 2(1) RDG:** A legal service is "jede Tätigkeit in konkreten fremden Angelegenheiten, sobald sie eine rechtliche Prüfung des Einzelfalls erfordert" (any activity in a specific matter of another person, as soon as it requires a legal examination of the individual case). ([§ 2 RDG](https://www.gesetze-im-internet.de/rdg/__2.html))
- **Grant matching** is predominantly economic and fact-based (sector, size, location, R&D activity). Whether *Fördermittelberatung* is a legal service at all is disputed. Commentary leans towards "economic analysis" ([Haufe excursus](https://www.haufe.de/id/beitrag/rechtsdienstleistungsgesetz-zertverwv-23-exkurs-foerdermittelberatung-HI15465853.html)). Older case law under the predecessor law (RBerG) held funding advice not to be a legal matter ([WPK note 2005](https://wpk.de/fileadmin/documents/Magazin/WPK_Magazin_3-2005_Rechtsprechung_03.pdf)).
- **Safety net:** Since 1 Oct 2021, **§ 5(2) No. 3 RDG** deems legal services in connection with **"Fördermittelberatung"** permitted ancillary services ([§ 5 RDG](https://www.gesetze-im-internet.de/rdg/__5.html)). As long as the core offer is funding advice, incidental legal points (e.g. the de-minimis rule, SME definition) are covered.
- **Software as such:** BGH, judgment of 9 Sep 2021, **I ZR 113/20 (Smartlaw)**. A document generator based on a generic question tree is no legal service, because there is no activity in a *concrete* matter of another person and users do not expect an individual legal check ([LTO](https://www.lto.de/recht/juristen/b/bgh-urteil-izr11320-vertragsgenerator-smartlaw-keine-unzulaessige-rechtsdienstleistung-rak-hamburg-rdg-legal-tech), [beck-aktuell](https://www.beck-aktuell.de/heute-im-recht/rechtsprechung/bgh-keine-konkrete-taetigkeit-smartlaw-ist-zulaessig-2021-10-01)).
  - Caveat: an LLM that writes **case-specific legal reasoning** ("you are eligible because § X applies to you") is closer to an individual check than Smartlaw's fixed decision tree. Commentators question whether the reasoning carries over to AI **[assessment / open question]**. Mitigation: keep reasoning factual ("matches criteria: sector = X, size < 250 employees"), not legal conclusions.
- **Red lines (RDG):** No legal opinions on eligibility disputes, appeals against rejections (*Widerspruch*), repayment claims, subsidy-fraud questions (§ 264 StGB) or contract/state-aid structuring advice. Enforcement risk in practice: cease-and-desist letters from bar associations or competitors via § 3a UWG (as in Smartlaw).

### 3.2 Steuerberatungsgesetz (StBerG, Tax Advisers Act) – Forschungszulage
- **The Forschungszulage counts as a tax refund (Steuervergütung):** "Die für Steuervergütungen geltenden Vorschriften der Abgabenordnung sind ... entsprechend anzuwenden" (the Fiscal Code's rules for tax refunds apply accordingly). Disputes go to the finance courts ([§ 12 FZulG](https://www.gesetze-im-internet.de/fzulg/__12.html)). It is set in a *Forschungszulagenbescheid* (research allowance notice) and offset against income or corporate tax ([§ 10 FZulG](https://www.gesetze-im-internet.de/fzulg/__10.html)).
- **§ 1(1) No. 1 StBerG:** The StBerG covers help in matters concerning federally regulated "Steuern und Vergütungen" (taxes and refunds) administered by the finance authorities ([§ 1 StBerG](https://www.gesetze-im-internet.de/stberg/__1.html)). → **The Forschungszulage application to the tax office is within StBerG scope** **[assessment, high confidence]**.
- **§ 2 StBerG:** Help in tax matters may only be given *geschäftsmäßig* (on a regular, business basis) by authorised persons, "ohne Unterschied für hauptberufliche, nebenberufliche, entgeltliche oder unentgeltliche Tätigkeiten" (whether main or side occupation, paid or unpaid). Definition: activity in matters of another person "sobald sie eine rechtliche Prüfung des Einzelfalls erfordert" (as soon as it requires a legal examination of the individual case). ([§ 2 StBerG](https://www.gesetze-im-internet.de/stberg/__2.html))
- **No RDG shortcut:** § 5(2) No. 3 RDG does not apply to tax matters. The StBerG is a separate, stricter regime.
- Free help is only allowed under supervision by a qualified person (§ 6(1) No. 2, (2) StBerG) ([§ 6 StBerG](https://www.gesetze-im-internet.de/stberg/__6.html)). Breach: administrative fine under § 160 StBerG **[from memory, not re-fetched]**, plus UWG injunctions.
- **Two-step procedure, important for design:**
  1. **BSFZ certificate (Bescheinigungsstelle Forschungszulage):** a technical assessment of whether the project is R&D (§ 6 FZulG). It is arguably *not* a tax matter, being a technical/scientific classification **[assessment, have the lawyer confirm]**.
  2. **Application to the tax office** (§ 5 FZulG, assessable costs, calculation): this is a tax matter. → **Out of scope for the tool**, apart from a generic estimate.
- **What is likely fine:** a generic calculator ("statutory rate × eligible costs you enter, capped at the statutory maximum"). It is comparable to a tax calculator or general information, with no individual legal check **[assessment]**. Take the rate and cap figures from the team's Forschungszulage research and re-check them against [§§ 3, 4 FZulG](https://www.gesetze-im-internet.de/fzulg/index.html) **[rates/caps not re-verified here; recent changes 2024–2026]**.
- **What to avoid:** deciding which costs are eligible for *this* company, filling in ELSTER forms, statements like "you will receive €X", and handling objections or audits.
- Note: a reform of the StBerG rules on limited/free help in tax matters is in the legislative process ([BT-Drs. 21/6002](https://dserver.bundestag.de/btd/21/060/2106002.pdf)) **[content and status not checked]**.

---

## 4. Liability for wrong eligibility output

- **No contract / free tool:** § 675(2) BGB states that a person giving "einen Rat oder eine Empfehlung" (advice or a recommendation) is not liable for damage from following it, "unbeschadet" (without prejudice to) contract, tort or other statutory liability ([§ 675 BGB](https://www.gesetze-im-internet.de/bgb/__675.html)). Courts may still find an implied information contract if the provider presents itself as an expert and the user relies on the output for significant decisions **[assessment]**.
- **With terms of use (later, paid):** the usual German limitation clauses apply. Liability for intent, gross negligence and injury to life, body or health cannot be excluded in standard terms (AGB) (§ 309 No. 7 BGB). Liability for slight negligence can be limited, but not for essential contractual duties (§ 307 BGB case law).
- **Typical loss scenarios:** a missed deadline because of a stale date; time spent on an ineligible application; a funding programme lost because the project was started before the application ("vorzeitiger Maßnahmebeginn", i.e. starting the measure before the application, which is a classic exclusion criterion); cumulation/de-minimis breaches leading to repayment.
- **Product liability:** The new Product Liability Directive (EU) 2024/2853 covers software, and the transposition deadline is 9 Dec 2026. German transposition: BR-Drs. 775/25, BT-Drs. 21/4297 ([IHK Köln](https://www.ihk.de/koeln/hauptnavigation/recht-steuern/neues-produkthaftungsrecht-ab-dezember-2026-7219976)) **[promulgation not verified]**. It covers death, injury, property damage and data loss, **not pure economic loss** such as a missed grant. Low relevance.
- **UWG (unfair competition law):** Claims such as "guaranteed funding", "100% hit rate" or "Fördermittelberatung by experts" for AI output are misleading (§ 5 UWG).
- **Subsidy fraud:** If the Markdown export is used to apply, *the applicant* is responsible for correct "subventionserhebliche Tatsachen" (facts relevant to the subsidy) (§ 264 StGB). The tool must never invent or embellish facts, and generated application text must be marked as a draft to be checked.

---

## 5. Design choices that keep the prototype on the safe side

**Data (GDPR)**
1. Fetch only the homepage and "about/products" pages. Skip `impressum`, `team`, `karriere`, `kontakt`, `datenschutz`.
2. Pre-filter with regex (emails, phone numbers) and instruct the model: "Do not output names of natural persons. Profile the company only."
3. No database of scraped content. Keep in memory per session. Log URLs only, or nothing.
4. Use the Claude API under the commercial terms and DPA. No training on inputs.
5. Add a footer link to a short privacy notice (Art. 13/14 content, legal basis Art. 6(1)(f), processor Anthropic, no storage).

**AI Act**
6. Put an "AI-generated" badge on the profile and on every result card (Art. 50(1)/(5)).
7. Add machine-readable marking: `generator`/`ai_generated: true` in JSON responses and Markdown front-matter (Art. 50(2)).
8. Keep a human in the loop: the user must confirm or correct the profile before matching. This is already in the concept.

**RDG/StBerG**
9. Wording: "possible fit" / "mögliche Passung" (possible fit), not "eligible" / "förderfähig" (eligible). "Information", not "Beratung" (advice).
10. Make the reasoning factual: show which criteria matched or did not match, with a link to the official programme page (Förderdatenbank des Bundes, the federal funding database, or the funding body). No legal conclusions.
11. Forschungszulage: indicative range only, with the formula visible, a cap, and the hint "BSFZ certificate + application to the tax office; consult a Steuerberater". No ELSTER help, and no cost-eligibility decisions.
12. Next step: "contact the funding body / a Fördermittelberater (funding advisor) / Steuerberater", not "we file for you". Keep the agent-filing idea out of scope until a licensed partner is involved.

**Liability**
13. Show "Stand: [date]" (as of) on every deadline, and the source URL on every programme.
14. Do not invent programmes. Only match against the curated database. If the LLM suggests something outside it, label it "unverified".
15. Put a disclaimer next to the results, not just in the footer (see below).

---

## 6. UI-ready disclaimers

**Short banner (results page)**
- DE: *KI-generierte Ersteinschätzung – keine Rechts-, Steuer- oder Fördermittelberatung. Angaben ohne Gewähr; maßgeblich sind die offiziellen Förderrichtlinien.*
- EN: *AI-generated first assessment – not legal, tax or funding advice. No guarantee of accuracy; the official programme rules prevail.*

**Per result card**
- DE: *Mögliche Passung, keine Zusage. Bitte Fristen und Voraussetzungen beim Fördergeber prüfen (Stand: {date}).*
- EN: *Possible fit, not a commitment. Please check deadlines and requirements with the funding body (as of {date}).*

**Forschungszulage estimate**
- DE: *Unverbindliche Schätzung auf Basis Ihrer Angaben und der gesetzlichen Pauschalsätze. Keine Steuerberatung. Für Antrag und förderfähige Kosten wenden Sie sich an eine Steuerberaterin oder einen Steuerberater.*
- EN: *Non-binding estimate based on your input and statutory rates. Not tax advice. For the application and eligible costs, please consult a tax adviser.*

**Profile step (Art. 50 + GDPR)**
- DE: *Dieses Profil wurde von einer KI aus öffentlich zugänglichen Inhalten Ihrer Website erstellt. Bitte prüfen und korrigieren. Wir speichern keine Website-Inhalte.*
- EN: *This profile was generated by AI from publicly available content on your website. Please review and correct it. We do not store website content.*

**Markdown export header**
- DE/EN: `<!-- ai_generated: true · Entwurf/Draft – vor Verwendung prüfen / review before use · keine Rechts-/Steuerberatung / not legal or tax advice -->`

**Privacy one-liner (footer)**
- DE: *Wir verarbeiten die eingegebene URL und öffentliche Website-Inhalte nur zur Erstellung Ihres Förderprofils (Art. 6 Abs. 1 lit. f DSGVO). Die KI-Verarbeitung erfolgt über Anthropic als Auftragsverarbeiter. Keine Speicherung.*
- EN: *We process the URL you enter and public website content only to create your funding profile (Art. 6(1)(f) GDPR). AI processing is done by Anthropic as our processor. Nothing is stored.*

---

## 7. Open points for the lawyer
- Confirm the Omnibus dates and the Art. 50(2) treatment in the OJ text of Reg. (EU) 2026/1744.
- Is the BSFZ certificate step outside the StBerG? Does a generic Forschungszulage calculator count as "Hilfeleistung in Steuersachen"?
- Can Art. 14(5)(b) GDPR be relied on if names slip through despite filtering?
- Does LLM-generated, case-specific "why it fits" text go beyond Smartlaw, and is § 5(2) No. 3 RDG still enough if we are not a classic Fördermittelberater (funding advisor)?

## Sources
- AI Act: [Art. 50](https://artificialintelligenceact.eu/article/50/), [Annex III](https://artificialintelligenceact.eu/annex/3/), [Digital Omnibus overview](https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/), [Fontvera](https://fontvera.eu/intelligence/ai-act-omnibus-delay-failed), [Stephenson Harwood](https://www.stephensonharwood.com/post/102msaw/eu-digital-omnibus-deal-simplification-of-ai-act-and-postponed-deadlines/), [Usercentrics](https://usercentrics.com/knowledge-hub/eu-ai-act-high-risk-delay-article-50-transparency-consent/), [OJ text 2024/1689](https://eur-lex.europa.eu/eli/reg/2024/1689/oj)
- GDPR: [EUR-Lex 2016/679](https://eur-lex.europa.eu/eli/reg/2016/679/oj), [EDPB Opinion 28/2024](https://edpb.europa.eu/system/files/2024-12/edpb_opinion_202428_ai-models_en.pdf), Data Omnibus status: [Myriad](https://myriad.ai/resources/digital-omnibus-on-data-what-the-council-changed-in-the-gdpr-cookie-rules-and-ai-provisions), [GDPR Local](https://gdprlocal.com/digital-omnibus-what-leaked-documents-say-about-ai-and-personal-data/)
- RDG: [§ 2](https://www.gesetze-im-internet.de/rdg/__2.html), [§ 5](https://www.gesetze-im-internet.de/rdg/__5.html), BGH I ZR 113/20: [LTO](https://www.lto.de/recht/juristen/b/bgh-urteil-izr11320-vertragsgenerator-smartlaw-keine-unzulaessige-rechtsdienstleistung-rak-hamburg-rdg-legal-tech), [beck-aktuell](https://www.beck-aktuell.de/heute-im-recht/rechtsprechung/bgh-keine-konkrete-taetigkeit-smartlaw-ist-zulaessig-2021-10-01)
- StBerG/FZulG: [§ 1 StBerG](https://www.gesetze-im-internet.de/stberg/__1.html), [§ 2 StBerG](https://www.gesetze-im-internet.de/stberg/__2.html), [§ 6 StBerG](https://www.gesetze-im-internet.de/stberg/__6.html), [§ 10 FZulG](https://www.gesetze-im-internet.de/fzulg/__10.html), [§ 12 FZulG](https://www.gesetze-im-internet.de/fzulg/__12.html), [FZulG index](https://www.gesetze-im-internet.de/fzulg/index.html)
- Liability: [§ 675 BGB](https://www.gesetze-im-internet.de/bgb/__675.html), product liability: [IHK Köln](https://www.ihk.de/koeln/hauptnavigation/recht-steuern/neues-produkthaftungsrecht-ab-dezember-2026-7219976), [BT-Drs. 21/4297](https://dserver.bundestag.de/btd/21/042/2104297.pdf)
