"use client";

import Link from "next/link";
import NavShell, { type NavItem } from "@/components/site/NavShell";
import { iotHref, mainHref } from "@/lib/sites";
import { waHref } from "@/lib/whatsapp";

export default function IotHeader({ phone }: { phone?: string }) {
  const links: NavItem[] = [
    { href: iotHref("/#build"), label: "What we build", icon: "🛠️" },
    { href: iotHref("/#work"), label: "Our work", icon: "📡", hint: "IoT systems, robots, PCBs" },
    { href: iotHref("/#process"), label: "How we work", icon: "🧭" },
    { href: iotHref("/#portal"), label: "Client dashboard", icon: "📊", hint: "Live readings for our clients" },
    { href: iotHref("/quote"), label: "Request a quote", icon: "✉️", mobileOnly: true, featured: true },
    { href: iotHref("/dashboard"), label: "Client login", icon: "🔐", hint: "See your devices", mobileOnly: true },
    { href: mainHref("/"), label: "Willary STEM home", icon: "🏠", hint: "Academy, shop, events, impact", mobileOnly: true },
  ];

  const brand = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mark-img" src="/brand/w-mark.png" alt="" width={38} height={38} />
      <span className="brand-name">Willary STEM</span>
      <span className="brand-tag brand-tag--iot">Lab &amp; IoT</span>
    </>
  );

  return (
    <NavShell
      className="site-header--sub site-header--iot"
      brand={brand}
      brandHref={iotHref("/")}
      links={links}
      actions={
        <Link className="nav-home-link" href={iotHref("/dashboard")}>
          Client login
        </Link>
      }
      cta={{ href: iotHref("/quote"), label: "Request a quote" }}
      drawerFoot={
        <>
          <Link href={iotHref("/quote")} className="mnav__wrc">
            <span className="mnav__wrc-tag">Build</span>
            <strong>Start a project</strong>
            <span>Tell us what you need — we reply within two working days →</span>
          </Link>
          <div className="mnav__quick">
            <Link href={iotHref("/#work")} className="btn btn--primary">
              Our work
            </Link>
            {phone && (
              <a
                className="btn btn--ghost"
                href={waHref(phone, "Hi Willary STEM! I'd like to talk about an IoT / hardware project.")}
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
