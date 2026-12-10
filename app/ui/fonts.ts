// Served from our own site after the build, so it also works without wifi.
import { Schibsted_Grotesk } from "next/font/google";

const sans = Schibsted_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans", fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"] });

export const fonts = sans.variable;
