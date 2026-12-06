"use client"

import { Menu } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"

import { useTranslation } from "@/app/i18n/client"
import Drawer from "@/components/Drawer/Drawer"
import { isEventCreationFromVisible } from "@/lib/featureFlags"

import styles from "./AdminSidebar.module.css"

export default function AdminSidebar() {
  const pathname = usePathname()
  const { t } = useTranslation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const navItems = [
    { href: "/a/navigaatio", label: "Navigation" },
    { href: "/a/footeri", label: "Footer" },
    { href: "/a/sponsorit", label: "Sponsors" },
    { href: "/a/kuvat", label: "Images" },
  ]

  if (isEventCreationFromVisible()) {
    navItems.push({ href: "/a/tapahtumat", label: "Events" })
  }

  // Assuming pathname looks like "/fi/a/navigaatio" or "/en/a/navigaatio"
  // We can extract the language prefix.
  const pathParts = pathname.split("/")
  const langPrefix =
    pathParts[1] && pathParts[1] !== "a" ? `/${pathParts[1]}` : ""

  const links = (
    <nav className={styles.links} aria-label="Admin Menu">
      {navItems.map(item => {
        const href = `${langPrefix}${item.href}`
        return (
          <Link
            key={item.href}
            href={href}
            className={styles.link}
            aria-current={pathname.startsWith(href) ? "page" : undefined}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )

  return (
    <>
      <aside className={styles.sidebar}>
        <h3 className={styles.heading}>Admin Menu</h3>
        {links}
      </aside>

      {/* Narrow screens: a floating button opens the menu in a drawer. */}
      <button
        type="button"
        className={styles.fab}
        onClick={() => setDrawerOpen(true)}
        aria-haspopup="dialog"
      >
        <Menu size={18} aria-hidden /> Admin Menu
      </button>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        closeLabel={t("common.close")}
        title="Admin Menu"
      >
        {links}
      </Drawer>
    </>
  )
}
