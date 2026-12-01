/**
 * Auto-grouping of uploaded trip photos into places.
 *
 * Photos: { id, lat, lng, dateVisited (ISO string | null), ... }
 * Returns { places: [{ id, photoIds, coordinates, dateVisited }], leftover: [photoId] }
 *
 * Rules:
 *  1. Photos with GPS are clustered greedily (in time order): a photo joins the
 *     nearest existing cluster whose centre is within `radiusM` metres.
 *  2. Photos without GPS join the cluster with the closest timestamp, if that is
 *     within `timeGapMin` minutes of one of its photos.
 *  3. A place keeps at most `maxPerPlace` photos (spread over its time range);
 *     extras, and photos that can't be placed, are returned as `leftover`.
 */

const R = 6371000;
export function distanceM(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const time = (p) => (p.dateVisited ? new Date(p.dateVisited).getTime() : NaN);
const hasGps = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0);

let seq = 0;
export const newId = (prefix = "id") =>
  `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Pick `n` items spread evenly across a time-sorted list. */
function spread(list, n) {
  if (list.length <= n) return list;
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[Math.round((i * (list.length - 1)) / (n - 1 || 1))]);
  return [...new Set(out)];
}

export function autoGroupPhotos(
  photos,
  { radiusM = 200, timeGapMin = 60, maxPerPlace = 3, maxPlaces = 25 } = {}
) {
  const sorted = [...photos].sort((a, b) => {
    const ta = time(a), tb = time(b);
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return ta - tb;
  });

  const clusters = []; // { photos: [], lat, lng }
  const noGps = [];

  for (const p of sorted) {
    if (!hasGps(p)) {
      noGps.push(p);
      continue;
    }
    let best = null;
    let bestD = Infinity;
    for (const c of clusters) {
      const d = distanceM(c, p);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best && bestD <= radiusM) {
      best.photos.push(p);
      const n = best.photos.length;
      best.lat += (p.lat - best.lat) / n;
      best.lng += (p.lng - best.lng) / n;
    } else {
      clusters.push({ photos: [p], lat: p.lat, lng: p.lng });
    }
  }

  // Attach photos without GPS by time proximity
  const leftover = [];
  for (const p of noGps) {
    const t = time(p);
    if (Number.isNaN(t)) {
      leftover.push(p.id);
      continue;
    }
    let best = null;
    let bestGap = Infinity;
    for (const c of clusters) {
      for (const q of c.photos) {
        const gap = Math.abs(time(q) - t);
        if (gap < bestGap) {
          bestGap = gap;
          best = c;
        }
      }
    }
    if (best && bestGap <= timeGapMin * 60000) best.photos.push(p);
    else leftover.push(p.id);
  }

  // Order places chronologically, cap sizes and count
  clusters.sort((a, b) => (time(a.photos[0]) || 0) - (time(b.photos[0]) || 0));
  const places = [];
  clusters.forEach((c, i) => {
    const byTime = [...c.photos].sort((a, b) => (time(a) || 0) - (time(b) || 0));
    if (i >= maxPlaces) {
      leftover.push(...byTime.map((p) => p.id));
      return;
    }
    const keep = spread(byTime, maxPerPlace);
    const keepIds = new Set(keep.map((p) => p.id));
    byTime.forEach((p) => !keepIds.has(p.id) && leftover.push(p.id));
    const firstDated = byTime.find((p) => p.dateVisited);
    places.push({
      id: newId("place"),
      photoIds: keep.map((p) => p.id),
      primaryId: keep[0]?.id ?? null,
      coordinates: { lat: c.lat, lng: c.lng },
      dateVisited: firstDated?.dateVisited ?? null,
    });
  });

  return { places, leftover };
}

/** Best-effort place name from OpenStreetMap (Nominatim). Returns "" on failure. */
export async function suggestPlaceName({ lat, lng }) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=${lat}&lon=${lng}`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) return "";
    const d = await res.json();
    const a = d.address || {};
    const primary =
      d.name ||
      a.tourism || a.attraction || a.leisure || a.amenity || a.historic ||
      a.neighbourhood || a.suburb || a.village || a.town || a.city;
    const area = a.city || a.town || a.village || a.county || a.state;
    if (primary && area && primary !== area) return `${primary}, ${area}`.slice(0, 100);
    return (primary || area || "").slice(0, 100);
  } catch {
    return "";
  }
}
