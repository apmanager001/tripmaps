"use client";
import { photoSrc } from "@/lib/photos";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Map, Marker, Popup, Source, Layer } from "@vis.gl/react-maplibre";
import { Plus, Minus, Maximize, Maximize2, Minimize2 } from "lucide-react";
import Link from "next/link";
import { useMapStyle, useTheme } from "@/lib/theme";

/** Above this many points, markers are drawn as clustered GL layers instead of DOM elements. */
const CLUSTER_AT = 80;

/**
 * Normalise anything with lat/lng into a point the map can render.
 * Accepts POIs ({_id, lat, lng, locationName, photos, date_visited}) or plain objects.
 */
export function toPoint(p, i = 0) {
  const lat = typeof p.lat === "string" ? parseFloat(p.lat) : p.lat;
  const lng = typeof p.lng === "string" ? parseFloat(p.lng) : p.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const photo = p.photos?.length ? p.photos.find((ph) => ph?.isPrimary) || p.photos[0] : null;
  return {
    id: p.id ?? p._id ?? `pt-${i}`,
    lat,
    lng,
    name: p.name ?? p.locationName ?? "Untitled place",
    photoUrl: p.photoUrl ?? photoSrc(photo, "thumb"),
    date: p.date ?? p.date_visited ?? p.dateVisited ?? null,
    href: p.href ?? (p._id ? `/point_of_interest/${p._id}` : null),
    raw: p,
  };
}

export function boundsOf(points) {
  if (!points.length) return null;
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng);
  }
  return [[minLng, minLat], [maxLng, maxLat]];
}

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : null;

/**
 * Reusable map for trips.
 *
 * Props:
 *  points        array of POI-like objects (see toPoint)
 *  activeId      id of the highlighted point (map flies to it)
 *  onSelect      (point) => void when a marker is clicked
 *  showRoute     draw a line through the points in order (or up to routeUntil)
 *  routeUntil    index of the last point the route reaches (for replay)
 *  numbered      show order numbers on markers
 *  variant       "pin" | "photo" marker style
 *  onBoundsChange ({minLat,maxLat,minLng,maxLng}) => void after the user moves the map
 *  onMapClick    ({lat,lng}) => void when the map background is clicked
 *  autoFit       fit the view to the points on load / when they change (default true)
 *  cluster       "auto" (default: cluster when > 80 points), true or false
 *  interactive   allow pan/zoom (default true)
 *  className     wrapper classes; set the height here (e.g. "h-96")
 *  fitPadding    padding when fitting bounds
 *  controls      show zoom / fit / fullscreen buttons
 *  popup         show a popup for the active point
 *  children      overlay content rendered above the map
 */
