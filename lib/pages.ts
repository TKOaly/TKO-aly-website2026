import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"

export type Lang = "fi" | "en"

const contentDir = join(process.cwd(), "content")
const extensions = ["md", "mdx"] as const
const slugPattern = /^[A-Za-z0-9-]+$/
const suffixPattern = (lang: Lang) => lang === "en" ? ".en" : ""

export interface ContentPage {
  slug: string
  /** Language of the file that was found; differs from the request when it falls back to Finnish. */
  lang: Lang
  /** "" for Finnish (page.md), ".en" for English (page.en.md). */
  suffix: string
  ext: (typeof extensions)[number]
  /** Repository-relative path, used for the edit link. */
  file: string
  filename: string
  category: string
  /** Category in /content, marked by (parentheses). Is only used for file-categorization and do not have any effect. */
}

function getPages(
  dir: string,
  lang: Lang,
  categories: string[],
): ContentPage[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (!entry.isDirectory()) return []

    const path = join(dir, entry.name)

    if (/^\(.+\)$/.test(entry.name)) {
      return getPages(path, lang, [...categories, entry.name])
    }

    return extensions.flatMap(ext => {
      const filename = `page${suffixPattern(lang)}.${ext}`
      const file = `content/${[...categories, entry.name].join("/")}/${filename}`

      return existsSync(join(path, filename))
        ? [
            {
              slug: entry.name,
              category: categories.join("/"),
              lang: lang,
              suffix: suffixPattern(lang),
              ext,
              file,
              filename,
            },
          ]
        : []
    })
  })
}

/** page.md is Finnish, page.en.md English; a missing translation falls back to Finnish. */
export function findPage(slug: string, lang: Lang): ContentPage | null {
  if (!slugPattern.test(slug)) return null

  const pages = getPages(contentDir, lang, [])
  console.log(pages)

  return (
    pages.find(
      page =>
        page.slug === slug &&
        existsSync(
          join(
            contentDir,
            page.category,
            page.slug,
            page.filename,
          ),
        ),
    ) ?? null
  )
}

export const isPageHref = (href: string) =>
  href.startsWith("/") && findPage(href.slice(1), "fi") !== null

export const pageSlugs = () => {
  return getPages(contentDir, "fi", []).map(page => page.slug)
}
