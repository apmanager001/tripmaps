/**
 * Umami custom events.
 *
 * track("map_published", { places: 12, photos: 30 })
 *
 * - Safe to call anywhere: does nothing on the server, before Umami loads, or
 *   when it's blocked (ad blockers).
 * - Never pass personal data (emails, usernames, map titles, free text): only
 *   counts, enums and booleans.
 *
 * Event names used across the app (keep in sync with the Umami goal/funnel setup):
 *   signup, wizard_photos_added, wizard_places_step, wizard_publish_clicked,
 *   map_published, map_shared, embed_copied, wishlist_add, map_liked, map_saved,
 *   newsletter_subscribe, upgrade_click, replay_started, area_search,
 *   comment_added, photo_reported
 */
export function track(event, data) {
  if (typeof window === "undefined") return;
  try {
    const umami = window.umami;
    if (umami && typeof umami.track === "function") {
      data ? umami.track(event, data) : umami.track(event);
    }
  } catch {
    // analytics must never break the app
  }
}

/** Add ?utm_source=share (and optional medium) to a URL people will share. */
export function withShareUtm(url, medium) {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "share");
    if (medium) u.searchParams.set("utm_medium", medium);
    return u.toString();
  } catch {
    return url;
  }
}
