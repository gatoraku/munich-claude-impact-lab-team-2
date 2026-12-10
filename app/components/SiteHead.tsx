"use client";
import { Gauge, Landmark, Map, Megaphone, Search, UserPlus } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { HEAD_LINKS } from "./links";
import { Stars } from "./Stars";

const ICONS = { "/": Search, "/score": Gauge, "/map": Map, "/calls": Megaphone, "/join": UserPlus, "/buyer": Landmark };

/** The head of every page. `children` is a row of its own below, such as the steps on the start page. */
export function SiteHead({ home = "/", children }: { home?: string; children?: ReactNode }) {
  const here = usePathname();
  return (
    <>
      <header className="site-head">
        <a className="brand" href={home}>
          <span className="brand-stars"><Stars size={40} /></span>
          <span className="brand-name">GrantMax<small className="tagline">Grants and tenders that fit</small></span>
        </a>
        <nav className="head-links" aria-label="Pages">
          {HEAD_LINKS.map(([href, label]) => {
            const Icon = ICONS[href];
            return <a key={href} href={href} aria-current={here === href ? "page" : undefined}><Icon size={18} aria-hidden="true" />{label}</a>;
          })}
        </nav>
      </header>
      {children}
    </>
  );
}
