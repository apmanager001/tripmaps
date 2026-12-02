/**
 * Shrink a photo in the browser before upload.
 *
 * The server stores at most 2048px anyway, so sending a 4–10 MB camera original
 * mostly wastes the user's upload bandwidth (painful on mobile data).
 * Location and date are read from EXIF *before* this runs, and the server keeps
 * nothing else from EXIF, so nothing is lost. Orientation is baked in.
 *
 * Returns the original file when resizing isn't possible (e.g. HEIC in browsers
 * that can't decode it) or wouldn't make it smaller.
 */
export async function shrinkForUpload(file, { maxDim = 2048, quality = 0.85, minBytes = 1.2 * 1024 * 1024 } = {}) {
  if (typeof window === "undefined" || !file?.type?.startsWith("image/") || file.type === "image/gif") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // undecodable here – let the server handle it
  }
  try {
    const { width, height } = bitmap;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    if (scale === 1 && file.size <= minBytes) return file;

    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    const canvas =
      typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(w, h)
        : Object.assign(document.createElement("canvas"), { width: w, height: h });
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, w, h);

    const blob = canvas.convertToBlob
      ? await canvas.convertToBlob({ type: "image/jpeg", quality })
      : await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  } finally {
    bitmap.close?.();
  }
}

/** Run async tasks with limited concurrency. */
export async function runPool(items, limit, worker) {
  let i = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}
