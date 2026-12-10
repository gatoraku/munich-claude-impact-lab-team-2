"use client";
import { Landmark, Search, Smartphone, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import css from "./theme.module.css";

const PAGES = [
  { href: "/demo", word: "Find", icon: Search },
  { href: "/join", word: "Join", icon: UserPlus },
  { href: "/buyer", word: "Public offices", icon: Landmark },
  { href: "/phone", word: "Phone", icon: Smartphone },
];

/** At the top on a computer, at the bottom on a phone. */
export function Nav() {
  const here = usePathname();
  return (
    <nav className={css.nav} aria-label="Pages">
      <div>{PAGES.map(({ href, word, icon }) => <Link key={href} href={href} aria-current={here === href ? "page" : undefined}><Icon of={icon} />{word}</Link>)}</div>
    </nav>
  );
}
