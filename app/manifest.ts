import type { MetadataRoute } from "next";

/** Lets people add the site to their home screen, where it opens full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GrantMax",
    short_name: "GrantMax",
    description: "Find public tenders and grants that may fit your company, and who you could win them with.",
    start_url: "/demo",
    display: "standalone",
    background_color: "#12235a",
    theme_color: "#12235a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
