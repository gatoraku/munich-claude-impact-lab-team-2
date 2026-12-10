import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Score your application | GrantMax", description: "See how well your draft answers the official requirements, and what to improve." };
export default function Layout({ children }: { children: ReactNode }) { return children; }
