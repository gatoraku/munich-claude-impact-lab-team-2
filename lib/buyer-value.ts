/** "800.000", "800.000,50 €", "1,5 Mio" or "800000" as whole euros. Null when it is no clear amount. Safe to use in the browser. */
export function parseEuros(input: string): number | null {
  const [, number, million] = /^(\d[\d.,\s']*?)\s*(mio\.?|millionen|million)?$/i.exec(input.replace(/€|\beuros?\b|\beur\b/gi, "").trim()) ?? [];
  if (!number) return null;
  let plain = number.replace(/[\s']/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(plain) && !million) plain = plain.replace(/\./g, "").replace(",", "."); // 800.000,50
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(plain) && !million) plain = plain.replace(/,/g, ""); // 800,000.50
  else plain = plain.replace(",", "."); // 1,5
  return /^\d+(\.\d+)?$/.test(plain) ? Math.round(Number(plain) * (million ? 1e6 : 1)) || null : null;
}
