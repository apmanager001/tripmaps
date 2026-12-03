"use client";
import { track } from "@/lib/analytics";
import { photoSrc } from "@/lib/photos";
import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, SkipBack, SkipForward, X, Clapperboard, CalendarDays } from "lucide-react";
import TripMap from "./TripMap";

const DWELL_MS = 3800;

export const poiDate = (poi) => {
  const d = poi.date_visited || poi.photos?.find((p) => p.date_visited)?.date_visited;
  const t = d ? new Date(d).getTime() : NaN;
  return Number.isNaN(t) ? null : t;
};

/** POIs in the order they were visited (undated ones keep their order at the end). */
export function chronological(pois) {
  return pois
    .map((p, i) => ({ p, i, t: poiDate(p) }))
    .sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity) || a.i - b.i)
    .map((x) => x.p);
}

const fmt = (t, opts) => new Date(t).toLocaleDateString(undefined, opts);

/**
 * Trip map with a "Replay trip" mode that flies from place to place in the order
 * they were visited, drawing the route as it goes.
 *
 * Props:
 *  pois         POIs with lat/lng/photos/date_visited
 *  focusId      POI id to fly to (e.g. "show on map" from a card)
 *  onSelect     (poi) => void when a marker is clicked
 *  className    height classes for the map
 *  compact      smaller controls (for embeds)
 *  autoReplay   start replay immediately
 */
export default function MapExplorer({ pois = [], focusId = null, onSelect, className = "h-[55vh] min-h-80", compact = false, autoReplay = false }) {
  const ordered = useMemo(() => chronological(pois.filter((p) => Number.isFinite(+p.lat) && Number.isFinite(+p.lng))), [pois]);
  const [replay, setReplay] = useState(autoReplay && ordered.length > 1);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoReplay);
  const [selectedId, setSelectedId] = useState(null);
  const mapRef = useRef(null);

  const firstT = ordered.map(poiDate).find((t) => t != null);
  const current = replay ? ordered[index] : null;

  // External focus requests (e.g. a POI card's "show on map")
  useEffect(() => {
    if (focusId) {
      setReplay(false);
      setPlaying(false);
      setSelectedId(focusId);
    }
  }, [focusId]);

  // Auto-advance while playing
  useEffect(() => {
    if (!replay || !playing) return;
    if (index >= ordered.length - 1) {
      const t = setTimeout(() => {
        setPlaying(false);
        mapRef.current?.fitAll(1500);
      }, DWELL_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setIndex((i) => i + 1), DWELL_MS);
    return () => clearTimeout(t);
  }, [replay, playing, index, ordered.length]);

  // Keyboard controls while replaying
  useEffect(() => {
    if (!replay) return;
    const onKey = (e) => {
      if (["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, ordered.length - 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
      else if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "Escape") stop();
      else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay, ordered.length]);

  const start = () => {
    track("replay_started", { stops: ordered.length });
    setSelectedId(null);
    setIndex(0);
    setReplay(true);
    setPlaying(true);
  };
  const stop = () => {
    setReplay(false);
    setPlaying(false);
    setTimeout(() => mapRef.current?.fitAll(1200), 50);
  };

  const photo = current?.photos?.find((p) => p.isPrimary) || current?.photos?.[0];
  const photoUrl = photoSrc(photo, "card");
  const t = current ? poiDate(current) : null;
  const dayN = t != null && firstT != null ? Math.floor((t - firstT) / 86400000) + 1 : null;

  return (
    <TripMap
      ref={mapRef}
      points={replay ? ordered : pois}
      activeId={replay ? current?._id : selectedId}
      onSelect={(p) => {
        if (replay) {
          const i = ordered.findIndex((o) => o._id === p.id);
          if (i >= 0) {
            setIndex(i);
            setPlaying(false);
          }
        } else setSelectedId(p.id);
        onSelect?.(p.raw);
      }}
      showRoute={replay}
      routeUntil={replay ? index : undefined}
      numbered={replay}
      variant="photo"
      popup={!replay}
      className={className}
    >
      {/* Replay launcher */}
      {!replay && ordered.length > 1 && (
        <button
          onClick={start}
          className={`absolute left-3 bottom-8 btn ${compact ? "btn-sm" : ""} btn-primary shadow-lg gap-2`}
        >
          <Clapperboard size={16} /> Replay trip
        </button>
      )}

      {/* Replay overlay */}
      {replay && current && (
        <div className={`absolute inset-x-3 bottom-8 flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pointer-events-none`}>
          <div className="pointer-events-auto bg-base-100/95 backdrop-blur-md rounded-2xl shadow-xl border border-base-300 overflow-hidden flex sm:max-w-sm w-full">
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={photoUrl} src={photoUrl} alt="" className={`${compact ? "w-20" : "w-28"} object-cover shrink-0 animate-[fadeIn_.4s_ease]`} />
            )}
            <div className="p-3 min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Stop {index + 1} of {ordered.length}
                {dayN != null && ` · Day ${dayN}`}
              </p>
              <p className="font-semibold leading-snug line-clamp-2">{current.locationName}</p>
              {t != null && (
                <p className="text-xs text-base-content/60 flex items-center gap-1 mt-0.5">
                  <CalendarDays size={12} /> {fmt(t, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
              {!compact && current.description && (
                <p className="text-xs text-base-content/70 mt-1 line-clamp-2">{current.description}</p>
              )}
            </div>
          </div>

          <div className="pointer-events-auto sm:ml-auto bg-base-100/95 backdrop-blur-md rounded-2xl shadow-xl border border-base-300 px-2 py-1.5 flex items-center gap-1">
            <button
              className="btn btn-sm btn-ghost btn-square"
              onClick={() => {
                setIndex((i) => Math.max(i - 1, 0));
                setPlaying(false);
              }}
              disabled={index === 0}
              aria-label="Previous stop"
            >
              <SkipBack size={16} />
            </button>
            <button
              className="btn btn-sm btn-primary btn-square"
              onClick={() => {
                if (!playing && index >= ordered.length - 1) setIndex(0);
                setPlaying((p) => !p);
              }}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button
              className="btn btn-sm btn-ghost btn-square"
              onClick={() => {
                setIndex((i) => Math.min(i + 1, ordered.length - 1));
                setPlaying(false);
              }}
              disabled={index >= ordered.length - 1}
              aria-label="Next stop"
            >
              <SkipForward size={16} />
            </button>
            <input
              type="range"
              min={0}
              max={ordered.length - 1}
              value={index}
              onChange={(e) => {
                setIndex(+e.target.value);
                setPlaying(false);
              }}
              className="range range-xs range-primary w-24 sm:w-32 mx-1"
              aria-label="Trip progress"
            />
            <button className="btn btn-sm btn-ghost btn-square" onClick={stop} aria-label="Exit replay" title="Exit replay">
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </TripMap>
  );
}
