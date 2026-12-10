# TKO-aly-website2026

This is a [Next.js](https://nextjs.org) project.

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3385](http://localhost:3385) with your browser to see the result.

## Pages

Public pages are Markdown files in `content/<slug>/`, rendered by `app/[lang]/(public)/[...slug]/page.tsx`:

| File         | Language |
| ------------ | -------- |
| `page.md`    | Finnish  |
| `page.en.md` | English  |

A page without a translation shows the Finnish file with a notice. Add `devOnly: true` to the front matter to hide a page outside `APP_ENV=dev`. New pages must also be added to the navbar (`data/navbar.json`) to appear in the menu and prev/next navigation.
