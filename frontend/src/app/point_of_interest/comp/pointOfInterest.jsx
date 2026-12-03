"use client";
import { photoSrc } from "@/lib/photos";
import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "react-hot-toast";
import {
  MapPin,
  CalendarDays,
  Heart,
  Navigation,
  Camera,
  CloudSun,
  BookOpen,
  Copy,
  Share2,
  Images,
  ChevronRight,
  Map as MapIcon,
} from "lucide-react";
import { poiApi } from "@/lib/api";
import { usePOIStore } from "@/store/usePOIStore";
import { useAuthStore } from "@/store/useAuthStore";
import MapCard from "@/components/MapCard";
import POICard from "@/components/POICard";
import TripMap from "@/components/maps/TripMap";
import WishlistButton from "@/components/WishlistButton";
import { distanceM } from "@/lib/grouping";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://mytripmaps.com";
const photoUrl = (ph, size = "card") => photoSrc(ph, size);
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null;
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);

const PointOfInterest = ({ poiId, initialData = null }) => {
  const [mapsPage, setMapsPage] = useState(1);
  const [activeNearby, setActiveNearby] = useState(null);
  const { openPhotoGallery } = usePOIStore();
  const { isAuthenticated, user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: poiData, isLoading, error } = useQuery({
    queryKey: ["poi", poiId],
    queryFn: () => poiApi.getPOI(poiId),
    enabled: !!poiId,
    staleTime: 5 * 60 * 1000,
    initialData: initialData || undefined,
    initialDataUpdatedAt: 0, // refetch on mount (e.g. this visitor's like state)
  });

  const poi = poiData?.data?.poi || poiData?.poi || null;
  const tags = poiData?.data?.tags || poi?.tags || [];
  const lat = poi ? +poi.lat : null;
  const lng = poi ? +poi.lng : null;

  const { data: nearbyData } = useQuery({
    queryKey: ["poiNearby", poiId],
    queryFn: () => poiApi.searchPOIsByLocation(lat, lng, 15, 1, 30),
    enabled: Number.isFinite(lat) && Number.isFinite(lng),
    staleTime: 10 * 60 * 1000,
  });

  const { data: mapsData } = useQuery({
    queryKey: ["poiMaps", poi?.locationName, mapsPage],
    queryFn: () => poiApi.searchMapsByPOIName(poi.locationName, mapsPage, 6),
    enabled: !!poi?.locationName,
    staleTime: 5 * 60 * 1000,
  });

  const likeMutation = useMutation({
    mutationFn: () => poiApi.likePOI(poiId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["poi", poiId] }),
    onError: (e) => toast.error(e.message || "Couldn't update like"),
  });

  const nearby = useMemo(() => {
    const list = nearbyData?.data?.pois || [];
    return list
      .filter((p) => p._id !== poiId)
      .map((p) => ({ ...p, distance: distanceM({ lat, lng }, { lat: +p.lat, lng: +p.lng }) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 9);
  }, [nearbyData, poiId, lat, lng]);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 space-y-6">
        <div className="skeleton h-80 w-full rounded-3xl" />
        <div className="skeleton h-8 w-1/2" />
        <div className="skeleton h-4 w-1/3" />
      </div>
    );
  }

  if (error || !poi) {
    return (
      <div className="max-w-xl mx-auto my-20 px-4 text-center">
        <MapPin className="w-12 h-12 mx-auto text-primary/50 mb-3" />
        <h1 className="text-2xl font-bold mb-2">Place not found</h1>
        <p className="text-base-content/70 mb-6">It may be private or have been removed.</p>
        <Link href="/maps" className="btn btn-primary">Explore maps</Link>
      </div>
    );
  }

  const photos = poi.photos || [];
  const ordered = [...photos].sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));
  const date = poi.date_visited || photos.find((p) => p.date_visited)?.date_visited;
  const author = poi.user_id?.username;
  const parentMap = poi.map_id && typeof poi.map_id === "object" ? poi.map_id : null;
  const isOwner = user?._id && (poi.user_id?._id || poi.user_id) === user._id;
  const likesCount = poi.likes?.length ?? poi.likesCount ?? 0;
  const isLiked = !!user?._id && (poi.likes || []).some((id) => String(id?._id || id) === user._id);
  const { maps = [], pagination = {} } = mapsData?.data || {};
  const otherMaps = maps.filter((m) => m.map?._id !== parentMap?._id);

  const links = Number.isFinite(lat)
    ? [
        { href: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, label: "Directions", icon: Navigation },
        { href: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`, label: "Street View", icon: Camera },
        { href: `https://www.google.com/search?q=weather+${lat},${lng}`, label: "Weather", icon: CloudSun },
        { href: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(poi.locationName)}`, label: "Wikipedia", icon: BookOpen },
      ]
    : [];

  const share = async () => {
    const url = `${SITE}/point_of_interest/${poiId}`;
    try {
      if (navigator.share) await navigator.share({ title: poi.locationName, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* user cancelled */
    }
  };

  const mapPoints = [
    { ...poi, id: poi._id, href: null },
    ...nearby.map((p) => ({ ...p })),
  ];

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-10">
        {/* Breadcrumb */}
        <nav className="text-sm text-base-content/60 flex items-center gap-1 mb-4 overflow-x-auto whitespace-nowrap" aria-label="Breadcrumb">
          <Link href="/maps" className="hover:text-primary">Explore</Link>
          {parentMap && (
            <>
              <ChevronRight size={14} />
              <Link href={`/maps/${parentMap._id}`} className="hover:text-primary truncate max-w-48">
                {parentMap.mapName || "Map"}
              </Link>
            </>
          )}
          <ChevronRight size={14} />
          <span className="text-base-content truncate">{poi.locationName}</span>
        </nav>

        {/* Gallery */}
        <div className="relative rounded-3xl overflow-hidden bg-base-200">
          {ordered.length === 0 ? (
            <div className="h-56 md:h-72 bg-topo flex items-center justify-center">
              <MapPin className="w-14 h-14 text-primary/40" />
            </div>
          ) : (
            <div className={`grid gap-1 h-64 sm:h-80 md:h-[26rem] ${ordered.length >= 3 ? "grid-cols-4 grid-rows-2" : ordered.length === 2 ? "grid-cols-2" : ""}`}>
              {ordered.slice(0, 3).map((ph, i) => (
                <button
                  key={ph._id || i}
                  type="button"
                  onClick={() => openPhotoGallery(poi, photos.indexOf(ph))}
                  className={`relative overflow-hidden group ${ordered.length >= 3 ? (i === 0 ? "col-span-3 row-span-2" : "col-span-1") : ""}`}
                  aria-label={`Open photo ${i + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(ph, i === 0 ? "full" : "card")} alt={`${poi.locationName} photo ${i + 1}`} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                </button>
              ))}
            </div>
          )}
          {photos.length > 0 && (
            <button
              onClick={() => openPhotoGallery(poi, 0)}
              className="absolute bottom-4 right-4 btn btn-sm bg-base-100/90 border-0 backdrop-blur-sm shadow gap-1.5"
            >
              <Images size={15} /> {photos.length} photo{photos.length === 1 ? "" : "s"}
            </button>
          )}
        </div>

        {/* Title + actions */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-start gap-5">
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{poi.locationName}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-base-content/70">
              {date && (
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={15} /> Visited {fmtDate(date)}
                </span>
              )}
              {author && (
                <span>
                  by{" "}
                  <Link href={`/profile/${author}`} className="font-medium text-base-content hover:text-primary">
                    {author}
                  </Link>
                </span>
              )}
              {parentMap && (
                <Link href={`/maps/${parentMap._id}`} className="flex items-center gap-1.5 hover:text-primary">
                  <MapIcon size={15} /> {parentMap.mapName}
                </Link>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => (isAuthenticated ? likeMutation.mutate() : toast.error("Log in to like places"))}
              disabled={likeMutation.isPending}
              aria-pressed={isLiked}
              className={`btn btn-sm gap-1.5 ${isLiked ? "btn-accent" : "btn-ghost border border-base-300"}`}
            >
              <Heart size={15} className={isLiked ? "fill-current" : ""} /> {likesCount}
            </button>
            {!isOwner && <WishlistButton poiId={poiId} />}
            <button onClick={share} className="btn btn-sm btn-ghost border border-base-300 gap-1.5">
              <Share2 size={15} /> Share
            </button>
          </div>
        </div>

        <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_380px] gap-8">
          {/* About */}
          <div className="space-y-6 min-w-0">
            {poi.description ? (
              <p className="text-base leading-relaxed whitespace-pre-line">{poi.description}</p>
            ) : (
              <p className="text-base-content/60 italic">No notes for this place yet.</p>
            )}

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tags.map((t, i) => (
                  <span key={t?._id || i} className="badge badge-soft badge-primary">
                    {typeof t === "object" ? t.name : t}
                  </span>
                ))}
              </div>
            )}

            {links.length > 0 && (
              <div>
                <h2 className="font-semibold mb-3">Plan a visit</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {links.map(({ href, label, icon: Icon }) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="surface px-3 py-3 flex flex-col items-center gap-1.5 text-sm hover:border-primary/50 transition-colors"
                    >
                      <Icon size={18} className="text-primary" />
                      {label}
                    </a>
                  ))}
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${lat}, ${lng}`);
                    toast.success("Coordinates copied");
                  }}
                  className="mt-3 btn btn-xs btn-ghost gap-1.5 text-base-content/60 font-mono"
                >
                  <Copy size={12} /> {lat.toFixed(5)}, {lng.toFixed(5)}
                </button>
              </div>
            )}
          </div>

          {/* Map */}
          {Number.isFinite(lat) && (
            <aside>
              <div className="rounded-2xl overflow-hidden border border-base-300 lg:sticky lg:top-24">
                <TripMap
                  points={mapPoints}
                  activeId={activeNearby || poi._id}
                  onSelect={(p) => setActiveNearby(p.id)}
                  className="h-72 lg:h-96"
                />
                {nearby.length > 0 && (
                  <p className="px-4 py-2.5 text-xs text-base-content/60 bg-base-100 border-t border-base-300">
                    Showing {nearby.length} nearby place{nearby.length === 1 ? "" : "s"} from other travelers
                  </p>
                )}
              </div>
            </aside>
          )}
        </div>

        {/* Nearby */}
        {nearby.length > 0 && (
          <section className="mt-14">
            <h2 className="text-xl font-bold tracking-tight mb-1">Nearby places</h2>
            <p className="text-sm text-base-content/60 mb-5">Pinned by other travelers within 15 km.</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {nearby.slice(0, 6).map((p) => (
                <div key={p._id} className="relative">
                  <POICard poi={p} showActions={false} showFlagButton={false} />
                  <span className="absolute top-3 left-1/2 -translate-x-1/2 badge badge-sm bg-black/55 text-white border-0 backdrop-blur-sm pointer-events-none">
                    {fmtDist(p.distance)} away
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Other maps */}
        {otherMaps.length > 0 && (
          <section className="mt-14">
            <h2 className="text-xl font-bold tracking-tight mb-1">More maps featuring {poi.locationName}</h2>
            <p className="text-sm text-base-content/60 mb-5">See how other travelers fit it into their trips.</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {otherMaps.map((m) => (
                <MapCard key={m.map._id} map={{ ...m.map, pois: m.pois }} />
              ))}
            </div>
            {pagination.pages > 1 && (
              <div className="mt-6 flex justify-center join">
                <button className="join-item btn btn-sm" disabled={mapsPage <= 1} onClick={() => setMapsPage((p) => p - 1)}>
                  Previous
                </button>
                <button className="join-item btn btn-sm" disabled={mapsPage >= pagination.pages} onClick={() => setMapsPage((p) => p + 1)}>
                  Next
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default PointOfInterest;
