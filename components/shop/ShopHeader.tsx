"use client";

import Link from "next/link";
import NavShell, { type NavItem } from "@/components/site/NavShell";
import CartButton from "./CartButton";
import { useCart } from "./CartProvider";
import { mainHref, shopHref } from "@/lib/sites";
import { waHref } from "@/lib/whatsapp";

export default function ShopHeader({
  categories,
  phone,
}: {
  categories: { slug: string; name: string }[];
  phone?: string;
}) {
  const { count, ready } = useCart();
  const links: NavItem[] = [
    { href: shopHref("/"), label: "All products", icon: "🛍️" },
    // Desktop shows the first few categories; the phone menu shows them all.
    ...categories.map((c, i) => ({
      href: shopHref(`/c/${c.slug}`),
      label: c.name,
      icon: "📦",
      mobileOnly: i >= 3,
    })),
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
    <NavShell
      className="site-header--sub site-header--shop"
      brand={brand}
      brandHref={shopHref("/")}
      links={links}
      actions={
        <>
          <Link className="nav-home-link" href={mainHref("/")}>
            ← willarystem.com
          </Link>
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
              <a
                className="btn btn--ghost"
                href={waHref(phone, "Hi Willary STEM! I have a question about the shop.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
            )}
          </div>
        </>
      }
    />
  );
}
