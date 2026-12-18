"use client"

import { useLayoutEffect, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import styles from "./TableOfContents.module.css"

type TocItem = {
  id: string
  text: string
  level: number
  children: TocItem[]
}

function collectHeadings(): TocItem[] {
  const mainContent = document.getElementById("main-content")
  if (!mainContent) return []

  const headingElements = mainContent.querySelectorAll("h1, h2, h3")
  const tocItems: TocItem[] = []

  headingElements.forEach(heading => {
    const level = parseInt(heading.tagName.replace("H", ""), 10)
    const text = heading.textContent || ""
    const id = heading.id
    if (!id || !text) return

    const item: TocItem = { id, text, level, children: [] }

    if (level === 1) {
      tocItems.push(item)
      return
    }

    const lastRoot = tocItems[tocItems.length - 1]

    if (level === 2) {
      if (lastRoot && lastRoot.level === 1) {
        lastRoot.children.push(item)
      } else {
        tocItems.push(item)
      }
      return
    }

    if (level === 3) {
      if (lastRoot?.level === 1 && lastRoot.children.length > 0) {
        lastRoot.children[lastRoot.children.length - 1].children.push(item)
      } else if (lastRoot && lastRoot.level === 2) {
        lastRoot.children.push(item)
      } else if (lastRoot) {
        lastRoot.children.push(item)
      } else {
        tocItems.push(item)
      }
    }
  })

  return tocItems
}

const ACTIVE_LINK_LEAD = 5

export default function TableOfContents({
  inDrawer = false,
}: {
  inDrawer?: boolean
} = {}) {
  const [items, setItems] = useState<TocItem[]>([])
  const [collected, setCollected] = useState(false)
  const [activeId, setActiveId] = useState<string>("")
  const [manual, setManual] = useState<Record<string, boolean>>({})
  const pathname = usePathname()
  const navRef = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      setItems(collectHeadings())
      setCollected(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [pathname])

  useEffect(() => {
    if (items.length === 0) return

    const mainContent = document.getElementById("main-content")
    if (!mainContent) return

    const headings = Array.from(mainContent.querySelectorAll("h1, h2, h3"))

    const handleScroll = () => {
      let currentActiveId = ""

      for (const heading of headings) {
        const top = heading.getBoundingClientRect().top
        if (top >= 0 && top < window.innerHeight * 0.4) {
          currentActiveId = heading.id
          break
        } else if (top < 0) {
          currentActiveId = heading.id
        }
      }

      if (currentActiveId && currentActiveId !== activeId) {
        setActiveId(currentActiveId)
      }
    }

    handleScroll()

    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [items, activeId])

  // Keep the list as tall as it has been (all accordions start open), so
  // collapsing an accordion leaves the box the same size instead of
  // shrinking it.
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    nav.style.minHeight = ""
    let tallest = 0
    const observer = new ResizeObserver(() => {
      const height = nav.getBoundingClientRect().height
      if (height <= tallest) return
      tallest = height
      nav.style.minHeight = `${height}px`
    })
    observer.observe(nav)
    return () => observer.disconnect()
  }, [items])

  // Keep the active link visible when the ToC itself is scrollable. Scroll the
  // container directly (scrollIntoView would also scroll the page), and wait
  // until the active link has settled so fast page scrolling doesn't make the
  // ToC jump around.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const link = navRef.current?.querySelector<HTMLElement>(
        `.${styles.active}`,
      )
      if (!link) return

      let container: HTMLElement | null = link.parentElement
      while (
        container &&
        !/(auto|scroll)/.test(getComputedStyle(container).overflowY)
      ) {
        container = container.parentElement
      }
      if (!container) return

      const containerRect = container.getBoundingClientRect()
      const linkRect = link.getBoundingClientRect()
      const item = link.closest("li")
      const neighbour = item?.nextElementSibling ?? item?.previousElementSibling
      const itemStep =
        item && neighbour
          ? Math.abs(
              neighbour.getBoundingClientRect().top -
                item.getBoundingClientRect().top,
            )
          : linkRect.height
      const lead = Math.min(
        ACTIVE_LINK_LEAD * itemStep,
        (containerRect.height - linkRect.height) / 2,
      )
      let delta = 0
      if (linkRect.top < containerRect.top) {
        delta = linkRect.top - containerRect.top - lead
      } else if (linkRect.bottom > containerRect.bottom) {
        delta = linkRect.bottom - containerRect.bottom + lead
      }
      if (delta === 0) return

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches
      container.scrollTo({
        top: container.scrollTop + delta,
        behavior: reduceMotion ? "auto" : "smooth",
      })
    }, 150)

    return () => window.clearTimeout(timeout)
  }, [activeId])

  const renderLink = (item: TocItem) => (
    <a
      href={`#${item.id}`}
      title={item.text}
      className={`${styles.tocLink} ${activeId === item.id ? styles.active : ""}`}
    >
      <span className={styles.tocText}>{item.text}</span>
    </a>
  )

  const renderItem = (item: TocItem) => {
    if (item.children.length === 0) {
      return (
        <li key={item.id} className={styles.tocItemParent}>
          {renderLink(item)}
        </li>
      )
    }

    const open = manual[item.id] ?? true
    const panelId = `toc-${item.id}`
    return (
      <li key={item.id} className={styles.tocItemParent}>
        <button
          type="button"
          className={`${styles.tocLink} ${styles.tocToggle}`}
          aria-expanded={open}
          aria-controls={panelId}
          title={item.text}
          onClick={() =>
            setManual(current => ({ ...current, [item.id]: !open }))
          }
        >
          <span aria-hidden className={styles.chevron}>
            {open ? "−" : "+"}
          </span>
          <span className={styles.tocText}>{item.text}</span>
        </button>
        <ul id={panelId} className={styles.tocListNested} hidden={!open}>
          {item.children.map(child => (
            <li key={child.id} className={styles.tocItemChild}>
              {renderLink(child)}
            </li>
          ))}
        </ul>
      </li>
    )
  }

  const renderTree = (nodes: TocItem[]) =>
    nodes.map(node =>
      node.level === 1 ? (
        <li key={node.id} className={styles.tocItemParent}>
          <p className={styles.tocTitle} title={node.text}>
            {node.text}
          </p>
          {node.children.length > 0 && (
            <ul className={styles.tocListNested}>
              {node.children.map(renderItem)}
            </ul>
          )}
        </li>
      ) : (
        renderItem(node)
      ),
    )

  return (
    <aside
      className={`${styles.toc} ${inDrawer ? styles.inDrawer : ""}`}
      aria-hidden={collected && items.length === 0}
    >
      {!collected && (
        <div className={styles.skeleton} aria-hidden>
          {[0, 1, 2, 3, 4].map(i => (
            <span key={i} className={styles.skeletonLine} />
          ))}
        </div>
      )}
      {items.length > 0 && (
        <nav ref={navRef} aria-label="table of contents">
          <ul className={styles.tocList}>{renderTree(items)}</ul>
        </nav>
      )}
    </aside>
  )
}
