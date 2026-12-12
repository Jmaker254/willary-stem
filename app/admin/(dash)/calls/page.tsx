import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import { CALL_MODES, formatNairobi } from "@/lib/academy";
import { academyHref } from "@/lib/sites";
import { countryName, formatSlot, NAIROBI } from "@/lib/call-slots";
import { TIER_LABEL } from "@/lib/lead-score";

export const dynamic = "force-dynamic";

const TABS = ["NEW", "UNCONFIRMED", "SCHEDULED", "DONE", "CANCELLED", "ALL"] as const;
type Tab = (typeof TABS)[number];

const WHERE: Record<Tab, Prisma.CallRequestWhereInput> = {
  NEW: { status: "NEW", emailConfirmedAt: { not: null } },
  UNCONFIRMED: { status: "NEW", emailConfirmedAt: null },
  SCHEDULED: { status: "SCHEDULED" },
  DONE: { status: "DONE" },
  CANCELLED: { status: "CANCELLED" },
  ALL: {},
};

const HINT: Partial<Record<Tab, string>> = {
  NEW: "Confirmed requests waiting for a time. Hottest leads first.",
  UNCONFIRMED:
    "They haven't clicked the email link yet. Usually a typo, a spam folder or someone not serious. You can still WhatsApp them or mark them confirmed.",
};

export default async function CallsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser("VIEWER");
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.status ?? "") ? (sp.status as Tab) : "NEW";
  const [rows, counts] = await Promise.all([
    prisma.callRequest.findMany({
      where: WHERE[tab],
      orderBy:
        tab === "SCHEDULED"
          ? [{ scheduledAt: "asc" }]
          : tab === "NEW"
            ? [{ score: "desc" }, { slotAt: "asc" }]
            : [{ createdAt: "desc" }],
      take: 200,
    }),
    Promise.all(TABS.map((t) => prisma.callRequest.count({ where: WHERE[t] }))),
  ]);
  const count = (t: Tab) => counts[TABS.indexOf(t)];

  return (
    <>
      <div className="admin-topbar">
        <h1>Call requests</h1>
        <a href={academyHref("/call")} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
          Open the booking page ↗
        </a>
      </div>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Parents book a free call from the Academy and confirm by email. Each request gets a score from its
        answers. Open one to see why, set the time, and they&apos;re emailed in their own time zone.
      </p>
      <div className="admin-tabs" style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <Link key={t} href={`/admin/calls?status=${t}`} className={`btn btn--sm ${t === tab ? "btn--primary" : "btn--ghost"}`}>
            {t === "NEW" ? "to schedule" : t.toLowerCase()} ({count(t)})
          </Link>
        ))}
      </div>
      {HINT[tab] && <p className="form-note">{HINT[tab]}</p>}
      <div className="panel">
        {rows.length === 0 ? (
          <p>Nothing here.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Lead</th>
                <th>Who</th>
                <th>About</th>
                <th>When (Nairobi)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const at = c.scheduledAt ?? c.slotAt;
                return (
                  <tr key={c.id}>
                    <td>
                      <span className={`badge ${c.tier === "HOT" ? "is-hot" : c.tier === "WARM" ? "is-pending" : "is-archived"}`}>
                        {TIER_LABEL[c.tier]}
                      </span>
                      <div style={{ fontSize: "0.78rem", color: "var(--body)" }}>{c.score}/100</div>
                    </td>
                    <td>
                      <Link href={`/admin/calls/${c.id}`}>{c.name}</Link>
                      <div style={{ fontSize: "0.8rem", color: "var(--body)" }}>
                        {c.country ? countryName(c.country) : "—"}
                        {c.learnerAge ? ` · child ${c.learnerAge}` : ""} · {CALL_MODES[c.mode].label}
                      </div>
                    </td>
                    <td>{c.interest}</td>
                    <td>
                      {at ? (
                        <>
                          <strong>{formatSlot(at, NAIROBI)}</strong>
                          {c.timeZone && c.timeZone !== NAIROBI && (
                            <div style={{ fontSize: "0.78rem", color: "var(--body)" }}>
                              their time {formatSlot(at, c.timeZone)}
                            </div>
                          )}
                        </>
                      ) : (
                        <span style={{ color: "var(--body)" }}>
                          {c.preferredDate ? formatNairobi(c.preferredDate, false) : "Any time"}
                        </span>
                      )}
                    </td>
                    <td>
                      <Badge value={c.status === "NEW" && !c.emailConfirmedAt ? "UNCONFIRMED" : c.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
