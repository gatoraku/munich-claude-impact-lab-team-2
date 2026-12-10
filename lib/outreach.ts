// The first message to a possible partner: a German draft to copy, and the same in English so the user knows what it says.
// Plain code, no Claude call, so it works without wifi. Nothing is sent, and every fact comes from the profile or an official notice.
import type { Partner } from "./partners";
import type { Profile, TenderMatch } from "./types";

export interface PartnerMessage { german: string; english: string }

const flat = (text: string) => text.replace(/\s+/g, " ").trim();
const date = (iso: string, locale: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** How many longer words of `a` also appear in `b`. */
const shared = (a: string, b: string) => new Set(a.toLowerCase().match(/\p{L}{4,}/gu)?.filter((word) => b.toLowerCase().includes(word))).size;
/** The items closest to a text first. Equal ones keep their order. */
const closest = <T>(items: T[], to: string, text: (item: T) => string) => [...items].sort((a, b) => shared(text(b), to) - shared(text(a), to));

/** Null when the partner has no public contract, or nothing it may help with is marked as missing. */
export function partnerMessage({ profile, match, partner }: {
  profile: Pick<Profile, "companyName" | "city" | "services" | "references" | "certifications">;
  match: Pick<TenderMatch, "tender" | "marks">;
  partner: Pick<Partner, "name" | "mayHelpWith" | "proof">;
}): PartnerMessage | null {
  const { tender } = match;
  const helps = new Map(partner.mayHelpWith.map((h) => [h.requirement, h.why]));
  const missing = match.marks.filter((m) => m.status === "missing" && helps.has(m.requirement)).slice(0, 3);
  const proof = closest(partner.proof, missing.map((m) => helps.get(m.requirement)).join(" "), (p) => `${p.title} ${p.buyer}`)[0];
  if (!missing.length || !proof) return null;

  const title = flat(tender.title);
  const us = flat(profile.companyName);
  const city = profile.city && flat(profile.city);
  const services = closest(profile.services.map((s) => flat(s.replace(/\([^)]*\)/g, ""))).filter(Boolean), title, (s) => s).slice(0, 4).join(", ");
  const clients = [...profile.references].sort((a, b) => Number(b.publicSector) - Number(a.publicSector)).slice(0, 3).map((r) => flat(r.client)).join(", ");
  const certificates = profile.certifications.slice(0, 3).map(flat).join(", ");
  const bring = (service: string, reference: string, certificate: string, empty: string) => [
    `- ${service}: ${services || empty}`,
    ...(clients ? [`- ${reference}: ${clients}`] : []),
    ...(certificates ? [`- ${certificate}: ${certificates}`] : []),
  ];
  const one = missing.length === 1;

  return {
    german: [
      `Betreff: Anfrage für ein gemeinsames Angebot: ${title}`,
      "Guten Tag,",
      `mein Name ist [Ihr Name], und ich schreibe Ihnen für ${us}${city ? ` aus ${city}` : ""}. Wir interessieren uns für diese öffentliche Ausschreibung und suchen dafür ein Partnerunternehmen:`,
      [`Titel: ${title}`, `Auftraggeber: ${flat(tender.buyer)}`, `Angebotsfrist: ${date(tender.deadline, "de-DE")}`, `Bekanntmachung: ${tender.url}`].join("\n"),
      `Auf ${flat(partner.name)} sind wir durch diesen öffentlichen Auftrag aufmerksam geworden:`,
      [`„${flat(proof.title)}“`, `Auftraggeber: ${flat(proof.buyer)}`, `Vergabe veröffentlicht am ${date(proof.publishedAt, "de-DE")}: ${proof.url}`].join("\n"),
      ["Das bringen wir mit:", ...bring("Leistungen", "Referenzen", "Zertifikate", "[Ihre Leistungen]")].join("\n"),
      [`Uns fehlt noch ${one ? "eine passende Referenz" : "der Nachweis zu einigen Punkten"}. In der Bekanntmachung steht dazu:`, ...missing.map((m) => `- „${flat(m.quote).replace(/^(?=\p{Ll})/u, "… ")}“`)].join("\n"),
      "Haben Sie eine solche Referenz, und können Sie sich ein gemeinsames Angebot vorstellen? Ob Bietergemeinschaft oder Unterauftrag: Was erlaubt ist, müssten wir vorher in den Vergabeunterlagen prüfen.",
      "Wegen der Frist freue ich mich über eine baldige Antwort. Für ein kurzes, unverbindliches Gespräch erreichen Sie mich unter [Ihre Telefonnummer].",
      `Mit freundlichen Grüßen\n[Ihr Name]\n${us}`,
    ].join("\n\n"),
    english: [
      `Subject: Question about a joint bid: ${title}`,
      "Hello,",
      `my name is [your name], and I am writing for ${us}${city ? ` from ${city}` : ""}. We are interested in this public tender and are looking for a partner company:`,
      [`Title: ${title}`, `Buyer: ${flat(tender.buyer)}`, `Deadline: ${date(tender.deadline, "en-GB")}`, `Notice: ${tender.url}`].join("\n"),
      `We noticed ${flat(partner.name)} because of this public contract:`,
      [`"${flat(proof.title)}"`, `Buyer: ${flat(proof.buyer)}`, `Award published on ${date(proof.publishedAt, "en-GB")}: ${proof.url}`].join("\n"),
      ["This is what we bring:", ...bring("Services", "References", "Certificates", "[your services]")].join("\n"),
      [`We still lack ${one ? "a matching reference" : "proof for some points"}. In short, the notice asks for:`, ...missing.map((m) => `- ${flat(m.requirement)}`)].join("\n"),
      "Do you have such a reference, and could you imagine a joint bid? As a bidding group or with a subcontract: we would first have to check in the tender documents what is allowed.",
      "Because of the deadline, I would be glad about a quick answer. For a short talk without obligation, you can reach me at [your phone number].",
      `Kind regards\n[your name]\n${us}`,
    ].join("\n\n"),
  };
}
