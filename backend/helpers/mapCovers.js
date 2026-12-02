const POI = require("../model/poi");
const Photo = require("../model/photo");
const { hydratePOIs } = require("./poiHydrate");

/**
 * For a list of maps, attach what map cards need – up to `coverCount` POIs with
 * one photo each, plus total POI and photo counts – using a fixed number of
 * queries regardless of how many maps there are.
 */
async function attachMapCovers(maps, { coverCount = 4 } = {}) {
  if (!maps || maps.length === 0) return [];
  const plain = maps.map((m) => (m.toObject ? m.toObject() : m));
  const mapIds = plain.map((m) => m._id);

  const pois = await POI.find({ map_id: { $in: mapIds } })
    .select("_id map_id locationName lat lng date_visited likes created_at")
    .sort({ created_at: 1 })
    .lean();

  const poisByMap = {};
  for (const p of pois) (poisByMap[p.map_id.toString()] ||= []).push(p);

  const photoCounts = await Photo.aggregate([
    { $match: { poi_id: { $in: pois.map((p) => p._id) } } },
    { $group: { _id: "$poi_id", n: { $sum: 1 } } },
  ]);
  const photosPerPoi = Object.fromEntries(photoCounts.map((c) => [c._id.toString(), c.n]));

  const covers = Object.values(poisByMap).flatMap((list) => list.slice(0, coverCount));
  const hydrated = await hydratePOIs(covers, { maxPhotosPerPoi: 1, withTags: false });
  const coversByMap = {};
  for (const p of hydrated) (coversByMap[p.map_id.toString()] ||= []).push(p);

  return plain.map((map) => {
    const k = map._id.toString();
    const list = poisByMap[k] || [];
    return {
      ...map,
      pois: coversByMap[k] || [],
      totalPOICount: list.length,
      totalPhotoCount: list.reduce((n, p) => n + (photosPerPoi[p._id.toString()] || 0), 0),
    };
  });
}

module.exports = { attachMapCovers };
