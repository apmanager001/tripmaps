import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 1800;

const BACKEND = process.env.NEXT_PUBLIC_BACKEND;

type Entry = MetadataRoute.Sitemap[number];
type Dated = { updatedAt?: string; createdAt?: string; updated_at?: string; created_at?: string };

const STATIC: Array<[string, Entry["changeFrequency"], number]> = [
  ["/", "daily", 1.0],
  ["/maps", "daily", 0.9],
  ["/guide", "monthly", 0.7],
  ["/guide/gettingStarted", "monthly", 0.7],
  ["/guide/creatingMaps", "monthly", 0.7],
  ["/guide/addingPois", "monthly", 0.6],
  ["/guide/editingPois", "monthly", 0.6],
  ["/guide/photoUpload", "monthly", 0.7],
  ["/guide/mapInterface", "monthly", 0.6],
  ["/guide/sharingMaps", "monthly", 0.7],
  ["/guide/mobileLimitations", "monthly", 0.5],
  ["/about", "monthly", 0.6],
  ["/register", "yearly", 0.5],
  ["/contact", "yearly", 0.4],
  ["/privacy", "yearly", 0.3],
  ["/terms", "yearly", 0.3],
];

function date(d: Dated) {
  const raw = d.updatedAt || d.updated_at || d.createdAt || d.created_at;
  const t = raw ? new Date(raw) : null;
  return t && !isNaN(t.getTime()) ? t : undefined;
}

async function get(path: string) {
  try {
    const res = await fetch(`${BACKEND}${path}`, {
      next: { revalidate: 1800 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.success ? json.data : null;
  } catch {
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = STATIC.map(([path, changeFrequency, priority]) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    changeFrequency,
    priority,
  }));

  if (!BACKEND) return pages;

  // Preferred: one call listing every public map, place and profile
  const all = await get("/sitemap-data");
  if (all) {
    for (const m of all.maps || [])
      pages.push({ url: `${SITE_URL}/maps/${m._id}`, lastModified: date(m), changeFrequency: "weekly", priority: 0.8 });
    for (const p of all.pois || [])
      pages.push({ url: `${SITE_URL}/point_of_interest/${p._id}`, lastModified: date(p), changeFrequency: "monthly", priority: 0.6 });
    for (const u of all.users || [])
      pages.push({ url: `${SITE_URL}/profile/${encodeURIComponent(u.username)}`, lastModified: date(u), changeFrequency: "weekly", priority: 0.5 });
    return pages;
  }

  // Fallback for older backends: popular maps, popular places and top users
  const [maps, pois, users] = await Promise.all([get("/maps/popular"), get("/pois/popular"), get("/users/top?limit=200")]);
  for (const m of Array.isArray(maps) ? maps : [])
    pages.push({ url: `${SITE_URL}/maps/${m._id}`, lastModified: date(m), changeFrequency: "weekly", priority: 0.8 });
  for (const p of Array.isArray(pois) ? pois : [])
    if (p?._id) pages.push({ url: `${SITE_URL}/point_of_interest/${p._id}`, lastModified: date(p), changeFrequency: "monthly", priority: 0.6 });
  for (const u of Array.isArray(users) ? users : [])
    if (u?.username) pages.push({ url: `${SITE_URL}/profile/${encodeURIComponent(u.username)}`, changeFrequency: "weekly", priority: 0.5 });

  return pages;
}
