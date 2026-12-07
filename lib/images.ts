import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { randomUUID } from "node:crypto"

import { isDevEnv } from "@/lib/featureFlags"

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

const BUCKET = process.env.MINIO_BUCKET ?? "website"

const globalForS3 = globalThis as unknown as { s3?: S3Client }

const s3 =
  globalForS3.s3 ??
  new S3Client({
    endpoint: process.env.MINIO_ENDPOINT,
    region: process.env.MINIO_REGION ?? "garage",
    // Garage and MinIO expect /<bucket>/<key> instead of <bucket>.<host>
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY ?? "",
      secretAccessKey: process.env.MINIO_SECRET_KEY ?? "",
    },
  })

if (process.env.NODE_ENV !== "production") globalForS3.s3 = s3

/**
 * Detects the image type from the file's magic bytes. The type the browser
 * sends is user controlled, so it is not trusted. SVG is left out on purpose
 * because it can carry scripts.
 */
export function sniffImageType(
  bytes: Uint8Array,
): { contentType: string; ext: string } | null {
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b)

  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    return { contentType: "image/png", ext: "png" }
  }
  if (startsWith(0xff, 0xd8, 0xff)) {
    return { contentType: "image/jpeg", ext: "jpg" }
  }
  if (startsWith(0x47, 0x49, 0x46, 0x38)) {
    return { contentType: "image/gif", ext: "gif" }
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    startsWith(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { contentType: "image/webp", ext: "webp" }
  }
  return null
}

let bucketReady = false

/**
 * In dev the bucket does not exist yet, so create it. In production the bucket
 * is provisioned by hand. Images are served through /api/images/<key>, so the
 * bucket itself can stay private.
 */
async function ensureDevBucket() {
  if (bucketReady || !isDevEnv()) return

  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }))
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: BUCKET }))
  }

  bucketReady = true
}

/** Same-origin URL, served by app/api/images/[key]/route.ts. */
export function getPublicImageUrl(key: string) {
  return `/api/images/${key}`
}

/** Keys we create ourselves: <uuid>.<ext>. Anything else is rejected. */
export const IMAGE_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|gif|webp)$/

export async function uploadImage(
  body: Uint8Array,
  type: { contentType: string; ext: string },
) {
  await ensureDevBucket()

  const key = `${randomUUID()}.${type.ext}`

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: type.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  )

  return { key, url: getPublicImageUrl(key) }
}

export interface StoredImage {
  key: string
  url: string
  uploadedAt: string | null
}

/** Lists the newest images in the bucket (at most 200). */
export async function listImages(): Promise<StoredImage[]> {
  await ensureDevBucket()

  const result = await s3.send(
    new ListObjectsV2Command({ Bucket: BUCKET, MaxKeys: 1000 }),
  )

  return (result.Contents ?? [])
    .filter(object => object.Key)
    .sort(
      (a, b) =>
        (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0),
    )
    .slice(0, 200)
    .map(object => ({
      key: object.Key!,
      url: getPublicImageUrl(object.Key!),
      uploadedAt: object.LastModified?.toISOString() ?? null,
    }))
}

export async function getImage(key: string) {
  try {
    const object = await s3.send(
      new GetObjectCommand({ Bucket: BUCKET, Key: key }),
    )
    if (!object.Body) return null

    return {
      body: object.Body.transformToWebStream(),
      contentType: object.ContentType ?? "application/octet-stream",
      contentLength: object.ContentLength,
      etag: object.ETag,
    }
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") return null
    throw error
  }
}
