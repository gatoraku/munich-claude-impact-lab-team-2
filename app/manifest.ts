import type { MetadataRoute } from "next";

/** Lets people add the site to their home screen, where it opens full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Second Opinion",
    short_name: "2nd Opinion",
    description: "Find public tenders and grants that may fit your company, and who you could win them with.",
    start_url: "/demo",
    display: "standalone",
    background_color: "#f4f6f5",
    theme_color: "#f4f6f5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
