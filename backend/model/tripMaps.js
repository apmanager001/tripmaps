const mongoose = require("mongoose");
const { Schema } = mongoose;

const mapSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    mapName: String,
    likes: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    isPrivate: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Indexes for the queries this collection serves (non-unique: existing data may contain duplicates)
mapSchema.index({ user_id: 1, createdAt: -1 });
mapSchema.index({ isPrivate: 1, likes: -1 });
mapSchema.index({ isPrivate: 1, updatedAt: -1 });

module.exports = mongoose.model("Map", mapSchema);