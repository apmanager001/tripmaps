const crypto = require("crypto");

/**
 * Photo URLs.
 *
 * Browsers can only cache an image if its URL stays the same between visits.
 * The SDK's presigner stamps the current second into every URL, so each API
 * response produced brand-new URLs and every photo was re-downloaded on every
 * page view. Instead we sign URLs ourselves against a fixed time window:
 * within a window (24h) the same photo always gets the same URL.
 *
 * Optional: set R2_PUBLIC_URL (e.g. https://photos.mytripmaps.com, an R2 custom
 * domain with public access) to serve plain, unsigned, CDN-cacheable URLs.
 * Note that this makes every object readable by anyone who has its URL,
 * including photos on private maps (object keys are random and only ever sent
 * to people allowed to see them, but the link itself never expires).
 */

const ACCESS_KEY = process.env.R2_ACCESS_KEY_ID;
const SECRET_KEY = process.env.R2_SECRET_ACCESS_KEY;
const BUCKET_NAME = process.env.R2_BUCKET_NAME;
const ENDPOINT = (process.env.R2_ENDPOINT || "").replace(/\/$/, "");
const PUBLIC_BASE = (process.env.R2_PUBLIC_URL || "").replace(/\/$/, "");

const REGION = "auto";
const SERVICE = "s3";
const WINDOW_SEC = 24 * 60 * 60; // URL stays identical for this long
const GRACE_SEC = 2 * 60 * 60; // ...and remains valid this much longer

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();
const sha256hex = (data) => crypto.createHash("sha256").update(data).digest("hex");
// RFC 3986 encoding as required by SigV4
const enc = (s) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const encPath = (key) => key.split("/").map(enc).join("/");

const amzDate = (d) => d.toISOString().replace(/[:-]|\.\d{3}/g, ""); // YYYYMMDDTHHMMSSZ

function presign(key, nowMs = Date.now()) {
  const host = new URL(ENDPOINT).host;
  const windowStart = Math.floor(nowMs / 1000 / WINDOW_SEC) * WINDOW_SEC;
  const date = new Date(windowStart * 1000);
  const datetime = amzDate(date);
  const day = datetime.slice(0, 8);
  const scope = `${day}/${REGION}/${SERVICE}/aws4_request`;
  const path = `/${enc(BUCKET_NAME)}/${encPath(key)}`; // path-style, as configured for R2

  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${ACCESS_KEY}/${scope}`],
    ["X-Amz-Date", datetime],
    ["X-Amz-Expires", String(WINDOW_SEC + GRACE_SEC)],
    ["X-Amz-SignedHeaders", "host"],
  ]
    .map(([k, v]) => `${enc(k)}=${enc(v)}`)
    .sort()
    .join("&");

  const canonicalRequest = ["GET", path, query, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", datetime, scope, sha256hex(canonicalRequest)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${SECRET_KEY}`, day), REGION), SERVICE), "aws4_request");
  const signature = crypto.createHmac("sha256", signingKey).update(stringToSign).digest("hex");

  return `${ENDPOINT}${path}?${query}&X-Amz-Signature=${signature}`;
}

// URL for one stored object (kept async for compatibility with existing callers)
const generatePresignedUrl = async (s3Key) => {
  if (!s3Key || typeof s3Key !== "string" || !s3Key.trim()) return null;
  try {
    if (PUBLIC_BASE) return `${PUBLIC_BASE}/${encPath(s3Key)}`;
    if (!ACCESS_KEY || !SECRET_KEY || !ENDPOINT || !BUCKET_NAME) {
      console.error("R2 credentials/endpoint not configured; cannot sign photo URL");
      return null;
    }
    return presign(s3Key);
  } catch (error) {
    console.error("Error generating photo URL:", error);
    return null;
  }
};

// Attach s3Url / mediumUrl / thumbnailUrl to an array of photo documents
const generatePresignedUrlsForPhotos = async (photos) => {
  if (!photos || photos.length === 0) return [];
  const out = await Promise.all(
    photos.map(async (photo) => {
      if (!photo || typeof photo !== "object") return null;
      const [s3Url, thumbnailUrl, mediumUrl] = await Promise.all([
        generatePresignedUrl(photo.s3Key),
        photo.thumbnailKey ? generatePresignedUrl(photo.thumbnailKey) : null,
        photo.mediumKey ? generatePresignedUrl(photo.mediumKey) : null,
      ]);
      return {
        ...(photo.toObject ? photo.toObject() : photo),
        s3Url,
        thumbnailUrl,
        mediumUrl,
        fullUrl: s3Url,
      };
    })
  );
  return out.filter(Boolean);
};

module.exports = {
  generatePresignedUrl,
  generatePresignedUrlsForPhotos,
  _presign: presign, // exported for tests
};
