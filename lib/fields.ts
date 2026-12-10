// Which field a contract belongs to, by its product codes (CPV). A cleaning contract is only compared with cleaning contracts,
// and IT word weights and numbers stay the same however many other contracts we save.
import type { Award, Tender } from "./types";

/** Software, IT services, computers, telecoms equipment and networks. */
const IT_CPV = /^(48|72|30[0-3]|32|642|643|5031|5032|5033|5161|7995)/;
const hasItService = (codes: string[]) => codes.some((c) => c.startsWith("72"));
export const isItCode = (code: string | undefined) => IT_CPV.test(code ?? "");

/** "it", a two-digit main group such as "90", "goods-48" for IT products without IT services, or null when a tender has no codes. */
export function fieldOf(cpv: string[]): string | null {
  if (hasItService(cpv)) return "it";
  const main = cpv[0];
  return main ? `${isItCode(main) ? "goods-" : ""}${main.slice(0, 2)}` : null;
}

const pools = new WeakMap<Award[], Map<string, Award[]>>();

/** The past contracts of one field. Always the same list for the same field, because the word index is built once per list. */
export function awardsIn(field: string | null, awards: Award[]): Award[] {
  if (!field) return awards;
  const known = pools.get(awards) ?? new Map<string, Award[]>();
  pools.set(awards, known);
  const found = known.get(field) ?? awards.filter((a) => {
    const own = fieldOf(a.cpv);
    return !own || own === field || (own === "it" && field.startsWith("goods-"));
  });
  known.set(field, found);
  return found;
}
export const awardsLike = (tender: Pick<Tender, "cpv">, awards: Award[]) => awardsIn(fieldOf(tender.cpv), awards);

/** Electrical work and painting are both building works, but not the same trade. The main code of one must fit a code of the other. */
export function sameTrade(a: string[], b: string[]): boolean {
  const fits = (main: string | undefined, others: string[]) => {
    const own = trade(main);
    return own !== "" && others.map(trade).some((o) => o !== "" && (o.startsWith(own) || own.startsWith(o)));
  };
  return fits(a[0], b) || fits(b[0], a);
}
/** True only when both state their trade. One building site has many notices with nearly the same title. IT titles tell contracts apart by themselves. */
export const otherTrade = (a: string[], b: string[]) => fieldOf(a) !== "it" && a.some(trade) && b.some(trade) && !sameTrade(a, b);
/** "45311" for electrical installation, "4531" for all building services, "909" for cleaning, "" for codes that name no trade, such as 90000000 or 45200000 (any building work). */
function trade(code = ""): string {
  const digits = code.slice(0, code.startsWith("45") ? 5 : 4).replace(/0+$/, "");
  return digits.length > (code.startsWith("45") ? 3 : 2) ? digits : "";
}

/** Tenders from the fields these ones are mostly in. Used to fill up a list without changing the subject. A few examples say too little, then all fields count. */
export function inSameFields<T extends Tender>(all: T[], examples: Tender[]): T[] {
  const counts = new Map<string | null, number>();
  for (const t of examples) counts.set(fieldOf(t.cpv), (counts.get(fieldOf(t.cpv)) ?? 0) + 1);
  const most = Math.max(0, ...counts.values());
  return examples.length >= 5 ? all.filter((t) => (counts.get(fieldOf(t.cpv)) ?? 0) * 4 >= most) : all;
}
