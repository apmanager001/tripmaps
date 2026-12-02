"use client";
import { photoSrc } from "@/lib/photos";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import {
  BookmarkCheck,
  Navigation,
  Trash2,
  Download,
  Route,
  Check,
  Compass,
  StickyNote,
  MapPin,
} from "lucide-react";
import { wishlistApi } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import TripMap from "@/components/maps/TripMap";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://mytripmaps.com";
const esc = (s = "") => String(s).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
const cover = (p) => {
  const ph = p?.photos?.find((x) => x.isPrimary) || p?.photos?.[0];
  return photoSrc(ph, "thumb");
};

/** KML file that Google My Maps, Google Earth and most map apps can import. */
function downloadKml(items) {
  const placemarks = items
    .map(({ poi, note }) => {
      const desc = [note, poi.description, `${SITE}/point_of_interest/${poi._id}`].filter(Boolean).join("\n\n");
      return `    <Placemark>
      <name>${esc(poi.locationName)}</name>
      <description>${esc(desc)}</description>
      <Point><coordinates>${poi.lng},${poi.lat},0</coordinates></Point>
    </Placemark>`;
    })
    .join("\n");
  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>My Trip Maps wishlist</name>
${placemarks}
  </Document>
</kml>`;
  const url = URL.createObjectURL(new Blob([kml], { type: "application/vnd.google-earth.kml+xml" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "my-trip-maps-wishlist.kml" });
  a.click();
  URL.revokeObjectURL(url);
}

/** Google Maps directions through up to 10 places (Google's limit: 1 destination + 9 waypoints). */
const routeUrl = (items) => {
  const pts = items.slice(0, 10).map(({ poi }) => `${poi.lat},${poi.lng}`);
  const dest = pts.pop();
  const wp = pts.length ? `&waypoints=${encodeURIComponent(pts.join("|"))}` : "";
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}${wp}`;
};

function NoteEditor({ item, onSave }) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(item.note || "");
  if (!editing) {
    return item.note ? (
      <button onClick={() => setEditing(true)} className="text-left text-sm text-base-content/80 italic hover:text-base-content">
        &ldquo;{item.note}&rdquo;
      </button>
    ) : (
      <button onClick={() => setEditing(true)} className="text-xs text-base-content/50 hover:text-primary flex items-center gap-1">
        <StickyNote size={12} /> Add a note
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(note);
        setEditing(false);
      }}
      className="flex gap-1.5"
    >
      <input
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 500))}
        placeholder="Why do you want to go?"
        className="input input-xs flex-1"
        autoFocus
        aria-label="Note"
      />
      <button className="btn btn-xs btn-primary">Save</button>
    </form>
  );
}

