"use client";
import { useState } from "react";
import { PlayCircle, X } from "lucide-react";
import ProgressBar from "./progressBar";
import UploadStepPhotos from "./UploadStepPhotos";
import UploadStepOrganizePOIs from "./UploadStepOrganizePOIs";
import UploadStepMapSummary from "./UploadStepMapSummary";

/**
 * Create-map wizard.
 *  1. Photos  – add photos, read GPS + date from EXIF
 *  2. Places  – photos are auto-grouped into places; edit names, dates, tags, covers
 *  3. Publish – name the map, choose privacy, upload
 *
 * Shared state:
 *  photos: [{ id, file, previewUrl, lat, lng, dateVisited }]
 *  places: [{ id, name, description, dateVisited, tags, photoIds, primaryId, coordinates }]
 */
const UploadWizard = () => {
  const [step, setStep] = useState(1);
  const [photos, setPhotos] = useState([]);
  const [places, setPlaces] = useState([]);
  const [grouped, setGrouped] = useState(false);
  const [mapName, setMapName] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  const reset = () => {
    photos.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
    setStep(1);
    setPhotos([]);
    setPlaces([]);
    setGrouped(false);
    setMapName("");
    setIsPrivate(false);
  };

  const go = (n) => {
    setStep(n);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
        <ProgressBar step={step} onStepClick={(n) => n < step && go(n)} />
        <button
          onClick={() => setShowTutorial(true)}
          className="btn btn-sm btn-ghost gap-1.5 md:ml-auto shrink-0 self-start md:self-auto"
        >
          <PlayCircle size={16} /> Watch tutorial
        </button>
      </div>

      {step === 1 && (
        <UploadStepPhotos
          allPhotos={photos}
          setAllPhotos={setPhotos}
          onNext={() => go(2)}
          onPhotosChanged={() => setGrouped(false)}
        />
      )}
      {step === 2 && (
        <UploadStepOrganizePOIs
          photos={photos}
          setPhotos={setPhotos}
          places={places}
          setPlaces={setPlaces}
          grouped={grouped}
          setGrouped={setGrouped}
          onBack={() => go(1)}
          onNext={() => go(3)}
        />
      )}
      {step === 3 && (
        <UploadStepMapSummary
          photos={photos}
          places={places}
          mapName={mapName}
          setMapName={setMapName}
          isPrivate={isPrivate}
          setIsPrivate={setIsPrivate}
          onBack={() => go(2)}
          onReset={reset}
        />
      )}

      {showTutorial && (
        <div className="modal modal-open" role="dialog" aria-modal="true" aria-label="Upload tutorial">
          <div className="modal-box max-w-3xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">How to create a map</h3>
              <button className="btn btn-sm btn-circle btn-ghost" onClick={() => setShowTutorial(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <video src="/tutorial.mp4" controls autoPlay className="w-full rounded-xl" />
          </div>
          <button className="modal-backdrop" onClick={() => setShowTutorial(false)} aria-label="Close" />
        </div>
      )}
    </div>
  );
};
export default UploadWizard;
