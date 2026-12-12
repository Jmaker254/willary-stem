"use client";

import Link from "next/link";
import CartButton from "@/components/shop/CartButton";
import { useCart } from "@/components/shop/CartProvider";
import { waHref } from "@/lib/whatsapp";
import { academyHref } from "@/lib/sites";
import NavShell, { type NavItem } from "./NavShell";

/** Main willarystem.com header. Kept short: the rest lives under "More". */
export default function Header({
  siteName,
  logoUrl,
  phone,
}: {
  siteName: string;
  logoUrl?: string;
  phone?: string;
}) {
  const { count, ready } = useCart();

  const links: NavItem[] = [
    { href: academyHref("/"), label: "Academy", icon: "🎓", hint: "Classes for kids, teens & adults", featured: true },
    { href: "/lab", label: "Lab & IoT", icon: "🔬", hint: "Robots, PCBs, IoT systems" },
    { href: "/events", label: "Events", icon: "📅" },
    { href: "/shop", label: "Shop", icon: "🛍️" },
    {
      href: "/shop/cart",
      label: "Your cart",
      icon: "🛒",
      mobileOnly: true,
      badge:
        ready && count > 0 ? (
          <span className="mnav__count" aria-label={`${count} in cart`}>
            {count}
          </span>
        ) : undefined,
    },
    { href: "/impact", label: "Impact", icon: "💙" },
    { href: "/about", label: "About", icon: "👋" },
  ];
  const more: NavItem[] = [
    { href: "/support", label: "Support us", icon: "🎁", hint: "Donate to a goal" },
    { href: "/partner", label: "Partner", icon: "🤝", hint: "Sponsors & schools" },
    { href: "/blog", label: "Blog", icon: "📰", hint: "News & stories" },
    { href: "/contact", label: "Contact", icon: "✉️", hint: "Talk to us" },
  ];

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
    <NavShell
      brand={brand}
      links={links}
      more={more}
      actions={<CartButton />}
      cta={{ href: "/wrc", label: "WRC 2027", badge: "New" }}
      drawerFoot={
        <>
          <Link href="/wrc" className="mnav__wrc">
            <span className="mnav__wrc-tag">New</span>
            <strong>WRC 2027</strong>
            <span>World Robotics Competition · Sat 13 March 2027 →</span>
          </Link>
          <div className="mnav__quick">
            <Link href="/support" className="btn btn--primary">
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
        </>
      }
    />
  );
}
