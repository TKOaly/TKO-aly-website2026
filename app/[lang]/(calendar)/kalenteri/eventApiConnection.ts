"use server"

import type { Event } from "./types"

const baseUrl: string | undefined = process.env.EVENTS_API_BASE_URL
const secret: string = process.env.EVENT_SERVICE_TOKEN || ""

export async function getEventById(id: number): Promise<Event | undefined> {
  if (!baseUrl) {
    return undefined
  }

  const targetUrl = `${baseUrl.replace(/\/$/, "")}/api/events/${id}`
  const response = await fetch(targetUrl, {
    headers: {
      Accept: "application/json",
      "X-Token": secret,
    },
    next: { revalidate: 10 },
  })

  if (!response.ok) {
    throw new Error(
      `Failed to fetch event: ${response.status} ${response.statusText}`,
    )
  }

  return response.json()
}

// The events list is ~7 MB, over Next's 2 MB data cache limit, so it cannot use
// fetch's `next.revalidate`. Cache it in-process for a short time instead.
const LIST_TTL_MS = 30_000
const listCache = new Map<string, { at: number; data: Event[] }>()

export async function getEventList(
  fromDate?: Date,
): Promise<Event[] | undefined> {
  if (!baseUrl) {
    return undefined
  }

  const params = new URLSearchParams()

  if (fromDate) {
    params.set("fromDate", fromDate.toISOString())
  }

  const targetUrl = `${baseUrl.replace(/\/$/, "")}/api/events/list?${params}`

  const cached = listCache.get(targetUrl)
  if (cached && Date.now() - cached.at < LIST_TTL_MS) {
    return cached.data
  }

  const response = await fetch(targetUrl, {
    headers: {
      Accept: "application/json",
      "X-Token": secret,
    },
    cache: "no-store",
  })

  if (!response.ok) {
    throw new Error(
      `Failed to fetch events: ${response.status} ${response.statusText}`,
    )
  }

  const data: Event[] = await response.json()
  if (listCache.size > 50) listCache.clear()
  listCache.set(targetUrl, { at: Date.now(), data })
  return data
}
