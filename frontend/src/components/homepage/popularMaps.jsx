"use client";
import { useQuery } from "@tanstack/react-query";
import { homepageApi } from "@/lib/api";
import MapCard from "@/components/MapCard";
import SectionHeader, { CardSkeleton } from "./SectionHeader";

const fetchPopularMaps = async () => {
  const response = await homepageApi.getPopularMaps(10);
  return response.data || [];
};

export default function PopularMaps() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["popularMaps"],
    queryFn: fetchPopularMaps,
    staleTime: 5 * 60 * 1000,
    retry: 2,
    retryDelay: 1000,
  });

  return (
    <section className="py-16 px-6 bg-base-200 border-y border-base-300" id="popular-maps">
      <div className="max-w-7xl mx-auto">
        <SectionHeader
          eyebrow="Popular maps"
          title="Trips the community loves"
          description="Whole journeys, mapped photo by photo."
          href="/maps"
          linkLabel="Explore all maps"
        />

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <CardSkeleton count={3} />
          </div>
        ) : error ? (
          <p className="text-error">Couldn&apos;t load maps right now.</p>
        ) : !data?.length ? (
          <p className="text-base-content/60">No maps yet. Be the first to create one!</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.slice(0, 6).map((map) => (
              <MapCard key={map._id} map={map} showActions={true} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
