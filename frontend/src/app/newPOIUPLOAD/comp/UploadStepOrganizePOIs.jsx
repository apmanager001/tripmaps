"use client";
import { track } from "@/lib/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Wand2,
  Sparkles,
  Star,
  X,
  Trash2,
  MapPin,
  MapPinOff,
  Crosshair,
  Plus,
  ChevronDown,
  CalendarDays,
  Info,
} from "lucide-react";
import { toast } from "react-hot-toast";
import AddTags from "../../dashboard/comp/comps/addTags";
import TripMap from "@/components/maps/TripMap";
import { autoGroupPhotos, newId, suggestPlaceName } from "@/lib/grouping";

const MAX_POIS = 25;
const MAX_PHOTOS_PER_POI = 3;

const toDateInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
};
const fmtDay = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : null;

const centroid = (list) => {
  const g = list.filter((p) => p.lat != null && p.lng != null);
  if (!g.length) return null;
  return {
    lat: g.reduce((s, p) => s + p.lat, 0) / g.length,
    lng: g.reduce((s, p) => s + p.lng, 0) / g.length,
  };
};

function PlaceCard({
  place,
  index,
  photosById,
  active,
  picking,
  onChange,
  onRemove,
  onReturnPhoto,
  onAddSelected,
  canAddSelected,
  onPickLocation,
  onFocus,
  onSuggestName,
}) {
  const [open, setOpen] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const photos = place.photoIds.map((id) => photosById[id]).filter(Boolean);
  const missingName = !place.name?.trim();
  const missingCoords = !place.coordinates;

  return (
    <div
      id={`place-${place.id}`}
      onClick={() => onFocus(place.id)}
      className={`surface p-4 transition-colors scroll-mt-24 ${
        active ? "!border-primary ring-1 ring-primary/30" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="w-7 h-7 shrink-0 rounded-full bg-primary text-primary-content text-xs font-bold flex items-center justify-center mt-1.5">
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <input
              value={place.name}
              onChange={(e) => onChange({ name: e.target.value.slice(0, 100) })}
              placeholder="Name this place"
              aria-label={`Name for place ${index + 1}`}
              className={`input input-sm flex-1 font-medium ${missingName ? "input-warning" : ""}`}
            />
            {place.coordinates && (
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-square"
                title="Suggest a name from the location"
                aria-label="Suggest a name"
                disabled={suggesting}
                onClick={async (e) => {
                  e.stopPropagation();
                  setSuggesting(true);
                  await onSuggestName(place);
                  setSuggesting(false);
                }}
              >
                {suggesting ? <span className="loading loading-spinner loading-xs" /> : <Wand2 size={15} />}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="btn btn-sm btn-ghost btn-square text-base-content/50 hover:text-error"
              aria-label="Remove place"
              title="Remove place (photos go back to the tray)"
            >
              <Trash2 size={15} />
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            {photos.map((ph) => {
              const isCover = place.primaryId === ph.id;
              return (
                <div key={ph.id} className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-base-200 group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.previewUrl} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange({ primaryId: ph.id });
                    }}
                    className={`absolute top-1 left-1 btn btn-xs btn-circle border-0 ${
                      isCover ? "bg-accent text-accent-content" : "bg-black/50 text-white hover:bg-black/70"
                    }`}
                    title={isCover ? "Cover photo" : "Use as cover photo"}
                    aria-label={isCover ? "Cover photo" : "Use as cover photo"}
                    aria-pressed={isCover}
                  >
                    <Star size={11} fill={isCover ? "currentColor" : "none"} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReturnPhoto(ph.id);
                    }}
                    className="absolute top-1 right-1 btn btn-xs btn-circle border-0 bg-black/50 text-white hover:bg-error"
                    title="Move back to tray"
                    aria-label="Remove photo from this place"
                  >
                    <X size={11} />
                  </button>
                  {ph.lat == null && (
                    <span className="absolute bottom-1 left-1 text-white/90" title="No location in this photo">
                      <MapPinOff size={12} />
                    </span>
                  )}
                </div>
              );
            })}
            {photos.length < MAX_PHOTOS_PER_POI && (
              <button
                type="button"
                disabled={!canAddSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  onAddSelected();
                }}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl border-2 border-dashed border-base-300 text-base-content/50 flex flex-col items-center justify-center gap-1 text-[11px] enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-50"
                title={canAddSelected ? "Add selected tray photos here" : "Select photos in the tray first"}
              >
                <Plus size={16} />
                Add
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <label className="input input-sm w-auto">
              <CalendarDays size={14} className="opacity-60" />
              <input
                type="date"
                value={toDateInput(place.dateVisited)}
                onChange={(e) =>
                  onChange({ dateVisited: e.target.value ? new Date(`${e.target.value}T12:00:00`).toISOString() : null })
                }
                aria-label="Date visited"
              />
            </label>
            {place.coordinates ? (
              <span className="text-xs text-base-content/60 flex items-center gap-1">
                <MapPin size={13} className="text-success" />
                {place.coordinates.lat.toFixed(4)}, {place.coordinates.lng.toFixed(4)}
              </span>
            ) : (
              <span className="text-xs text-warning flex items-center gap-1">
                <MapPinOff size={13} /> No location yet
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPickLocation();
              }}
              className={`btn btn-xs gap-1 ${picking ? "btn-primary" : missingCoords ? "btn-warning btn-soft" : "btn-ghost"}`}
            >
              <Crosshair size={12} />
              {picking ? "Click the map…" : missingCoords ? "Place on map" : "Move pin"}
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
            className="mt-3 text-xs font-medium text-base-content/60 hover:text-base-content flex items-center gap-1"
            aria-expanded={open}
          >
            <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            Notes & tags
            {(place.description || place.tags?.length) && !open ? (
              <span className="text-base-content/40">
                · {[place.description && "note", place.tags?.length && `${place.tags.length} tags`].filter(Boolean).join(", ")}
              </span>
            ) : null}
          </button>
          {open && (
            <div className="mt-2 space-y-2" onClick={(e) => e.stopPropagation()}>
              <textarea
                value={place.description}
                onChange={(e) => onChange({ description: e.target.value.slice(0, 1000) })}
                rows={2}
                placeholder="What made this place special? (optional)"
                className="textarea textarea-sm w-full"
                aria-label="Description"
              />
              <AddTags
                existingTags={place.tags}
                onTagAdd={(tag) => onChange({ tags: [...place.tags, tag] })}
                onTagRemove={(tag) => onChange({ tags: place.tags.filter((t) => t !== tag) })}
                placeholder="Add tags (food, hike, beach…)"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function UploadStepOrganizePOIs({
  photos,
  setPhotos,
  places,
  setPlaces,
  grouped,
  setGrouped,
  onBack,
  onNext,
}) {
  const [selected, setSelected] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [pickingId, setPickingId] = useState(null);
  const [naming, setNaming] = useState(false);
  const [confirmLeftover, setConfirmLeftover] = useState(false);
  const mapRef = useRef(null);

  const photosById = useMemo(() => Object.fromEntries(photos.map((p) => [p.id, p])), [photos]);
  const assigned = useMemo(() => new Set(places.flatMap((p) => p.photoIds)), [places]);
  const tray = photos.filter((p) => !assigned.has(p.id));

  const regroup = () => {
    const { places: groups } = autoGroupPhotos(photos, { maxPerPlace: MAX_PHOTOS_PER_POI, maxPlaces: MAX_POIS });
    setPlaces(groups.map((g) => ({ ...g, name: "", description: "", tags: [] })));
    setSelected([]);
    setGrouped(true);
  };

  // Group automatically the first time we arrive (or after photos changed)
  useEffect(() => {
    if (!grouped) {
      regroup();
      track("wizard_places_step", { photos: photos.length });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updatePlace = (id, patch) =>
    setPlaces((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const removePlace = (id) => setPlaces((prev) => prev.filter((p) => p.id !== id));

  const returnPhoto = (placeId, photoId) =>
    setPlaces((prev) =>
      prev.map((p) => {
        if (p.id !== placeId) return p;
        const photoIds = p.photoIds.filter((x) => x !== photoId);
        return { ...p, photoIds, primaryId: p.primaryId === photoId ? photoIds[0] ?? null : p.primaryId };
      })
    );

  const addSelectedTo = (placeId) => {
    setPlaces((prev) =>
      prev.map((p) => {
        if (p.id !== placeId) return p;
        const room = MAX_PHOTOS_PER_POI - p.photoIds.length;
        const adding = selected.slice(0, room);
        if (selected.length > room) toast(`A place holds up to ${MAX_PHOTOS_PER_POI} photos.`, { icon: "ℹ️" });
        const photoIds = [...p.photoIds, ...adding];
        const coords = p.coordinates || centroid(adding.map((id) => photosById[id]));
        return {
          ...p,
          photoIds,
          primaryId: p.primaryId ?? photoIds[0],
          coordinates: coords,
          dateVisited: p.dateVisited || photosById[adding[0]]?.dateVisited || null,
        };
      })
    );
    setSelected([]);
  };

  const createFromSelected = () => {
    if (places.length >= MAX_POIS) return toast.error(`A map can have up to ${MAX_POIS} places.`);
    const ids = selected.slice(0, MAX_PHOTOS_PER_POI);
    if (selected.length > MAX_PHOTOS_PER_POI) toast(`Added the first ${MAX_PHOTOS_PER_POI}; a place holds up to ${MAX_PHOTOS_PER_POI} photos.`, { icon: "ℹ️" });
    const list = ids.map((id) => photosById[id]);
    const place = {
      id: newId("place"),
      name: "",
      description: "",
      tags: [],
      photoIds: ids,
      primaryId: ids[0],
      coordinates: centroid(list),
      dateVisited: list.find((p) => p.dateVisited)?.dateVisited ?? null,
    };
    setPlaces((prev) => [...prev, place]);
    setSelected([]);
    setActiveId(place.id);
    if (!place.coordinates) setPickingId(place.id);
    setTimeout(() => document.getElementById(`place-${place.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const deleteTrayPhoto = (id) => {
    setPhotos((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p?.previewUrl) URL.revokeObjectURL(p.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
    setSelected((s) => s.filter((x) => x !== id));
  };

  const suggestName = async (place) => {
    const name = await suggestPlaceName(place.coordinates);
    if (name) updatePlace(place.id, { name });
    else toast.error("Couldn't find a name for that spot");
  };

  const suggestAll = async () => {
    const targets = places.filter((p) => !p.name.trim() && p.coordinates);
    if (!targets.length) return toast("Every place already has a name", { icon: "✅" });
    setNaming(true);
    for (const p of targets) {
      const name = await suggestPlaceName(p.coordinates);
      if (name) updatePlace(p.id, { name });
      await new Promise((r) => setTimeout(r, 1100)); // respect OpenStreetMap's 1 request/second limit
    }
    setNaming(false);
  };

  const sortByDate = () =>
    setPlaces((prev) =>
      [...prev].sort((a, b) => new Date(a.dateVisited || 0) - new Date(b.dateVisited || 0))
    );

  const problems = places.filter((p) => !p.name.trim() || !p.coordinates || !p.photoIds.length);
  const canContinue = places.length > 0 && problems.length === 0;

  const handleNext = () => {
    if (!canContinue) {
      const first = problems[0];
      if (first) {
        setActiveId(first.id);
        document.getElementById(`place-${first.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      toast.error("Each place needs a name and a location.");
      return;
    }
    if (tray.length) return setConfirmLeftover(true);
    onNext();
  };

  const mapPoints = places
    .filter((p) => p.coordinates)
    .map((p) => ({
      id: p.id,
      lat: p.coordinates.lat,
      lng: p.coordinates.lng,
      name: p.name || "Unnamed place",
      photoUrl: photosById[p.primaryId]?.previewUrl,
      date: p.dateVisited,
      href: null,
    }));

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end gap-3 mb-5">
        <div className="flex-1">
          <h2 className="text-xl font-semibold">Organize your places</h2>
          <p className="text-sm text-base-content/70">
            We grouped photos taken close together into {places.length} place{places.length === 1 ? "" : "s"}.
            Give each one a name, then fix anything that looks off.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={suggestAll} disabled={naming || !places.length} className="btn btn-sm btn-ghost border border-base-300 gap-1.5">
            {naming ? <span className="loading loading-spinner loading-xs" /> : <Wand2 size={15} />}
            Suggest names
          </button>
          <button onClick={sortByDate} disabled={places.length < 2} className="btn btn-sm btn-ghost border border-base-300 gap-1.5">
            <CalendarDays size={15} /> Sort by date
          </button>
          <button
            onClick={() => {
              if (places.some((p) => p.name || p.description || p.tags.length) && !window.confirm("Re-grouping replaces your current places and their names. Continue?")) return;
              regroup();
            }}
            className="btn btn-sm btn-ghost border border-base-300 gap-1.5"
          >
            <Sparkles size={15} /> Re-group
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
        {/* Left: tray + places */}
        <div className="space-y-4 min-w-0">
          {tray.length > 0 && (
            <div className="rounded-2xl border border-warning/40 bg-warning/5 p-4">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <h3 className="font-semibold text-sm">Not in a place yet ({tray.length})</h3>
                <span className="text-xs text-base-content/60">
                  Tap photos to select, then add them to a place or start a new one.
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {tray.map((p) => {
                  const isSel = selected.includes(p.id);
                  return (
                    <div key={p.id} className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSelected((s) => (isSel ? s.filter((x) => x !== p.id) : [...s, p.id]))
                        }
                        aria-pressed={isSel}
                        className={`block w-20 h-20 rounded-xl overflow-hidden ring-offset-2 ring-offset-base-100 transition ${
                          isSel ? "ring-2 ring-primary" : "opacity-90 hover:opacity-100"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.previewUrl} alt="" className="w-full h-full object-cover" />
                        {isSel && (
                          <span className="absolute inset-0 bg-primary/25 flex items-center justify-center">
                            <span className="w-6 h-6 rounded-full bg-primary text-primary-content text-xs font-bold flex items-center justify-center">
                              {selected.indexOf(p.id) + 1}
                            </span>
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTrayPhoto(p.id)}
                        className="absolute -top-1.5 -right-1.5 btn btn-xs btn-circle bg-base-100 border-base-300 hover:bg-error hover:text-error-content"
                        aria-label="Remove photo from this map"
                        title="Remove from map"
                      >
                        <X size={11} />
                      </button>
                      <span className="block text-[10px] text-center text-base-content/60 mt-1">
                        {p.lat == null ? "no location" : fmtDay(p.dateVisited)}
                      </span>
                    </div>
                  );
                })}
              </div>
              {selected.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={createFromSelected} className="btn btn-sm btn-primary gap-1.5">
                    <Plus size={14} /> New place from {selected.length} photo{selected.length === 1 ? "" : "s"}
                  </button>
                  <button onClick={() => setSelected([])} className="btn btn-sm btn-ghost">
                    Clear selection
                  </button>
                  <span className="text-xs text-base-content/60 self-center">
                    …or press <b>Add</b> on a place below.
                  </span>
                </div>
              )}
            </div>
          )}

          {places.length === 0 ? (
            <div className="surface p-8 text-center">
              <MapPin className="w-10 h-10 mx-auto text-primary/50 mb-2" />
              <p className="font-medium">No places yet</p>
              <p className="text-sm text-base-content/60">
                Select photos in the tray above and press &ldquo;New place&rdquo;.
              </p>
            </div>
          ) : (
            places.map((place, i) => (
              <PlaceCard
                key={place.id}
                place={place}
                index={i}
                photosById={photosById}
                active={activeId === place.id}
                picking={pickingId === place.id}
                onFocus={setActiveId}
                onChange={(patch) => updatePlace(place.id, patch)}
                onRemove={() => removePlace(place.id)}
                onReturnPhoto={(photoId) => returnPhoto(place.id, photoId)}
                onAddSelected={() => addSelectedTo(place.id)}
                canAddSelected={selected.length > 0}
                onPickLocation={() => {
                  setActiveId(place.id);
                  setPickingId((cur) => (cur === place.id ? null : place.id));
                  document.getElementById("organize-map")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }}
                onSuggestName={suggestName}
              />
            ))
          )}
        </div>

        {/* Right: live map */}
        <div className="lg:sticky lg:top-24 space-y-2" id="organize-map">
          <div className="rounded-2xl overflow-hidden border border-base-300">
            <TripMap
              ref={mapRef}
              points={mapPoints}
              variant="photo"
              numbered
              showRoute
              activeId={pickingId ? null : activeId}
              popup={false}
              onSelect={(p) => {
                setActiveId(p.id);
                document.getElementById(`place-${p.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              onMapClick={
                pickingId
                  ? ({ lat, lng }) => {
                      updatePlace(pickingId, { coordinates: { lat, lng } });
                      toast.success("Location set");
                      setPickingId(null);
                    }
                  : undefined
              }
              className="h-72 lg:h-[calc(100vh-12rem)] lg:max-h-[640px]"
            >
              {pickingId && (
                <div className="absolute top-3 left-3 right-16 bg-primary text-primary-content text-sm rounded-xl px-3 py-2 shadow-lg flex items-center gap-2">
                  <Crosshair size={16} className="shrink-0" />
                  <span className="flex-1">
                    Click the map to place <b>{places.find((p) => p.id === pickingId)?.name || "this place"}</b>
                  </span>
                  <button onClick={() => setPickingId(null)} className="btn btn-xs btn-ghost text-primary-content">
                    Cancel
                  </button>
                </div>
              )}
            </TripMap>
          </div>
          <p className="text-xs text-base-content/60 flex items-start gap-1.5">
            <Info size={13} className="shrink-0 mt-0.5" />
            Numbers show the order places will appear in your map. &ldquo;Suggest names&rdquo; looks up each
            location on OpenStreetMap.
          </p>
        </div>
      </div>

      <div className="mt-8 pt-5 border-t border-base-300 flex items-center justify-between gap-3">
        <button className="btn btn-ghost gap-1.5" onClick={onBack}>
          <ArrowLeft size={16} /> Photos
        </button>
        <div className="flex items-center gap-3">
          {problems.length > 0 && (
            <span className="hidden sm:inline text-sm text-warning">
              {problems.length} place{problems.length === 1 ? " needs" : "s need"} a name or location
            </span>
          )}
          <button className="btn btn-primary gap-1.5" onClick={handleNext} disabled={!places.length}>
            Review & publish <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {confirmLeftover && (
        <div className="modal modal-open" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="font-semibold text-lg">
              {tray.length} photo{tray.length === 1 ? " isn't" : "s aren't"} in a place
            </h3>
            <p className="py-3 text-sm text-base-content/70">
              Photos that aren&apos;t in a place won&apos;t be added to this map. You can go back and add them, or
              continue without them.
            </p>
            <div className="modal-action">
              <button className="btn btn-ghost" onClick={() => setConfirmLeftover(false)}>
                Go back
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setConfirmLeftover(false);
                  onNext();
                }}
              >
                Continue without them
              </button>
            </div>
          </div>
          <button className="modal-backdrop" onClick={() => setConfirmLeftover(false)} aria-label="Close" />
        </div>
      )}
    </div>
  );
}
