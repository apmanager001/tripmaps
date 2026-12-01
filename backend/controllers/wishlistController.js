const mongoose = require("mongoose");
const Wishlist = require("../model/wishlist");
const POI = require("../model/poi");
const { generatePresignedUrlsForPhotos } = require("../helpers/photoHelpers");

const isId = (id) => mongoose.Types.ObjectId.isValid(id);

// A POI can be wishlisted if it's public, or it belongs to the requesting user
const canSee = (poi, userId) => {
  if (!poi) return false;
  const ownerId = (poi.user_id?._id || poi.user_id)?.toString();
  if (ownerId === userId.toString()) return true;
  if (poi.isPrivate) return false;
  if (poi.map_id && poi.map_id.isPrivate) return false;
  return true;
};

// GET /wishlist  -> full items with POI, photos, map and author
const getWishlist = async (req, res) => {
  try {
    const userId = req.user._id;
    const items = await Wishlist.find({ user_id: userId })
      .sort({ createdAt: -1 })
      .populate({
        path: "poi_id",
        populate: [
          { path: "user_id", select: "username" },
          { path: "map_id", select: "mapName isPrivate user_id" },
          { path: "photos" },
        ],
      });

    const data = await Promise.all(
      items
        // Drop items whose POI was deleted or became private
        .filter((it) => canSee(it.poi_id, userId))
        .map(async (it) => {
          const poi = it.poi_id.toObject();
          poi.photos = it.poi_id.photos?.length
            ? await generatePresignedUrlsForPhotos(it.poi_id.photos)
            : [];
          return {
            _id: it._id,
            note: it.note,
            visited: it.visited,
            createdAt: it.createdAt,
            poi,
          };
        })
    );

    res.json({ success: true, data });
  } catch (error) {
    console.error("Error fetching wishlist:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /wishlist/ids -> just the POI ids (for "saved" button states)
const getWishlistIds = async (req, res) => {
  try {
    const items = await Wishlist.find({ user_id: req.user._id }).select("poi_id");
    res.json({ success: true, data: items.map((i) => i.poi_id) });
  } catch (error) {
    console.error("Error fetching wishlist ids:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// POST /wishlist/:poiId  { note? }
const addToWishlist = async (req, res) => {
  try {
    const { poiId } = req.params;
    if (!isId(poiId)) return res.status(400).json({ success: false, message: "Invalid place id" });

    const poi = await POI.findById(poiId).populate("map_id", "isPrivate");
    if (!canSee(poi, req.user._id)) {
      return res.status(404).json({ success: false, message: "Place not found" });
    }

    const count = await Wishlist.countDocuments({ user_id: req.user._id });
    if (count >= 500) {
      return res.status(400).json({ success: false, message: "Your wishlist is full (500 places)" });
    }

    const note = typeof req.body?.note === "string" ? req.body.note.slice(0, 500) : "";
    const item = await Wishlist.findOneAndUpdate(
      { user_id: req.user._id, poi_id: poiId },
      { $setOnInsert: { user_id: req.user._id, poi_id: poiId, note } },
      { upsert: true, new: true }
    );
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    console.error("Error adding to wishlist:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// PATCH /wishlist/:poiId  { note?, visited? }
const updateWishlistItem = async (req, res) => {
  try {
    const { poiId } = req.params;
    if (!isId(poiId)) return res.status(400).json({ success: false, message: "Invalid place id" });
    const update = {};
    if (typeof req.body?.note === "string") update.note = req.body.note.slice(0, 500);
    if (typeof req.body?.visited === "boolean") update.visited = req.body.visited;
    const item = await Wishlist.findOneAndUpdate(
      { user_id: req.user._id, poi_id: poiId },
      { $set: update },
      { new: true }
    );
    if (!item) return res.status(404).json({ success: false, message: "Not in your wishlist" });
    res.json({ success: true, data: item });
  } catch (error) {
    console.error("Error updating wishlist item:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// DELETE /wishlist/:poiId
const removeFromWishlist = async (req, res) => {
  try {
    const { poiId } = req.params;
    if (!isId(poiId)) return res.status(400).json({ success: false, message: "Invalid place id" });
    await Wishlist.deleteOne({ user_id: req.user._id, poi_id: poiId });
    res.json({ success: true });
  } catch (error) {
    console.error("Error removing from wishlist:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = {
  getWishlist,
  getWishlistIds,
  addToWishlist,
  updateWishlistItem,
  removeFromWishlist,
};
