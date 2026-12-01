import { renderCard, fallbackCard, fetchJson, coverOf } from "@/lib/ogCard";

export const revalidate = 3600;

/** Social preview image for /profile/[username] */
export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const data = await fetchJson(`/profile/${encodeURIComponent(username)}`);
  const user = data?.data?.user;
  if (!data?.success || !user) return fallbackCard();

  const maps = (data.data.maps || []).filter((m: { isPrivate?: boolean }) => !m.isPrivate);
  const photos = maps
    .flatMap((m: { pois?: unknown[] }) => (m.pois || []) as Parameters<typeof coverOf>[0][])
    .map(coverOf)
    .filter(Boolean) as string[];
  const bio = typeof user.bio === "string" && user.bio.trim() ? user.bio.trim() : null;

  return renderCard({
    eyebrow: "Traveler",
    title: user.username,
    subtitle: bio && bio.length > 110 ? `${bio.slice(0, 107)}…` : bio,
    meta: [`${maps.length} map${maps.length === 1 ? "" : "s"}`],
    photos,
  });
}
