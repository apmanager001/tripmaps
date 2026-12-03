import type { Metadata } from "next";
import { generateMetadata as generateSEOMetadata, seoConfigs } from "@/lib/seo";
import ExploreMapsBrowser from "./comp/exploreMapsBrowser";

// Generate metadata for the maps page
export const metadata: Metadata = generateSEOMetadata(seoConfigs.maps);

async function getFirstPage(q: string) {
  try {
    const qs = new URLSearchParams({ page: "1", limit: "12", sort: "popular" });
    if (q.length >= 2) qs.set("q", q);
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}/maps/search?${qs}`, { next: { revalidate: 300 } });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export default async function MapsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q || "").slice(0, 100);
  // First page is rendered on the server so search engines see the list of maps
  const initialData = await getFirstPage(q.trim());
  return <ExploreMapsBrowser initialData={initialData} initialQuery={q} />;
}
