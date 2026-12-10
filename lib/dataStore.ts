import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from "@aws-sdk/client-s3"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { revalidateTag, unstable_cache } from "next/cache"

import { BUCKET, ensureDevBucket, s3 } from "@/lib/s3"

/**
 * Admin editable site data. It is stored in S3 as settings/<name>.json so that it
 * survives redeploys. The files in the repository's data/ folder are only the
 * defaults, used until the data has been saved for the first time.
 */
type DataName = "navbar" | "footer" | "sponsors"

const getKey = (name: DataName) => `settings/${name}.json`

async function readDefault(name: DataName) {
  const path = join(process.cwd(), "data", `${name}.json`)
  return JSON.parse(await readFile(path, "utf8"))
}

export const NEW_VERSION = "new"

export class ConflictError extends Error {}

const HISTORY_LIMIT = 30

const isMissing = (error: unknown) =>
  ["NoSuchKey", "NotFound"].includes((error as { name?: string }).name ?? "")

/**
 * Reads the current data and its version (the S3 ETag), bypassing the cache.
 * Throws if S3 cannot be reached, so that the admin pages never offer the
 * defaults for editing and then let them overwrite the saved data.
 */
export async function readVersioned(name: DataName) {
  await ensureDevBucket()

  try {
    const object = await s3.send(
      new GetObjectCommand({ Bucket: BUCKET, Key: getKey(name) }),
      { abortSignal: AbortSignal.timeout(3000) },
    )
    return {
      data: JSON.parse(await object.Body!.transformToString()),
      version: object.ETag ?? NEW_VERSION,
    }
  } catch (error) {
    if (isMissing(error)) {
      return { data: await readDefault(name), version: NEW_VERSION }
    }
    throw error
  }
}

export async function readData(name: DataName) {
  return (await readVersioned(name)).data
}

/** Cached reader for the public pages. */
export function createDataReader(name: DataName) {
  const readCached = unstable_cache(() => readData(name), [`${name}-data`], {
    tags: [name],
    // A save only clears the cache of the instance that handled it
    revalidate: 60,
  })

  return async () => {
    // There is no S3 while building
    if (process.env.NEXT_PHASE === "phase-production-build") {
      return readDefault(name)
    }

    try {
      return await readCached()
    } catch (error) {
      // Handled outside the cache, so that the fallback is not cached
      console.error(`Error reading ${getKey(name)}:`, error)
      return readDefault(name)
    }
  }
}

async function getCurrentVersion(name: DataName) {
  try {
    const head = await s3.send(
      new HeadObjectCommand({ Bucket: BUCKET, Key: getKey(name) }),
    )
    return head.ETag ?? NEW_VERSION
  } catch (error) {
    if (isMissing(error)) return NEW_VERSION
    throw error
  }
}

/** Keeps a copy of the data that is about to be replaced. */
async function backup(name: DataName) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  await s3.send(
    new CopyObjectCommand({
      Bucket: BUCKET,
      CopySource: `${BUCKET}/${getKey(name)}`,
      Key: `settings/history/${name}-${timestamp}.json`,
    }),
  )
}

/** Deletes all but the newest backups. Failing here must not fail the save. */
async function pruneHistory(name: DataName) {
  try {
    const result = await s3.send(
      new ListObjectsV2Command({
        Bucket: BUCKET,
        Prefix: `settings/history/${name}-`,
      }),
    )
    // The timestamps in the names sort in time order
    const keys = (result.Contents ?? []).map(o => o.Key!).sort()
    const old = keys.slice(0, Math.max(0, keys.length - HISTORY_LIMIT))
    if (old.length === 0) return

    await s3.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: old.map(Key => ({ Key })) },
      }),
    )
  } catch (error) {
    console.error(`Error pruning history of ${name}:`, error)
  }
}

/**
 * Saves the data, but only if nobody has saved it since the caller read it
 * (expectedVersion is the version that was read). The replaced data is kept
 * under settings/history/. Returns the new version.
 *
 * The version is checked just before writing, not atomically, so two saves
 * within a few milliseconds of each other could still both succeed.
 */
export async function saveData(
  name: DataName,
  data: unknown,
  expectedVersion: string,
): Promise<string> {
  try {
    await ensureDevBucket()

    const current = await getCurrentVersion(name)
    if (current !== expectedVersion) throw new ConflictError()

    if (current !== NEW_VERSION) await backup(name)

    const result = await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: getKey(name),
        Body: JSON.stringify(data, null, 2),
        ContentType: "application/json",
      }),
    )

    await pruneHistory(name)
    revalidateTag(name, "")
    return result.ETag ?? (await getCurrentVersion(name))
  } catch (error) {
    if (error instanceof ConflictError) throw error
    console.error(`Error saving ${getKey(name)}:`, error)
    throw new Error(`Failed to save ${name} data`)
  }
}
