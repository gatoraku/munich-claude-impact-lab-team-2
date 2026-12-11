import type { Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "GrantMax", description: "Find public tenders and grants that fit your company. Germany, the EU, the UK, the US and Canada. Winning project, Claude Impact Lab Munich 2026." };

// The site has one light look. Browsers in dark mode must not recolour parts of it.
export const viewport: Viewport = { colorScheme: "only light", themeColor: "#F7F8F8" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
