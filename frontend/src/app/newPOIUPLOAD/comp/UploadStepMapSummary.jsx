"use client";
import { track } from "@/lib/analytics";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { ArrowLeft, Globe, Lock, Rocket, CheckCircle2, Share2, MapPin, Images, CalendarRange, Plus } from "lucide-react";
import { mapApi, poiApi } from "@/lib/api";
import TripMap from "@/components/maps/TripMap";
import ShareMapDialog from "@/components/ShareMapDialog";
import { shrinkForUpload, runPool } from "@/lib/imageResize";

const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function UploadStepMapSummary({
  photos,
  places,
  mapName,
  setMapName,
  isPrivate,
  setIsPrivate,
  onBack,
  onReset,
}) {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState("idle"); // idle | creating | uploading | done
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: 0 });
  const [createdMap, setCreatedMap] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  const photosById = useMemo(() => Object.fromEntries(photos.map((p) => [p.id, p])), [photos]);
  const totalPhotos = places.reduce((n, p) => n + p.photoIds.length, 0);
  const dates = places.map((p) => p.dateVisited).filter(Boolean).sort();
  const range = dates.length ? (fmt(dates[0]) === fmt(dates.at(-1)) ? fmt(dates[0]) : `${fmt(dates[0])} – ${fmt(dates.at(-1))}`) : null;

  const points = places.map((p) => ({
    id: p.id,
    lat: p.coordinates.lat,
    lng: p.coordinates.lng,
    name: p.name,
    photoUrl: photosById[p.primaryId]?.previewUrl,
    date: p.dateVisited,
    href: null,
  }));

  const publish = async () => {
    if (!mapName.trim()) return toast.error("Give your map a name");
    track("wizard_publish_clicked", { places: places.length, photos: totalPhotos });
    try {
      setPhase("creating");
      const mapRes = await mapApi.createMap({
        mapName: mapName.trim(),
        isPrivate,
        coordArray: places.map((p) => ({
          lat: p.coordinates.lat,
          lng: p.coordinates.lng,
          locationName: p.name.trim(),
          description: p.description || "",
          date_visited: p.dateVisited || new Date().toISOString(),
          tags: p.tags || [],
          googleMapsLink: "",
          isPrivate: false,
        })),
      });
      const map = mapRes.data;
      if (!map?._id) throw new Error(mapRes.message || "Couldn't create the map");

      const created = (await poiApi.getPOIsByMap(map._id)).data || [];
      // POIs are created in parallel on the server, so match by coordinates + name, not by order
      const used = new Set();
      const findCreated = (place) => {
        const close = (a, b) => Math.abs(a - b) < 1e-6;
        const match =
          created.find((c) => !used.has(c._id) && close(c.lat, place.coordinates.lat) && close(c.lng, place.coordinates.lng) && c.locationName === place.name.trim()) ||
          created.find((c) => !used.has(c._id) && close(c.lat, place.coordinates.lat) && close(c.lng, place.coordinates.lng));
        if (match) used.add(match._id);
        return match;
      };

      setPhase("uploading");
      let done = 0, failed = 0;
      setProgress({ done, total: totalPhotos, failed });

      // One upload job per photo; shrink in the browser, then upload 3 at a time
      const jobs = places.flatMap((place) => {
        const poi = findCreated(place);
        return place.photoIds.map((photoId) => ({ place, poi, photo: photosById[photoId], photoId }));
      });
      await runPool(jobs, 3, async ({ place, poi, photo, photoId }) => {
        try {
          if (!poi) throw new Error("Place not found after saving");
          const file = await shrinkForUpload(photo.file);
          const res = await poiApi.uploadPhoto(poi._id, file, null, place.primaryId === photoId, photo.dateVisited || place.dateVisited);
          if (res && res.success === false) throw new Error(res.message);
        } catch (e) {
          console.error("Photo upload failed", e);
          failed++;
        }
        done++;
        setProgress({ done, total: totalPhotos, failed });
      });

      queryClient.invalidateQueries({ queryKey: ["dashboardData"] });
      queryClient.invalidateQueries({ queryKey: ["userAllPOIs"] });
      queryClient.invalidateQueries({ queryKey: ["userMaps"] });
      setCreatedMap(map);
      track("map_published", {
        places: places.length,
        photos: done - failed,
        failed_photos: failed,
        visibility: isPrivate ? "private" : "public",
      });
      setPhase("done");
      if (failed) toast.error(`${failed} photo${failed === 1 ? "" : "s"} couldn't be uploaded. You can add them from the map page.`);
      else toast.success("Your map is live!");
    } catch (e) {
      console.error("Create map error:", e);
      toast.error(e?.message || "Couldn't save your map. Please try again.");
      setPhase("idle");
    }
  };

  if (phase === "done" && createdMap) {
    return (
      <div className="max-w-xl mx-auto text-center py-8">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success/15 text-success flex items-center justify-center">
          <CheckCircle2 size={34} />
        </div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">&ldquo;{mapName}&rdquo; is ready</h2>
        <p className="text-base-content/70 mb-6">
          {places.length} places and {progress.done - progress.failed} photos saved
          {isPrivate ? ". It's private, so only you can see it." : "."}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href={`/maps/${createdMap._id}`} className="btn btn-primary">
            <MapPin size={16} /> View map
          </Link>
          <button className="btn btn-ghost border border-base-300" onClick={() => setShareOpen(true)}>
            <Share2 size={16} /> Share or embed
          </button>
          <button className="btn btn-ghost" onClick={onReset}>
            <Plus size={16} /> Create another
          </button>
        </div>
        <ShareMapDialog
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          mapId={createdMap._id}
          mapName={mapName}
          isPrivate={isPrivate}
        />
      </div>
    );
  }

  const busy = phase === "creating" || phase === "uploading";

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
      <div className="space-y-6 min-w-0">
        <div>
          <h2 className="text-xl font-semibold">Review & publish</h2>
          <p className="text-sm text-base-content/70">Name your map and choose who can see it.</p>
        </div>

        <label className="block">
          <span className="block text-sm font-medium mb-1.5">Map name</span>
          <input
            type="text"
            className="input input-lg w-full"
            placeholder="e.g. Two weeks in Portugal"
            value={mapName}
            onChange={(e) => setMapName(e.target.value)}
            maxLength={100}
            autoFocus
            disabled={busy}
          />
        </label>

        <fieldset disabled={busy}>
          <legend className="text-sm font-medium mb-1.5">Visibility</legend>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { val: false, icon: Globe, title: "Public", body: "Anyone with the link can view it, and it can appear in Explore." },
              { val: true, icon: Lock, title: "Private", body: "Only you can see it. You can make it public later." },
            ].map(({ val, icon: Icon, title, body }) => (
              <label
                key={title}
                className={`surface p-4 cursor-pointer flex gap-3 transition-colors ${
                  isPrivate === val ? "!border-primary ring-1 ring-primary/30" : "hover:border-primary/40"
                }`}
              >
                <input
                  type="radio"
                  name="visibility"
                  className="radio radio-primary radio-sm mt-0.5"
                  checked={isPrivate === val}
                  onChange={() => setIsPrivate(val)}
                />
                <span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <Icon size={15} /> {title}
                  </span>
                  <span className="block text-xs text-base-content/60 mt-0.5">{body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-base-content/70">
          <span className="flex items-center gap-1.5"><MapPin size={15} className="text-primary" /> {places.length} places</span>
          <span className="flex items-center gap-1.5"><Images size={15} className="text-primary" /> {totalPhotos} photos</span>
          {range && <span className="flex items-center gap-1.5"><CalendarRange size={15} className="text-primary" /> {range}</span>}
        </div>

        <ol className="divide-y divide-base-300 surface">
          {places.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 p-3">
              <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photosById[p.primaryId]?.previewUrl} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-sm truncate">{p.name}</span>
                <span className="block text-xs text-base-content/60">
                  {p.photoIds.length} photo{p.photoIds.length === 1 ? "" : "s"}
                  {p.dateVisited && ` · ${fmt(p.dateVisited)}`}
                  {p.tags?.length ? ` · ${p.tags.length} tags` : ""}
                </span>
              </span>
            </li>
          ))}
        </ol>

        {busy && (
          <div className="surface p-4" aria-live="polite">
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium">
                {phase === "creating" ? "Creating your map…" : `Uploading photos (${progress.done}/${progress.total})`}
              </span>
              <span className="text-base-content/60">Keep this tab open</span>
            </div>
            <progress
              className="progress progress-primary w-full"
              value={phase === "creating" ? undefined : progress.done}
              max={progress.total || 1}
            />
          </div>
        )}

        <div className="pt-5 border-t border-base-300 flex items-center justify-between gap-3">
          <button className="btn btn-ghost gap-1.5" onClick={onBack} disabled={busy}>
            <ArrowLeft size={16} /> Places
          </button>
          <button className="btn btn-primary gap-1.5" onClick={publish} disabled={busy || !mapName.trim()}>
            {busy ? <span className="loading loading-spinner loading-sm" /> : <Rocket size={16} />}
            {busy ? "Publishing…" : "Publish map"}
          </button>
        </div>
      </div>

      <div className="lg:sticky lg:top-24 rounded-2xl overflow-hidden border border-base-300">
        <TripMap points={points} variant="photo" numbered showRoute popup={false} className="h-72 lg:h-[520px]" />
      </div>
    </div>
  );
}
