"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  MapPin,
  Grid3x3,
  List,
  TrendingUp,
  Globe,
  Calendar,
  Users,
  Map as MapIcon,
} from "lucide-react";
import { mapApi } from "@/lib/api";
import MapCard from "@/components/MapCard";
import { toast } from "react-hot-toast";
import Link from "next/link";
import { CardSkeleton } from "@/components/homepage/SectionHeader";
import AreaSearch from "./AreaSearch";

export default function ExploreMapsBrowser() {
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const [sortBy, setSortBy] = useState("popular"); // "popular", "recent", "views"
  const [viewMode, setViewMode] = useState("grid"); // "grid", "list"
  const [page, setPage] = useState(1);
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      const q = searchQuery.trim();
      // only start performing text searches when the user has typed 2+ chars
      if (q.length >= 2) {
        setDebouncedQuery(q);
        setPage(1); // Reset to first page when searching
      } else {
        // treat 0 or 1 char as no query (show popular/recent default)
        setDebouncedQuery("");
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch maps based on search and sort criteria
  const {
    data: mapsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["exploreMaps", debouncedQuery, sortBy, page],
    queryFn: async () => {
      if (debouncedQuery.trim()) {
        // Search for maps
        const response = await fetch(
          `${
            process.env.NEXT_PUBLIC_BACKEND
          }/maps/search?q=${encodeURIComponent(
            debouncedQuery
          )}&page=${page}&limit=12&sort=${sortBy}`,
          {
            credentials: "include",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to search maps");
        }

        return await response.json();
      } else {
        // Get popular/recent maps
        const endpoint =
          sortBy === "popular" ? "/maps/popular" : "/maps/search";
        const queryParams = new URLSearchParams({
          page: page.toString(),
          limit: "12",
          sort: sortBy,
        });

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_BACKEND}${endpoint}?${queryParams}`,
          {
            credentials: "include",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch maps");
        }

        return await response.json();
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const maps = mapsData?.data?.maps || mapsData?.data || [];
  const totalPages = mapsData?.data?.pagination?.totalPages || 1;

  const handleSearch = (e) => {
    e.preventDefault();
    // The useEffect will handle the debounced search
  };

  const handleSortChange = (newSort) => {
    setSortBy(newSort);
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    // Scroll to top of results
    document.getElementById("maps-results")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  if (error) {
    toast.error("Failed to load maps. Please try again.");
  }

  const sortOptions = [
    { value: "popular", label: "Popular", icon: TrendingUp },
    { value: "recent", label: "Recent", icon: Calendar },
    { value: "views", label: "Most viewed", icon: Users },
  ];

  return (
    <div className="min-h-screen">

      {/* Page header */}
      <div className="bg-base-200 bg-topo border-b border-base-300">
        <div className="max-w-7xl mx-auto px-4 md:px-6 pt-10 pb-8">
          <p className="eyebrow mb-2">
            <Globe size={14} /> Explore
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
            Discover travel maps
          </h1>
          <p className="text-base-content/70 max-w-2xl mb-6">
            Real trips from real travelers. Get inspired and find your next adventure.
          </p>

          <form onSubmit={handleSearch} className="max-w-2xl">
            <label className="input input-lg w-full bg-base-100 shadow-sm">
              <Search className="w-5 h-5 opacity-50" />
              <input
                type="search"
                placeholder="Search by place, trip name or description"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search maps"
              />
            </label>
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        {/* Toolbar */}
        <div className="sticky top-16 z-20 -mx-4 px-4 md:mx-0 md:px-0 py-3 mb-6 bg-base-100/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
          <div className={`flex items-center gap-2 overflow-x-auto ${viewMode === "map" ? "invisible" : ""}`}>
            {sortOptions.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => handleSortChange(value)}
                aria-pressed={sortBy === value}
                className={`btn btn-sm rounded-full ${
                  sortBy === value ? "btn-primary" : "btn-ghost border border-base-300"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className={`text-sm text-base-content/60 ${viewMode === "map" ? "hidden" : ""}`} id="maps-results" aria-live="polite">
              {isLoading ? (
                "Loading…"
              ) : (
                <>
                  {maps.length} map{maps.length !== 1 ? "s" : ""}
                  {debouncedQuery && <> for &ldquo;{debouncedQuery}&rdquo;</>}
                </>
              )}
            </span>
            <div className="join">
              <button
                onClick={() => setViewMode("grid")}
                className={`join-item btn btn-sm ${viewMode === "grid" ? "btn-active" : "btn-ghost"}`}
                title="Grid view"
                aria-pressed={viewMode === "grid"}
              >
                <Grid3x3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("map")}
                className={`join-item btn btn-sm ${viewMode === "map" ? "btn-active" : "btn-ghost"}`}
                title="Search on a map"
                aria-pressed={viewMode === "map"}
              >
                <MapIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`join-item btn btn-sm ${viewMode === "list" ? "btn-active" : "btn-ghost"}`}
                title="Single column view"
                aria-pressed={viewMode === "list"}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {viewMode === "map" && <AreaSearch />}

        {viewMode !== "map" && (<>
        {/* Loading */}
        {isLoading && (
          <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <CardSkeleton count={8} />
          </div>
        )}

        {/* Empty */}
        {!isLoading && maps.length === 0 && (
          <div className="surface text-center py-16 px-6">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <MapPin className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-semibold mb-2">
              {debouncedQuery ? "No maps match that search" : "No maps yet"}
            </h3>
            <p className="text-base-content/60 mb-6">
              {debouncedQuery
                ? "Try a different place name or browse popular maps."
                : "Be the first to create and share a travel map!"}
            </p>
            {debouncedQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setDebouncedQuery("");
                }}
                className="btn btn-primary"
              >
                Clear search
              </button>
            )}
          </div>
        )}

        {/* Results */}
        {!isLoading && maps.length > 0 && (
          <>
            <div
              className={`grid gap-6 ${
                viewMode === "grid"
                  ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "grid-cols-1 max-w-2xl mx-auto"
              }`}
            >
              {maps.map((map) => (
                <MapCard key={map._id} map={map} showActions={true} />
              ))}
            </div>

            {totalPages > 1 && (
              <nav className="mt-10 flex justify-center" aria-label="Pagination">
                <div className="join">
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page <= 1}
                    className="join-item btn btn-ghost border border-base-300"
                  >
                    Previous
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = Math.max(1, page - 2) + i;
                    if (pageNum > totalPages) return null;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        aria-current={pageNum === page ? "page" : undefined}
                        className={`join-item btn border border-base-300 ${
                          pageNum === page ? "btn-primary" : "btn-ghost"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page >= totalPages}
                    className="join-item btn btn-ghost border border-base-300"
                  >
                    Next
                  </button>
                </div>
              </nav>
            )}
          </>
        )}

        </>)}

        {/* CTA */}
        {!isLoading && (
          <div className="mt-16 surface bg-topo p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="text-2xl font-bold tracking-tight mb-1">Got trip photos?</h3>
              <p className="text-base-content/70 max-w-xl">
                Turn them into a map like these in a few minutes. Your photos&apos; GPS does the work.
              </p>
            </div>
            <div className="flex gap-3 shrink-0">
              <Link href="/guide" className="btn btn-ghost border border-base-300">
                How it works
              </Link>
              <Link href="/register" className="btn btn-primary">
                Create your map
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
