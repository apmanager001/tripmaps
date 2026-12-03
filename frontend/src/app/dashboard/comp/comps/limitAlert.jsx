"use client";
import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Map as MapIcon, MapPin, Images, Sparkles, X, Crown } from "lucide-react";
import { stripeApi } from "@/lib/api";
import { useMyPlaces } from "@/hooks/useMyPlaces";
import { dashboardHref } from "@/lib/navigation";

const DISMISS_KEY = "plan-banner-dismissed-at";
const REMIND_AFTER_DAYS = 14;

const num = (v, d) => parseInt(v, 10) || d;
const LIMITS = {
  free: {
    maps: num(process.env.NEXT_PUBLIC_MAPS_PER_USER_FREE, 5),
    places: num(process.env.NEXT_PUBLIC_POI_PER_MAP_FREE, 25),
    photos: num(process.env.NEXT_PUBLIC_PHOTOS_PER_POI_FREE, 3),
  },
  premium: {
    maps: num(process.env.NEXT_PUBLIC_MAPS_PER_USER_PREMIUM, 20),
    places: num(process.env.NEXT_PUBLIC_POI_PER_MAP_PREMIUM, 100),
    photos: num(process.env.NEXT_PUBLIC_PHOTOS_PER_POI_PREMIUM, 10),
  },
};

/**
 * Plan usage banner shown at the top of the dashboard.
 * Dismissible: hidden for two weeks, or for a day when the user is one map
 * away from (or at) their limit.
 */
const LimitAlert = () => {
  const { user, maps, isLoading } = useMyPlaces();
  const [dismissedAt, setDismissedAt] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDismissedAt(Number(localStorage.getItem(DISMISS_KEY)) || null);
    setReady(true);
  }, []);

  const { data: sub } = useQuery({
    queryKey: ["subscriptionStatus", user?._id],
    queryFn: () => stripeApi.getSubscriptionStatus(user._id),
    enabled: !!user?._id,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const premium = sub?.data?.subscriptionStatus === "active";
  const limits = premium ? LIMITS.premium : LIMITS.free;
  const used = maps.length;
  const pct = Math.min(100, Math.round((used / limits.maps) * 100));
  const atLimit = used >= limits.maps;
  const nearLimit = used >= limits.maps - 1;

  // Near the limit we remind daily instead of every two weeks
  const hideForDays = nearLimit ? 1 : REMIND_AFTER_DAYS;
  const recentlyDismissed = dismissedAt && Date.now() - dismissedAt < hideForDays * 86400000;
  if (!ready || isLoading || !user || recentlyDismissed) return null;

  const dismiss = () => {
    const now = Date.now();
    localStorage.setItem(DISMISS_KEY, String(now));
    setDismissedAt(now);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 pt-5 md:pt-8 -mb-2">
      <section
        aria-label="Your plan"
        className={`relative surface overflow-hidden ${atLimit ? "!border-warning/50" : ""}`}
      >
        <div className={`absolute inset-y-0 left-0 w-1 ${atLimit ? "bg-warning" : "bg-primary"}`} aria-hidden />
        <div className="flex flex-col md:flex-row md:items-center gap-4 p-4 pl-5 pr-12">
          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                premium ? "bg-accent/15 text-accent" : atLimit ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary"
              }`}
            >
              {premium ? <Crown size={18} /> : <Sparkles size={18} />}
            </span>
            <div>
              <p className="font-semibold leading-tight flex items-center gap-2">
                {premium ? "Premium plan" : "Free plan"}
                {atLimit && <span className="badge badge-warning badge-sm">Map limit reached</span>}
              </p>
              <p className="text-xs text-base-content/60">
                {atLimit
                  ? "Delete a map or upgrade to create more."
                  : `You can create ${limits.maps - used} more map${limits.maps - used === 1 ? "" : "s"}.`}
              </p>
            </div>
          </div>

          <div className="flex-1 grid sm:grid-cols-3 gap-3 md:gap-6 md:border-l md:border-base-300 md:pl-6">
            <div className="min-w-0">
              <div className="flex items-baseline justify-between text-xs mb-1.5">
                <span className="flex items-center gap-1.5 text-base-content/70">
                  <MapIcon size={13} /> Maps
                </span>
                <span className="font-semibold tabular-nums">
                  {used} / {limits.maps}
                </span>
              </div>
              <progress
                className={`progress h-1.5 w-full ${atLimit ? "progress-warning" : "progress-primary"}`}
                value={pct}
                max={100}
                aria-label={`${used} of ${limits.maps} maps used`}
              />
            </div>
            <div className="flex items-center gap-2 text-xs text-base-content/70">
              <MapPin size={13} className="shrink-0" />
              <span>
                Up to <b className="text-base-content">{limits.places}</b> places per map
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-base-content/70">
              <Images size={13} className="shrink-0" />
              <span>
                Up to <b className="text-base-content">{limits.photos}</b> photos per place
              </span>
            </div>
          </div>

          {!premium && (
            <Link
              href={dashboardHref("Settings")}
              onClick={() => track("upgrade_click", { source: atLimit ? "limit_banner_at_limit" : "limit_banner" })}
              className={`btn btn-sm shrink-0 self-start md:self-auto ${atLimit ? "btn-warning" : "btn-primary btn-soft"}`}
            >
              <Crown size={14} /> Upgrade
            </Link>
          )}
        </div>

        <button
          onClick={dismiss}
          className="absolute top-3 right-3 btn btn-ghost btn-xs btn-square text-base-content/50"
          aria-label="Hide plan details"
          title={nearLimit ? "Hide until tomorrow" : "Hide for two weeks"}
        >
          <X size={14} />
        </button>
      </section>
    </div>
  );
};

export default LimitAlert;
