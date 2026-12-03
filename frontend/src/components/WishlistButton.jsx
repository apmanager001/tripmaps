"use client";
import { track } from "@/lib/analytics";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookmarkPlus, BookmarkCheck } from "lucide-react";
import toast from "react-hot-toast";
import { wishlistApi } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

/** Set of wishlisted POI ids for the logged-in user (shared cache). */
export function useWishlistIds() {
  const { user } = useAuthStore();
  const { data } = useQuery({
    queryKey: ["wishlistIds", user?._id],
    queryFn: async () => (await wishlistApi.ids()).data || [],
    enabled: !!user?._id,
    staleTime: 60 * 1000,
  });
  return new Set((data || []).map(String));
}

export function useToggleWishlist() {
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const key = ["wishlistIds", user?._id];
  return useMutation({
    mutationFn: ({ poiId, saved }) => (saved ? wishlistApi.remove(poiId) : wishlistApi.add(poiId)),
    onMutate: async ({ poiId, saved }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData(key);
      qc.setQueryData(key, (old = []) =>
        saved ? old.filter((id) => String(id) !== String(poiId)) : [...old, poiId]
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(key, ctx?.prev);
      toast.error(e?.message || "Couldn't update your wishlist");
    },
    onSuccess: (_d, { saved }) => {
      if (!saved) track("wishlist_add");
      toast.success(saved ? "Removed from wishlist" : "Saved to your wishlist");
      qc.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });
}

/**
 * "Want to go" button for a place.
 * variant: "button" (labelled) | "icon" (round, for photo overlays) | "ghost" (small labelled)
 */
export default function WishlistButton({ poiId, variant = "button", className = "" }) {
  const { isAuthenticated, user } = useAuthStore();
  const ids = useWishlistIds();
  const toggle = useToggleWishlist();
  const saved = ids.has(String(poiId));

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated || !user) {
      toast.error("Log in to save places to your wishlist");
      return;
    }
    toggle.mutate({ poiId, saved });
  };

  const Icon = saved ? BookmarkCheck : BookmarkPlus;
  const label = saved ? "On your wishlist" : "Want to go";

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={label}
        title={label}
        className={`btn btn-sm btn-circle border-0 backdrop-blur-sm ${
          saved ? "bg-accent text-accent-content" : "bg-black/45 hover:bg-black/70 text-white"
        } ${className}`}
      >
        <Icon size={14} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      disabled={toggle.isPending}
      className={`btn gap-1.5 ${variant === "ghost" ? "btn-sm btn-ghost" : "btn-sm"} ${
        saved ? "btn-accent" : variant === "ghost" ? "" : "btn-ghost border border-base-300"
      } ${className}`}
    >
      <Icon size={15} />
      {label}
    </button>
  );
}
