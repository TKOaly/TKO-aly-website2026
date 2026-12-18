"use client"

import Image, { type StaticImageData } from "next/image"
import { useSession, signIn, signOut } from "next-auth/react"
import { ExternalLink, Globe, User } from "lucide-react"

import { ClientLink } from "@/app/i18n/client"
import { useMatchMediaQuery } from "@/lib/useMatchMediaQuery"
import { useToggleLanguage } from "@/lib/useToggleLanguage"
import { useParams, usePathname } from "next/navigation"
import { useState, useEffect, useRef } from "react"

import fuksiDuck from "@/app/assets/fuksi-duck.svg"
import neko from "@/app/assets/neko.svg"
import orangeCat from "@/app/assets/orange-cat.svg"
import runningMan from "@/app/assets/running-man.svg"
import sittingDuck from "@/app/assets/sitting-duck.svg"

import MobileNavbar from "./MobileNavbar"
import styles from "./Navbar.module.css"

type Lang = "fi" | "en"

/** Scroll distance (px) over which the desktop logo shrinks to half size. */
const LOGO_SHRINK_DISTANCE = 96

const MENU_OPEN_FALLBACK = 300

// Decorative mascot and tile colour for each mega menu, keyed by sectionKey().
const sectionImages: Record<
  string,
  {
    image: StaticImageData
    bg?: string
    flush?: boolean
  }
> = {
  yhdistys: { image: fuksiDuck, bg: "hsl(200 90% 72%)" },
  toiminta: { image: orangeCat, bg: "hsl(40 50% 80%)" },
  kalenteri: {
    image: runningMan,
    bg: "hsl(140 55% 72%)",
    flush: true,
  },
  fukseille: { image: sittingDuck },
  palvelut: { image: neko, bg: "hsl(310 80% 65%)" },
}

export interface NavLink {
  href: string
  labels: Record<string, string>
  external?: boolean
}

export interface NavSection {
  href: string
  labels: Record<string, string>
  descriptions: Record<string, string>
  links: NavLink[]
}

const translations: Record<Lang, Record<string, string>> = {
  fi: {
    signOut: "Kirjaudu ulos",
    signIn: "Kirjaudu",
    openMenu: "Avaa valikko",
    submenu: "Alavalikko",
    opensInNewWindow: "avautuu uuteen ikkunaan",
    switchToEnglishLabel: "Vaihda sivuston kieli englanniksi",
    switchToFinnishLabel: "Vaihda sivuston kieli suomeksi",
  },
  en: {
    signOut: "Sign out",
    signIn: "Sign in",
    openMenu: "Open menu",
    submenu: "Submenu",
    opensInNewWindow: "opens in a new window",
    switchToEnglishLabel: "Switch the site language to English",
    switchToFinnishLabel: "Switch the site language to Finnish",
  },
}

export const userNavItems: NavLink[] = [
  {
    href: "/u/muokkaa",
    labels: { fi: "Muokkaa profiilia", en: "Edit profile" },
  },
  { href: "/u/jasenmaksu", labels: { fi: "Jäsenlasku", en: "Member invoice" } },
]

export const adminNavItems: NavLink[] = [
  {
    href: "/a/navigaatio",
    labels: { fi: "Sivun hallinta", en: "Administration" },
  },
]

/** Path without the language prefix, e.g. "/fi/hallitus" -> "/hallitus". */
export function pathWithoutLang(pathname: string | null) {
  return "/" + (pathname ?? "").split("/").slice(2).join("/").replace(/\/$/, "")
}

export const isActiveLink = (link: NavLink, path: string) =>
  !link.external && link.href === path

export const isActiveSection = (section: NavSection, path: string) =>
  path === section.href || section.links.some(link => isActiveLink(link, path))

function sectionKey(section: NavSection) {
  return (section.labels.fi || section.labels.en)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
}

