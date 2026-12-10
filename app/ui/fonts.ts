// Served from our own site after the build, so they also work without wifi.
import { Inter, Source_Serif_4 } from "next/font/google";

const sans = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans", fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"] });
const serif = Source_Serif_4({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-serif", fallback: ["Iowan Old Style", "Palatino Linotype", "Palatino", "Georgia", "serif"] });

export const fonts = `${sans.variable} ${serif.variable}`;
