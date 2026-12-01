import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Private/app-only areas. /_next/ is intentionally NOT blocked: search engines
        // need the JS and CSS there to render pages. Embeds are allowed but carry noindex.
        disallow: ["/dashboard", "/admin", "/newPOIUPLOAD", "/reset-password/", "/verify-email/", "/api/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
