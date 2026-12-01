"use client";
import React from "react";
import POIPhotoGallery from "./POIPhotoGallery";
import { usePOIStore } from "@/store/usePOIStore";

export default function POIGalleryProvider() {
  const {
    showPhotoGallery,
    selectedPOI,
    currentPhotoIndex,
    closePhotoGallery,
    openFlagModal,
  } = usePOIStore();

  const handleFlagFromGallery = (e, photo, poi) => {
    // close handled by gallery before calling this, but ensure store opens flag modal
    if (openFlagModal && photo && poi) {
      openFlagModal(photo, poi.locationName);
    }
  };

  return (
    <POIPhotoGallery
      isOpen={showPhotoGallery}
      onClose={closePhotoGallery}
      poi={selectedPOI}
      initialPhotoIndex={currentPhotoIndex || 0}
      showFlagButton={true}
      onFlagPhoto={handleFlagFromGallery}
    />
  );
}
