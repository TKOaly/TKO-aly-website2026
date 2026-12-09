import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from "@aws-sdk/client-s3"

import { isDevEnv } from "@/lib/featureFlags"

export const BUCKET = process.env.MINIO_BUCKET ?? "website"

const globalForS3 = globalThis as unknown as { s3?: S3Client }

export const s3 =
  globalForS3.s3 ??
  new S3Client({
    endpoint: process.env.MINIO_URL,
    region: process.env.MINIO_REGION ?? "garage",
    // Garage and MinIO expect /<bucket>/<key> instead of <bucket>.<host>
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY ?? "",
      secretAccessKey: process.env.MINIO_SECRET_KEY ?? "",
    },
  })

if (process.env.NODE_ENV !== "production") globalForS3.s3 = s3

let bucketReady = false

/**
 * In dev the bucket does not exist yet, so create it. In production the bucket
 * is provisioned by hand.
 */
export async function ensureDevBucket() {
  if (bucketReady || !isDevEnv()) return

  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }))
  } catch {
    try {
      await s3.send(new CreateBucketCommand({ Bucket: BUCKET }))
    } catch (error) {
      // Another request created it first
      const { name } = error as { name?: string }
      if (name !== "BucketAlreadyOwnedByYou") throw error
    }
  }

  bucketReady = true
}
