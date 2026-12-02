/**
 * One-off maintenance for photos uploaded before the "medium" size and cache headers existed.
 *
 *   node scripts/backfillPhotoSizes.js            # dry run: report what would change
 *   node scripts/backfillPhotoSizes.js --apply    # create medium images + set Cache-Control
 *
 * Options:
 *   --apply         actually write to R2 and MongoDB
 *   --limit=N       process at most N photos (default: all)
 *   --skip-cache    don't rewrite Cache-Control on existing objects
 *
 * Safe to re-run: photos that already have a mediumKey are skipped for resizing.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const AWS = require("aws-sdk");
const Photo = require("../model/photo");
const { createMedium, uploadProcessedImage, generateFileName, IMMUTABLE_CACHE } = require("../services/s3Service");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const SKIP_CACHE = args.includes("--skip-cache");
const LIMIT = parseInt((args.find((a) => a.startsWith("--limit=")) || "").split("=")[1], 10) || 0;

const s3 = new AWS.S3({
  accessKeyId: process.env.R2_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  s3ForcePathStyle: true,
  signatureVersion: "v4",
});
const Bucket = process.env.R2_BUCKET_NAME;

async function setCacheControl(Key) {
  const head = await s3.headObject({ Bucket, Key }).promise();
  if (head.CacheControl === IMMUTABLE_CACHE) return false;
  if (APPLY) {
    await s3
      .copyObject({
        Bucket,
        Key,
        CopySource: `${Bucket}/${encodeURIComponent(Key).replace(/%2F/g, "/")}`,
        MetadataDirective: "REPLACE",
        ContentType: head.ContentType || "image/jpeg",
        CacheControl: IMMUTABLE_CACHE,
        Metadata: head.Metadata || {},
      })
      .promise();
  }
  return true;
}

(async () => {
  await mongoose.connect(process.env.MONGO_URL.replace(/^'|'$/g, "").trim());
  const query = Photo.find({}).select("s3Key thumbnailKey mediumKey originalFileName").sort({ created_at: 1 });
  if (LIMIT) query.limit(LIMIT);
  const photos = await query;
  console.log(`${APPLY ? "APPLYING" : "DRY RUN"}: ${photos.length} photos`);

  let mediums = 0, cached = 0, failed = 0;
  for (const [i, photo] of photos.entries()) {
    try {
      if (!photo.mediumKey && photo.s3Key) {
        if (APPLY) {
          const obj = await s3.getObject({ Bucket, Key: photo.s3Key }).promise();
          const buf = await createMedium(obj.Body);
          const up = await uploadProcessedImage(buf, generateFileName(photo.originalFileName || "photo.jpg", "medium-"), "medium");
          photo.mediumKey = up.s3Key;
          await photo.save();
        }
        mediums++;
      }
      if (!SKIP_CACHE) {
        for (const key of [photo.s3Key, photo.thumbnailKey]) {
          if (key && (await setCacheControl(key))) cached++;
        }
      }
    } catch (e) {
      failed++;
      console.error(`Photo ${photo._id} failed:`, e.message);
    }
    if ((i + 1) % 25 === 0) console.log(`  ${i + 1}/${photos.length}…`);
  }

  console.log(
    `${APPLY ? "Done" : "Would do"}: ${mediums} medium images, ${cached} cache headers, ${failed} failures`
  );
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
