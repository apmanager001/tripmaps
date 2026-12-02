const mongoose = require("mongoose");

const bookmarkSchema = new mongoose.Schema({
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  map_id: { type: mongoose.Schema.Types.ObjectId, ref: "Map" },
});

// Indexes for the queries this collection serves (non-unique: existing data may contain duplicates)
bookmarkSchema.index({ user_id: 1, map_id: 1 });
bookmarkSchema.index({ map_id: 1 });

module.exports = mongoose.model("Bookmark", bookmarkSchema);