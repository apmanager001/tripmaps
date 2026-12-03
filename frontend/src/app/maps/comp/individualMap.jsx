"use client";
import { track } from "@/lib/analytics";
import { useState, useEffect, useRef } from "react";
import MapExplorer from "@/components/maps/MapExplorer";
import ShareMapDialog from "@/components/ShareMapDialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import SharedButtons from "../../dashboard/comp/maps/shareButtons";
import InstagramShare from "@/components/utility/InstagramShare";
import POICard from "@/components/POICard";
import AddPOIToMapModal from "@/components/AddPOIToMapModal";
import CreatePOIAddToMap from "./createPOIAddToMap";
import ProfilePictureUpload from "@/components/ProfilePictureUpload";
import PhotoGalleryButton from "./photogalleryButton";
import Link from "next/link";
import {
  Heart,
  Calendar,
  MessageCircle,
  Eye,
  Send,
  MapPin,
  Share2,
  Pin,
  Bookmark,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from "lucide-react";
import { mapApi, socialApi } from "@/lib/api";
import { toast } from "react-hot-toast";
import { useAuthStore } from "@/store/useAuthStore";
import { usePOIStore } from "@/store/usePOIStore";
import PoiModalButtons from "../../dashboard/comp/comps/poiModalButtons";

export default function IndividualMaps({ id, initialData = null }) {
  // Server-provided data (public maps) so the first render already has content
  const init = initialData?.success ? initialData.data : null;
  const queryClient = useQueryClient();
  const { user: currentUser, isAuthenticated } = useAuthStore();

  // Use POI store for modal management
  const { openPhotoGallery, openFlagModal } = usePOIStore();

  const [mapName, setMapName] = useState(init?.map?.mapName || "");
  const [coordArray, setCoordArray] = useState([]);
  const [mapData, setMapData] = useState(init?.map || null);
  const [pois, setPois] = useState(init?.pois || []);
  const [mapUser, setMapUser] = useState(init?.map?.user_id || null);
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(init?.map?.likes || 0);

  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [isBookmarked, setIsBookmarked] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  // Removed photo gallery modal states - now managed by the store

  // Add POI modal state
  const [showAddPOIModal, setShowAddPOIModal] = useState(false);

  // Navigation state
  const [focusPoiId, setFocusPoiId] = useState(null);
  const skipScrollRef = useRef(true); // don't jump to the list on first render

  // Sort state
  const [sortBy, setSortBy] = useState("date_visited"); // 'date_visited' or 'locationName'
  const [sortOrder, setSortOrder] = useState("desc"); // 'asc' or 'desc'

  // Share dropdown state
  const [isShareDropdownOpen, setIsShareDropdownOpen] = useState(false);
  const shareDropdownRef = useRef(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["individualMap", id],
    queryFn: async () => {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}/map/${id}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error("Failed to fetch map data");
      }
      return await res.json();
    },
    enabled: !!id,
    // Seeded from the server; still refetched on mount for this visitor's like/bookmark state
    initialData: initialData || undefined,
    initialDataUpdatedAt: 0,
  });
  // Map like mutation
  const likeMutation = useMutation({
    mutationFn: () => mapApi.likeMap(id),
    onSuccess: (data) => {
      if (data.success) {
        if (data.data.liked) track("map_liked");
        setIsLiked(data.data.liked);
        setLikeCount((prev) => (data.data.liked ? prev + 1 : prev - 1));
        toast.success(
          data.data.liked ? "Added to likes" : "Removed from likes"
        );
        queryClient.invalidateQueries(["individualMap", id]);
      }
    },
    onError: (error) => {
      toast.error("Failed to update like");
    },
  });

  // Comments query
  const { data: commentsData, refetch: refetchComments } = useQuery({
    queryKey: ["mapComments", id],
    queryFn: () => socialApi.getMapComments(id),
    enabled: !!id && isCommentsOpen,
  });

  // Add comment mutation
  const addCommentMutation = useMutation({
    mutationFn: (commentText) => socialApi.addComment(id, commentText),
    onSuccess: (data) => {
      if (data.success) {
        setNewComment("");
        track("comment_added");
        toast.success("Comment added successfully!");
        refetchComments();
      }
    },
    onError: (error) => {
      toast.error("Failed to add comment");
    },
  });

  // Bookmark mutation
  const bookmarkMutation = useMutation({
    mutationFn: () =>
      isBookmarked ? socialApi.removeBookmark(id) : socialApi.bookmarkMap(id),
    onSuccess: (data) => {
      if (data.success) {
        if (!isBookmarked) track("map_saved", { source: "map_page" });
        setIsBookmarked(!isBookmarked);
        toast.success(
          isBookmarked ? "Removed from bookmarks" : "Added to bookmarks"
        );
        queryClient.invalidateQueries(["individualMap", id]);
      }
    },
    onError: (error) => {
      toast.error("Failed to update bookmark");
    },
  });

  useEffect(() => {
    if (data && data.success && data.data) {
      const { map, pois: mapPois } = data.data;
      setMapData(map);
      setPois(mapPois);
      setMapName(map.mapName);
      setMapUser(map.user_id);
      setLikeCount(map.likes || 0);
      setIsLiked(map.isLiked || false);
      // isBookmarked is returned next to the map, not inside it
      setIsBookmarked(data.data.isBookmarked ?? map.isBookmarked ?? false);

      // Reset pagination to first page when POIs change
      setCurrentPage(1);

      // Transform POIs to coordinate array for the map
      const transformed = mapPois.map((poi) => ({
        lat: poi.lat,
        lng: poi.lng,
        name: poi.locationName,
        locationName: poi.locationName,
        description: poi.description,
        date_visited: poi.date_visited,
        photos: poi.photos || [],
        _id: poi._id,
      }));
      setCoordArray(transformed);
    }
  }, [data]);

  // Handle comments data
  useEffect(() => {
    if (commentsData?.data?.comments) {
      setComments(commentsData.data.comments);
    }
  }, [commentsData]);

  useEffect(() => {
    if (mapName) {
      document.title = `${mapName} | My Trip Maps`;
    }
  }, [mapName]);

  // Handle click outside share dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        shareDropdownRef.current &&
        !shareDropdownRef.current.contains(event.target)
      ) {
        setIsShareDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLike = () => {
    if (!isAuthenticated) {
      toast.error("Please log in to like maps");
      return;
    }
    likeMutation.mutate();
  };

  const handleBookmark = () => {
    if (!isAuthenticated) {
      toast.error("Please log in to bookmark maps");
      return;
    }

    // Check if user is trying to bookmark their own map
    if (mapUser && currentUser && mapUser._id === currentUser._id) {
      toast.error("You cannot bookmark your own map");
      return;
    }

    bookmarkMutation.mutate();
  };

  const handleAddComment = () => {
    if (!isAuthenticated) {
      toast.error("Please log in to add comments");
      return;
    }

    if (!newComment.trim()) {
      toast.error("Comment cannot be empty");
      return;
    }

    addCommentMutation.mutate(newComment.trim());
  };

  const handleCommentKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleAddComment();
    }
  };

  // Photo gallery functions - now handled by the store
  const handleOpenPhotoGallery = (poi, photoIndex = 0) => {
    openPhotoGallery(poi, photoIndex);
  };

  const handleFlagPhoto = (photo, poiData) => {
    openFlagModal(photo, poiData);
  };

  const handleNavigateToMap = (coordinates) => {
    const poi = pois.find(
      (p) => Math.abs(p.lat - coordinates.lat) < 1e-9 && Math.abs(p.lng - coordinates.lng) < 1e-9
    );
    if (!poi) return;
    // Change the value even when re-focusing the same place
    setFocusPoiId(null);
    setTimeout(() => setFocusPoiId(poi._id), 0);
    document.querySelector("[data-map-top]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  };

  const getWeatherInfo = (lat, lng) => {
    return `https://www.google.com/search?q=weather+${lat},${lng}`;
  };

  const getDirections = (lat, lng, locationName) => {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
  };

  const getStreetView = (lat, lng) => {
    return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
  };

  const getWikipediaInfo = (locationName) => {
    return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(
      locationName
    )}`;
  };

  const getLocalTime = (lat, lng) => {
    // This would ideally use a timezone API, but for now we'll use a simple approach
    return `https://www.timeanddate.com/worldclock/@${lat},${lng}`;
  };

  // Sort POIs
  const sortedPois = [...pois].sort((a, b) => {
    if (sortBy === "date_visited") {
      const aDate =
        a.photos && a.photos.length > 0
          ? new Date(a.photos[0].date_visited)
          : null;
      const bDate =
        b.photos && b.photos.length > 0
          ? new Date(b.photos[0].date_visited)
          : null;

      // If both have dates, compare them
      if (aDate && bDate) {
        return sortOrder === "desc" ? aDate - bDate : bDate - aDate;
      }

      // If only one has a date, the one with date comes first (or last depending on order)
      if (aDate && !bDate) {
        return sortOrder === "desc" ? -1 : 1;
      }
      if (!aDate && bDate) {
        return sortOrder === "desc" ? 1 : -1;
      }

      // If neither has a date, sort by location name
      return a.locationName.localeCompare(b.locationName);
    } else {
      // Sort by location name
      return sortOrder === "desc"
        ? b.locationName.localeCompare(a.locationName)
        : a.locationName.localeCompare(b.locationName);
    }
  });

  // Pagination functions
  const totalPages = Math.ceil(sortedPois.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentPois = sortedPois.slice(startIndex, endIndex);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    // Scroll to the top of the POI section
    const poiSection = document.getElementById("poi-section");
    if (poiSection) {
      poiSection.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
      // Scroll to the top of the POI section
      const poiSection = document.getElementById("poi-section");
      if (poiSection) {
        poiSection.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
      // Scroll to the top of the POI section
      const poiSection = document.getElementById("poi-section");
      if (poiSection) {
        poiSection.scrollIntoView({ behavior: "smooth" });
      }
    }
  };
  const handleSortChange = (newSortBy, newSortOrder) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
    // Reset to first page when sorting changes
    setCurrentPage(1);
  };

  const getSortButtonText = () => {
    if (sortBy === "date_visited") {
      return sortOrder === "desc" ? "Date Visited ↓" : "Date Visited ↑";
    } else {
      return sortOrder === "desc" ? "Location Name ↓" : "Location Name ↑";
    }
  };

  // Scroll to POI section when page changes
  useEffect(() => {
    if (skipScrollRef.current) {
      skipScrollRef.current = false;
      return;
    }
    document.getElementById("poi-section")?.scrollIntoView({ behavior: "smooth" });
  }, [currentPage]);

  const formatDate = (dateString) => {
    if (!dateString) return "No date";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <span className="loading loading-spinner text-primary"></span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto my-16 px-4">
        <div role="alert" className="alert alert-error alert-soft">
          <span>Couldn&apos;t load this map: {error.message}</span>
        </div>
      </div>
    );
  }

  if (!mapData || !pois) {
    return (
      <div className="max-w-xl mx-auto my-16 px-4 text-center">
        <h1 className="text-2xl font-bold mb-2">Map not found</h1>
        <p className="text-base-content/70 mb-6">It may be private or have been removed.</p>
        <Link href="/maps" className="btn btn-primary">Explore other maps</Link>
      </div>
    );
  }
  return (
    <div className="min-h-screen">

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-10 space-y-6">
        {/* Title block */}
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-5">
          <div className="min-w-0">
            <Link href="/maps" className="eyebrow mb-3 hover:underline">
              <MapPin size={14} /> Travel map
            </Link>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight break-words">
              {mapName || "Untitled map"}
            </h1>
            {mapData?.description && (
              <p className="mt-2 text-base-content/70 max-w-2xl">{mapData.description}</p>
            )}
            {mapUser && (
              <div className="mt-4 flex items-center gap-3">
                <ProfilePictureUpload
                  userId={mapUser?._id}
                  size="sm"
                  showUserInfo={false}
                  compact={true}
                  className="flex-shrink-0"
                />
                <div className="text-sm leading-tight">
                  <Link
                    href={`/profile/${mapUser.username}`}
                    className="font-semibold hover:text-primary transition-colors"
                  >
                    {mapUser.username}
                  </Link>
                  {mapData?.createdAt && (
                    <p className="text-base-content/60 flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(mapData.createdAt)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleLike}
              disabled={likeMutation.isPending || !isAuthenticated}
              aria-pressed={!!isLiked}
              title={!isAuthenticated ? "Log in to like maps" : isLiked ? "Unlike" : "Like this map"}
              className={`btn btn-sm rounded-full gap-1.5 ${isLiked ? "btn-accent" : "btn-ghost border border-base-300"}`}
            >
              {likeMutation.isPending ? (
                <span className="loading loading-spinner loading-xs" />
              ) : (
                <Heart className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
              )}
              {likeCount}
            </button>

            {isAuthenticated && currentUser && mapUser?._id !== currentUser?._id && (
              <button
                onClick={handleBookmark}
                disabled={bookmarkMutation.isPending}
                aria-pressed={!!isBookmarked}
                title={isBookmarked ? "Remove from Travel Journal" : "Save to Travel Journal"}
                className={`btn btn-sm rounded-full gap-1.5 ${isBookmarked ? "btn-primary" : "btn-ghost border border-base-300"}`}
              >
                {bookmarkMutation.isPending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? "fill-current" : ""}`} />
                )}
                {isBookmarked ? "Saved" : "Save"}
              </button>
            )}

            <button
              onClick={() => setIsCommentsOpen(true)}
              className="btn btn-sm rounded-full gap-1.5 btn-ghost border border-base-300"
              type="button"
            >
              <MessageCircle className="w-4 h-4" />
              {comments.length}
            </button>

            <PhotoGalleryButton
              id={id}
              photos={pois.flatMap((p) =>
                (p.photos || []).map((ph) => ({ ...ph, poiId: p._id }))
              )}
              mapName={mapName}
            />

            <button
              onClick={() => setIsShareDropdownOpen(true)}
              className="btn btn-sm rounded-full gap-1.5 btn-primary"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </header>

        {/* Quick stats */}
        <div data-map-top className="scroll-mt-20 flex flex-wrap gap-x-6 gap-y-2 text-sm text-base-content/70">
          <span className="flex items-center gap-1.5">
            <Pin className="w-4 h-4 text-primary" />
            <strong className="text-base-content">{pois.length}</strong> places
          </span>
          <span className="flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-primary" />
            <strong className="text-base-content">{mapData?.views || 0}</strong> views
          </span>
        </div>

        {/* Map */}
        <div className="rounded-2xl overflow-hidden border border-base-300 shadow-sm">
          <MapExplorer
            pois={pois}
            focusId={focusPoiId}
            className="h-[60vh] min-h-80"
            onSelect={(poi) => {
              if (!poi?._id) return;
              const indexInSorted = sortedPois.findIndex((p) => p._id === poi._id);
              const targetPage = indexInSorted >= 0 ? Math.floor(indexInSorted / itemsPerPage) + 1 : currentPage;
              if (targetPage !== currentPage) {
                skipScrollRef.current = true;
                setCurrentPage(targetPage);
              }
            }}
          />
        </div>

        {/* Enhanced POI Section */}
        <div
          id="poi-section"
          className="pt-4 scroll-mt-20"
        >
          <div className="pb-5 mb-6 border-b border-base-300">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex-1">
                <h2 className="text-2xl font-bold tracking-tight mb-1">
                  Places on this map
                </h2>
                <div className="flex items-center gap-4 text-sm text-base-content/70">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-primary rounded-full"></span>
                    {pois.length} locations total
                  </span>
                  {totalPages > 1 && (
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-accent rounded-full"></span>
                      Page {currentPage} of {totalPages}
                    </span>
                  )}
                </div>
              </div>
              {isAuthenticated &&
                currentUser &&
                mapUser &&
                currentUser._id === mapUser._id && (
                  <button
                    onClick={() => setShowAddPOIModal(true)}
                    className="btn btn-primary btn-sm gap-2"
                  >
                    <Plus size={20} />
                    Add Location
                  </button>
                )}
              <div className="flex items-center gap-2">
                <div className="dropdown dropdown-end">
                  <button
                    className="btn btn-sm btn-ghost border border-base-300 gap-2"
                    tabIndex={0}
                  >
                    <ArrowUpDown size={16} />
                    {getSortButtonText()}
                  </button>
                  <ul className="dropdown-content menu p-2 mt-2 shadow-xl bg-base-100 border border-base-300 rounded-box w-52 z-50">
                    <li>
                      <button
                        onClick={() => handleSortChange("date_visited", "desc")}
                        className={`flex items-center justify-between  ${
                          sortBy === "date_visited" && sortOrder === "desc"
                            ? "bg-primary text-primary-content"
                            : ""
                        }`}
                      >
                        <span>Date Visited ↓</span>
                        {sortBy === "date_visited" && sortOrder === "desc" && (
                          <span className="text-xs">✓</span>
                        )}
                      </button>
                    </li>
                    <li>
                      <button
                        onClick={() => handleSortChange("date_visited", "asc")}
                        className={`flex items-center justify-between ${
                          sortBy === "date_visited" && sortOrder === "asc"
                            ? "bg-primary text-primary-content"
                            : ""
                        }`}
                      >
                        <span>Date Visited ↑</span>
                        {sortBy === "date_visited" && sortOrder === "asc" && (
                          <span className="text-xs">✓</span>
                        )}
                      </button>
                    </li>
                    <li>
                      <button
                        onClick={() => handleSortChange("locationName", "asc")}
                        className={`flex items-center justify-between ${
                          sortBy === "locationName" && sortOrder === "asc"
                            ? "bg-primary text-primary-content"
                            : ""
                        }`}
                      >
                        <span>Location Name ↑</span>
                        {sortBy === "locationName" && sortOrder === "asc" && (
                          <span className="text-xs">✓</span>
                        )}
                      </button>
                    </li>
                    <li>
                      <button
                        onClick={() => handleSortChange("locationName", "desc")}
                        className={`flex items-center justify-between ${
                          sortBy === "locationName" && sortOrder === "desc"
                            ? "bg-primary text-primary-content"
                            : ""
                        }`}
                      >
                        <span>Location Name ↓</span>
                        {sortBy === "locationName" && sortOrder === "desc" && (
                          <span className="text-xs">✓</span>
                        )}
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div>
            {pois.length === 0 ? (
              <div className="text-center py-8 text-base-content/60">
                <p>No locations added to this map yet.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {currentPois.map((poi) => (
                    <POICard
                      key={poi._id}
                      poi={poi}
                      onDelete={true}
                      showActions={true}
                      showLikeButton={true}
                      showFlagButton={true}
                      onViewPhotos={handleOpenPhotoGallery}
                      mapLocation={true}
                      onNavigateToMap={handleNavigateToMap}
                    />
                  ))}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="mt-8">
                    <div className="flex items-center justify-center gap-3 mb-4">
                      <button
                        onClick={() => {
                          if (currentPage > 1) {
                            setCurrentPage(currentPage - 1);
                          }
                        }}
                        disabled={currentPage === 1}
                        className="btn btn-outline btn-sm gap-2 hover:btn-primary transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft size={16} />
                        Previous
                      </button>

                      <div className="flex items-center gap-1 bg-base-200 rounded-lg p-1">
                        {Array.from(
                          { length: totalPages },
                          (_, i) => i + 1
                        ).map((page) => (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`btn btn-sm min-w-[40px] h-8 ${
                              currentPage === page
                                ? "btn-primary shadow-md"
                                : "btn-ghost hover:bg-base-300"
                            } transition-all duration-200`}
                          >
                            {page}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => {
                          if (currentPage < totalPages) {
                            setCurrentPage(currentPage + 1);
                          }
                        }}
                        disabled={currentPage === totalPages}
                        className="btn btn-outline btn-sm gap-2 hover:btn-primary transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Next
                        <ChevronRight size={16} />
                      </button>
                    </div>

                    {/* Page Info */}
                    <div className="text-center">
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-base-200 rounded-full text-sm text-base-content/70">
                        <span className="font-medium">
                          Showing {startIndex + 1}-
                          {Math.min(endIndex, pois.length)}
                        </span>
                        <span className="text-base-content/70">of</span>
                        <span className="font-medium">{pois.length}</span>
                        <span className="text-base-content/70">locations</span>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Comments Drawer */}
        <div className="drawer drawer-end">
          <input
            id="comments-drawer"
            type="checkbox"
            className="drawer-toggle"
            checked={isCommentsOpen}
            onChange={(e) => setIsCommentsOpen(e.target.checked)}
          />

          <div className="drawer-content">{/* This is the main content */}</div>

          <div className="drawer-side z-50">
            <label
              htmlFor="comments-drawer"
              aria-label="close sidebar"
              className="drawer-overlay"
            ></label>

            <div className="min-h-full w-full max-w-sm bg-base-100 text-base-content p-4 overflow-y-auto border-l border-base-300">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Comments</h3>
                <button
                  onClick={() => setIsCommentsOpen(false)}
                  className="btn btn-sm btn-ghost"
                >
                  ✕
                </button>
              </div>

              {/* Add Comment Section */}
              {isAuthenticated && (
                <div className="mb-6 p-3 bg-base-200 rounded-xl">
                  <div className="flex gap-2">
                    <textarea
                      id="comment-input"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      onKeyDown={handleCommentKeyDown}
                      placeholder="Add a comment..."
                      className="textarea textarea-bordered flex-1"
                      rows={3}
                      disabled={addCommentMutation.isPending}
                    />
                  </div>
                  <div className="flex justify-end mt-2">
                    <button
                      onClick={handleAddComment}
                      disabled={
                        addCommentMutation.isPending || !newComment.trim()
                      }
                      className="btn btn-sm btn-primary gap-2"
                    >
                      {addCommentMutation.isPending ? (
                        <div className="loading loading-spinner loading-xs"></div>
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      Comment
                    </button>
                  </div>
                </div>
              )}

              {/* Comments List */}
              <div className="space-y-4">
                {comments.length === 0 ? (
                  <div className="text-center py-8 text-base-content/60">
                    <MessageCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No comments yet</p>
                    {!isAuthenticated && (
                      <p className="text-sm mt-2">
                        Log in to add the first comment!
                      </p>
                    )}
                  </div>
                ) : (
                  comments.map((comment) => (
                    <div
                      key={comment._id}
                      className="p-3 rounded-xl border border-base-300"
                    >
                      <div className="flex items-start gap-3">
                        <ProfilePictureUpload
                          userId={comment.user_id?._id}
                          size="sm"
                          showUserInfo={false}
                          compact={true}
                          className="flex-shrink-0"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Link
                              href={`/profile/${comment.user_id.username}`}
                              className="font-semibold text-sm"
                            >
                              {comment.user_id?.username || "Unknown User"}
                            </Link>
                            <span className="text-xs text-base-content/60">
                              {formatDate(comment.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm">{comment.comment}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ShareMapDialog
        open={isShareDropdownOpen}
        onClose={() => setIsShareDropdownOpen(false)}
        mapId={id}
        mapName={mapName}
        pois={pois}
        isPrivate={mapData?.isPrivate}
      />

      {/* POI Photo Gallery */}
      <PoiModalButtons />

      <CreatePOIAddToMap
        isOpen={showAddPOIModal}
        onClose={() => setShowAddPOIModal(false)}
        mapId={id}
        mapName={mapName}
      />
    </div>
  );
}
