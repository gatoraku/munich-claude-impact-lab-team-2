import type { GrantMoney } from "./types";

/** The amount in a few words: the rate, or else the maximum, up to the first comma. Null when we know neither. Safe for the browser. */
export function shortMoney(money: GrantMoney | null | undefined): string | null {
  const text = money?.rate ?? money?.max;
  return text ? text.split(/;|, (?!\d)|\. |\(/)[0]!.replace(/EUR ?/g, "€").trim() : null;
}
