"use client";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import Link from "next/link";
import {
  MapPin,
  Images,
  Eye,
  Map as MapIcon,
  Pencil,
  Trash2,
  Check,
  X,
  Share2,
  Plus,
  Bookmark,
  UserMinus,
  Users,
  Lock,
  Globe,
  Sparkles,
  ArrowRight,
  Heart,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuthStore } from "../../../store/useAuthStore";
import ProfilePictureUpload from "@/components/ProfilePictureUpload";
import TripMap from "@/components/maps/TripMap";
import ShareMapDialog from "@/components/ShareMapDialog";
import { legacyApi, mapApi, poiApi, socialApi, userApi } from "@/lib/api";
import { dashboardHref } from "@/lib/navigation";

const getBadge = (count) => {
  if (count <= 4) return "Novice Mapper";
  if (count <= 9) return "Trail Explorer";
  if (count <= 19) return "Route Sketcher";
  if (count <= 34) return "Path Pioneer";
  if (count <= 49) return "Terrain Tactician";
  if (count <= 74) return "Region Strategist";
  if (count <= 99) return "Cartography Artisan";
  if (count <= 149) return "Wilderness Visionary";
  if (count <= 199) return "Atlas Architect";
  return "Expert Mapper";
};

const photoOf = (poi) => {
  const ph = poi?.photos?.find((p) => p?.isPrimary) || poi?.photos?.[0];
  return ph?.thumbnailUrl || ph?.s3Url || null;
};

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="surface px-4 py-3 flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Icon size={18} />
      </div>
      <div>
        <p className="text-xl font-bold leading-none">{value}</p>
        <p className="text-xs text-base-content/60 mt-1">{label}</p>
      </div>
    </div>
  );
}

