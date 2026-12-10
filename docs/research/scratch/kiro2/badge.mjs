// Throwaway: the whole badge generator. score null => grey "not rated".
export function badge(score, label = "Funding fit") {
  const value = score == null ? "n/a" : `${score}/100`;
  const color = score == null ? "#9ca3af" : score >= 70 ? "#16a34a" : score >= 40 ? "#d97706" : "#dc2626";
  const w1 = Math.round(label.length * 6.6 + 16), w2 = Math.round(value.length * 6.8 + 16);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w1 + w2}" height="24" role="img" aria-label="${label}: ${value}">
<rect width="${w1}" height="24" rx="4" fill="#1f2937"/><rect x="${w1}" width="${w2}" height="24" rx="4" fill="${color}"/><rect x="${w1}" width="8" height="24" fill="${color}"/>
<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="${w1 / 2}" y="16">${label}</text><text x="${w1 + w2 / 2}" y="16" font-weight="bold">${value}</text></g></svg>`;
}
if (import.meta.main) for (const s of [82, 55, 20, null]) await Bun.write(`badge-${s ?? "na"}.svg`, badge(s));
