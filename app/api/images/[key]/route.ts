import { NextResponse } from "next/server"

import { getImage, IMAGE_KEY_PATTERN } from "@/lib/images"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params

  if (!IMAGE_KEY_PATTERN.test(key)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  try {
    const image = await getImage(key)

    if (!image) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const headers = new Headers({
      "Content-Type": image.contentType,
      // Keys are random and never reused, so the content never changes.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    })
    if (image.contentLength !== undefined) {
      headers.set("Content-Length", String(image.contentLength))
    }
    if (image.etag) headers.set("ETag", image.etag)

    return new Response(image.body, { headers })
  } catch (error) {
    console.error("Failed to read image:", error)
    return NextResponse.json({ error: "Failed to read image" }, { status: 500 })
  }
}
