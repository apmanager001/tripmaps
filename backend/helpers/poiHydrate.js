const Photo = require("../model/photo");
const POITag = require("../model/poiTag");
const POILike = require("../model/poiLike");
const { generatePresignedUrlsForPhotos } = require("./photoHelpers");

const PHOTO_FIELDS = "poi_id s3Key thumbnailKey mediumKey isPrimary created_at date_visited user_id width height";

/**
 * Attach photos (with URLs), tags, likesCount and isLiked to many POIs using a
 * fixed number of queries, instead of 2-3 queries per POI.
 *
 * @param {Array} pois           mongoose documents or plain objects
 * @param {Object} opts
 * @param {*}      opts.userId   current user, to compute isLiked
 * @param {number} opts.maxPhotosPerPoi  limit photos returned per POI (e.g. 1 for cover images)
 * @param {boolean} opts.withTags
 */
async function hydratePOIs(pois, { userId = null, maxPhotosPerPoi = Infinity, withTags = true } = {}) {
  if (!pois || pois.length === 0) return [];
  const plain = pois.map((p) => (p.toObject ? p.toObject() : p));
  const ids = plain.map((p) => p._id);

  const [photos, poiTags, likes] = await Promise.all([
    Photo.find({ poi_id: { $in: ids } })
      .select(PHOTO_FIELDS)
      .sort({ isPrimary: -1, created_at: 1 })
      .lean(),
    withTags ? POITag.find({ poi_id: { $in: ids } }).populate("tag_id", "name").lean() : [],
    userId ? POILike.find({ poi_id: { $in: ids }, user_id: userId }).select("poi_id").lean() : [],
  ]);

  // Group and cap photos per POI before signing URLs
  const photosByPoi = {};
  for (const ph of photos) {
    const k = ph.poi_id.toString();
    const list = (photosByPoi[k] ||= []);
    if (list.length < maxPhotosPerPoi) list.push(ph);
  }
  const signed = await generatePresignedUrlsForPhotos(Object.values(photosByPoi).flat());
  const signedByPoi = {};
  for (const ph of signed) (signedByPoi[ph.poi_id.toString()] ||= []).push(ph);

  const tagsByPoi = {};
  for (const pt of poiTags) if (pt.tag_id) (tagsByPoi[pt.poi_id.toString()] ||= []).push(pt.tag_id);

  const liked = new Set(likes.map((l) => l.poi_id.toString()));

  return plain.map((poi) => {
    const k = poi._id.toString();
    return {
      ...poi,
      photos: signedByPoi[k] || [],
      ...(withTags ? { tags: tagsByPoi[k] || [] } : {}),
      likesCount: Array.isArray(poi.likes) ? poi.likes.length : poi.likesCount || 0,
      ...(userId ? { isLiked: liked.has(k) } : {}),
    };
  });
}

module.exports = { hydratePOIs };
