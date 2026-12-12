"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = {
  href: string;
  label: string;
  icon?: string;
  /** Short line under the label in the phone menu. */
  hint?: string;
  /** Only in the phone menu (e.g. "Your cart"). */
  mobileOnly?: boolean;
  /** Extra bit shown in the phone-menu row (e.g. cart count). */
  badge?: ReactNode;
  /** Highlight as a "featured" link (e.g. Academy). */
  featured?: boolean;
};

/**
 * Header + phone drawer shared by every Willary STEM site (main, Academy…).
 * The drawer is a sibling of <header> because the header's backdrop-filter
 * would otherwise trap fixed-position children.
 */
export default function NavShell({
  brand,
  brandHref = "/",
  links,
  more,
  moreLabel = "More",
  actions,
  cta,
  drawerFoot,
  className = "",
}: {
  brand: ReactNode;
  brandHref?: string;
  links: NavItem[];
  more?: NavItem[];
  moreLabel?: string;
  actions?: ReactNode;
  cta?: { href: string; label: string; badge?: string };
  drawerFoot?: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLLIElement>(null);

  // Any navigation (menu link, CTA, logo, back button…) closes the menus.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
    setMoreOpen(false);
  }

  // Phone drawer open: lock page scroll, close on Escape, focus the panel.
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const mq = window.matchMedia("(min-width: 1025px)");
    const onMq = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onMq);
    panelRef.current?.focus();
    const toggle = toggleRef.current;
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
      toggle?.focus({ preventScroll: true });
    };
  }, [open]);

  // Desktop "More" dropdown: close on outside click / Escape.
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const isCurrent = (href: string) => {
    if (href.startsWith("http") || href.includes("#")) return false;
    if (href === "/" || href === brandHref) return pathname === href;
    // A more specific link in the menu (e.g. /shop/cart) wins over its parent.
    const all = [...links, ...(more ?? [])].map((l) => l.href);
    if (all.some((h) => h !== href && h.startsWith(href + "/") && pathname.startsWith(h))) return false;
    return pathname === href || pathname.startsWith(href + "/");
  };
  const close = () => setOpen(false);
  const desktop = links.filter((l) => !l.mobileOnly);
  const moreCurrent = (more ?? []).some((m) => isCurrent(m.href));

  return (
    <>
      <header className={`site-header ${className}`}>
        <div className="container nav">
          <Link className="brand" href={brandHref} onClick={close}>
            {brand}
          </Link>
          <nav aria-label="Main">
            <ul className="nav-links">
              {desktop.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={item.featured ? "nav-featured" : undefined}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {more && more.length > 0 && (
                <li className={`nav-more${moreOpen ? " is-open" : ""}`} ref={moreRef}>
                  <button
                    type="button"
                    className={moreCurrent ? "is-current" : undefined}
                    aria-expanded={moreOpen}
                    aria-haspopup="true"
                    onClick={() => setMoreOpen((v) => !v)}
                  >
                    {moreLabel}
                    <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden>
                      <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <ul className="nav-more__menu">
                    {more.map((m) => (
                      <li key={m.href}>
                        <Link
                          href={m.href}
                          aria-current={isCurrent(m.href) ? "page" : undefined}
                          onClick={() => setMoreOpen(false)}
                        >
                          {m.icon && <span aria-hidden>{m.icon}</span>}
                          <span>
                            {m.label}
                            {m.hint && <small>{m.hint}</small>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              )}
            </ul>
          </nav>
          <div className="nav-actions">
            {actions}
            {cta && (
              <Link className="btn btn--primary always nav-cta" href={cta.href} onClick={close}>
                {cta.label}
                {cta.badge && (
                  <span className="nav-badge" aria-hidden>
                    {cta.badge}
                  </span>
                )}
              </Link>
            )}
            <button
              ref={toggleRef}
              className={`nav-toggle${open ? " is-open" : ""}`}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="burger" aria-hidden>
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className={`mnav${open ? " is-open" : ""}`} aria-hidden={!open}>
        <div className="mnav__backdrop" onClick={close} />
        <div
          id="mobile-menu"
          ref={panelRef}
          className="mnav__panel"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          tabIndex={-1}
          inert={!open}
        >
          <div className="mnav__top">
            <Link className="brand" href={brandHref} onClick={close}>
              {brand}
            </Link>
            <button className="mnav__close" aria-label="Close menu" onClick={close}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <nav aria-label="Mobile">
            <ul className="mnav__links">
              {links.map((item, i) => (
                <li key={item.href} style={{ ["--i" as string]: i }}>
                  <Link
                    href={item.href}
                    className={item.featured ? "is-featured" : undefined}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                    onClick={close}
                  >
                    <span className="mnav__icon" aria-hidden>
                      {item.icon}
                    </span>
                    <span className="mnav__label">
                      {item.label}
                      {item.hint && <small>{item.hint}</small>}
                    </span>
                    {item.badge}
                    <span className="mnav__chev" aria-hidden>
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {more && more.length > 0 && (
              <ul className="mnav__more" style={{ ["--i" as string]: links.length }}>
                {more.map((m) => (
                  <li key={m.href}>
                    <Link
                      href={m.href}
                      aria-current={isCurrent(m.href) ? "page" : undefined}
                      onClick={close}
                    >
                      {m.icon && <span aria-hidden>{m.icon}</span>}
                      {m.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </nav>

          {drawerFoot && (
            <div className="mnav__foot" onClick={(e) => (e.target as HTMLElement).closest("a") && close()}>
              {drawerFoot}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
