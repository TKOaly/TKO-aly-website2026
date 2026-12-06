import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"

import { config as authOptions } from "@/auth"
import { MAX_IMAGE_BYTES, sniffImageType, uploadImage } from "@/lib/images"

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let file: FormDataEntryValue | null
  try {
    file = (await req.formData()).get("image")
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 })
  }

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No image provided" }, { status: 400 })
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: `Image is too large (max ${MAX_IMAGE_BYTES / 1024 / 1024} MB)` },
      { status: 413 },
    )
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = sniffImageType(bytes)

  if (!type) {
    return NextResponse.json(
      { error: "Unsupported file type. Use PNG, JPEG, GIF or WebP." },
      { status: 415 },
    )
  }

  try {
    const { url, key } = await uploadImage(bytes, type)
    return NextResponse.json({ url, key })
  } catch (error) {
    console.error("Failed to upload image:", error)
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 },
    )
  }
}
