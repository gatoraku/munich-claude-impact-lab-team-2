import type { ReactNode } from "react";
import { fonts } from "./fonts";
import { Nav } from "./Nav";
import css from "./theme.module.css";

/** The frame of every page: colours, fonts, navigation and footer. It fills the window, and only the content scrolls. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className={`${css.theme} ${fonts}`}>
      <Nav />
      <main className={css.main}>
        <div className={css.content}>{children}</div>
        <footer className={css.foot}>
          <span>Independent project. Not a government or EU service.</span>
          <span>Estimates from public data. Not legal advice. The buyer decides.</span>
          <a href="/imprint">Imprint and privacy</a>
        </footer>
      </main>
    </div>
  );
}
