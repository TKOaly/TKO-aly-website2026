import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { revalidateTag, unstable_cache } from "next/cache"

import { BUCKET, ensureDevBucket, s3 } from "@/lib/s3"

/**
 * Admin editable site data. It is stored in S3 as data/<name>.json so that it
 * survives redeploys. The files in the repository's data/ folder are only the
 * defaults, used until the data has been saved for the first time.
 */
type DataName = "navbar" | "footer" | "sponsors"

const getKey = (name: DataName) => `data/${name}.json`

async function readDefault(name: DataName) {
  const path = join(process.cwd(), "data", `${name}.json`)
  return JSON.parse(await readFile(path, "utf8"))
}

/**
 * Reads the current data, bypassing the cache. Throws if S3 cannot be reached,
 * so that the admin pages never offer the defaults for editing and then let
 * them overwrite the saved data.
 */
export async function readData(name: DataName) {
  await ensureDevBucket()

  try {
    const object = await s3.send(
      new GetObjectCommand({ Bucket: BUCKET, Key: getKey(name) }),
      { abortSignal: AbortSignal.timeout(3000) },
    )
    return JSON.parse(await object.Body!.transformToString())
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") {
      return readDefault(name)
    }
    throw error
  }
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

export async function saveData(name: DataName, data: unknown): Promise<void> {
  try {
    await ensureDevBucket()
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: getKey(name),
        Body: JSON.stringify(data, null, 2),
        ContentType: "application/json",
      }),
    )
    revalidateTag(name, "")
  } catch (error) {
    console.error(`Error saving ${getKey(name)}:`, error)
    throw new Error(`Failed to save ${name} data`)
  }
}