const TripMap = forwardRef(function TripMap(
  {
    points: rawPoints = [],
    activeId = null,
    onSelect,
    showRoute = false,
    routeUntil,
    numbered = false,
    variant = "pin",
    onBoundsChange,
    onMapClick,
    autoFit = true,
    cluster = "auto",
    interactive = true,
    className = "h-96",
    fitPadding = 64,
    controls = true,
    popup = true,
    initialView = { longitude: 0, latitude: 25, zoom: 1.2 },
    children,
  },
  ref
) {
  const mapStyle = useMapStyle();
  const { isDark } = useTheme();
  const [hoverCursor, setHoverCursor] = useState(null);
  const mapRef = useRef(null);
  const wrapperRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [popupId, setPopupId] = useState(null);

  const points = useMemo(
    () => rawPoints.map((p, i) => toPoint(p, i)).filter(Boolean),
    [rawPoints]
  );
  const pointsKey = points.map((p) => `${p.id}:${p.lat},${p.lng}`).join("|");

  const clustered = cluster === true || (cluster === "auto" && points.length > CLUSTER_AT && !numbered);
  const pointsGeo = useMemo(
    () =>
      clustered
        ? {
            type: "FeatureCollection",
            features: points.map((p) => ({
              type: "Feature",
              properties: { id: String(p.id) },
              geometry: { type: "Point", coordinates: [p.lng, p.lat] },
            })),
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clustered, pointsKey]
  );
  const pinColor = isDark ? "#2fb3a8" : "#0b8a86";
  const accentColor = isDark ? "#f08a5d" : "#e0703a";

  const fitAll = useCallback(
    (duration = 800) => {
      const map = mapRef.current;
      if (!map || !points.length) return;
      if (points.length === 1) {
        map.flyTo({ center: [points[0].lng, points[0].lat], zoom: 12, duration });
        return;
      }
      map.fitBounds(boundsOf(points), { padding: fitPadding, maxZoom: 14, duration });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pointsKey, fitPadding]
  );

  const flyTo = useCallback((lat, lng, zoom = 13) => {
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 1600, essential: true });
  }, []);

  useImperativeHandle(ref, () => ({ fitAll, flyTo, getMap: () => mapRef.current?.getMap() }), [fitAll, flyTo]);

  // Focus all points when the map loads or the set of points changes
  useEffect(() => {
    if (loaded && autoFit && !activeId) fitAll(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, pointsKey]);

  // Fly to the active point
  useEffect(() => {
    if (!loaded || !activeId) return;
    const p = points.find((pt) => pt.id === activeId);
    if (p) {
      const z = Math.max(mapRef.current?.getZoom() ?? 0, 11);
      flyTo(p.lat, p.lng, Math.min(z, 14));
      setPopupId(p.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, loaded]);

  // Re-measure after fullscreen toggles
  useEffect(() => {
    const t = setTimeout(() => {
      mapRef.current?.resize();
      fitAll(400);
    }, 50);
    document.body.style.overflow = fullscreen ? "hidden" : "";
    const onKey = (e) => e.key === "Escape" && setFullscreen(false);
    if (fullscreen) window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullscreen]);

  const routeGeo = useMemo(() => {
    if (!showRoute || points.length < 2) return null;
    const end = routeUntil == null ? points.length : Math.min(points.length, routeUntil + 1);
    if (end < 2) return null;
    return {
      type: "Feature",
      geometry: { type: "LineString", coordinates: points.slice(0, end).map((p) => [p.lng, p.lat]) },
      properties: {},
    };
  }, [showRoute, points, routeUntil]);

  const popupPoint = popup ? points.find((p) => p.id === popupId) : null;

  const handleMoveEnd = useCallback(
    (e) => {
      if (!onBoundsChange || !e.originalEvent) return; // only user-driven moves
      const b = e.target.getBounds();
      onBoundsChange({
        minLat: b.getSouth(),
        maxLat: b.getNorth(),
        minLng: b.getWest(),
        maxLng: b.getEast(),
      });
    },
    [onBoundsChange]
  );

  const ctrlBtn =
    "w-9 h-9 flex items-center justify-center bg-base-100/95 hover:bg-base-200 text-base-content backdrop-blur-sm cursor-pointer";

  return (
    <div
      ref={wrapperRef}
      className={
        fullscreen
          ? "fixed inset-0 z-[60] bg-base-100"
          : `relative overflow-hidden ${className}`
      }
    >
      <Map
        ref={mapRef}
        initialViewState={initialView}
        mapStyle={mapStyle}
        style={{ width: "100%", height: "100%" }}
        onLoad={() => setLoaded(true)}
        onMoveEnd={handleMoveEnd}
        interactiveLayerIds={clustered ? ["trip-clusters", "trip-unclustered"] : undefined}
        onMouseEnter={clustered ? () => setHoverCursor("pointer") : undefined}
        onMouseLeave={clustered ? () => setHoverCursor(null) : undefined}
        onClick={async (e) => {
          const f = clustered ? e.features?.[0] : null;
          if (f?.layer?.id === "trip-clusters") {
            // Zoom into the cluster
            const map = mapRef.current?.getMap();
            const src = map?.getSource("trip-points");
            try {
              const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id);
              map.easeTo({ center: f.geometry.coordinates, zoom, duration: 600 });
            } catch {
              /* ignore */
            }
            return;
          }
          if (f?.layer?.id === "trip-unclustered") {
            const p = points.find((pt) => String(pt.id) === f.properties.id);
            if (p) {
              setPopupId(p.id);
              onSelect?.(p);
            }
            return;
          }
          setPopupId(null);
          onMapClick?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        }}
        cursor={hoverCursor || (onMapClick ? "crosshair" : undefined)}
        interactive={interactive}
        attributionControl={{ compact: true }}
        dragRotate={false}
        cooperativeGestures={false}
      >
        {routeGeo && (
          <Source id="trip-route" type="geojson" data={routeGeo}>
            <Layer
              id="trip-route-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": "#14b8a6",
                "line-width": 3,
                "line-opacity": 0.85,
                "line-dasharray": [1.5, 1.5],
              }}
            />
          </Source>
        )}

        {clustered && pointsGeo && (
          <Source id="trip-points" type="geojson" data={pointsGeo} cluster clusterMaxZoom={14} clusterRadius={48}>
            <Layer
              id="trip-clusters"
              type="circle"
              filter={["has", "point_count"]}
              paint={{
                "circle-color": pinColor,
                "circle-opacity": 0.9,
                "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26, 200, 32],
                "circle-stroke-width": 3,
                "circle-stroke-color": "#ffffff",
              }}
            />
            <Layer
              id="trip-cluster-count"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                "text-field": ["get", "point_count_abbreviated"],
                "text-font": ["Noto Sans Regular"],
                "text-size": 13,
                "text-allow-overlap": true,
              }}
              paint={{ "text-color": "#ffffff" }}
            />
            <Layer
              id="trip-unclustered"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              paint={{
                "circle-color": accentColor,
                "circle-radius": 7,
                "circle-stroke-width": 2.5,
                "circle-stroke-color": "#ffffff",
              }}
            />
          </Source>
        )}

        {points.map((p, i) => {
          const active = p.id === activeId || p.id === popupId;
          if (clustered && !active) return null; // clustered mode: only the selected point gets a DOM marker
          return (
            <Marker
              key={p.id}
              longitude={p.lng}
              latitude={p.lat}
              anchor="bottom"
              style={{ zIndex: active ? 10 : 1 }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                setPopupId(p.id);
                onSelect?.(p);
              }}
            >
              {variant === "photo" && p.photoUrl ? (
                <button
                  type="button"
                  aria-label={p.name}
                  className={`block rounded-xl p-0.5 shadow-lg transition-transform cursor-pointer ${
                    active ? "bg-accent scale-110" : "bg-base-100 hover:scale-105"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.photoUrl} alt="" className="w-11 h-11 rounded-[10px] object-cover" />
                  {numbered && (
                    <span className="absolute -top-2 -left-2 w-5 h-5 rounded-full bg-primary text-primary-content text-[10px] font-bold flex items-center justify-center shadow">
                      {i + 1}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={p.name}
                  className={`relative flex items-center justify-center w-8 h-8 rounded-full rounded-br-none rotate-45 border-2 border-white shadow-lg transition-transform cursor-pointer ${
                    active ? "bg-accent scale-125" : "bg-primary hover:scale-110"
                  }`}
                >
                  <span className="-rotate-45 text-[11px] font-bold text-white">
                    {numbered ? i + 1 : ""}
                  </span>
                  {!numbered && <span className="absolute w-2.5 h-2.5 rounded-full bg-white" />}
                </button>
              )}
            </Marker>
          );
        })}

        {popupPoint && (
          <Popup
            longitude={popupPoint.lng}
            latitude={popupPoint.lat}
            anchor="top"
            offset={12}
            closeButton={false}
            onClose={() => setPopupId(null)}
            maxWidth="240px"
          >
            <div className="w-52 -m-1">
              {popupPoint.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={popupPoint.photoUrl}
                  alt=""
                  className="w-full h-28 object-cover rounded-lg mb-2"
                />
              )}
              <p className="font-semibold text-sm leading-snug">{popupPoint.name}</p>
              {fmtDate(popupPoint.date) && (
                <p className="text-xs opacity-60 mt-0.5">{fmtDate(popupPoint.date)}</p>
              )}
              {popupPoint.href && (
                <Link href={popupPoint.href} className="text-xs font-medium text-primary mt-1 inline-block">
                  View place →
                </Link>
              )}
            </div>
          </Popup>
        )}
      </Map>

      {controls && (
        <div className="absolute top-3 right-3 flex flex-col rounded-xl overflow-hidden border border-base-300 shadow-md divide-y divide-base-300">
          <button className={ctrlBtn} onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in" title="Zoom in">
            <Plus size={16} />
          </button>
          <button className={ctrlBtn} onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out" title="Zoom out">
            <Minus size={16} />
          </button>
          {points.length > 0 && (
            <button className={ctrlBtn} onClick={() => fitAll()} aria-label="Show all places" title="Show all places">
              <Maximize size={15} />
            </button>
          )}
          <button
            className={ctrlBtn}
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            title={fullscreen ? "Exit full screen" : "Full screen"}
          >
            {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      )}

      {children}
    </div>
  );
});

export default TripMap;