export default function Wishlist() {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [filter, setFilter] = useState("todo"); // todo | visited | all
  const [activeId, setActiveId] = useState(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["wishlist", user?._id],
    queryFn: async () => (await wishlistApi.list()).data || [],
    enabled: !!user?._id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["wishlist"] });
    qc.invalidateQueries({ queryKey: ["wishlistIds"] });
  };
  const update = useMutation({
    mutationFn: ({ poiId, patch }) => wishlistApi.update(poiId, patch),
    onSuccess: invalidate,
    onError: (e) => toast.error(e.message || "Couldn't update"),
  });
  const remove = useMutation({
    mutationFn: (poiId) => wishlistApi.remove(poiId),
    onSuccess: () => {
      toast.success("Removed from wishlist");
      invalidate();
    },
    onError: (e) => toast.error(e.message || "Couldn't remove"),
  });

  const shown = useMemo(
    () => items.filter((i) => (filter === "all" ? true : filter === "visited" ? i.visited : !i.visited)),
    [items, filter]
  );
  const counts = { todo: items.filter((i) => !i.visited).length, visited: items.filter((i) => i.visited).length, all: items.length };

  if (isLoading) {
    return (
      <div className="p-6 grid lg:grid-cols-2 gap-4">
        <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)}</div>
        <div className="skeleton h-96" />
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="p-10 text-center max-w-lg mx-auto">
        <BookmarkCheck className="w-10 h-10 mx-auto text-primary/60 mb-3" />
        <h2 className="text-xl font-semibold mb-1">Start your travel wishlist</h2>
        <p className="text-base-content/60 mb-5">
          When you find a place you&apos;d love to visit, press <b>Want to go</b> on it. Your saved places show up here
          on a map, ready to plan a route or export to Google Maps.
        </p>
        <Link href="/maps" className="btn btn-primary gap-1.5"><Compass size={16} /> Find places</Link>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center gap-3 mb-5">
        <div role="tablist" className="tabs tabs-box tabs-sm w-fit">
          {[
            ["todo", "Want to go"],
            ["visited", "Been there"],
            ["all", "All"],
          ].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={filter === k} className={`tab ${filter === k ? "tab-active" : ""}`} onClick={() => setFilter(k)}>
              {label} <span className="ml-1 opacity-60">{counts[k]}</span>
            </button>
          ))}
        </div>
        <div className="md:ml-auto flex flex-wrap gap-2">
          {shown.length > 0 && (
            <a href={routeUrl(shown)} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost border border-base-300 gap-1.5" title="Google Maps supports up to 10 stops">
              <Route size={15} /> Plan route{shown.length > 10 ? " (first 10)" : ""}
            </a>
          )}
          <button onClick={() => downloadKml(shown)} disabled={!shown.length} className="btn btn-sm btn-ghost border border-base-300 gap-1.5" title="Import into Google My Maps, Google Earth, or other map apps">
            <Download size={15} /> Export KML
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5 items-start">
        <ul className="space-y-3 min-w-0">
          {shown.length === 0 && (
            <li className="text-sm text-base-content/60 p-6 text-center surface">Nothing here yet.</li>
          )}
          {shown.map((item) => {
            const { poi } = item;
            const mapName = typeof poi.map_id === "object" ? poi.map_id?.mapName : null;
            const author = typeof poi.user_id === "object" ? poi.user_id?.username : null;
            return (
              <li
                key={item._id}
                onClick={(e) => {
                  if (!e.target.closest("a,button,input,form")) setActiveId(poi._id);
                }}
                className={`surface p-3 flex gap-3 transition-colors ${activeId === poi._id ? "!border-primary/60" : ""} ${item.visited ? "opacity-75" : ""}`}
              >
                <Link href={`/point_of_interest/${poi._id}`} className="w-24 h-24 rounded-xl overflow-hidden bg-base-200 shrink-0">
                  {cover(poi) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover(poi)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center"><MapPin className="text-primary/40" /></span>
                  )}
                </Link>
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <Link href={`/point_of_interest/${poi._id}`} className="font-semibold leading-snug hover:text-primary line-clamp-1">
                    {poi.locationName}
                  </Link>
                  <p className="text-xs text-base-content/60 truncate">
                    {author && <>by {author}</>}
                    {mapName && <> · {mapName}</>}
                  </p>
                  <NoteEditor item={item} onSave={(note) => update.mutate({ poiId: poi._id, patch: { note } })} />
                  <div className="mt-auto flex items-center gap-1 pt-1">
                    <button
                      onClick={() => update.mutate({ poiId: poi._id, patch: { visited: !item.visited } })}
                      className={`btn btn-xs gap-1 ${item.visited ? "btn-success btn-soft" : "btn-ghost border border-base-300"}`}
                      aria-pressed={item.visited}
                    >
                      <Check size={12} /> {item.visited ? "Been there" : "Mark visited"}
                    </button>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${poi.lat},${poi.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-xs btn-ghost gap-1"
                    >
                      <Navigation size={12} /> Directions
                    </a>
                    <button
                      onClick={() => remove.mutate(poi._id)}
                      className="btn btn-xs btn-ghost btn-square ml-auto text-base-content/50 hover:text-error"
                      aria-label={`Remove ${poi.locationName} from wishlist`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="lg:sticky lg:top-24 rounded-2xl overflow-hidden border border-base-300">
          <TripMap
            points={shown.map((i) => i.poi)}
            variant="photo"
            activeId={activeId}
            onSelect={(p) => setActiveId(p.id)}
            className="h-80 lg:h-[34rem]"
          />
        </div>
      </div>
    </div>
  );
}
