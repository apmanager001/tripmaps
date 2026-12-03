"use client";
import { track } from "@/lib/analytics";
import { useRef, useState } from "react";
import { Upload, X, MapPin, MapPinOff, CalendarDays, ImagePlus, ArrowRight, Info } from "lucide-react";
import { toast } from "react-hot-toast";
import EXIF from "exif-js";
import { newId } from "@/lib/grouping";

const MAX_POIS = 25;
const MAX_PHOTOS_PER_POI = 3;
const MAX_PHOTOS = MAX_POIS * MAX_PHOTOS_PER_POI;

function toDecimal(gps, ref) {
  if (!gps) return null;
  const [d, m, s] = gps.map(Number);
  let dec = d + m / 60 + s / 3600;
  if (ref === "S" || ref === "W") dec = -dec;
  return Number.isFinite(dec) ? dec : null;
}

function formatExifDate(dateString) {
  try {
    const [datePart, timePart = "00:00:00"] = dateString.split(" ");
    const [year, month, day] = datePart.split(":");
    const [hour, minute, second] = timePart.split(":");
    const d = new Date(year, month - 1, day, hour, minute, second);
    return isNaN(d.getTime()) ? null : d.toISOString();
  } catch {
    return null;
  }
}

/** Read GPS + capture date from a photo's EXIF data. */
function readExif(file) {
  return new Promise((resolve) => {
    const previewUrl = URL.createObjectURL(file);
    const base = { id: newId("photo"), file, previewUrl, lat: null, lng: null, dateVisited: null };
    try {
      EXIF.getData(file, function () {
        const exif = EXIF.getAllTags(this) || {};
        let lat = null, lng = null;
        if (exif.GPSLatitude && exif.GPSLongitude) {
          lat = toDecimal(exif.GPSLatitude, exif.GPSLatitudeRef);
          lng = toDecimal(exif.GPSLongitude, exif.GPSLongitudeRef);
        }
        const raw = exif.DateTimeOriginal || exif.DateTime || exif.CreateDate;
        const dateVisited = raw ? formatExifDate(raw) : null;
        resolve({
          ...base,
          lat,
          lng,
          dateVisited: dateVisited || (file.lastModified ? new Date(file.lastModified).toISOString() : null),
          dateFromExif: !!dateVisited,
        });
      });
    } catch {
      resolve(base);
    }
  });
}

export default function UploadStepPhotos({ allPhotos, setAllPhotos, onNext, onPhotosChanged }) {
  const fileInputRef = useRef(null);
  const [agreedBackup, setAgreedBackup] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [reading, setReading] = useState(0);

  const handleFiles = async (files) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!valid.length) return;
    if (valid.length + allPhotos.length > MAX_PHOTOS) {
      toast.error(`You can add up to ${MAX_PHOTOS} photos per map.`);
      return;
    }
    setReading(valid.length);
    const read = await Promise.all(valid.map(readExif));
    setReading(0);
    setAllPhotos((prev) => [...prev, ...read]);
    onPhotosChanged?.();
    const withGps = read.filter((p) => p.lat != null).length;
    if (withGps < read.length) {
      toast(`${read.length - withGps} photo${read.length - withGps === 1 ? "" : "s"} had no location. You can place them on the map in the next step.`, {
        icon: "📍",
      });
    }
  };

  const removePhoto = (id) => {
    setAllPhotos((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p?.previewUrl) URL.revokeObjectURL(p.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
    onPhotosChanged?.();
  };

  const withGps = allPhotos.filter((p) => p.lat != null && p.lng != null).length;
  const withDate = allPhotos.filter((p) => p.dateVisited).length;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-semibold">Add your trip photos</h2>
        <p className="text-sm text-base-content/70">
          We read where and when each photo was taken, then group them into places for you.
        </p>
      </div>

      <div
        className={`relative rounded-2xl border-2 border-dashed transition-colors text-center px-6 ${
          allPhotos.length ? "py-8" : "py-14"
        } ${isDragOver ? "border-primary bg-primary/5" : "border-base-300 hover:border-primary/50 bg-base-200/50"}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          {reading ? <span className="loading loading-spinner" /> : <ImagePlus size={26} />}
        </div>
        <p className="font-medium mb-1">
          {reading ? `Reading ${reading} photo${reading === 1 ? "" : "s"}…` : isDragOver ? "Drop to add photos" : "Drag photos here"}
        </p>
        <p className="text-sm text-base-content/60 mb-4">
          JPG or PNG straight from your camera works best. Up to {MAX_PHOTOS} photos.
        </p>
        <button onClick={() => fileInputRef.current?.click()} className="btn btn-primary" disabled={!!reading}>
          <Upload size={16} /> Choose photos
        </button>
      </div>

      <div className="mt-3 flex items-start gap-2 text-xs text-base-content/60">
        <Info size={14} className="shrink-0 mt-0.5" />
        <span>
          Phones often remove location data when sharing or uploading through a browser. If photos
          show no location, upload the original files from a computer, or place them by hand in the next step.
        </span>
      </div>

      {allPhotos.length > 0 && (
        <div className="mt-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
            <h3 className="font-semibold">{allPhotos.length} photos</h3>
            <span className="badge badge-soft badge-success gap-1">
              <MapPin size={12} /> {withGps} with location
            </span>
            {withGps < allPhotos.length && (
              <span className="badge badge-soft badge-warning gap-1">
                <MapPinOff size={12} /> {allPhotos.length - withGps} without
              </span>
            )}
            <span className="badge badge-ghost gap-1">
              <CalendarDays size={12} /> {withDate} dated
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {allPhotos.map((p) => (
              <div key={p.id} className="relative group aspect-square rounded-xl overflow-hidden bg-base-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.previewUrl} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  className="absolute top-1.5 right-1.5 btn btn-xs btn-circle border-0 bg-black/55 text-white hover:bg-error opacity-90 md:opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => removePhoto(p.id)}
                  aria-label="Remove photo"
                >
                  <X size={12} />
                </button>
                <span
                  className={`absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full flex items-center justify-center backdrop-blur-sm ${
                    p.lat != null ? "bg-success/90 text-success-content" : "bg-black/55 text-white/80"
                  }`}
                  title={p.lat != null ? "Has location" : "No location"}
                >
                  {p.lat != null ? <MapPin size={12} /> : <MapPinOff size={12} />}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 pt-5 border-t border-base-300 flex flex-col sm:flex-row sm:items-center gap-4">
        <label className="flex items-start gap-3 cursor-pointer text-sm flex-1">
          <input
            type="checkbox"
            className="checkbox checkbox-sm checkbox-primary mt-0.5"
            checked={agreedBackup}
            onChange={(e) => setAgreedBackup(e.target.checked)}
          />
          <span>
            I understand My Trip Maps isn&apos;t photo backup.{" "}
            <span className="font-semibold">I&apos;ll keep my own copies.</span>
          </span>
        </label>
        <button
          className="btn btn-primary"
          onClick={() => {
            track("wizard_photos_added", { photos: allPhotos.length, with_location: withGps });
            onNext();
          }}
          disabled={allPhotos.length === 0 || !agreedBackup || !!reading}
        >
          Organize places <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
