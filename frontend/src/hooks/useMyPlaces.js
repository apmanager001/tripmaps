"use client";
import { useQuery } from "@tanstack/react-query";
import { legacyApi, poiApi, myPlacesApi } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * The logged-in user's dashboard data plus every place on every one of their maps.
 * Shares its cache with the dashboard home, so switching tabs doesn't refetch.
 */
export function useMyPlaces() {
  const user = useAuthStore((s) => s.user);
  const userId = user?._id;

  const dash = useQuery({
    queryKey: ["dashboardData", userId],
    queryFn: () => legacyApi.getDashboard(userId),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });
  const maps = Array.isArray(dash.data?.maps) ? dash.data.maps : [];
  const mapIds = maps.map((m) => m._id).join(",");

  const places = useQuery({
    queryKey: ["userAllPOIs", userId, mapIds],
    queryFn: async () => {
      // One request for everything (newer backends)…
      try {
        const res = await myPlacesApi.list();
        if (res?.success) return res.data || [];
      } catch (e) {
        if (e?.status && e.status !== 404) throw e;
      }
      // …or one request per map (older backends)
      const results = await Promise.all(
        maps.map(async (map) => {
          try {
            const res = await poiApi.getPOIsByMap(map._id);
            return res.success ? res.data || [] : [];
          } catch {
            return [];
          }
        })
      );
      return results.flat();
    },
    enabled: !!userId && maps.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  return {
    user,
    dashboard: dash.data,
    maps,
    pois: places.data || [],
    isLoading: dash.isLoading || (maps.length > 0 && places.isLoading),
    error: dash.error || places.error,
  };
}
