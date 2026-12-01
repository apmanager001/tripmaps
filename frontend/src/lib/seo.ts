import type { Metadata } from "next";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://mytripmaps.com").replace(/\/$/, "");
export const SITE_NAME = "My Trip Maps";
/** Generic 1200×630 social card (PNG). Per-page cards live under /og/... */
export const DEFAULT_OG_IMAGE = "/og/site";

export interface SEOConfig {
  title: string;
  description: string;
  keywords?: string[];
  image?: string;
  url?: string;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  section?: string;
  tags?: string[];
  /** Keep the page out of search results (still followable). */
  noIndex?: boolean;
}

const abs = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`);

/** Remove a trailing/leading brand so we never render "X - My Trip Maps | My Trip Maps". */
export function cleanTitle(title: string) {
  return title
    .replace(/\s*[-|–—]\s*My Trip Maps\s*$/i, "")
    .replace(/^My Trip Maps\s*[-|–—]\s*/i, "")
    .trim();
}

/** Trim to ~max chars on a word boundary. */
export function clip(text: string, max = 158) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > 80 ? at : cut.length).replace(/[,.;:\s]+$/, "")}…`;
}

export function generateMetadata(config: SEOConfig): Metadata {
  const {
    title,
    description,
    keywords = [],
    image = DEFAULT_OG_IMAGE,
    url,
    type = "website",
    publishedTime,
    modifiedTime,
    author,
    section,
    tags = [],
    noIndex = false,
  } = config;

  const base = cleanTitle(title);
  const fullTitle = url === "/" ? `${SITE_NAME} – ${base}` : `${base} | ${SITE_NAME}`;
  const desc = clip(description);
  const imageUrl = abs(image);
  const pageUrl = url ? abs(url) : SITE_URL;

  return {
    // absolute: the root layout's "%s | My Trip Maps" template must not be applied twice
    title: { absolute: fullTitle },
    description: desc,
    keywords: keywords.length ? keywords.slice(0, 10) : undefined,
    authors: author ? [{ name: author, url: abs(`/profile/${encodeURIComponent(author)}`) }] : undefined,
    alternates: url ? { canonical: pageUrl } : undefined,
    openGraph: {
      title: fullTitle,
      description: desc,
      url: pageUrl,
      siteName: SITE_NAME,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: base }],
      locale: "en_US",
      type,
      ...(type === "article"
        ? { publishedTime, modifiedTime, authors: author ? [author] : undefined, section, tags }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: desc,
      images: [imageUrl],
    },
    robots: noIndex
      ? { index: false, follow: true, googleBot: { index: false, follow: true } }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

// ---------------------------------------------------------------------------
// Per-page configurations (used by server pages, and by layout.tsx files next to
// client-only pages, which can't export metadata themselves).
// ---------------------------------------------------------------------------
export const seoConfigs = {
  home: {
    title: "Turn your trip photos into interactive travel maps",
    description:
      "Upload your travel photos and My Trip Maps reads their GPS location and date to pin every moment on a map. Relive your trips, share them with one link, and discover places from other travelers.",
    keywords: ["travel map from photos", "photo map", "trip map", "travel journal", "GPS photo map"],
    url: "/",
  },
  maps: {
    title: "Explore travel maps from real trips",
    description:
      "Browse travel maps made from real trip photos. Search by destination or explore the map to find itineraries, hidden gems and inspiration for your next adventure.",
    keywords: ["travel itineraries", "trip ideas", "travel inspiration", "explore destinations"],
    url: "/maps",
  },
  about: {
    title: "About My Trip Maps",
    description:
      "My Trip Maps turns travel photos into interactive maps. Learn why we built it, how it works, and how travelers use it to document and share their journeys.",
    url: "/about",
  },
  contact: {
    title: "Contact us",
    description: "Questions, feedback or partnership ideas? Get in touch with the My Trip Maps team.",
    url: "/contact",
  },
  privacy: {
    title: "Privacy policy",
    description: "How My Trip Maps collects, uses and protects your personal data and photo location information.",
    url: "/privacy",
  },
  terms: {
    title: "Terms of service",
    description: "The terms and conditions for using My Trip Maps, including your rights and responsibilities.",
    url: "/terms",
  },
  guide: {
    title: "User guide: how to make a travel map from photos",
    description:
      "Step-by-step guides for My Trip Maps: create maps from photos, add and edit places, use GPS data, and share or embed your maps.",
    url: "/guide",
  },
  guideGettingStarted: {
    title: "Getting started with My Trip Maps",
    description: "Create your account and turn your first set of trip photos into an interactive travel map in a few minutes.",
    url: "/guide/gettingStarted",
  },
  guideCreatingMaps: {
    title: "How to create a travel map",
    description: "Learn how to create, organize and publish a travel map from your photos, including privacy options and tips.",
    url: "/guide/creatingMaps",
  },
  guideAddingPois: {
    title: "Adding places to your map",
    description: "How to add places to a travel map, group photos into places, and set locations by hand when photos lack GPS.",
    url: "/guide/addingPois",
  },
  guideEditingPois: {
    title: "Editing places and photos",
    description: "Edit place names, notes, dates, tags and photos on your My Trip Maps travel maps.",
    url: "/guide/editingPois",
  },
  guidePhotoUpload: {
    title: "Photo upload and GPS location data",
    description: "How My Trip Maps reads GPS coordinates and dates from photo EXIF data, and what to do when photos have no location.",
    url: "/guide/photoUpload",
  },
  guideMapInterface: {
    title: "Using the interactive map",
    description: "Navigate travel maps: zoom, view photos, replay a trip in order and get directions to places.",
    url: "/guide/mapInterface",
  },
  guideSharingMaps: {
    title: "Sharing and embedding travel maps",
    description: "Share your travel map with a link or on social media, or embed an interactive map in your blog or website.",
    url: "/guide/sharingMaps",
  },
  guideMobileLimitations: {
    title: "Uploading photos from a phone",
    description: "Why phones sometimes strip location data from photos and how to keep GPS info when creating maps on mobile.",
    url: "/guide/mobileLimitations",
  },
  register: {
    title: "Create a free account",
    description: "Create a free My Trip Maps account and turn your travel photos into interactive maps.",
    url: "/register",
  },
  // Kept out of search results
  login: { title: "Log in", description: "Log in to My Trip Maps.", url: "/login", noIndex: true },
  forgotPassword: { title: "Reset your password", description: "Reset your My Trip Maps password.", url: "/forgot-password", noIndex: true },
  resetPassword: { title: "Choose a new password", description: "Choose a new My Trip Maps password.", noIndex: true },
  verifyEmail: { title: "Verify your email", description: "Verify your My Trip Maps email address.", noIndex: true },
  dashboard: { title: "Dashboard", description: "Manage your travel maps.", url: "/dashboard", noIndex: true },
  subscription: { title: "Subscription", description: "Your My Trip Maps subscription.", noIndex: true },
  admin: { title: "Admin", description: "Admin tools.", noIndex: true },
  upload: { title: "Create a map", description: "Create a travel map from your photos.", url: "/newPOIUPLOAD", noIndex: true },
} satisfies Record<string, SEOConfig>;

// ---------------------------------------------------------------------------
// Dynamic pages
// ---------------------------------------------------------------------------
export function generateProfileMetadata(username: string, userData?: { bio?: string }): Metadata {
  return generateMetadata({
    title: `${username}'s travel maps`,
    description: userData?.bio
      ? `${userData.bio} – Explore ${username}'s trips and travel maps on My Trip Maps.`
      : `Explore ${username}'s trips, travel maps and favorite places on My Trip Maps.`,
    keywords: [username, "travel maps", "trips"],
    url: `/profile/${encodeURIComponent(username)}`,
    type: "profile",
    image: `/og/profile/${encodeURIComponent(username)}`,
  });
}

export function generateMapMetadata(mapData: {
  mapName: string;
  description?: string;
  user_id?: { username: string };
  pois?: Array<{ locationName?: string; tags?: Array<string | { name?: string }> }>;
  _id: string;
  createdAt: string;
  updatedAt: string;
}): Metadata {
  const author = mapData.user_id?.username;
  const pois = mapData.pois || [];
  const placeNames = pois.map((p) => p.locationName).filter(Boolean).slice(0, 4) as string[];
  const description =
    mapData.description ||
    `${pois.length} places mapped from real trip photos${author ? ` by ${author}` : ""}${
      placeNames.length ? `, including ${placeNames.join(", ")}` : ""
    }. See the route, photos and every stop.`;
  const tags = [
    ...new Set(
      pois
        .flatMap((p) => p.tags || [])
        .map((t) => (typeof t === "string" ? t : t?.name))
        .filter((t): t is string => Boolean(t))
    ),
  ];

  return generateMetadata({
    title: author ? `${mapData.mapName} – travel map by ${author}` : mapData.mapName,
    description,
    keywords: [mapData.mapName, ...placeNames, ...tags].slice(0, 10),
    url: `/maps/${mapData._id}`,
    type: "article",
    author,
    publishedTime: mapData.createdAt,
    modifiedTime: mapData.updatedAt,
    tags,
    image: `/og/map/${mapData._id}`,
  });
}

// ---------------------------------------------------------------------------
// Structured data (JSON-LD)
// ---------------------------------------------------------------------------
export function breadcrumbLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: abs(it.url),
    })),
  };
}

