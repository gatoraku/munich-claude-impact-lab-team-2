// Turns the text we read from a website into a few short, plain pieces the screen can show while the profile is being drafted. Pure, no network.
export interface PreviewPage { url: string; title: string; excerpt: string; chars: number }

const clean = (s: string) => s
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // links and images keep only their words
  .replace(/^(Title|URL Source|Published Time|Markdown Content|Warning):.*$/gm, " ")
  .replace(/\bFinal URL:\s*/gi, " ") // the reader sometimes inlines this header before the body; drop the label, keep the text
  .replace(/Skip to content/gi, " ")
  .replace(/\bImage \d+:\s*/g, "")
  .replace(/https?:\/\/\S+/g, "")
  .replace(/[#*_>`|]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();

/** The reader joins pages as "## <url>" followed by the page text. Returns at most four pages, text only. */
export function toPreview(siteText: string): PreviewPage[] {
  const parts = siteText.split(/^## (?=https?:\/\/)/m).filter((p) => p.trim());
  return parts.slice(0, 4).map((p) => {
    const nl = p.indexOf("\n");
    const url = (nl < 0 ? p : p.slice(0, nl)).trim();
    const body = nl < 0 ? "" : p.slice(nl + 1);
    const heading = body.match(/^#{1,3}\s+(.+)$/m)?.[1] ?? "";
    const text = clean(body);
    return { url: /^https?:\/\//.test(url) ? url : "", title: clean(heading).slice(0, 120) || text.slice(0, 80), excerpt: text.slice(0, 700), chars: text.length };
  }).filter((p) => p.url && p.chars > 0);
}
