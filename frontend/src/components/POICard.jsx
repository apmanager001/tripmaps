"use client";
import { photoSrc } from "@/lib/photos";
import { useState, useEffect } from "react";
import Image from "next/image";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { poiApi } from "@/lib/api";
import { toast } from "react-hot-toast";
import { useAuthStore } from "@/store/useAuthStore";
import { usePOIStore } from "@/store/usePOIStore";
import Link from "next/link";
import {
  MapPin,
  CalendarDays,
  Edit,
  Eye,
  Trash2,
  Heart,
  Flag,
  Navigation,
  Image as ImageIcon,
} from "lucide-react";
import FlagModal from "./FlagModal";
import WishlistButton from "./WishlistButton";
import { createPortal } from "react-dom";

const POICard = ({
  poi,
  onEdit,
  onDelete,
  onViewPhotos,
  showActions = true,
  showLikeButton = true,
  showFlagButton = true,
  className = "",
  compact = false,
  onClick,
  overlayButton = null,
  mapLocation = false,
  onNavigateToMap,
}) => {
  const { isAuthenticated, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [isClient, setIsClient] = useState(false);
  // POI delete mutation
  const deleteMutation = useMutation({
    mutationFn: (poiId) => poiApi.deletePOI(poiId),
    onSuccess: (data) => {
      if (data.success) {
        toast.success("POI deleted successfully");
        queryClient.invalidateQueries(["individualMap"]);
        queryClient.invalidateQueries(["userPOIs"]);
        queryClient.invalidateQueries(["popularPOIs"]);
      } else {
        toast.error(data.message || "Failed to delete POI");
      }
    },
    onError: (error) => {
      toast.error(`Failed to delete POI: ${error.message}`);
    },
  });

  // Local state for delete confirmation modal
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [pendingDeletePOI, setPendingDeletePOI] = useState(null);

  // Use POI store for modal management
  const {
    showPhotoGallery,
    selectedPOI,
    showFlagModal,
    flaggingPhoto,
    openPhotoGallery,
    openEditModal,
    openPOIDeleteConfirm,
    openFlagModal: openFlagModalStore,
  } = usePOIStore();

  // Check if current user is the creator of this POI
  const isCreator =
    (isAuthenticated && user?._id && poi?.user_id?._id === user._id) ||
    (user?._id && poi?.user_id === user._id);

  // Ensure we're on the client side for portal rendering
  useEffect(() => {
    setIsClient(true);
  }, []);

  // POI like mutation
  const likeMutation = useMutation({
    mutationFn: () => poiApi.likePOI(poi._id),
    onSuccess: (data) => {
      // Like success response
      if (data.success) {
        toast.success("POI like updated");
        // Invalidate relevant queries to refresh data
        queryClient.invalidateQueries(["individualMap"]);
        queryClient.invalidateQueries(["popularPOIs"]);
        queryClient.invalidateQueries(["search"]);
        queryClient.invalidateQueries(["userPOIs"]);
      } else {
        toast.error(data.message || "Failed to update POI like");
      }
    },
    onError: (error) => {
      console.error("Like error:", error);
      console.error("Error details:", {
        message: error.message,
        status: error.status,
        stack: error.stack,
      });
      toast.error(`Failed to update POI like: ${error.message}`);
    },
  });

  const handleLike = (e) => {
    e.stopPropagation();
    // Like button clicked

    if (!isAuthenticated) {
      toast.error("Please log in to like POIs");
      return;
    }

    // Attempting to like POI
    likeMutation.mutate();
  };

  const handleFlagPhoto = (e, photo, poiData) => {
    e.stopPropagation();
    openFlagModalStore(photo, poiData.locationName);
  };
  const handleDelete = (e) => {
    e.stopPropagation();
    if (onDelete) {
      // onDelete(poi._id, poi.locationName);
      deleteMutation.mutate(poi._id);
    } else {
      // Use store if no onDelete prop provided
      openPOIDeleteConfirm({ poiId: poi._id, poiName: poi.locationName });
    }
  };

  const handleEdit = (e) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit(poi);
    } else {
      // Use store if no onEdit prop provided
      openEditModal(poi);
    }
  };

  const handleViewPhotos = (e) => {
    e.stopPropagation();
    openPhotoGallery(poi, 0);
    return
  };

  const handleNavigateToMap = (e) => {
    e.stopPropagation();
    if (onNavigateToMap && poi.lat && poi.lng) {
      try {
        // Scroll to map element
        const mapElement = document.getElementById("map");
        if (mapElement) {
          mapElement.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        // Call the callback to zoom to this POI location
        const coordinates = { lat: poi.lat, lng: poi.lng };
        onNavigateToMap(coordinates);
      } catch (error) {
        console.error("Error navigating to map:", error);
        toast.error("Failed to navigate to map location");
      }
    }
  };

  const hasImage = poi.photos && poi.photos.length > 0;
  const primaryOrFirstPhoto = hasImage
    ? poi.photos.find((p) => p?.isPrimary) || poi.photos[0]
    : null;
  const imageUrl = primaryOrFirstPhoto
    ? photoSrc(primaryOrFirstPhoto, "card")
    : null;

  const overlayBtn =
    "btn btn-sm btn-circle border-0 bg-black/45 hover:bg-black/70 text-white backdrop-blur-sm";
  const actionBtn = "btn btn-sm btn-ghost gap-1.5 text-base-content/70 hover:text-base-content";
  const visitedDate = primaryOrFirstPhoto?.date_visited
    ? new Date(primaryOrFirstPhoto.date_visited).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <>
      <div
        id={`poi-${poi._id}`}
        className={`relative bg-base-100 rounded-2xl h-full flex flex-col group overflow-hidden poiContainer ${
          compact ? "max-w-sm w-full" : ""
        } ${className}`}
        onClick={onClick}
        style={{ cursor: onClick ? "pointer" : "default" }}
      >
        {/* Photo */}
        <div className="relative aspect-[4/3] overflow-hidden bg-base-200">
          {hasImage ? (
            <>
              <Image
                src={imageUrl}
                width="480"
                height="360"
                alt={poi.locationName}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
                // Photos are already resized/compressed on upload and served from R2 with
                // long-lived caching; re-optimizing them on our server only adds cost.
                unoptimized
              />
              <button
                type="button"
                onClick={handleViewPhotos}
                aria-label={`View photos of ${poi.locationName}`}
                className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/25 transition-colors cursor-pointer"
              >
                <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-base-100/90 text-base-content text-sm font-medium px-3 py-1.5 rounded-full shadow">
                  View photos
                </span>
              </button>
            </>
          ) : (
            <div className="absolute inset-0 bg-topo flex items-center justify-center">
              <MapPin className="w-12 h-12 text-primary/40" />
            </div>
          )}

          {/* Top overlay controls */}
          <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between pointer-events-none">
            <div className="pointer-events-auto">
              {hasImage && poi.photos.length > 1 && (
                <button
                  type="button"
                  onClick={handleViewPhotos}
                  className="badge gap-1 bg-black/55 text-white border-0 backdrop-blur-sm cursor-pointer"
                >
                  <ImageIcon size={12} /> {poi.photos.length}
                </button>
              )}
            </div>
            {(showActions || !isCreator) && (
              <div className="flex items-center gap-1.5 pointer-events-auto">
                {!isCreator && <WishlistButton poiId={poi._id} variant="icon" />}
                {showActions && showFlagButton && hasImage && (
                  <div className="tooltip tooltip-bottom" data-tip="Report photo">
                    <button
                      onClick={(e) => handleFlagPhoto(e, primaryOrFirstPhoto, poi)}
                      className={`${overlayBtn} hover:bg-error`}
                      aria-label="Report photo"
                    >
                      <Flag size={14} />
                    </button>
                  </div>
                )}
                {showActions && isCreator && (
                  <div className="tooltip tooltip-bottom" data-tip="Delete place">
                    <button
                      onClick={handleDelete}
                      className={`${overlayBtn} hover:bg-error`}
                      aria-label="Delete place"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {visitedDate && (
            <span className="absolute bottom-3 left-3 badge badge-sm gap-1 bg-black/55 text-white border-0 backdrop-blur-sm pointer-events-none">
              <CalendarDays size={12} />
              {visitedDate}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col gap-2 flex-1">
          <h3 className="font-semibold text-lg leading-snug">
            <Link
              href={`/point_of_interest/${poi._id}`}
              className="hover:text-primary transition-colors line-clamp-2"
              onClick={(e) => e.stopPropagation()}
            >
              {poi.locationName}
            </Link>
          </h3>

          {poi.description && (
            <p className="text-sm text-base-content/70 line-clamp-2">{poi.description}</p>
          )}

          {poi.tags && poi.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {poi.tags.slice(0, 3).map((tag, tagIndex) => (
                <span key={tagIndex} className="badge badge-sm badge-soft badge-primary">
                  {typeof tag === "object" ? tag.name : tag}
                </span>
              ))}
              {poi.tags.length > 3 && (
                <span className="badge badge-sm badge-ghost">+{poi.tags.length - 3}</span>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-auto pt-2 -mx-2 flex items-center gap-1 border-t border-base-300/70">
            {showLikeButton && (
              <div className="tooltip tooltip-top" data-tip={!isAuthenticated ? "Log in to like" : poi.isLiked ? "Unlike" : "Like"}>
                <button
                  onClick={handleLike}
                  disabled={likeMutation.isPending || !isAuthenticated}
                  aria-pressed={!!poi.isLiked}
                  className={`${actionBtn} ${poi.isLiked ? "!text-accent" : ""}`}
                >
                  <Heart size={16} className={poi.isLiked ? "fill-current" : ""} />
                  <span className="text-sm">{poi.likesCount || 0}</span>
                </button>
              </div>
            )}

            {mapLocation && poi.lat && poi.lng && (
              <div className="tooltip tooltip-top" data-tip="Show on map">
                <button onClick={handleNavigateToMap} className={actionBtn} aria-label="Show on map">
                  <Navigation size={16} />
                </button>
              </div>
            )}

            {hasImage && (
              <div className="tooltip tooltip-top" data-tip="View photos">
                <button onClick={handleViewPhotos} className={actionBtn} aria-label="View photos">
                  <Eye size={16} />
                </button>
              </div>
            )}

            {showActions && isCreator && (
              <button onClick={handleEdit} className={`${actionBtn} ml-auto`}>
                <Edit size={15} />
                <span className="text-sm">Edit</span>
              </button>
            )}

            {overlayButton && <div className="ml-auto">{overlayButton}</div>}
          </div>
        </div>
      </div>

      {/* Gallery is rendered once at app root via POIGalleryProvider */}
      {/* Flag Modal - Rendered via Portal */}
      {showFlagModal &&
        flaggingPhoto &&
        isClient &&
        createPortal(
          <FlagModal
            isOpen={showFlagModal}
            onClose={() => {
              // Close the flag modal using the store
              const { closeFlagModal } = usePOIStore.getState();
              closeFlagModal();
            }}
            photoId={flaggingPhoto.id}
            photoUrl={flaggingPhoto.url}
            locationName={flaggingPhoto.locationName}
          />,
          document.body
        )}
    </>
  );
};

export default POICard;
