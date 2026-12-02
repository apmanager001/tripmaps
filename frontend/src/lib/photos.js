/**
 * Pick the right stored size for a photo.
 *  thumb – 200×150 crop: map pins, avatars, tiny list icons
 *  card  – ~800px: cards, mosaics, side images, social previews
 *  full  – up to 2048px: lightbox / hero image
 * Falls back gracefully for older photos that don't have every size.
 */
export function photoSrc(photo, size = "card") {
  if (!photo) return null;
  const { thumbnailUrl, mediumUrl, s3Url, fullUrl, url } = photo;
  const full = s3Url || fullUrl || url;
  if (size === "thumb") return thumbnailUrl || mediumUrl || full || null;
  if (size === "full") return full || mediumUrl || thumbnailUrl || null;
  return mediumUrl || full || thumbnailUrl || null;
}

/** Primary (or first) photo of a POI. */
export const coverPhoto = (poi) => poi?.photos?.find((p) => p?.isPrimary) || poi?.photos?.[0] || null;

/** Convenience: URL of a POI's cover photo at a given size. */
export const coverSrc = (poi, size = "card") => photoSrc(coverPhoto(poi), size);
