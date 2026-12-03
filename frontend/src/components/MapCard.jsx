"use client";
import { track } from "@/lib/analytics";
import { photoSrc } from "@/lib/photos";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  MapPin,
  Eye,
  Heart,
  Images,
  Lock,
  Bookmark as BookmarkIcon,
  CalendarDays,
} from "lucide-react";
import { useState, useEffect } from "react";
import { socialApi } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

const photoUrl = (photo) => photoSrc(photo, "card");

/** Up to 4 cover images, one per POI (primary photo first). */
const getThumbnailImages = (map) => {
  const pois = map?.pois || map?.poi_ids || [];
  const images = [];
  for (const poi of pois) {
    if (!poi?.photos?.length) continue;
    const primary = poi.photos.find((p) => p.isPrimary) || poi.photos[0];
    const url = photoUrl(primary);
    if (url) images.push({ url, alt: poi.locationName || "" });
    if (images.length === 4) break;
  }
  return images;
};

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      })
    : null;

const MapCard = ({
  map,
  showActions = true,
  showBookmark = true,
  className = "",
  onClick,
}) => {
  const { isAuthenticated } = useAuthStore();
  const [isBookmarked, setIsBookmarked] = useState(!!map.isBookmarked);
  const [isBookmarking, setIsBookmarking] = useState(false);

  useEffect(() => {
    if (map.isBookmarked !== undefined) setIsBookmarked(map.isBookmarked);
  }, [map.isBookmarked, map._id]);

  const images = getThumbnailImages(map);
  const pois = map?.pois || map?.poi_ids || [];
  const totalPOIs = map?.totalPOICount || pois.length;
  const totalPhotos =
    map?.totalPhotoCount ||
    pois.reduce((total, poi) => total + (poi.photos?.length || 0), 0);
  const href = `/maps/${map._id}`;

  const handleBookmarkClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBookmarking) return;
    setIsBookmarking(true);
    const next = !isBookmarked;
    setIsBookmarked(next);
    try {
      if (next) {
        await socialApi.bookmarkMap(map._id);
        track("map_saved", { source: "card" });
        toast.success("Saved to your Travel Journal");
      } else {
        await socialApi.removeBookmark(map._id);
        toast.success("Removed from your Travel Journal");
      }
    } catch (error) {
      console.error("Error toggling bookmark:", error);
      setIsBookmarked(!next);
      toast.error("Couldn't update bookmark");
    } finally {
      setIsBookmarking(false);
    }
  };

  // Custom click handler takes precedence; otherwise the whole card links to the map
  const isLinked = showActions && !onClick;

  const body = (
    <>
      {/* Photo mosaic */}
      <div className="relative aspect-[16/10] overflow-hidden bg-base-200">
        {images.length === 0 ? (
          <div className="absolute inset-0 bg-topo flex items-center justify-center">
            <MapPin className="w-10 h-10 text-primary/40" />
          </div>
        ) : (
          <div
            className={`absolute inset-0 grid gap-0.5 ${
              images.length >= 3 ? "grid-cols-3 grid-rows-2" : images.length === 2 ? "grid-cols-2" : ""
            }`}
          >
            {images.slice(0, images.length >= 3 ? 3 : images.length).map((img, i) => (
              <div
                key={i}
                className={`relative overflow-hidden ${
                  images.length >= 3 && i === 0 ? "col-span-2 row-span-2" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.alt}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
            ))}
          </div>
        )}

        <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between gap-2">
          <div className="flex gap-1.5">
            {map.isPrivate && (
              <span className="badge badge-sm gap-1 bg-black/60 text-white border-0 backdrop-blur-sm">
                <Lock size={11} /> Private
              </span>
            )}
          </div>
          {showBookmark && isAuthenticated && (
            <button
              onClick={handleBookmarkClick}
              disabled={isBookmarking}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? "Remove from Travel Journal" : "Save to Travel Journal"}
              title={isBookmarked ? "Remove from Travel Journal" : "Save to Travel Journal"}
              className="relative z-10 btn btn-circle btn-sm bg-black/45 hover:bg-black/65 border-0 text-white backdrop-blur-sm"
            >
              <BookmarkIcon
                size={16}
                className={isBookmarked ? "fill-current text-accent" : ""}
              />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <h3 className="font-semibold text-lg leading-snug line-clamp-1 group-hover:text-primary transition-colors">
          {isLinked ? (
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {map.mapName || "Untitled map"}
            </Link>
          ) : (
            map.mapName || "Untitled map"
          )}
        </h3>
        {map.description && (
          <p className="text-sm text-base-content/70 line-clamp-2">{map.description}</p>
        )}
        <div className="mt-auto pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-base-content/60">
          <span className="flex items-center gap-1">
            <MapPin size={13} className="text-primary" />
            {totalPOIs} place{totalPOIs !== 1 ? "s" : ""}
          </span>
          {totalPhotos > 0 && (
            <span className="flex items-center gap-1">
              <Images size={13} />
              {totalPhotos}
            </span>
          )}
          <span className="flex items-center gap-1" title={`${map.views || 0} views`}>
            <Eye size={13} />
            {map.views || 0}
          </span>
          <span className="flex items-center gap-1" title={`${map.likes || 0} likes`}>
            <Heart size={13} />
            {map.likes || 0}
          </span>
          {formatDate(map.createdAt) && (
            <span className="flex items-center gap-1 ml-auto">
              <CalendarDays size={13} />
              {formatDate(map.createdAt)}
            </span>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl bg-base-100 poiContainer focus-within:ring-2 focus-within:ring-primary ${
        onClick ? "cursor-pointer" : ""
      } ${className}`}
      onClick={onClick ? () => onClick(map) : undefined}
    >
      {body}
    </div>
  );
};

export default MapCard;
