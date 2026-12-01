const mongoose = require("mongoose");
const { Schema } = mongoose;

// A place (POI) a user wants to visit, saved from someone else's map (or their own).
const wishlistSchema = new Schema(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    poi_id: { type: Schema.Types.ObjectId, ref: "POI", required: true },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    visited: { type: Boolean, default: false },
  },
  { timestamps: true }
);

wishlistSchema.index({ user_id: 1, poi_id: 1 }, { unique: true });
wishlistSchema.index({ user_id: 1, createdAt: -1 });

module.exports = mongoose.model("Wishlist", wishlistSchema);
