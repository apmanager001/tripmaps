import { renderCard } from "@/lib/ogCard";

export const revalidate = 86400;

/** Default 1200×630 social card for pages without their own image. */
export async function GET() {
  return renderCard({
    eyebrow: "My Trip Maps",
    title: "Your trip photos, mapped in seconds.",
    subtitle: "Upload photos. We read the GPS and dates and pin every moment on a map you can share.",
    meta: ["Free to start", "Share with one link"],
    photos: [], // text-only: the image renderer can't decode the site's .webp artwork
  });
}
