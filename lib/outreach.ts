// The first message to a possible partner: a German draft to copy, and the same in English so the user knows what it says.
// Plain code, no Claude call, so it works without wifi. Nothing is sent, and every fact comes from the profile or an official notice.
import { abroadOf } from "./countries";
import type { Partner } from "./partners";
import type { Profile, TenderMatch } from "./types";

/** For tenders outside Germany, both texts are the English one. */
export interface PartnerMessage { german: string; english: string }

const flat = (text: string) => text.replace(/\s+/g, " ").trim();
/** At most this many words, so that the whole message stays short. */
const clip = (text: string, max: number) => { const words = flat(text).split(" "); return words.length > max ? `${words.slice(0, max).join(" ")} …` : words.join(" "); };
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
  // One point is enough for a first message.
  const missing = match.marks.find((m) => m.status === "missing" && helps.has(m.requirement));
  const proof = missing && closest(partner.proof, helps.get(missing.requirement)!, (p) => `${p.title} ${p.buyer}`)[0];
  if (!missing || !proof) return null;

  const title = clip(tender.title, 10);
  const us = flat(profile.companyName);
  const city = profile.city && flat(profile.city);
  const services = closest(profile.services.map((s) => clip(s.replace(/\([^)]*\)/g, ""), 4)).filter(Boolean), tender.title, (s) => s).slice(0, 2).join(", ");
  const clients = [...profile.references].sort((a, b) => Number(b.publicSector) - Number(a.publicSector)).slice(0, 2).map((r) => clip(r.client, 3)).join(", ");
  const certificate = profile.certifications[0] && clip(profile.certifications[0], 5);
  const bring = (service: string, reference: string, proven: string, empty: string) => [
    `- ${service}: ${services || empty}`,
    ...(clients ? [`- ${reference}: ${clients}`] : []),
    ...(certificate ? [`- ${proven}: ${certificate}`] : []),
  ];

  const message = {
    german: [
      "Betreff: Gemeinsames Angebot",
      "Guten Tag,",
      `${us}${city ? ` aus ${city}` : ""} sucht Partner für diese Ausschreibung:`,
      [title, `Auftraggeber: ${clip(tender.buyer.split(",")[0]!, 8)}`, `Angebotsfrist: ${date(tender.deadline, "de-DE")}`, tender.url].join("\n"),
      `Das fehlt uns noch:\n„${clip(missing.quote, 14).replace(/^(?=\p{Ll})/u, "… ")}“`,
      [`Auf ${flat(partner.name)} kamen wir durch diesen Auftrag:`, `„${clip(proof.title, 12)}“, ${proof.publishedAt.slice(0, 4)}`, proof.url].join("\n"),
      ["Wir bringen mit:", ...bring("Leistungen", "Referenzen", "Zertifikat", "[Ihre Leistungen]")].join("\n"),
      "Können Sie sich ein gemeinsames Angebot vorstellen? Die erlaubte Form prüfen wir vorher.",
      `Freundliche Grüße\n[Ihr Name], ${us}\n[Ihre Telefonnummer]`,
    ].join("\n\n"),
    english: [
      "Subject: Joint bid",
      "Hello,",
      `${us}${city ? ` from ${city}` : ""} is looking for partners for this tender:`,
      [title, `Buyer: ${clip(tender.buyer.split(",")[0]!, 8)}`, `Deadline: ${date(tender.deadline, "en-GB")}`, tender.url].join("\n"),
      `We still lack this:\n${flat(missing.requirement)}`,
      [`We found ${flat(partner.name)} through this contract:`, `"${clip(proof.title, 12)}", ${proof.publishedAt.slice(0, 4)}`, proof.url].join("\n"),
      ["We bring:", ...bring("Services", "References", "Certificate", "[your services]")].join("\n"),
      "Could you imagine a joint bid? We check the allowed form first.",
      `Kind regards\n[your name], ${us}\n[your phone number]`,
    ].join("\n\n"),
  };
  return abroadOf(tender.id) ? { german: message.english, english: message.english } : message;
}
