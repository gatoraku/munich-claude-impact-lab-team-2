# 10 – State programmes for the standard check (all 16 federal states)

_Research note, 10 Dec 2026, for issues #10 (standard check) and #11 (Germany-wide). Data file: [`10-state-programmes.csv`](10-state-programmes.csv). Most figures come from IHK pages, state publications and funding portals found by web search. Where only a third-party portal or blog says something, it is marked **[unverified]**. Official bank pages were not opened. Nothing here is legal advice; the programme guideline always wins._

## TL;DR

1. **Every state has a promotional bank, and all 16 are already in `data/grants.json`** (5 to 55 programmes each, 2 to 22 of them loans). The loan half of the standard check ("KfW + your state bank") needs no new data: filter `grants.json` by `regions` and the bank name in `funder` (table below).
2. **There is no single "Digitalbonus" across Germany.** The state digitalisation grant differs a lot by state, and several have ended. **Likely open:** Bayern, Brandenburg, Nordrhein-Westfalen (lottery, products only), Saarland, Schleswig-Holstein, Mecklenburg-Vorpommern (AI only). **Ended or exhausted:** Baden-Württemberg (grant variant; loan only now), Hessen (June 2026), Niedersachsen, very likely Thüringen. **Call already running and probably full:** Sachsen-Anhalt. **Unclear:** Berlin, Bremen, Hamburg, Rheinland-Pfalz, Sachsen.
3. **Bavaria is not typical.** The Digitalbonus Bayern (50 %, up to €7,500 Standard or €30,000 Plus, runs to 31 Dec 2027) is one of the most generous. The product should not assume every state has an equivalent.
4. **Almost all of these are "apply before you start"** and many are **de-minimis** aid. They feed recommendations 4 and 6 in `funding-logic.md`.
5. **For the app:** show the state digital grant as ✓ / ✗ / ? with a status from this table, and never as "open" without a date "as of 10 Dec 2026". Where the grant ended, say so and point to the state bank's loan, which is better than showing nothing.

---

## 1. State digitalisation grant by state

Status key: **open** = a 2026 source says applications are possible · **call** = only in rounds or by lottery · **ended** = a source says it closed with no successor · **unclear** = sources conflict or none is from 2026.

