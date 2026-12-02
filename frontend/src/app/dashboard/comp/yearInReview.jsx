"use client";
import { photoSrc } from "@/lib/photos";
import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import {
  MapPin,
  Images,
  Route,
  CalendarDays,
  Map as MapIcon,
  Compass,
  Heart,
  Copy,
  Sparkles,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { useMyPlaces } from "@/hooks/useMyPlaces";
import MapExplorer, { chronological, poiDate } from "@/components/maps/MapExplorer";
import { distanceM } from "@/lib/grouping";
import { dashboardHref } from "@/lib/navigation";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const nf = new Intl.NumberFormat();
const fmt = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const cover = (p) => {
  const ph = p?.photos?.find((x) => x.isPrimary) || p?.photos?.[0];
  return photoSrc(ph, "card");
};

function Stat({ icon: Icon, value, label, hint }) {
  return (
    <div className="surface p-4">
      <Icon size={18} className="text-primary mb-3" />
      <p className="text-2xl md:text-3xl font-bold tracking-tight leading-none">{value}</p>
      <p className="text-sm text-base-content/70 mt-1.5">{label}</p>
      {hint && <p className="text-xs text-base-content/50 mt-0.5">{hint}</p>}
    </div>
  );
}

/** Places-per-month bar chart: one series, thin rounded bars, hover tooltip, table fallback. */
function MonthChart({ counts, year }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...counts);
  const peak = counts.indexOf(Math.max(...counts));
  return (
    <figure className="surface p-5">
      <figcaption className="flex items-baseline justify-between mb-4">
        <span className="font-semibold">Places visited per month</span>
        <span className="text-xs text-base-content/60">{year}</span>
      </figcaption>
      <div className="relative">
        {/* recessive gridlines */}
        <div className="absolute inset-x-0 top-0 h-40 flex flex-col justify-between pointer-events-none" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="border-t border-base-content/8" />
          ))}
        </div>
        <div className="relative h-40 grid grid-cols-12 gap-1.5 items-end" aria-hidden>
          {counts.map((c, i) => (
            <div
              key={i}
              className="relative h-full flex items-end justify-center cursor-default"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div
                className="w-full max-w-5 rounded-t-[4px] transition-opacity"
                style={{
                  height: c ? `${Math.max(4, (c / max) * 100)}%` : 2,
                  background: c ? "var(--chart-1)" : "color-mix(in oklab, var(--color-base-content) 12%, transparent)",
                  opacity: hover == null || hover === i ? 1 : 0.45,
                }}
              />
              {i === peak && c > 0 && hover == null && (
                <span className="absolute -top-5 text-[11px] font-semibold text-base-content/80">{c}</span>
              )}
              {hover === i && (
                <div className="absolute bottom-full mb-2 z-10 whitespace-nowrap rounded-lg bg-base-100 border border-base-300 shadow-lg px-2.5 py-1.5 text-xs">
                  <span className="font-semibold">{MONTHS_LONG[i]}</span>
                  <span className="text-base-content/70"> · {c} place{c === 1 ? "" : "s"}</span>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-12 gap-1.5 mt-2 text-[10px] text-center text-base-content/60" aria-hidden>
          {MONTHS.map((m) => (
            <span key={m}>{m.charAt(0)}<span className="hidden sm:inline">{m.slice(1)}</span></span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Places visited per month in {year}</caption>
        <thead>
          <tr><th>Month</th><th>Places</th></tr>
        </thead>
        <tbody>
          {counts.map((c, i) => (
            <tr key={i}><td>{MONTHS_LONG[i]}</td><td>{c}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export default function YearInReview() {
  const { pois, maps, isLoading } = useMyPlaces();

  const years = useMemo(() => {
    const ys = new Set(pois.map(poiDate).filter((t) => t != null).map((t) => new Date(t).getFullYear()));
    return [...ys].sort((a, b) => b - a);
  }, [pois]);
  const [picked, setPicked] = useState(null);
  const year = picked ?? years[0] ?? new Date().getFullYear();

  const r = useMemo(() => {
    const inYear = chronological(
      pois.filter((p) => {
        const t = poiDate(p);
        return t != null && new Date(t).getFullYear() === year;
      })
    );
    const photos = inYear.reduce((n, p) => n + (p.photos?.length || 0), 0);
    const mapIds = new Set(inYear.map((p) => String(p.map_id?._id || p.map_id)));
    const days = new Set(inYear.map((p) => new Date(poiDate(p)).toDateString()));
    let km = 0;
    for (let i = 1; i < inYear.length; i++) {
      km += distanceM({ lat: +inYear[i - 1].lat, lng: +inYear[i - 1].lng }, { lat: +inYear[i].lat, lng: +inYear[i].lng }) / 1000;
    }
    const months = Array(12).fill(0);
    inYear.forEach((p) => months[new Date(poiDate(p)).getMonth()]++);
    const busiest = months.indexOf(Math.max(...months));
    const byLat = [...inYear].sort((a, b) => b.lat - a.lat);
    const loved = [...inYear].sort((a, b) => (b.likesCount || b.likes?.length || 0) - (a.likesCount || a.likes?.length || 0)).slice(0, 3);
    const yearMaps = maps.filter((m) => mapIds.has(String(m._id)));
    return {
      places: inYear,
      photos,
      mapCount: mapIds.size,
      days: days.size,
      km: Math.round(km),
      months,
      busiest,
      north: byLat[0],
      south: byLat[byLat.length - 1],
      loved,
      yearMaps,
    };
  }, [pois, maps, year]);

  const shareText = `My ${year} in travel 🧭 ${r.places.length} places, ${nf.format(r.km)} km, ${r.days} days of adventures. Mapped with My Trip Maps`;

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="skeleton h-32" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28" />)}</div>
        <div className="skeleton h-80" />
      </div>
    );
  }

  if (!years.length) {
    return (
      <div className="p-10 text-center">
        <Sparkles className="w-10 h-10 mx-auto text-primary/60 mb-3" />
        <h2 className="text-xl font-semibold mb-1">Your year in review will appear here</h2>
        <p className="text-base-content/60 mb-5">Create a map from your trip photos and we&apos;ll turn it into a recap.</p>
        <Link href={dashboardHref("Create Map")} className="btn btn-primary">Create a map</Link>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-neutral text-neutral-content p-6 md:p-10">
        <div className="absolute inset-0 bg-topo opacity-70 pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-end gap-6">
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-neutral-content/70 mb-2 flex items-center gap-1.5">
              <Sparkles size={14} /> Year in review
            </p>
            <h2 className="text-4xl md:text-6xl font-bold tracking-tight">{year}</h2>
            <p className="mt-3 text-lg text-neutral-content/80 max-w-xl">
              {r.places.length
                ? <>You pinned <b className="text-neutral-content">{r.places.length} places</b> across <b className="text-neutral-content">{r.days} days</b>
                  {r.km > 0 && <> and covered roughly <b className="text-neutral-content">{nf.format(r.km)} km</b> between them</>}.</>
                : "No dated places this year yet."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {years.length > 1 && (
              <select
                className="select select-sm bg-neutral-content/10 border-neutral-content/20 text-neutral-content w-28"
                value={year}
                onChange={(e) => setPicked(+e.target.value)}
                aria-label="Year"
              >
                {years.map((y) => <option key={y} value={y} className="text-base-content">{y}</option>)}
              </select>
            )}
            <button
              className="btn btn-sm btn-accent gap-1.5"
              onClick={async () => {
                try {
                  if (navigator.share) await navigator.share({ text: shareText });
                  else {
                    await navigator.clipboard.writeText(shareText);
                    toast.success("Summary copied");
                  }
                } catch { /* cancelled */ }
              }}
            >
              <Copy size={14} /> Share summary
            </button>
          </div>
        </div>
        {r.places.length > 0 && (
          <div className="relative mt-6 flex -space-x-3">
            {r.places.map(cover).filter(Boolean).slice(0, 8).map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src} alt="" className="w-12 h-12 md:w-14 md:h-14 rounded-xl object-cover ring-2 ring-neutral" style={{ rotate: `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg` }} />
            ))}
          </div>
        )}
      </section>

      {r.places.length > 0 && (
        <>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat icon={MapPin} value={r.places.length} label="Places" />
            <Stat icon={Images} value={r.photos} label="Photos" />
            <Stat icon={Route} value={`${nf.format(r.km)} km`} label="Between stops" hint="Straight-line, in visit order" />
            <Stat icon={MapIcon} value={r.mapCount} label={r.mapCount === 1 ? "Map" : "Maps"} />
          </section>

          <section>
            <div className="flex items-end justify-between mb-3">
              <div>
                <h3 className="font-semibold text-lg">Your {year}, stop by stop</h3>
                <p className="text-sm text-base-content/60">Press &ldquo;Replay trip&rdquo; to fly through the year in order.</p>
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden border border-base-300">
              <MapExplorer pois={r.places} className="h-80 md:h-[28rem]" />
            </div>
          </section>

          <section className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
            <MonthChart counts={r.months} year={year} />
            <div className="grid grid-cols-2 gap-3 content-start">
              <div className="surface p-4 col-span-2">
                <p className="text-xs uppercase tracking-wide text-base-content/60 mb-1 flex items-center gap-1.5"><CalendarDays size={13} /> Busiest month</p>
                <p className="text-xl font-bold">{MONTHS_LONG[r.busiest]}</p>
                <p className="text-sm text-base-content/60">{r.months[r.busiest]} places</p>
              </div>
              {[
                { label: "First stop", icon: Compass, p: r.places[0] },
                { label: "Last stop", icon: Compass, p: r.places[r.places.length - 1] },
                { label: "Furthest north", icon: ArrowUp, p: r.north },
                { label: "Furthest south", icon: ArrowDown, p: r.south },
              ].map(({ label, icon: Icon, p }) => p && (
                <Link key={label} href={`/point_of_interest/${p._id}`} className="surface p-3 flex gap-3 items-center hover:border-primary/40 transition-colors min-w-0">
                  {cover(p) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover(p)} alt="" className="w-11 h-11 rounded-lg object-cover shrink-0" />
                  ) : (
                    <span className="w-11 h-11 rounded-lg bg-base-200 shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-[11px] uppercase tracking-wide text-base-content/60 flex items-center gap-1"><Icon size={11} />{label}</span>
                    <span className="block text-sm font-medium truncate">{p.locationName}</span>
                    <span className="block text-xs text-base-content/50">{fmt(poiDate(p))}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {r.loved.some((p) => (p.likesCount || p.likes?.length || 0) > 0) && (
            <section>
              <h3 className="font-semibold text-lg mb-3 flex items-center gap-2"><Heart size={17} className="text-accent" /> Most-loved places</h3>
              <div className="grid sm:grid-cols-3 gap-3">
                {r.loved.map((p) => (
                  <Link key={p._id} href={`/point_of_interest/${p._id}`} className="group surface overflow-hidden hover:border-primary/40 transition-colors">
                    <div className="aspect-[4/3] bg-base-200 overflow-hidden">
                      {cover(p) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cover(p)} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      )}
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2">
                      <span className="font-medium text-sm truncate">{p.locationName}</span>
                      <span className="text-xs text-base-content/60 flex items-center gap-1 shrink-0"><Heart size={12} /> {p.likesCount || p.likes?.length || 0}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {r.yearMaps.length > 0 && (
            <section>
              <h3 className="font-semibold text-lg mb-3">Maps from {year}</h3>
              <div className="flex flex-wrap gap-2">
                {r.yearMaps.map((m) => (
                  <Link key={m._id} href={`/maps/${m._id}`} className="btn btn-sm btn-ghost border border-base-300 gap-1.5">
                    <MapIcon size={14} /> {m.mapName || "Untitled map"}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
