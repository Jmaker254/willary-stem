"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import CartButton from "@/components/shop/CartButton";
import { useCart } from "@/components/shop/CartProvider";
import { waHref } from "@/lib/whatsapp";

const NAV = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/about", label: "About", icon: "👋" },
  { href: "/programs", label: "Programs", icon: "🎓" },
  { href: "/lab", label: "Lab", icon: "🔬" },
  { href: "/impact", label: "Impact", icon: "💙" },
  { href: "/events", label: "Events", icon: "📅" },
  { href: "/blog", label: "Blog", icon: "📰" },
  { href: "/shop", label: "Shop", icon: "🛍️" },
  { href: "/shop/cart", label: "Your cart", icon: "🛒", mobileOnly: true },
  { href: "/partner", label: "Partner", icon: "🤝" },
  { href: "/support", label: "Support", icon: "🎁" },
  { href: "/contact", label: "Contact", icon: "✉️" },
];

export default function Header({
  siteName,
  logoUrl,
  phone,
}: {
  siteName: string;
  logoUrl?: string;
  phone?: string;
}) {
  const pathname = usePathname();
  const { count: cartCount, ready: cartReady } = useCart();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Any navigation (menu link, WRC button, logo, back button…) closes the menu.
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  // While open: lock page scroll, close on Escape, focus the panel.
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    // Close if the screen is widened to desktop while open.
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

  const isCurrent = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/shop" && pathname.startsWith("/shop/cart")) return false;
    return pathname.startsWith(href);
  };
  const close = () => setOpen(false);

  const brand = logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="brand-logo" src={logoUrl} alt={siteName} />
  ) : (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mark-img" src="/brand/w-mark.png" alt="" width={38} height={38} />
      <span className="brand-name">{siteName}</span>
    </>
  );

  return (
    <>
      <header className="site-header">
        <div className="container nav">
          <Link className="brand" href="/" onClick={close}>
            {brand}
          </Link>
          <nav aria-label="Main">
            <ul className="nav-links">
              {NAV.filter((item) => !item.mobileOnly).map((item) => (
                <li key={item.href}>
                  <Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="nav-actions">
            <CartButton />
            <Link className="btn btn--primary always nav-cta" href="/wrc" onClick={close}>
              WRC 2027
              <span className="nav-badge" aria-hidden>
                New
              </span>
            </Link>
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

      {/* Mobile / tablet drawer — a sibling of the header so it can cover the whole screen. */}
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
            <Link className="brand" href="/" onClick={close}>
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
              {NAV.map((item, i) => (
                <li key={item.href} style={{ ["--i" as string]: i }}>
                  <Link
                    href={item.href}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                    onClick={close}
                  >
                    <span className="mnav__icon" aria-hidden>
                      {item.icon}
                    </span>
                    {item.label}
                    {item.href === "/shop/cart" && cartReady && cartCount > 0 && (
                      <span className="mnav__count" aria-label={`${cartCount} in cart`}>
                        {cartCount}
                      </span>
                    )}
                    <span className="mnav__chev" aria-hidden>
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mnav__foot">
            <Link href="/wrc" className="mnav__wrc" onClick={close}>
              <span className="mnav__wrc-tag">New</span>
              <strong>WRC 2027</strong>
              <span>World Robotics Competition · Sat 13 March 2027 →</span>
            </Link>
            <div className="mnav__quick">
              <Link href="/support" className="btn btn--primary" onClick={close}>
                Support us
              </Link>
              {phone && (
                <a
                  className="btn btn--ghost"
                  href={waHref(phone, "Hi Willary STEM!")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
