"use client";
import { Landmark, Megaphone, Search, Smartphone, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import css from "./theme.module.css";

const PAGES = [
  { href: "/demo", word: "Find", icon: Search },
  { href: "/calls", word: "Open calls", icon: Megaphone },
  { href: "/join", word: "Join", icon: UserPlus },
  { href: "/buyer", word: "Public offices", icon: Landmark },
  { href: "/phone", word: "Phone", icon: Smartphone },
];

/** A column on the left on a computer, a bar at the bottom on a phone. */
export function Nav() {
  const here = usePathname();
  return (
    <nav className={css.nav} aria-label="Pages">
      <Link href="/demo" className={css.brand}><Mark />Tender match</Link>
      <div>{PAGES.map(({ href, word, icon }) => <Link key={href} href={href} aria-current={here === href ? "page" : undefined}><Icon of={icon} size={20} />{word}</Link>)}</div>
    </nav>
  );
}
