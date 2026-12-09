import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3"
import { randomUUID } from "node:crypto"

import { BUCKET, ensureDevBucket, s3 } from "@/lib/s3"

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/**
 * Folder in the bucket. It is not part of the public key or URL. Images
 * uploaded before the folder existed are still in the bucket root.
 */
const PREFIX = "images/"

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
      Key: PREFIX + key,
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

  return (
    (result.Contents ?? [])
      .map(object => {
        const path = object.Key ?? ""
        const key = path.startsWith(PREFIX) ? path.slice(PREFIX.length) : path
        return { key, modified: object.LastModified }
      })
      // Leaves out everything else in the bucket, such as data/*.json
      .filter(({ key }) => IMAGE_KEY_PATTERN.test(key))
      .sort(
        (a, b) => (b.modified?.getTime() ?? 0) - (a.modified?.getTime() ?? 0),
      )
      .slice(0, 200)
      .map(({ key, modified }) => ({
        key,
        url: getPublicImageUrl(key),
        uploadedAt: modified?.toISOString() ?? null,
      }))
  )
}

/** Returns null if there is no object at the given path in the bucket. */
async function getObject(path: string) {
  try {
    return await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: path }))
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") return null
    throw error
  }
}

export async function getImage(key: string) {
  const object = (await getObject(PREFIX + key)) ?? (await getObject(key))
  if (!object?.Body) return null

  return {
    body: object.Body.transformToWebStream(),
    contentType: object.ContentType ?? "application/octet-stream",
    contentLength: object.ContentLength,
    etag: object.ETag,
  }
}
