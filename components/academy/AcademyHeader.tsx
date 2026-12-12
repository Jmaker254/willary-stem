"use client";

import Link from "next/link";
import NavShell, { type NavItem } from "@/components/site/NavShell";
import { academyHref, mainHref } from "@/lib/sites";
import { waHref } from "@/lib/whatsapp";

export default function AcademyHeader({ phone }: { phone?: string }) {
  const links: NavItem[] = [
    { href: academyHref("/#classes"), label: "Classes", icon: "📚", hint: "Upcoming classes & booking" },
    { href: academyHref("/#learn"), label: "What they learn", icon: "🤖" },
    { href: academyHref("/#how"), label: "How it works", icon: "🧭" },
    { href: academyHref("/#faq"), label: "Questions", icon: "💡" },
    { href: academyHref("/learn"), label: "My classes", icon: "🎒", hint: "Notes & files for enrolled students" },
    { href: academyHref("/call"), label: "Book a free call", icon: "📞", mobileOnly: true, featured: true },
    { href: mainHref("/"), label: "Willary STEM home", icon: "🏠", hint: "Lab, shop, events, impact", mobileOnly: true },
  ];

  const brand = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mark-img" src="/brand/w-mark.png" alt="" width={38} height={38} />
      <span className="brand-name">Willary STEM</span>
      <span className="brand-tag">Academy</span>
    </>
  );

  return (
    <NavShell
      className="site-header--sub site-header--academy"
      brand={brand}
      brandHref={academyHref("/")}
      links={links}
      actions={
        <Link className="nav-home-link" href={mainHref("/")}>
          ← willarystem.com
        </Link>
      }
      cta={{ href: academyHref("/call"), label: "Book a free call" }}
      drawerFoot={
        <>
          <Link href={academyHref("/#classes")} className="mnav__wrc">
            <span className="mnav__wrc-tag">Join</span>
            <strong>Book a class</strong>
            <span>See upcoming classes and reserve a place →</span>
          </Link>
          <div className="mnav__quick">
            <Link href={academyHref("/call")} className="btn btn--primary">
              Free call
            </Link>
            {phone && (
              <a
                className="btn btn--ghost"
                href={waHref(phone, "Hi Willary STEM! I'd like to ask about classes.")}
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
