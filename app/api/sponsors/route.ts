import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { config as authOptions } from "@/auth"
import { ConflictError } from "@/lib/dataStore"
import { saveSponsors } from "@/lib/sponsors"

function isValidSponsors(items: unknown): boolean {
  if (!Array.isArray(items)) return false
  if (items.length > 48) return false

  return items.every((item: unknown) => {
    if (!item || typeof item !== "object") return false
    if (
      !("href" in item) ||
      typeof item.href !== "string" ||
      !("src" in item) ||
      typeof item.src !== "string" ||
      !("alt" in item) ||
      typeof item.alt !== "string"
    )
      return false

    if (item.href.trim() === "" || item.src.trim() === "") return false

    return true
  })
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { items, version } = await req.json()

    if (typeof version !== "string") {
      return NextResponse.json(
        { error: "Missing version. Reload the page." },
        { status: 400 },
      )
    }

    if (!isValidSponsors(items)) {
      return NextResponse.json(
        { error: "Invalid payload format" },
        { status: 400 },
      )
    }

    const newVersion = await saveSponsors(items, version)
    return NextResponse.json({ success: true, version: newVersion })
  } catch (error) {
    if (error instanceof ConflictError) {
      return NextResponse.json(
        {
          error:
            "Someone else has saved changes after you opened this page. Reload the page to get their changes, then make your edits again.",
        },
        { status: 409 },
      )
    }
    console.error("Failed to save sponsors:", error)
    return NextResponse.json(
      { error: "Failed to save sponsors" },
      { status: 500 },
    )
  }
}
