import type { Metadata } from "next";
import HeroSection from "@/components/homepage/heroSection";
import About from "@/components/homepage/about";
// import Statistics from "@/components/homepage/statistics";
import PopularMaps from "@/components/homepage/popularMaps";
import PopularLocations from "@/components/homepage/popularLocations";
import TopUsers from "@/components/homepage/topUsers";
import NewsletterCTA from "@/components/homepage/newsletterCTA";
import { generateMetadata, seoConfigs } from "@/lib/seo";

export const metadata: Metadata = generateMetadata(seoConfigs.home);

// Popular content is re-fetched at most every 5 minutes
export const revalidate = 300;

async function getList(path: string) {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}${path}`, { next: { revalidate: 300 } });
    if (!res.ok) return undefined;
    const json = await res.json();
    return Array.isArray(json?.data) ? json.data : undefined;
  } catch {
    return undefined;
  }
}

export default async function Home() {
  const [maps, places, users] = await Promise.all([
    getList("/maps/popular?limit=10"),
    getList("/pois/popular"),
    getList("/users/top?limit=10"),
  ]);
  return (
    <>
      <HeroSection />
      <About />
      <PopularMaps initialData={maps} />
      <PopularLocations initialData={places} />
      <TopUsers initialData={users} />
      <NewsletterCTA />
      {/* <Statistics /> */}
    </>
  );
}
