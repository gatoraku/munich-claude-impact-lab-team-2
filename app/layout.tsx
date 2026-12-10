import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "Tender match", description: "Find public tenders your company can win." };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
