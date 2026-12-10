# Legal read: stars, source texts, the data flow and the word "possible fit"

_Kiro, 10 Dec 2026, for the hand-in. **This is not legal advice.** It is a team member's reading of public sources, written so a lawyer can check it quickly. Nobody on the team is a lawyer. The earlier, longer note is [docs/research/08-legal-guardrails.md](research/08-legal-guardrails.md); this note does not repeat it._

Each answer has three parts: what I am sure of (I read the source today), what I infer (my reading, could be wrong) and what a lawyer must confirm. The code facts come from the branches `build/matrix-flow` (db4f3d2) and `build/matrix-ui-muse` (1be020b, the redesign, not merged yet).

## (a) Seven stars on an open arc, and the footer line

**What we show.** `app/components/Stars.tsx` on the Muse branch draws seven five-point stars of different sizes on an open arc of about 160 degrees (angles 10 to 170). They are navy on paper, never gold, never a closed circle and never on a blue field. The footer on every screen says "Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice." The Sources strip adds "Independent service. Sources are not partners or endorsers." The design brief asks for a site that looks "official, with a European feel (stars)" (docs/spec-design.md, line 7).

**Sure.**
- The EU emblem is twelve gold stars in a closed circle on blue. Its use by third parties is governed by the administrative agreement with the Council of Europe (OJ C 271, 8 Sep 2012, 2012/C 271/04). Anyone may use the emblem "or any of its elements" without asking, as long as the use does not suggest a connection with the EU that does not exist, does not suggest EU support, sponsorship or approval, and is not unlawful. Registering it, or a heraldic imitation, as a trade mark is not accepted ([EU legal notice, "Use of the EU emblem by third parties"](https://european-union.europa.eu/legal-notice_en)).
- German unfair-competition law (UWG) treats as misleading any statement or symbol that relates to sponsorship or to an approval of the business or its service (§ 5(2) No. 4 UWG), and any misleading statement about the business's relationships (§ 5(2) No. 3). Images count as statements (§ 5(4)). ([§ 5 UWG](https://www.gesetze-im-internet.de/uwg_2004/__5.html))
- The blacklist in the UWG annex (No. 4: falsely claiming approval by a public body) applies only "gegenüber Verbrauchern", towards consumers ([UWG Anhang](https://www.gesetze-im-internet.de/uwg_2004/anhang.html)). Our users are companies, so § 5 is the relevant rule, not the blacklist.

**Inferred.**
- Seven navy stars on an open arc are not the emblem and, in my reading, not a heraldic imitation of it. A single star is a generic shape. The risk is the overall impression, not the drawing: a site about EU funding that is built to look official, with stars, may lead a reader to think it is an EU or government service. The footer line and the Sources line work against that impression, and they are in plain readable size, which matters.
- A disclaimer helps only if the rest of the page does not contradict it. Things that would undo it: a blue field behind the stars, gold stars, twelve stars, a closed ring, the EU flag or TED logo anywhere (TED's legal notice forbids the TED logo, see docs/research/01-data-sources.md), page titles such as "EU funding portal", or ".eu"-style naming.
- UWG applies only to a "geschäftliche Handlung" (a commercial act). A free hackathon prototype on localhost is probably not one. A public site that later earns money is. So the risk is low today and grows with launch.

**A lawyer must confirm.** Whether the overall look on a public host still creates a misleading impression under § 5 UWG despite the footer. Whether the arc is safe to register as a trade mark, if the team ever wants that (§ 8(2) MarkenG, Art. 6ter Paris Convention; not checked today).

## (b) Grant and tender text word for word, with our summary marked as written by the model

**What we show.** In the expanded row the left column is the programme or notice text, labelled "Word for word from the source.", with a credit line "Source: <link> · <source name>". Below it is "Our summary — written by the model" under its own heading (`app/components/Matrix.tsx` on the Muse branch, lines 267 to 292).

**Sure.**
- The German programme texts come from the Förderdatenbank des Bundes, © BMWE, via the CorrelAID copy, under CC BY-ND 4.0. EU calls and EU tenders are under the Commission reuse policy (Decision 2011/833/EU, CC BY 4.0 by default). TED notices may be reused with credit (data/README.md). The CC BY-ND licence was read second-hand from CorrelAID's licence file; nobody on the team opened the Förderdatenbank imprint, which shows a CAPTCHA (docs/research/01-data-sources.md, line 50).
- CC BY-ND 4.0 lets you copy and share the material unchanged. It forbids sharing "Adapted Material", meaning material that is translated, altered, arranged, transformed or otherwise modified in a way that needs the right holder's permission ([CC BY-ND 4.0 legal code](https://creativecommons.org/licenses/by-nd/4.0/legalcode), section 1(a)). Technical changes needed to show the material in another format are allowed (section 2(a)(4)).
- Attribution under section 3(a) needs: the creator, the copyright notice, a notice that the CC licence applies with a link to it, a link to the material where practical, and a note if we changed it. It may be done in any reasonable way, for example through a link to a page that lists it.

**Inferred.**
- Showing the text word for word with a source link is the use the licence allows. Turning HTML into plain text is a format change and is allowed.
- The credit line as built names the source and links it, but does not name the licence or link to it, and does not say what we changed. data/README.md does say both. That is a gap for the CC BY-ND and CC BY texts. A short line such as "Förderdatenbank des Bundes, © BMWE, CC BY-ND 4.0 (link). Formatting changed, contact details removed." under each quoted text, or one link to a credits page, would close it.
- data/README.md says we removed contact details and, for some programmes, show an excerpt of the description. Removing parts of a text may count as altering it. My reading is that a faithful excerpt that is marked as an excerpt is low risk, but it is the weakest point under ND.
- Our own summary is a separate text that states facts from the programme in other words. Facts and ideas are not protected, so a short summary with enough distance from the wording is in my reading not an adaptation ([§ 23(1) UrhG](https://www.gesetze-im-internet.de/urhg/__23.html): no adaptation if the new work keeps enough distance). It becomes risky if the model copies long passages or translates the original. A full machine translation of an ND text is an adaptation by definition ("translated").
- Many funding guidelines are official texts. § 5 UrhG may make some of them free of copyright altogether, which would only help. I did not check which.

**A lawyer must confirm.** That the CC BY-ND licence really covers the Förderdatenbank texts (someone should open its imprint by hand). Whether removing contact details and showing excerpts counts as an adaptation. Whether model summaries of ND texts are safe, and where the line is. Whether the TED and portal texts need "© European Union" in the credit line.

## (c) Sending a company's web address to Jina and to the model provider

**What happens.** The website address the user types goes from our server to Jina Reader (`https://r.jina.ai/` + the address, `lib/reader.ts`). Jina fetches the home page and up to four more pages, chosen by topic, one of which is the Impressum. The page text, the profile fields, the user's answers and the purpose then go to the model provider: Anthropic (Claude API) by default, or OpenRouter and the provider behind it when `LLM_PROVIDER` is set. If Jina fails, our server fetches the pages itself. The demo page for partners also sends the company name to GLEIF, TED and CORDIS (`lib/credibility.ts`). The browser keeps the profile in `sessionStorage` for the open tab (`App.tsx`, Muse branch). Our code writes no database and no files. The profile prompt tells the model not to output names, emails or phone numbers (`lib/profile.ts`, line 44), but nothing removes them before the text is sent.

**Sure.**
- A company's own data is not personal data under the GDPR (Recital 14). An Impressum almost always names the managing director (§ 5 DDG requires it), and for sole traders the whole site is about a person. So the pipeline processes personal data.
- The privacy note must tell our users what Art. 13 GDPR lists: who the controller is and how to reach them; the purposes and the legal basis (here most likely Art. 6(1)(f), legitimate interest, with the interest named); the recipients (Jina, the model provider, OpenRouter if used, the host, and GLEIF, TED and CORDIS for the demo page); transfers outside the EU and the safeguard used; how long data is kept; the rights to access, correction, deletion, restriction and objection (Art. 15 to 21) and to complain to a supervisory authority (Art. 77); and that no automated decision with legal effect is made (Art. 22).
- Anthropic's commercial API terms say customer content is not used for training ([Anthropic privacy centre](https://support.claude.com/en/articles/9267385-does-anthropic-act-as-a-data-processor-or-controller)), and Anthropic offers a Data Processing Addendum. OpenRouter says it does not keep prompts unless you opt in, and that the provider it routes to applies its own retention ([OpenRouter data collection](https://openrouter.ai/docs/guides/privacy/data-collection)).
- Jina AI was acquired by Elastic in October 2025, and Jina's own site says its legal identity has moved to Elastic ([Jina, contact sales FAQ](https://jina.ai/contact-sales/)). So the recipient to name is an Elastic company, not "Jina AI GmbH".
- The Imprint itself does not need privacy content. It needs the provider's name and address, for a legal person the legal form and representative, a fast electronic contact including email, and the register and number if registered (§ 5 DDG for services usually offered for money; [§ 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html)). Even a free site that is not purely private needs name and address (§ 18(1) MStV, [IHK Karlsruhe](https://www.ihk.de/karlsruhe/fachthemen/recht/internetrecht/impressumspflichten-6266634)).

**Inferred.**
- We are the controller. Anthropic and Jina/Elastic are processors only if we accept their DPAs for the accounts we use. Without an accepted DPA and without a Jina API key (the free tier), Jina's role is unclear.
- People named on the scanned sites are data subjects who never visit us. Art. 14 would require informing them. The exception for disproportionate effort (Art. 14(5)(b)) is arguable only if we minimise and publish the note. The cheapest fix is technical (not my lane): skip the Impressum for the model call or strip names before it.
- "Nothing stored on our server" is true for our code. It is not yet true for the host: any host keeps access logs with IP addresses. The note must name the host and its log period once there is one.
- `sessionStorage` is strictly needed for the service the user asked for, so no consent banner is needed for it ([§ 25(2) No. 2 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html)). No cookies are set by our code.
- A data protection officer is likely not required for a team this size (§ 38 BDSG), but I did not check this.

**A lawyer must confirm.** The legal basis and the balancing test for third-party sites (a user may enter any company's address, not only their own). Which Elastic entity runs Jina Reader, where it processes, and whether its DPA covers the free tier. The transfer safeguard for Anthropic, OpenRouter and the providers behind it (Data Privacy Framework or standard contractual clauses). Whether Art. 14(5)(b) holds.

## (d) "Possible fit", never "eligible"

**Sure.**
- The product says "possible fit" and leaves the decision to the buyer or funding body (`lib/eligibility.ts`, line 1). `lib/wording.ts` rewrites "eligible" in model output, and `lib/wording.test.ts` passes (I ran it: 6 of 6 wording cases pass with `bun test lib/wording.test.ts`). The coach prompt forbids "eligible", "qualified" and "guaranteed" (`lib/coach.ts`, line 98).
- Misleading statements about the results to be expected from a service are unfair under § 5(2) No. 1 UWG. Only the funding body decides on eligibility.

**Inferred.**
- "Possible fit" with visible criteria and a source link is the safe wording, for UWG and for the Legal Services Act (RDG, see the earlier note, section 3). It describes a first reading, not a legal check of the case.
- The rule is not yet complete in the data we show offline. The three saved examples on the Muse branch (`app/components/saved/*.json`) contain "eligible" in 8 model-written strings (fields `summary`, `evidence`, `note`), for example "fits the eligible group, but whether it is eligible depends…". The other hits are in fields quoted from the source (`requirement`, `original`, `quote`), which must stay word for word. The model-written ones should go through `careful()` from `lib/wording.ts` or be re-saved. This is in the Muse lane, not mine.

**A lawyer must confirm.** Nothing specific beyond the earlier note's open RDG question: whether case-specific model text still counts as general information.

## What the owner must do before a public host

1. Fill the Imprint placeholders (name, address, email, register if any).
2. Pick the host and add it and its log period to the privacy note.
3. Accept the Anthropic DPA for the account used; decide on Jina (API key and DPA, or the built-in reader only).
4. Add the licence and "changes made" to the credit line under quoted texts.
5. Run all model-written text in the saved examples through the wording filter.
6. Have a lawyer read this note.