function Navbar({
  items,
  disabledRoutes = [],
}: {
  items: NavSection[]
  disabledRoutes?: string[]
}) {
  const { data: session, status } = useSession()
  const params = useParams()
  const lang: Lang = params?.lang === "en" ? "en" : "fi"
  const path = pathWithoutLang(usePathname())
  const isMobileView = useMatchMediaQuery("lg")
  const toggleLanguage = useToggleLanguage(lang)

  const [hidden, setHidden] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const lastScrollY = useRef(0)
  const navRef = useRef<HTMLElement>(null)
  const toggleRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const logoRef = useRef<HTMLImageElement>(null)
  // The mega menu waiting for the logo to shrink before it opens.
  const [pendingId, setPendingId] = useState<string | null>(null)
  // Only a menu opened from the closed state animates in; switching between
  // open menus does not replay the animation.
  const [animateMenu, setAnimateMenu] = useState(true)

  /** Shrinks the logo first and opens the mega menu once that is done. */
  const openMegaMenu = (id: string) => {
    const logoScale = parseFloat(
      navRef.current?.style.getPropertyValue("--logo-scale") || "1",
    )
    // Another mega menu is open, or the logo is already small: no wait.
    if (megaOpen || logoScale <= 0.5) {
      setPendingId(null)
      setAnimateMenu(!megaOpen)
      setOpenId(id)
      return
    }
    setPendingId(id)
  }

  useEffect(() => {
    if (pendingId === null) return
    const logo = logoRef.current
    const open = () => {
      setPendingId(null)
      setAnimateMenu(true)
      setOpenId(pendingId)
    }
    const onTransitionEnd = (event: TransitionEvent) => {
      if (event.target === logo && event.propertyName === "transform") open()
    }
    const fallback = window.setTimeout(open, MENU_OPEN_FALLBACK)
    logo?.addEventListener("transitionend", onTransitionEnd)
    return () => {
      window.clearTimeout(fallback)
      logo?.removeEventListener("transitionend", onTransitionEnd)
    }
  }, [pendingId])

  useEffect(() => {
    // The desktop logo shrinks linearly from x1 at the top to x0.5 after
    // LOGO_SHRINK_DISTANCE px of scrolling (see .logo in Navbar.module.css).
    const updateLogoScale = () => {
      const progress = Math.min(
        Math.max(window.scrollY, 0) / LOGO_SHRINK_DISTANCE,
        1,
      )
      navRef.current?.style.setProperty(
        "--logo-scale",
        String(1 - progress / 2),
      )
    }

    const handleScroll = () => {
      updateLogoScale()
      const currentScrollY = window.scrollY
      const isAtBottom =
        window.innerHeight + currentScrollY >= document.body.scrollHeight - 10

      if (isAtBottom) {
        setHidden(false)
      } else if (currentScrollY > lastScrollY.current && currentScrollY > 80) {
        setHidden(true)
      } else {
        setHidden(false)
      }
      lastScrollY.current = currentScrollY
    }

    updateLogoScale()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setPendingId(null)
      if (openId === null) return
      const id = openId
      setOpenId(null)
      toggleRefs.current[id]?.focus()
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setPendingId(null)
        setOpenId(null)
      }
    }

    document.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [openId])

  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpenId(null))
    return () => cancelAnimationFrame(frame)
  }, [isMobileView])

  const t = (key: string) => translations[lang][key] || key

  const otherLangCode = lang === "fi" ? "EN" : "FI"
  const otherLangAriaLabel =
    lang === "fi" ? t("switchToEnglishLabel") : t("switchToFinnishLabel")

  const userMenuId = "navbar-menu-user"
  const megaOpen = openId !== null && openId !== "user"
  const logoCompact = megaOpen || pendingId !== null

  return (
    <nav
      ref={navRef}
      className={`${styles.navbar} ${hidden ? styles.hidden : ""} ${logoCompact ? styles.logoCompact : ""}`}
    >
      <ClientLink href="/" className={styles.logoLink}>
        <Image
          ref={logoRef}
          src="/logo-yellow-on-black.png"
          className={styles.logo}
          width={116}
          height={116}
          alt="TKO-aly logo"
          loading="eager"
        />
      </ClientLink>

      {!isMobileView && (
        <>
          <div
            className={`${styles.megaMenuBackdrop} ${megaOpen ? styles.megaMenuBackdropVisible : ""}`}
            aria-hidden="true"
          />
          <ul className={styles.primaryList}>
            {items.map(section => {
              const id = sectionKey(section)
              const panelId = `navbar-menu-${id}`
              const isOpen = openId === id
              return (
                <li
                  key={id}
                  className={`${styles.navItem} ${isOpen ? styles.open : ""}`}
                  onPointerEnter={event => {
                    if (event.pointerType === "mouse") openMegaMenu(id)
                  }}
                  onPointerLeave={event => {
                    if (event.pointerType !== "mouse") return
                    setPendingId(null)
                    setOpenId(current => (current === id ? null : current))
                  }}
                  onBlur={event => {
                    if (event.currentTarget.contains(event.relatedTarget))
                      return
                    setOpenId(current => (current === id ? null : current))
                  }}
                >
                  <div
                    className={`${styles.sectionHeading} ${isActiveSection(section, path) ? styles.activeSection : ""}`}
                  >
                    <ClientLink
                      href={section.href}
                      className={`${styles.dropdownToggle} ${styles.sectionLink}`}
                      aria-current={path === section.href ? "page" : undefined}
                      onClick={() => setOpenId(null)}
                    >
                      {section.labels[lang]} <span aria-hidden>▼</span>
                    </ClientLink>
                    <button
                      type="button"
                      className={`${styles.dropdownToggle} ${styles.sectionToggle}`}
                      aria-label={`${t("submenu")}: ${section.labels[lang]}`}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      ref={el => {
                        toggleRefs.current[id] = el
                      }}
                      onClick={() => {
                        if (openId === id) {
                          setPendingId(null)
                          setOpenId(null)
                        } else {
                          openMegaMenu(id)
                        }
                      }}
                    >
                      <span aria-hidden>▼</span>
                    </button>
                  </div>
                  <div
                    id={panelId}
                    className={`${styles.megaMenu} ${isOpen ? styles.megaMenuOpen : ""} ${isOpen && animateMenu ? styles.megaMenuAnimated : ""}`}
                    data-section={id}
                    hidden={!isOpen}
                  >
                    <div className={styles.megaMenuInner}>
                      {sectionImages[id] && (
                        <div
                          className={`${styles.megaMenuImage} ${sectionImages[id].flush ? styles.megaMenuImageFlush : ""}`}
                          style={
                            {
                              "--tile-bg": sectionImages[id].bg,
                            } as React.CSSProperties
                          }
                        >
                          <Image src={sectionImages[id].image} alt="" />
                        </div>
                      )}
                      <ul className={styles.megaMenuLinks}>
                        {section.links.map(link => (
                          <li key={link.href}>
                            <ClientLink
                              href={link.href}
                              aria-current={
                                isActiveLink(link, path) ? "page" : undefined
                              }
                              target={link.external ? "_blank" : undefined}
                              rel={
                                link.external
                                  ? "noopener noreferrer"
                                  : undefined
                              }
                              onClick={() => setOpenId(null)}
                            >
                              {link.labels[lang]}
                              {link.external && (
                                <>
                                  {" "}
                                  <ExternalLink
                                    height={16}
                                    width={16}
                                    aria-hidden
                                  />
                                  <span className="srOnly">
                                    ({t("opensInNewWindow")})
                                  </span>
                                </>
                              )}
                            </ClientLink>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          <ul
            className={`${styles.secondaryActionList} ${status === "loading" ? styles.authLoading : ""}`}
          >
            <li>
              <button
                type="button"
                className={`${styles.dropdownToggle} ${styles.langButton}`}
                aria-label={otherLangAriaLabel}
                onClick={toggleLanguage}
              >
                <Globe size={18} aria-hidden />
                {otherLangCode}
              </button>
            </li>
            {session ? (
              <li
                className={`${styles.navItem} ${openId === "user" ? styles.open : ""}`}
                onMouseEnter={() => setOpenId("user")}
                onMouseLeave={() =>
                  setOpenId(current => (current === "user" ? null : current))
                }
              >
                <button
                  type="button"
                  title={t("openMenu")}
                  className={styles.whiteButton}
                  aria-expanded={openId === "user"}
                  aria-controls={userMenuId}
                  aria-haspopup="true"
                  ref={el => {
                    toggleRefs.current.user = el
                  }}
                  onClick={() =>
                    setOpenId(current => (current === "user" ? null : "user"))
                  }
                >
                  <User height={24} width={24} />
                </button>
                <ul
                  id={userMenuId}
                  className={`${styles.dropdownMenu} ${openId === "user" ? styles.dropdownMenuOpen : ""}`}
                  hidden={openId !== "user"}
                >
                  {userNavItems
                    .filter(item => !disabledRoutes.includes(item.href))
                    .map(item => (
                      <li key={item.href}>
                        <ClientLink
                          href={item.href}
                          onClick={() => setOpenId(null)}
                        >
                          {item.labels[lang]}
                        </ClientLink>
                      </li>
                    ))}
                  {session?.user &&
                    (session.user as { admin?: boolean })?.admin &&
                    adminNavItems.map(item => (
                      <li key={item.href}>
                        <ClientLink
                          href={item.href}
                          onClick={() => setOpenId(null)}
                        >
                          {item.labels[lang]}
                        </ClientLink>
                      </li>
                    ))}
                  <li>
                    <ClientLink
                      href="#"
                      onClick={() => {
                        setOpenId(null)
                        signOut()
                      }}
                    >
                      {t("signOut")}
                    </ClientLink>
                  </li>
                </ul>
              </li>
            ) : (
              <li>
                <button
                  type="button"
                  className={styles.signInButton}
                  onClick={() => signIn("tkoaly")}
                >
                  {t("signIn")}
                </button>
              </li>
            )}
          </ul>
        </>
      )}

      {isMobileView && (
        <div className={styles.mobileSlot}>
          <MobileNavbar items={items} disabledRoutes={disabledRoutes} />
        </div>
      )}
    </nav>
  )
}

export default Navbar
