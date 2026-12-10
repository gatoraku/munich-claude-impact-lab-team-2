"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { HEAD_LINKS } from "./links";
import { Stars } from "./Stars";

/** The head of every page. `children` is the right side, such as the steps on the start page. */
export function SiteHead({ home = "/", children }: { home?: string; children?: ReactNode }) {
  const here = usePathname();
  return (
    <header className="site-head">
      <a className="brand" href={home}>
        <span className="brand-stars"><Stars size={40} /></span>
        <span>GrantMax<small className="tagline">Where companies and public offices meet.</small></span>
      </a>
      <nav className="head-links" aria-label="Pages">
        {HEAD_LINKS.map(([href, label]) => <a key={href} href={href} aria-current={here === href ? "page" : undefined}>{label}</a>)}
      </nav>
      {children}
    </header>
  );
}