function OwnerMapCard({ map, pois, onRename, onTogglePrivacy, onShare, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(map.mapName || "");
  const [toggling, setToggling] = useState(false);
  const covers = pois.map(photoOf).filter(Boolean).slice(0, 3);
  const photoCount = pois.reduce((n, p) => n + (p.photos?.length || 0), 0);

  const save = async () => {
    if (!name.trim()) return toast.error("Map name can't be empty");
    await onRename(map._id, name.trim());
    setEditing(false);
  };

  return (
    <div className="group surface overflow-hidden flex flex-col hover:border-primary/40 transition-colors">
      <Link href={`/maps/${map._id}`} className="relative aspect-[16/9] bg-base-200 block overflow-hidden">
        {covers.length ? (
          <div className={`absolute inset-0 grid gap-0.5 ${covers.length >= 3 ? "grid-cols-3 grid-rows-2" : covers.length === 2 ? "grid-cols-2" : ""}`}>
            {covers.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={src}
                alt=""
                loading="lazy"
                className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                  covers.length >= 3 && i === 0 ? "col-span-2 row-span-2" : ""
                }`}
              />
            ))}
          </div>
        ) : (
          <div className="absolute inset-0 bg-topo flex items-center justify-center">
            <MapPin className="w-8 h-8 text-primary/40" />
          </div>
        )}
        <span
          className={`absolute top-2.5 left-2.5 badge badge-sm gap-1 border-0 backdrop-blur-sm ${
            map.isPrivate ? "bg-black/60 text-white" : "bg-base-100/90 text-base-content"
          }`}
        >
          {map.isPrivate ? <Lock size={11} /> : <Globe size={11} />}
          {map.isPrivate ? "Private" : "Public"}
        </span>
      </Link>

      <div className="p-4 flex flex-col gap-3 flex-1">
        {editing ? (
          <div className="flex items-center gap-1.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
                if (e.key === "Escape") setEditing(false);
              }}
              className="input input-sm flex-1"
              autoFocus
              aria-label="Map name"
            />
            <button onClick={save} className="btn btn-sm btn-square btn-primary" aria-label="Save name">
              <Check size={15} />
            </button>
            <button onClick={() => setEditing(false)} className="btn btn-sm btn-square btn-ghost" aria-label="Cancel">
              <X size={15} />
            </button>
          </div>
        ) : (
          <div className="flex items-start gap-1">
            <Link href={`/maps/${map._id}`} className="font-semibold leading-snug line-clamp-2 hover:text-primary flex-1">
              {map.mapName || "Untitled map"}
            </Link>
            <button
              onClick={() => setEditing(true)}
              className="btn btn-xs btn-ghost btn-square opacity-60 hover:opacity-100"
              aria-label="Rename map"
              title="Rename"
            >
              <Pencil size={13} />
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-base-content/60">
          <span className="flex items-center gap-1"><MapPin size={12} /> {pois.length} places</span>
          <span className="flex items-center gap-1"><Images size={12} /> {photoCount}</span>
          <span className="flex items-center gap-1"><Eye size={12} /> {map.views || 0}</span>
          <span className="flex items-center gap-1"><Heart size={12} /> {map.likes || 0}</span>
        </div>

        <div className="mt-auto pt-3 border-t border-base-300 flex items-center gap-1">
          <label className="flex items-center gap-2 text-xs text-base-content/70 cursor-pointer mr-auto" title="Toggle privacy">
            <input
              type="checkbox"
              className="toggle toggle-xs toggle-primary"
              checked={!map.isPrivate}
              disabled={toggling}
              onChange={async () => {
                setToggling(true);
                await onTogglePrivacy(map);
                setToggling(false);
              }}
            />
            Public
          </label>
          <button onClick={() => onShare(map)} className="btn btn-xs btn-ghost gap-1" title="Share or embed">
            <Share2 size={13} /> Share
          </button>
          <button
            onClick={() => onDelete(map)}
            className="btn btn-xs btn-ghost btn-square text-error"
            aria-label="Delete map"
            title="Delete"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Dashsection3() {
  const user = useAuthStore((state) => state.user);
  const userId = user?._id;
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [activePlace, setActivePlace] = useState(null);

  const { data: profileData } = useQuery({
    queryKey: ["userProfile", userId],
    queryFn: () => userApi.getProfile(userId),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData", userId],
    queryFn: () => legacyApi.getDashboard(userId),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });

  const { user: userInfo, maps = [], friends = [] } = data || {};
  const mapIds = (Array.isArray(maps) ? maps : []).map((m) => m._id).join(",");

  const { data: allPOIs = [], isLoading: poisLoading } = useQuery({
    queryKey: ["userAllPOIs", userId, mapIds],
    queryFn: async () => {
      const results = await Promise.all(
        maps.map(async (map) => {
          try {
            const res = await poiApi.getPOIsByMap(map._id);
            return res.success ? res.data || [] : [];
          } catch {
            return [];
          }
        })
      );
      return results.flat();
    },
    enabled: !!userId && maps.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const { data: bookmarkedMaps = [], isLoading: bookmarksLoading } = useQuery({
    queryKey: ["bookmarkedMaps", userId],
    queryFn: async () => {
      try {
        const res = await socialApi.getUserBookmarks(userId);
        return res.success ? res.data?.bookmarks || [] : [];
      } catch {
        return [];
      }
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  });

  const unfollowMutation = useMutation({
    mutationFn: (friendId) => socialApi.unfollowUser(friendId),
    onSuccess: () => {
      toast.success("Unfollowed");
      queryClient.invalidateQueries({ queryKey: ["dashboardData", userId] });
    },
    onError: (e) => toast.error(`Couldn't unfollow: ${e.message}`),
  });

  const poisByMap = useMemo(() => {
    const out = {};
    for (const p of allPOIs) {
      const id = p.map_id?._id || p.map_id;
      (out[id] ||= []).push(p);
    }
    return out;
  }, [allPOIs]);

  const totals = useMemo(
    () => ({
      places: allPOIs.length,
      photos: allPOIs.reduce((n, p) => n + (p.photos?.length || 0), 0),
      views: maps.reduce((n, m) => n + (m.views || 0), 0),
    }),
    [allPOIs, maps]
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["dashboardData", userId] });
    queryClient.invalidateQueries({ queryKey: ["userAllPOIs", userId] });
  };

  const renameMap = async (mapId, newName) => {
    try {
      await mapApi.updateMap(mapId, { mapName: newName });
      toast.success("Map renamed");
      refresh();
    } catch (e) {
      toast.error(e.message || "Couldn't rename map");
    }
  };

  const togglePrivacy = async (map) => {
    try {
      const res = await mapApi.togglePrivacy(map._id);
      if (res.success) {
        toast.success(map.isPrivate ? "Map is now public" : "Map is now private");
        refresh();
      } else toast.error(res.message || "Couldn't update privacy");
    } catch {
      toast.error("Couldn't update privacy");
    }
  };

  const deleteMap = async () => {
    if (!deleteTarget) return;
    try {
      await mapApi.deleteMap(deleteTarget._id);
      toast.success("Map deleted");
      refresh();
      setDeleteTarget(null);
    } catch (e) {
      toast.error(e.message || "Couldn't delete map");
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="skeleton h-24 w-full" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-16" />)}
        </div>
        <div className="skeleton h-72 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div role="alert" className="alert alert-error alert-soft">
          Couldn&apos;t load your dashboard: {error.message}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-8">
      {/* Profile strip */}
      <section className="flex flex-col sm:flex-row sm:items-center gap-4">
        <ProfilePictureUpload
          currentUser={profileData?.data?.user || user}
          onUpdate={() => {}}
          size="md"
          showUserInfo={false}
        />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold truncate">Hi, {user?.username}</h2>
            <span className="badge badge-sm badge-soft badge-accent">{getBadge(maps.length)}</span>
          </div>
          <p className="text-sm text-base-content/60 line-clamp-1">
            {userInfo?.bio || "Add a bio in Settings so other travelers know who you are."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/profile/${user?.username}`} className="btn btn-sm btn-ghost border border-base-300">
            Public profile
          </Link>
          <Link href={dashboardHref("Create Map")} className="btn btn-sm btn-primary">
            <Plus size={16} /> New map
          </Link>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={MapIcon} label="Maps" value={maps.length} />
        <Stat icon={MapPin} label="Places" value={poisLoading ? "…" : totals.places} />
        <Stat icon={Images} label="Photos" value={poisLoading ? "…" : totals.photos} />
        <Stat icon={Eye} label="Map views" value={totals.views} />
      </section>

      {/* Lifetime map */}
      <section>
        <div className="flex items-end justify-between mb-3">
          <div>
            <h3 className="font-semibold text-lg">Everywhere you&apos;ve been</h3>
            <p className="text-sm text-base-content/60">Every place from all your maps.</p>
          </div>
          <Link href={dashboardHref("Year in Review")} className="btn btn-sm btn-ghost text-primary gap-1">
            <Sparkles size={15} /> Year in review
          </Link>
        </div>
        <div className="rounded-2xl overflow-hidden border border-base-300">
          {poisLoading ? (
            <div className="skeleton h-80 rounded-none" />
          ) : allPOIs.length ? (
            <TripMap
              points={allPOIs}
              variant="photo"
              className="h-80 md:h-96"
              activeId={activePlace}
              onSelect={(p) => setActivePlace(p.id)}
            />
          ) : (
            <div className="h-64 bg-topo flex flex-col items-center justify-center text-center p-6">
              <MapPin className="w-10 h-10 text-primary/50 mb-2" />
              <p className="font-medium">Your places will appear here</p>
              <p className="text-sm text-base-content/60">Create your first map to start filling in the world.</p>
            </div>
          )}
        </div>
      </section>

      {/* Maps */}
      <section>
        <div className="flex items-end justify-between mb-3">
          <h3 className="font-semibold text-lg">Your maps</h3>
          <span className="text-sm text-base-content/60">{maps.length} total</span>
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {maps.map((map) => (
            <OwnerMapCard
              key={map._id}
              map={map}
              pois={poisByMap[map._id] || []}
              onRename={renameMap}
              onTogglePrivacy={togglePrivacy}
              onShare={setShareTarget}
              onDelete={setDeleteTarget}
            />
          ))}
          <Link
            href={dashboardHref("Create Map")}
            className="rounded-2xl border-2 border-dashed border-base-300 hover:border-primary hover:bg-primary/5 transition-colors min-h-56 flex flex-col items-center justify-center gap-2 text-base-content/60 hover:text-primary"
          >
            <span className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <Plus size={22} />
            </span>
            <span className="font-medium">Create a new map</span>
            <span className="text-xs">From your trip photos</span>
          </Link>
        </div>
      </section>

      {/* Saved + following */}
      <section className="grid lg:grid-cols-2 gap-4">
        <div className="surface p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold flex items-center gap-2">
              <Bookmark size={16} className="text-primary" /> Travel Journal
            </h3>
            <Link href={dashboardHref("Wishlist")} className="text-xs link link-primary link-hover">
              Wishlist <ArrowRight size={12} className="inline" />
            </Link>
          </div>
          {bookmarksLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-10" />)}</div>
          ) : bookmarkedMaps.length === 0 ? (
            <p className="text-sm text-base-content/60">
              Save maps you love with the bookmark button and they&apos;ll show up here.{" "}
              <Link href="/maps" className="link link-primary">Explore maps</Link>
            </p>
          ) : (
            <ul className="divide-y divide-base-300">
              {bookmarkedMaps.map((b) => (
                <li key={b._id}>
                  <Link
                    href={`/maps/${b.map_id?._id || b.map_id}`}
                    className="flex items-center gap-3 py-2.5 hover:text-primary transition-colors"
                  >
                    <MapIcon size={16} className="text-base-content/50 shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate">{b.map_id?.mapName || "Untitled map"}</span>
                      <span className="block text-xs text-base-content/60 truncate">
                        by {b.map_id?.user_id?.username || "unknown"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="surface p-5">
          <h3 className="font-semibold flex items-center gap-2 mb-3">
            <Users size={16} className="text-primary" /> Following
          </h3>
          {friends.length === 0 ? (
            <p className="text-sm text-base-content/60">
              Follow travelers from their profile to keep up with their trips.
            </p>
          ) : (
            <ul className="divide-y divide-base-300">
              {friends.map((f) => {
                const u = f.followed_user_id || {};
                const name = u.username || f.username;
                return (
                  <li key={f._id} className="flex items-center gap-3 py-2">
                    <div className="avatar avatar-placeholder">
                      <div className="w-8 rounded-full bg-base-200">
                        <span className="text-xs font-semibold">{(name || "?").charAt(0).toUpperCase()}</span>
                      </div>
                    </div>
                    <Link href={`/profile/${name}`} className="flex-1 text-sm font-medium truncate hover:text-primary">
                      {name}
                    </Link>
                    <button
                      onClick={() => unfollowMutation.mutate(u._id || f.followed_user_id)}
                      disabled={unfollowMutation.isPending}
                      className="btn btn-xs btn-ghost text-base-content/60 hover:text-error"
                      title="Unfollow"
                    >
                      <UserMinus size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <ShareMapDialog
        open={!!shareTarget}
        onClose={() => setShareTarget(null)}
        mapId={shareTarget?._id}
        mapName={shareTarget?.mapName}
        isPrivate={shareTarget?.isPrivate}
      />

      {deleteTarget && (
        <div className="modal modal-open" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="font-bold text-lg">Delete &ldquo;{deleteTarget.mapName || "Untitled map"}&rdquo;?</h3>
            <p className="py-3 text-sm text-base-content/70">
              This permanently deletes the map, all its places and photos, and its likes, comments and
              bookmarks. This can&apos;t be undone.
            </p>
            <div className="modal-action">
              <button onClick={() => setDeleteTarget(null)} className="btn btn-ghost">Cancel</button>
              <button onClick={deleteMap} className="btn btn-error">Delete map</button>
            </div>
          </div>
          <button className="modal-backdrop" onClick={() => setDeleteTarget(null)} aria-label="Close" />
        </div>
      )}
    </div>
  );
}
