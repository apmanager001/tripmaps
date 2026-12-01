import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "My Trip Maps",
    short_name: "Trip Maps",
    description: "Turn your travel photos into interactive maps you can share.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbfaf7",
    theme_color: "#0f766e",
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { src: "/tripmap.webp", sizes: "any", type: "image/webp", purpose: "any" },
    ],
    categories: ["travel", "lifestyle", "photo"],
    lang: "en",
    scope: "/",
  };
}
