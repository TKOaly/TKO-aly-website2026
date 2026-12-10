import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { config as authOptions } from "@/auth"
import { ConflictError } from "@/lib/dataStore"
import { saveNavbar } from "@/lib/navbar"

/** A heading link is a site path ("/kalenteri") or a full web address. */
const sectionHrefPattern = /^(\/(?!\/)\S*|https?:\/\/\S+)$/

function isValidNavbar(items: unknown): boolean {
  if (!Array.isArray(items)) return false
  return items.every(section => {
    if (!section || typeof section !== "object") return false
    if (!("labels" in section) || typeof section.labels !== "object")
      return false
    if (
      !("descriptions" in section) ||
      typeof section.descriptions !== "object"
    )
      return false
    if (
      !("href" in section) ||
      typeof section.href !== "string" ||
      !sectionHrefPattern.test(section.href)
    )
      return false
    if (!("links" in section) || !Array.isArray(section.links)) return false
    return section.links.every((link: unknown) => {
      if (!link || typeof link !== "object") return false
      if (!("href" in link) || typeof link.href !== "string") return false
      if (!("labels" in link) || typeof link.labels !== "object") return false
      return true
    })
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

    if (!isValidNavbar(items)) {
      return NextResponse.json(
        {
          error:
            "Invalid payload format. Heading links must start with / or https://",
        },
        { status: 400 },
      )
    }

    const newVersion = await saveNavbar(items, version)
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
    console.error("Failed to save navbar:", error)
    return NextResponse.json(
      { error: "Failed to save navbar" },
      { status: 500 },
    )
  }
}
