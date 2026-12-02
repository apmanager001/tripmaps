const mongoose = require("mongoose");

const poiTagSchema = new mongoose.Schema({
  poi_id: { type: mongoose.Schema.Types.ObjectId, ref: "POI", required: true },
  tag_id: { type: mongoose.Schema.Types.ObjectId, ref: "Tag", required: true },
});

// Indexes for the queries this collection serves (non-unique: existing data may contain duplicates)
poiTagSchema.index({ poi_id: 1 });
poiTagSchema.index({ tag_id: 1 });

module.exports = mongoose.model("POITag", poiTagSchema);