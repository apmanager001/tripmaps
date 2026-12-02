const mongoose = require("mongoose");

const mapCommentSchema = new mongoose.Schema(
  {
    map_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Map",
      required: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    comment: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

// Indexes for the queries this collection serves (non-unique: existing data may contain duplicates)
mapCommentSchema.index({ map_id: 1, createdAt: -1 });

module.exports = mongoose.model("MapComment", mapCommentSchema);
