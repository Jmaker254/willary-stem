"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@prisma/client";

const LINKS = [
  { group: "Leads", items: [
    { href: "/admin", label: "Dashboard", exact: true },
    { href: "/admin/inbox", label: "Team inbox" },
    { href: "/admin/meetings", label: "Meetings" },
    { href: "/admin/submissions", label: "Submissions" },
    { href: "/admin/applications", label: "Team applications" },
    { href: "/admin/waitlist", label: "Teacher waitlist (WRC)" },
    { href: "/admin/registrations", label: "Build Fest (cancelled)" },
    { href: "/admin/cohort-bookings", label: "Class bookings" },
    { href: "/admin/calls", label: "Call requests" },
    { href: "/admin/shop-orders", label: "Shop orders" },
    { href: "/admin/subscribers", label: "Subscribers" },
  ]},
  { group: "Donations", items: [
    { href: "/admin/donations", label: "Donations" },
    { href: "/admin/content/campaigns", label: "Fundraising goals" },
  ]},
  { group: "IoT portal", items: [
    { href: "/admin/iot", label: "Clients & devices" },
  ]},
  { group: "Academy", items: [
    { href: "/admin/resources", label: "Class materials" },
    { href: "/admin/tutors", label: "Tutors" },
  ]},
  { group: "Content", items: [
    { href: "/admin/media", label: "Media library" },
    { href: "/admin/content/posts", label: "Blog & news" },
    { href: "/admin/content/cohorts", label: "Class cohorts" },
    { href: "/admin/content/products", label: "Products" },
    { href: "/admin/content/product-categories", label: "Product categories" },
    { href: "/admin/content/projects", label: "Projects" },
    { href: "/admin/content/events", label: "Events" },
    { href: "/admin/content/video-clips", label: "Video clips" },
    { href: "/admin/content/visits", label: "Community visits" },
    { href: "/admin/content/schools", label: "Schools" },
    { href: "/admin/content/wrc-tickets", label: "WRC tickets" },
    { href: "/admin/content/wrc-documents", label: "WRC documents" },
    { href: "/admin/content/openings", label: "Team openings" },
    { href: "/admin/content/sponsor-tiers", label: "Sponsor tiers (old BuildFest)" },
    { href: "/admin/content/partners", label: "Partners" },
    { href: "/admin/content/team", label: "Team" },
    { href: "/admin/content/testimonials", label: "Testimonials" },
    { href: "/admin/content/stats", label: "Stats" },
    { href: "/admin/images", label: "Page images" },
    { href: "/admin/settings", label: "Settings" },
  ]},
];

/** What team-only staff see. */
const TEAM_LINKS: typeof LINKS = [
  { group: "My work", items: [
    { href: "/admin/inbox", label: "Team inbox" },
    { href: "/admin/meetings", label: "Meetings" },
  ]},
];

export default function AdminNav({ role, teamOnly = false }: { role: Role; teamOnly?: boolean }) {
  const pathname = usePathname();
  const current = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  return (
    <nav className="admin-side">
      <Link className="brand" href={teamOnly ? "/admin/inbox" : "/admin"}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="mark-img" src="/brand/w-mark.png" alt="" width={28} height={28} /> Willary Admin
      </Link>

      {(teamOnly ? TEAM_LINKS : LINKS).map((section) => (
        <div key={section.group}>
          <div className="group-label">{section.group}</div>
          {section.items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              aria-current={current(it.href, it.exact) ? "page" : undefined}
            >
              {it.label}
            </Link>
          ))}
        </div>
      ))}

      <div>
        <div className="group-label">Account</div>
        <Link
          href="/admin/security"
          aria-current={current("/admin/security") ? "page" : undefined}
        >
          Security
        </Link>
        {role === "ADMIN" && !teamOnly && (
          <Link
            href="/admin/teams"
            aria-current={current("/admin/teams") ? "page" : undefined}
          >
            Teams
          </Link>
        )}
        {role === "ADMIN" && !teamOnly && (
          <Link
            href="/admin/users"
            aria-current={current("/admin/users") ? "page" : undefined}
          >
            Staff &amp; roles
          </Link>
        )}
      </div>

      <div className="spacer" />
      <Link href="/" target="_blank">
        View site ↗
      </Link>
    </nav>
  );
}