type LdPoi = { _id: string; locationName: string; lat: number; lng: number; description?: string };

export function mapLd(
  map: { _id: string; mapName: string; description?: string; createdAt?: string; updatedAt?: string; user_id?: { username?: string } },
  pois: LdPoi[]
) {
  const author = map.user_id?.username;
  return {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: map.mapName,
    description: map.description || `${pois.length} places on a travel map${author ? ` by ${author}` : ""}.`,
    url: abs(`/maps/${map._id}`),
    image: abs(`/og/map/${map._id}`),
    dateCreated: map.createdAt,
    dateModified: map.updatedAt,
    ...(author ? { author: { "@type": "Person", name: author, url: abs(`/profile/${encodeURIComponent(author)}`) } } : {}),
    itinerary: {
      "@type": "ItemList",
      numberOfItems: pois.length,
      itemListElement: pois.slice(0, 50).map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Place",
          name: p.locationName,
          url: abs(`/point_of_interest/${p._id}`),
          geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
        },
      })),
    },
  };
}

export function placeLd(poi: LdPoi) {
  return {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: poi.locationName,
    description: poi.description || undefined,
    url: abs(`/point_of_interest/${poi._id}`),
    image: abs(`/og/place/${poi._id}`),
    geo: { "@type": "GeoCoordinates", latitude: poi.lat, longitude: poi.lng },
    hasMap: `https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}`,
  };
}

export function personLd(user: { username: string; bio?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: user.username,
      description: user.bio || undefined,
      url: abs(`/profile/${encodeURIComponent(user.username)}`),
    },
  };
}

/** Serialize JSON-LD safely ("<" escaped so it can't close the <script> tag). */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
