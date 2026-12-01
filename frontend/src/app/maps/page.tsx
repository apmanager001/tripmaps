import type { Metadata } from "next";
import { generateMetadata as generateSEOMetadata, seoConfigs } from "@/lib/seo";
import { Suspense } from "react";
import ExploreMapsBrowser from "./comp/exploreMapsBrowser";

// Generate metadata for the maps page
export const metadata: Metadata = generateSEOMetadata(seoConfigs.maps);

export default function MapsPage() {
  // Suspense: the browser reads ?q= from the URL (used by the site search box in Google results)
  return (
    <Suspense>
      <ExploreMapsBrowser />
    </Suspense>
  );
}
