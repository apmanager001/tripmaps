"use client";
import { track } from "@/lib/analytics";
import { useCallback, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, LocateFixed, MapPin, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { areaApi } from "@/lib/api";
import TripMap from "@/components/maps/TripMap";
import MapCard from "@/components/MapCard";

const WORLD = { minLat: -60, maxLat: 75, minLng: -180, maxLng: 180 };
const round = (b) =>
  Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));

/** Geocode a place name to a bounding box using OpenStreetMap Nominatim. */
async function geocode(q) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`,
    { headers: { Accept: "application/json" } }
  );
  if (!res.ok) return null;
  const [hit] = await res.json();
  if (!hit) return null;
  const [south, north, west, east] = hit.boundingbox.map(Number);
  return { name: hit.display_name, south, north, west, east };
}

export default function AreaSearch() {
  const mapRef = useRef(null);
  const [bounds, setBounds] = useState(WORLD);
  const [pending, setPending] = useState(null);
  const [query, setQuery] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [activeMapId, setActiveMapId] = useState(null);
  const [areaLabel, setAreaLabel] = useState("the world");

  const { data, isFetching } = useQuery({
    queryKey: ["areaMaps", round(bounds)],
    queryFn: async () => (await areaApi.searchMaps(bounds, 24)).data,
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
  const maps = data?.maps || [];
  const pins = data?.pins || [];

  const onBoundsChange = useCallback((b) => setPending(b), []);

  const searchHere = () => {
    if (!pending) return;
    setBounds(pending);
    track("area_search", { method: "pan" });
    setAreaLabel("this area");
    setPending(null);
  };

  const jumpTo = async (e) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setGeocoding(true);
    try {
      const hit = await geocode(query.trim());
      if (!hit) return toast.error("Couldn't find that place");
      mapRef.current?.getMap()?.fitBounds(
        [
          [hit.west, hit.south],
          [hit.east, hit.north],
        ],
        { padding: 40, duration: 1200, maxZoom: 12 }
      );
      setBounds({ minLat: hit.south, maxLat: hit.north, minLng: hit.west, maxLng: hit.east });
      track("area_search", { method: "place_search" });
      setAreaLabel(query.trim());
      setPending(null);
    } catch {
      toast.error("Place search is unavailable right now");
    } finally {
      setGeocoding(false);
    }
  };

  const nearMe = () => {
    if (!navigator.geolocation) return toast.error("Location isn't available in this browser");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const d = 0.5; // ~50 km box
        const b = { minLat: coords.latitude - d, maxLat: coords.latitude + d, minLng: coords.longitude - d, maxLng: coords.longitude + d };
        mapRef.current?.getMap()?.fitBounds([[b.minLng, b.minLat], [b.maxLng, b.maxLat]], { duration: 1200 });
        setBounds(b);
        track("area_search", { method: "near_me" });
        setAreaLabel("near you");
        setPending(null);
      },
      () => toast.error("Couldn't get your location")
    );
  };

  // Highlight a map's pins when its card is hovered
  const shownPins = activeMapId ? pins.filter((p) => String(p.map_id) === activeMapId) : pins;

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-6 items-start">
      {/* Results */}
      <div className="order-2 lg:order-1 min-w-0">
        <div className="flex items-baseline justify-between mb-4">
          <p className="text-sm text-base-content/70" aria-live="polite">
            {isFetching ? (
              "Searching…"
            ) : (
              <>
                <b className="text-base-content">{maps.length}</b> map{maps.length === 1 ? "" : "s"} with places in {areaLabel}
              </>
            )}
          </p>
          {activeMapId && (
            <button className="text-xs link link-primary" onClick={() => setActiveMapId(null)}>
              Show all pins
            </button>
          )}
        </div>
        {maps.length === 0 && !isFetching ? (
          <div className="surface p-8 text-center">
            <MapPin className="w-8 h-8 mx-auto text-primary/50 mb-2" />
            <p className="font-medium">No public maps here yet</p>
            <p className="text-sm text-base-content/60">Zoom out or try another area.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {maps.map((m) => (
              <div
                key={m._id}
                onMouseEnter={() => setActiveMapId(String(m._id))}
                onMouseLeave={() => setActiveMapId(null)}
                className="relative"
              >
                <MapCard map={m} />
                {m.placesInView > 0 && (
                  <span className="absolute top-3 left-3 badge badge-sm bg-primary text-primary-content border-0 pointer-events-none">
                    {m.placesInView} here
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Map */}
      <div className="order-1 lg:order-2 lg:sticky lg:top-32 space-y-3">
        <form onSubmit={jumpTo} className="flex gap-2">
          <label className="input flex-1">
            <Search size={16} className="opacity-50" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to a city, region or country"
              aria-label="Jump to a place"
            />
          </label>
          <button className="btn btn-primary" disabled={geocoding}>
            {geocoding ? <Loader2 size={16} className="animate-spin" /> : "Go"}
          </button>
          <button type="button" onClick={nearMe} className="btn btn-ghost border border-base-300 btn-square" title="Near me" aria-label="Search near me">
            <LocateFixed size={16} />
          </button>
        </form>
        <div className="rounded-2xl overflow-hidden border border-base-300">
          <TripMap
            ref={mapRef}
            points={shownPins}
            onBoundsChange={onBoundsChange}
            autoFit={false}
            className="h-[60vh] min-h-96"
            initialView={{ longitude: 10, latitude: 25, zoom: 1.3 }}
          >
            {pending && (
              <button
                onClick={searchHere}
                className="absolute top-3 left-1/2 -translate-x-1/2 btn btn-sm btn-primary shadow-lg gap-1.5"
              >
                <Search size={14} /> Search this area
              </button>
            )}
            {isFetching && (
              <span className="absolute bottom-8 left-3 badge bg-base-100 border-base-300 gap-1.5 shadow">
                <Loader2 size={12} className="animate-spin" /> Loading
              </span>
            )}
          </TripMap>
        </div>
      </div>
    </div>
  );
}
