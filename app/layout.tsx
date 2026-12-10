import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "GrantMax", description: "Find public tenders and grants that fit your company." };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
