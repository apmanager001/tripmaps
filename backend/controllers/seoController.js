const Map = require("../model/tripMaps");
const POI = require("../model/poi");
const User = require("../model/user");

/**
 * GET /sitemap-data
 * Everything public that should appear in sitemap.xml: public maps, places on
 * public maps, and users who have at least one public map. Ids and dates only.
 */
const getSitemapData = async (req, res) => {
  try {
    const maps = await Map.find({ isPrivate: false })
      .select("_id user_id updatedAt createdAt")
      .sort({ updatedAt: -1 })
      .limit(20000)
      .lean();

    const mapIds = maps.map((m) => m._id);
    const pois = await POI.find({ map_id: { $in: mapIds }, isPrivate: { $ne: true } })
      .select("_id updated_at created_at")
      .sort({ updated_at: -1 })
      .limit(30000)
      .lean();

    const userIds = [...new Set(maps.map((m) => m.user_id?.toString()).filter(Boolean))];
    const users = await User.find({ _id: { $in: userIds } }).select("username").lean();
    const lastMapByUser = {};
    for (const m of maps) {
      const u = m.user_id?.toString();
      const t = m.updatedAt || m.createdAt;
      if (u && (!lastMapByUser[u] || t > lastMapByUser[u])) lastMapByUser[u] = t;
    }

    res.set("Cache-Control", "public, max-age=1800");
    res.json({
      success: true,
      data: {
        maps: maps.map((m) => ({ _id: m._id, updatedAt: m.updatedAt || m.createdAt })),
        pois: pois.map((p) => ({ _id: p._id, updatedAt: p.updated_at || p.created_at })),
        users: users
          .filter((u) => u.username)
          .map((u) => ({ username: u.username, updatedAt: lastMapByUser[u._id.toString()] })),
      },
    });
  } catch (error) {
    console.error("Error building sitemap data:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = { getSitemapData };
