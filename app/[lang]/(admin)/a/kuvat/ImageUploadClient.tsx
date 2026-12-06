"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import Field from "@/components/Field/Field"
import Fieldset from "@/components/Fieldset/Fieldset"

export default function ImageUploadClient({
  images,
  listError,
}: {
  images: { key: string; url: string; uploadedAt: string | null }[]
  listError: boolean
}) {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!file) return

    // currentTarget is null after the first await, so keep a reference.
    const form = e.currentTarget

    setIsUploading(true)
    setError(null)

    try {
      const body = new FormData()
      body.append("image", file)

      const res = await fetch("/api/images", { method: "POST", body })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(data.error ?? "Upload failed.")
      }

      router.refresh()
      setFile(null)
      form.reset()
    } catch (err) {
      setError((err as Error).message || "Upload failed.")
    } finally {
      setIsUploading(false)
    }
  }

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(url)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
      <form onSubmit={handleSubmit}>
        <Fieldset legend="Upload image">
          <div
            style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
          >
            <Field
              required
              id="image"
              label="Image"
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              hint="PNG, JPEG, GIF or WebP, max 5 MB."
              onChange={e => setFile(e.target.files?.[0] ?? null)}
            />
            <button
              type="submit"
              disabled={!file || isUploading}
              style={{
                alignSelf: "flex-start",
                padding: "0.5rem 1rem",
                cursor: "pointer",
              }}
            >
              {isUploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </Fieldset>
      </form>

      {error && (
        <div
          role="alert"
          style={{
            padding: "1rem",
            color: "var(--color-danger)",
            border: "1px solid var(--color-danger)",
            borderRadius: "4px",
          }}
        >
          {error}
        </div>
      )}

      {listError && (
        <div
          role="alert"
          style={{
            padding: "1rem",
            color: "var(--color-danger)",
            border: "1px solid var(--color-danger)",
            borderRadius: "4px",
          }}
        >
          Could not load the image list from storage.
        </div>
      )}

      <div>
        <h2>Uploaded images</h2>
        {images.length === 0 && !listError && <p>No images yet.</p>}
        <ul style={{ listStyle: "none", padding: 0 }}>
          {images.map(image => (
            <li
              key={image.key}
              style={{
                border: "1px solid var(--color-border)",
                padding: "1rem",
                marginBottom: "1rem",
                display: "flex",
                gap: "1rem",
                alignItems: "center",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt=""
                style={{ height: "64px", width: "64px", objectFit: "contain" }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, wordBreak: "break-all" }}>
                  <a href={image.url} target="_blank" rel="noreferrer">
                    {image.url}
                  </a>
                </p>
                {image.uploadedAt && (
                  <p
                    suppressHydrationWarning
                    style={{
                      margin: 0,
                      fontSize: "0.9rem",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    {new Date(image.uploadedAt).toLocaleString("fi-FI")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => copyUrl(image.url)}
                style={{ padding: "0.25rem 0.5rem", cursor: "pointer" }}
              >
                {copied === image.url ? "Copied" : "Copy URL"}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
