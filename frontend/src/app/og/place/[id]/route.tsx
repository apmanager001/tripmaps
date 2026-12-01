import { renderCard, fallbackCard, fetchJson } from "@/lib/ogCard";

export const revalidate = 1800;

/** Social preview image for /point_of_interest/[id] */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await fetchJson(`/pois/${id}`);
  const poi = data?.data?.poi;
  if (!data?.success || !poi || poi.isPrivate) return fallbackCard();

  const photos = [...(poi.photos || [])]
    .sort((a: { isPrimary?: boolean }, b: { isPrimary?: boolean }) => Number(!!b.isPrimary) - Number(!!a.isPrimary))
    .map((p: { thumbnailUrl?: string; s3Url?: string }) => p.thumbnailUrl || p.s3Url)
    .filter(Boolean) as string[];
  const mapName = typeof poi.map_id === "object" ? poi.map_id?.mapName : null;
  const date = poi.date_visited
    ? new Date(poi.date_visited).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : null;

  const card = (withPhotos: boolean) =>
    renderCard({
      eyebrow: "Place",
      title: poi.locationName || "A place",
      subtitle: mapName ? `on “${mapName}”` : poi.user_id?.username ? `by ${poi.user_id.username}` : null,
      meta: [...(date ? [`Visited ${date}`] : []), ...(photos.length ? [`${photos.length} photos`] : [])],
      photos: withPhotos ? photos : [],
    });

  try {
    return card(true);
  } catch {
    return card(false);
  }
}
