import { renderCard, fallbackCard, fetchJson, coverOf, dateRange } from "@/lib/ogCard";

export const revalidate = 1800;

/** Social preview image for /maps/[id] */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await fetchJson(`/map/${id}?preview=1`);
  const map = data?.data?.map;
  if (!data?.success || !map || map.isPrivate) return fallbackCard();

  const pois = data.data.pois || [];
  const photos = pois.map(coverOf).filter(Boolean) as string[];
  const range = dateRange(pois);

  try {
    return renderCard({
      eyebrow: "Travel map",
      title: map.mapName || "Untitled map",
      subtitle: map.user_id?.username ? `by ${map.user_id.username}` : null,
      meta: [`${pois.length} place${pois.length === 1 ? "" : "s"}`, ...(range ? [range] : [])],
      photos,
    });
  } catch {
    // An image that can't be decoded (e.g. unsupported format) shouldn't break the preview
    return renderCard({
      eyebrow: "Travel map",
      title: map.mapName || "Untitled map",
      subtitle: map.user_id?.username ? `by ${map.user_id.username}` : null,
      meta: [`${pois.length} places`],
      photos: [],
    });
  }
}
