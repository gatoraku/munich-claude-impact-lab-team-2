import { Globe, Plug } from "lucide-react";
import type { Ref } from "react";
import Max from "./max/Max";
import { BRAND } from "./max/brand";

// The title above the address field. Max is decoration only.
export function LandingHero({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  return (
    <section className="lp-hero" aria-label={BRAND}>
      <Max look="pip" pose="wave" size="clamp(72px, 9vw, 120px)" />
      <div>
        <h1 className="lp-title" ref={headingRef} tabIndex={-1}>Give us your website. Find the best grants.</h1>
        <p className="lp-sentence">We read it, draft a profile you correct, and check it against 1,531 grants and 1,786 tenders from Germany and the EU.</p>
        <p className="lp-where"><Globe size={16} aria-hidden="true" /><span>We cover <b>Germany, the EU, the UK, the US and Canada</b>. <a href="#countries">What is where</a></span></p>
        <p className="lp-where"><Plug size={16} aria-hidden="true" /><span>Use it here, or inside <b>Claude</b> with our connector (MCP). <a href="#ways">All ways to use it</a></span></p>
      </div>
    </section>
  );
}
