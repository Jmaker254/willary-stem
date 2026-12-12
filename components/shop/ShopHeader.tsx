"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import NavShell, { type NavItem } from "@/components/site/NavShell";
import CartButton from "./CartButton";
import { useCart } from "./CartProvider";
import { mainHref, shopHref } from "@/lib/sites";
import { waHref } from "@/lib/whatsapp";

function SearchBox({ className = "" }: { className?: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const q = pathname.endsWith("/search") ? params.get("q") ?? "" : "";
  return (
    <form className={`ssearch ${className}`} action={shopHref("/search")} method="get" role="search">
      <label className="sr-only" htmlFor={`q-${className || "main"}`}>
        Search the shop
      </label>
      <input
        id={`q-${className || "main"}`}
        name="q"
        type="search"
        placeholder="Search kits, boards, sensors…"
        defaultValue={q}
        key={q}
        maxLength={80}
        enterKeyHint="search"
      />
      <button type="submit" aria-label="Search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
    </form>
  );
}

export default function ShopHeader({
  categories,
  phone,
  ribbon,
}: {
  categories: { slug: string; name: string }[];
  phone?: string;
  /** Sale text for the top bar, e.g. "10% off everything · Launch sale". */
  ribbon?: string;
}) {
  const { count, ready } = useCart();
  const pathname = usePathname();
  const links: NavItem[] = [
    { href: shopHref("/"), label: "Shop home", icon: "🛍️", mobileOnly: true },
    ...categories.map((c) => ({ href: shopHref(`/c/${c.slug}`), label: c.name, icon: "📦", mobileOnly: true })),
    {
      href: shopHref("/cart"),
      label: "Your cart",
      icon: "🛒",
      mobileOnly: true,
      featured: true,
      badge:
        ready && count > 0 ? (
          <span className="mnav__count" aria-label={`${count} in cart`}>
            {count}
          </span>
        ) : undefined,
    },
    { href: mainHref("/"), label: "Willary STEM home", icon: "🏠", hint: "Academy, lab, events, impact", mobileOnly: true },
  ];

  const brand = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mark-img" src="/brand/w-mark.png" alt="" width={38} height={38} />
      <span className="brand-name">Willary STEM</span>
      <span className="brand-tag">Shop</span>
    </>
  );

  return (
    <>
      <div className="stop">
        <div className="container stop__inner">
          <p className="stop__msg">{ribbon ? <>🔥 {ribbon}</> : <>🚚 Delivery across Kenya · Order now, pay after we confirm</>}</p>
          <div className="stop__links">
            {phone && (
              <a href={waHref(phone, "Hi Willary STEM! I have a question about the shop.")} target="_blank" rel="noopener noreferrer">
                💬 WhatsApp us
              </a>
            )}
            <Link href={mainHref("/contact")}>Find a part</Link>
            <Link href={mainHref("/")}>willarystem.com</Link>
          </div>
        </div>
      </div>
      <NavShell
        className="site-header--sub site-header--shop"
        brand={brand}
        brandHref={shopHref("/")}
        links={links}
        actions={
          <>
            <SearchBox className="ssearch--desk" />
            <CartButton />
          </>
        }
        drawerFoot={
          <>
            <Link href={shopHref("/cart")} className="mnav__wrc">
              <span className="mnav__wrc-tag">{ready && count > 0 ? `${count} item${count === 1 ? "" : "s"}` : "Cart"}</span>
              <strong>Your cart</strong>
              <span>Review your items and send your order request →</span>
            </Link>
            <div className="mnav__quick">
              <Link href={mainHref("/contact")} className="btn btn--primary">
                Find a part
              </Link>
              {phone && (
                <a className="btn btn--ghost" href={waHref(phone, "Hi Willary STEM! I have a question about the shop.")} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              )}
            </div>
          </>
        }
      />
      <nav className="scats" aria-label="Shop categories">
        <div className="container scats__inner">
          <SearchBox className="ssearch--mob" />
          <ul className="scats__list">
            <li>
              <Link href={shopHref("/")} aria-current={pathname === "/" || pathname === "/shop" ? "page" : undefined}>
                All
              </Link>
            </li>
            {categories.map((c) => {
              const on = pathname.endsWith(`/c/${c.slug}`);
              return (
                <li key={c.slug}>
                  <Link href={shopHref(`/c/${c.slug}`)} aria-current={on ? "page" : undefined}>
                    {c.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </>
  );
}
