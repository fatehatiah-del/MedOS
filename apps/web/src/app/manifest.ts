import type { MetadataRoute } from "next";

/**
 * The web app manifest (served at /manifest.webmanifest), so MedOS can be
 * installed as an app and opened full screen. It names no private page beyond
 * the start page, and is public like the brand icons it lists.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Med OS",
    short_name: "Med OS",
    description: "A personal medical-school study operating system.",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F4F5FB",
    theme_color: "#F4F5FB",
    icons: [
      {
        src: "/brand/clinical-heart/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/clinical-heart/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      { src: "/brand/clinical-heart/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
