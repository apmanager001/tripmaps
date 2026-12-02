"use client";
import { photoSrc } from "@/lib/photos";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MapPin, Lock } from "lucide-react";
import MapExplorer, { chronological } from "@/components/maps/MapExplorer";
import { LIGHT_THEME, DARK_THEME } from "@/lib/themeScript";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://mytripmaps.com";

/** Chromeless map for iframes on blogs and other websites. */
export default function EmbedMap({ id, theme, showList, autoReplay }) {
  const [focusId, setFocusId] = useState(null);

  // Optional forced theme (?theme=light|dark); otherwise the visitor's preference applies
  useEffect(() => {
    if (theme) document.documentElement.setAttribute("data-theme", theme === "dark" ? DARK_THEME : LIGHT_THEME);
  }, [theme]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["embedMap", id],
    queryFn: async () => {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}/map/${id}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(json.message || "Map unavailable"), { status: res.status });
      return json;
    },
    retry: false,
  });

  const map = data?.data?.map;
  const pois = useMemo(
    () => (data?.data?.pois || []).map((p) => ({ ...p, href: false })), // no in-frame navigation from popups
    [data]
  );
  const ordered = useMemo(() => chronological(pois), [pois]);
  const mapUrl = `${SITE}/maps/${id}`;

  if (isLoading) {
    return <div className="fixed inset-0 skeleton rounded-none" />;
  }

  if (error || !map) {
    const isPrivate = error?.status === 403;
    return (
      <div className="fixed inset-0 bg-base-200 bg-topo flex flex-col items-center justify-center text-center p-6">
        {isPrivate ? <Lock className="w-8 h-8 text-primary mb-2" /> : <MapPin className="w-8 h-8 text-primary mb-2" />}
        <p className="font-semibold">{isPrivate ? "This map is private" : "Map not available"}</p>
        <a href={SITE} target="_blank" rel="noopener noreferrer" className="text-sm link link-primary mt-1">
          My Trip Maps
        </a>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-base-100 text-base-content">
      <header className="flex items-center gap-3 px-3 py-2 border-b border-base-300 shrink-0">
        <div className="min-w-0 flex-1">
          <h1 className="font-semibold text-sm leading-tight truncate">{map.mapName}</h1>
          <p className="text-xs text-base-content/60 truncate">
            {map.user_id?.username ? `by ${map.user_id.username} · ` : ""}
            {pois.length} places
          </p>
        </div>
        <a
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-xs btn-ghost gap-1 shrink-0"
          title="Open on My Trip Maps"
        >
          <span className="hidden sm:inline">My Trip <span className="text-primary">Maps</span></span>
          <ExternalLink size={12} />
        </a>
      </header>

      <div className="flex-1 min-h-0 flex">
        {showList && ordered.length > 0 && (
          <ol className="hidden md:block w-60 shrink-0 overflow-y-auto border-r border-base-300">
            {ordered.map((p, i) => {
              const ph = p.photos?.find((x) => x.isPrimary) || p.photos?.[0];
              return (
                <li key={p._id}>
                  <button
                    onClick={() => {
                      // reset first so clicking the same place again re-focuses it
                      setFocusId(null);
                      setTimeout(() => setFocusId(p._id), 0);
                    }}
                    className={`w-full text-left flex items-center gap-2.5 px-3 py-2 hover:bg-base-200 transition-colors ${
                      focusId === p._id ? "bg-primary/10" : ""
                    }`}
                  >
                    <span className="text-[10px] font-bold text-base-content/50 w-4 shrink-0">{i + 1}</span>
                    {ph ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photoSrc(ph, "thumb")} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                    ) : (
                      <span className="w-9 h-9 rounded-lg bg-base-200 shrink-0" />
                    )}
                    <span className="text-xs font-medium leading-snug line-clamp-2">{p.locationName}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        <div className="flex-1 min-w-0">
          <MapExplorer pois={pois} focusId={focusId} className="h-full" compact autoReplay={autoReplay} />
        </div>
      </div>
    </div>
  );
}
