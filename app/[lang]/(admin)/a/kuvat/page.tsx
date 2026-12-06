import PageHeader from "@/components/PageHeader/PageHeader"
import { getAsyncTranslation } from "@/app/i18n"
import { listImages } from "@/lib/images"
import ImageUploadClient from "./ImageUploadClient"

const ImagesPage = async ({
  params,
}: {
  params: Promise<{ lang: string }>
}) => {
  const { lang } = await params
  const { t } = await getAsyncTranslation(lang)

  let images: Awaited<ReturnType<typeof listImages>> = []
  let listError = false
  try {
    images = await listImages()
  } catch (error) {
    console.error("Failed to list images:", error)
    listError = true
  }

  return (
    <main
      id="main-content"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
        maxWidth: "800px",
        margin: "0 auto",
        padding: "2rem",
      }}
    >
      <PageHeader
        title={t("admin.images.title", { defaultValue: "Image upload" })}
        description={t("admin.images.description", {
          defaultValue:
            "Upload an image and copy its URL, for example for the sponsors list.",
        })}
      />
      <ImageUploadClient images={images} listError={listError} />
    </main>
  )
}

export default ImagesPage