| State | Programme | Bank / body | Rate and maximum | Status (10 Dec 2026) | Notes |
|---|---|---|---|---|---|
| Baden-Württemberg | Digitalisierungsfinanzierung (formerly Digitalisierungsprämie Plus) | L-Bank, via your house bank | Loan up to €100,000 plus repayment grant | **ended** as a grant; loan open | Grant variant stopped 1 Jul (most likely 2025) per [Handwerk BW](https://handwerk-bw.de/fileadmin/media/Pressemitteilungen/2025/PM_30_Digitalisierungspraemie.pdf). Loan open to 30 Jun 2031 per [GrantBite](https://www.grantbite.com/de/funding/digitalisierungspraemie-plus-darlehen-baden-wuerttemberg) **[unverified]**. [IHK Rhein-Neckar](https://www.ihk.de/rhein-neckar/innovation/innovationsberatung/foerdermittel/digitalisierungsfinanzierung-3786170) |
| Bayern | Digitalbonus Bayern (Standard / Plus) | District governments (Bezirksregierungen) | 50 %; max €7,500 (Standard), €30,000 (Plus, once); min. €4,000 spend | **open** to 31 Dec 2027 | [Stadt München](https://stadt.muenchen.de/news/verlaengerung-digitalbonus.html), [Richtlinie](https://www.gesetze-bayern.de/Content/Document/BayVV_7071_W_14585/True). Monthly quotas reportedly run out **[unverified]** |
| Berlin | Digitalprämie Berlin | IBB Business Team (IBB) | 50 %, €1,000–17,000 | **unclear** | Terms from [GrantBite](https://www.grantbite.com/de/funding/digitalpraemie-berlin-foerderung) **[unverified]**. A 2026 blog says the funds are exhausted **[unverified]**. Guideline: [IBB](https://www.ibb.de/media/dokumente/foerderprogramme/wirtschaftsfoerderung/corona/digitalpraemie-berlin-foerderrichtlinie.pdf) |
| Brandenburg | BIG-Digital (Brandenburgischer Innovationsgutschein) | ILB; first consultation at WFBB required | 50 %; up to €50,000 for consulting | **open**, apply by 30 Jun 2027 | [IHK Cottbus](https://www.ihk.de/cottbus/innovation-und-nachhaltigkeit/innovation-und-digitalisierung/foerdermoeglichkeiten-6069406), [Richtlinie 2024](https://bravors.brandenburg.de/verwaltungsvorschriften/big_digital_2024). Deadline from [Reflecta](https://foerdermittelkompass.reflecta.org/grants/brandenburgischer-innovationsgutschein-big-digital) **[unverified]**. Another overview says €5,000–550,000, which conflicts |
| Bremen | Digitalisierung und Arbeit 4.0 (consulting only); Digitaler Mittelstand KI (implementation) | BAB, BIS Bremerhaven | not found | **unclear** | [Förderdatenbank](https://www.foerderdatenbank.de/FDB/Content/DE/Foerderprogramm/Land/Bremen/digitalisierung-und-arbeit-4-0.html); [Richtlinie Digitaler Mittelstand, 15 Mar 2024](https://www.bis-bremerhaven.de/F%C3%B6rderprogramme/Digitaler%20Mittelstand%20KI/Richtlinie%20Digitaler%20Mittelstand_Stand%2015.03.2024.pdf). Apply before hiring the consultant |
| Hamburg | Hamburg Digital Check (consulting); Hamburg-Kredit Digital (loan) | IFB Hamburg | Check: 50 %, max €5,000. Loan: grant of up to 12 % of the loan, max €20,000 | **unclear**; the Check may have closed 16 Nov 2026 **[unverified]** | [Förderdatenbank](https://www.foerderdatenbank.de/FDB/Content/DE/Foerderprogramm/Land/Hamburg/hamburg-digital-check.html), [Hamburg-Kredit Digital](https://www.hamburg.de/politik-und-verwaltung/behoerden/bwai/aktuelles/pressemeldungen/hamburg-kredit-digital--1085896). The Handelskammer gives €1,750, which conflicts |
| Hessen | DIGI-Zuschuss (GuM) | WIBank | Was max €10,000; min. €4,000 spend | **ended** June 2026, no further calls planned | Confirmed on the official [WIBank page](https://www.wibank.de/digital-zuschuss) (checked 10 Dec 2026): portal closed; only companies already selected in the lottery may still apply within the deadline in their acceptance e-mail. Earlier 2026 sources ([Merkblatt, 10 Apr 2026](https://www.wibank.de/resource/blob/wibank/464736/8c4d12698c41d88849d95ae7efa14f08/download-merkblatt-digitalisierungsmassnahmen-data.pdf), [Hessenmetall 05/2026](https://www.hessenmetall.de/files/themen/foerderung/pdf/foerderuebersicht_05_2026.pdf)) predate the end. Matches `lib/funding.ts` |
| Mecklenburg-Vorpommern | KI-Förderrichtlinie (AI) | Landesförderinstitut M-V (LFI) | 50 %, max €50,000 **[unverified]**; SMEs up to 100 staff | **open** since 30 Jun 2026, **AI projects only** | [IHK Schwerin](https://www.ihk.de/schwerin/existenzgruendung/foerderung-und-finanzierung/finanzierungshilfen-und-foerdermittel/ki-foerderrichtlinie-mv-7111556). No general digital bonus found |
| Niedersachsen | Digitalbonus.Niedersachsen innovativ | NBank | – | **ended** 31 Dec 2025, no successor announced **[unverified]** | Status from [nordflux, Jul 2026](https://nordflux.de/wissen/digitalbonus-bundeslaender-vergleich-2026). [NBank Richtlinie](https://nbank.de/medien/nb-media/Downloads/Rechtliche-Grundlagen/Richtlinien/Richtlinie-Digitalbonus.Niedersachsen-innovativ.pdf). Check the NBank innovation voucher instead |
| Nordrhein-Westfalen | MID-Digitalisierung; MID-Digitale Prozesse | NRW.BANK | MID-Digitalisierung: 50 %, max €15,000 | **call** (lottery, then application) | Since 1 Jan 2026 **only for developing marketable digital products** (AI, AR/VR …), no longer for internal digitalisation ([IHK Hagen](https://www.ihk.de/hagen/digitalisierung/foerderprogramme/mid-digitalisierung-5814486), [MB.NRW 2026 Nr. 10](https://recht.nrw.de/mbnrw/2026-10/)). Internal processes: MID-Digitale Prozesse, guideline of 29 Jul 2026 ([MB.NRW 2026 Nr. 211](https://recht.nrw.de/mbnrw/2026-211)), rate not found |
| Rheinland-Pfalz | DigiBoost | ISB | Not found (one source says up to 20 %, not clearly for DigiBoost) | **unclear** | Guideline of 26 Feb 2021, SMEs up to 100 staff, chamber advice first ([ISB FAQ](https://isb.rlp.de:443/fileadmin/user_upload/Foerderprogramme/183/FAQ.pdf), [Richtlinie](https://isb.rlp.de:443/fileadmin/user_upload/Foerderprogramme/183/Foerderrichtlinie.pdf)). Alternative: IBI-EFRE ([Förderdatenbank](https://www.foerderdatenbank.de/FDB/Content/DE/Foerderprogramm/Land/Rheinland-Pfalz/implementierung-betrieblicher-innovationen.html)) |
| Saarland | DigitalInvest KMU | Ministry of Economics (MWIDE) | Up to €20,000 **[unverified]** | **open** (since Feb 2025; listed as open by nordflux in Jul 2026) | [HWK Saarland](https://www.handwerksblatt.de/die-handwerkskammern-in-deutschland/hwk-saarland/digitalinvest-kmu-chancen-fuer-das-saarlaendische-handwerk). **Not in our `grants.json`**, so add it |
| Sachsen | Digitalisierung Zuschuss EFRE (Heranführung / Transformation) | SAB | Heranführung: up to 60 % (+10 points if bound by a collective wage agreement), €5,000–10,000 spend, micro companies only | **unclear**; IHK Dresden says no applications possible right now | [Richtlinie, amended 1 Dec 2025](https://www.revosax.sachsen.de/vorschrift/19736-Foerderrichtlinie-Digitalisierung-Zuschuss-EFRE-2021-bis-2027), [IHK Dresden](https://www.ihk.de/dresden/hauptnavigation/finanzierung-foerderung/foerdermittel-im-ueberblick/digitalisierung-zuschuss-sab--5940040). Also the SAB Digitalisierungsdarlehen (loan) |
| Sachsen-Anhalt | Sachsen-Anhalt DIGITAL INNOVATION | IB Sachsen-Anhalt | 50 %, max €70,000 | **call**; round opened 16 Nov 2026, closes after 90 applications (probably full) | [IHK Magdeburg](https://www.ihk.de/magdeburg/unternehmensinteressen/rund-um-digital/digital-innovation-6436452). The IB's [8th call](https://www.ib-sachsen-anhalt.de/fileadmin/user_upload/Dokumente/Wirtschaft/Digital_Innovation_8.F%C3%B6rderaufruf.pdf) gives 28 Sep 2026, which conflicts. Also the IB-Digitalisierungsdarlehen (loan) |
| Schleswig-Holstein | Digitalisierungsmaßnahmen in kleinen Unternehmen (DKU) | WTSH | Up to 40 %; consulting module max €20,000 (min. €2,500 cost) | **open** | [IHK Schleswig-Holstein, 4 Jun 2026](https://www.ihk.de/schleswig-holstein/produktmarken/ihre-ihk/presse/pressemitteilungen/pressemeldungen-fl/foerdermittel-digitalisierung-7075568), [Förderdatenbank](https://www.foerderdatenbank.de/FDB/Content/DE/Foerderprogramm/Land/Schleswig-Holstein/lpw-21-27-digitalisierungsmassnahmen-ku.html). Size limit given as under 50 or under 20 staff (conflict) |
| Thüringen | Digitalbonus Thüringen | TAB | 50 %, max €15,000; at most 2 applications | **probably ended**: funds exhausted, no relaunch planned **[unverified]** | Status from [nordflux, Jul 2026](https://nordflux.de/wissen/digitalbonus-bundeslaender-vergleich-2026); another 2026 blog calls it "solid". [TAB Richtlinie](https://dokumente.aufbaubank.de/10909-Digitalbonus-Richtlinie.pdf) |

## 2. State promotional banks (the loan half of the standard check)

All counts were run today on our `data/grants.json` (`level = state`, region = the state, bank name in `funder`).

| State | State bank | Programmes in our data | of which loans | Website (not opened today) |
|---|---|---|---|---|
| Baden-Württemberg | L-Bank | 34 | 22 | l-bank.de |
| Bayern | LfA Förderbank Bayern | 13 | 7 | lfa.de |
| Berlin | Investitionsbank Berlin (IBB) | 22 | 12 | ibb.de |
| Brandenburg | Investitionsbank des Landes Brandenburg (ILB) | 27 | 11 | ilb.de |
| Bremen | Bremer Aufbau-Bank (BAB) | 17 | 10 | bab-bremen.de |
| Hamburg | IFB Hamburg | 38 | 18 | ifbhh.de |
| Hessen | WIBank | 20 | 7 | wibank.de |
| Mecklenburg-Vorpommern | Landesförderinstitut M-V (LFI) | 9 | 2 | lfi-mv.de |
| Niedersachsen | NBank | 27 | 4 | nbank.de |
| Nordrhein-Westfalen | NRW.BANK | 19 | 8 | nrwbank.de |
| Rheinland-Pfalz | ISB | 22 | 10 | isb.rlp.de |
| Saarland | SIKB | 5 | 3 | sikb.de |
| Sachsen | Sächsische Aufbaubank (SAB) | 55 | 14 | sab.sachsen.de |
| Sachsen-Anhalt | IB Sachsen-Anhalt | 27 | 10 | ib-sachsen-anhalt.de |
| Schleswig-Holstein | IB.SH | 22 | 10 | ib-sh.de |
| Thüringen | Thüringer Aufbaubank (TAB) | 29 | 7 | aufbaubank.de |

The names to match on are in the CSV column `bank_match`.

## 3. Gaps in our data

- **Missing from `grants.json`:** DigitalInvest KMU (Saarland), KI-Förderrichtlinie M-V, Digitalprämie Berlin, DigiBoost (RLP), Digitalbonus Niedersachsen. The last two may be correct to leave out if they have ended.
- **Present but probably closed:** Digitalbonus Thüringen, BW Digitalisierungsfinanzierung (the grant part). The data has no status field, so the app cannot tell. The `status` column in the CSV fills this for the 16 programmes in the standard check.
- **NRW changed its scope on 1 Jan 2026.** A company that wants to digitalise its own processes should be pointed to MID-Digitale Prozesse, not MID-Digitalisierung.

## Recommendation for the 6-hour build

1. Add a small `stateStandardCheck` lookup keyed by state, from `10-state-programmes.csv`: programme name, bank, status, rate/max, URL.
2. In the standard check, show the state grant with the status from this table (✓ open / ? call or unclear / ✗ ended), always with "as of 10 Dec 2026".
3. Where the grant ended or is unclear, show the state bank's loans from `grants.json` instead, filtered by `bank_match`.
4. Add DigitalInvest KMU (Saarland) and the M-V KI-Förderrichtlinie as manual rows; they are open and missing.
5. Ask the funding expert to confirm the "unclear" rows, Berlin and Sachsen first.

## Ran and saw
- Counts of state programmes and state-bank programmes in `data/grants.json` (run today).
- Which digitalisation programmes `grants.json` contains for each state (run today).

## Inferred
- Status for each state, from IHK pages, official guidelines and 2026 overviews found by web search on 10 Dec 2026.

## Not verified
- No official state-bank or ministry page was opened today; every "open" means a 2026 source said so, not that a portal accepted an application.
- Figures marked [unverified] come from third-party portals (GrantBite, Reflecta, nordflux, skill-sprinters) or blogs.
- Bank website domains in section 2 are written from knowledge, not checked today.
