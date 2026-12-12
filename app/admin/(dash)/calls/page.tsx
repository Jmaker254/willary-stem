import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import { CALL_MODES, formatNairobi } from "@/lib/academy";
import { academyHref } from "@/lib/sites";

export const dynamic = "force-dynamic";

const TABS = ["NEW", "SCHEDULED", "DONE", "CANCELLED", "ALL"] as const;
type Tab = (typeof TABS)[number];

export default async function CallsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser("VIEWER");
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.status ?? "") ? (sp.status as Tab) : "NEW";
  const [rows, all] = await Promise.all([
    prisma.callRequest.findMany({
      where: tab === "ALL" ? {} : { status: tab },
      orderBy: tab === "SCHEDULED" ? { scheduledAt: "asc" } : { createdAt: "desc" },
      take: 200,
    }),
    prisma.callRequest.findMany({ select: { status: true } }),
  ]);
  const count = (s: string) => (s === "ALL" ? all.length : all.filter((c) => c.status === s).length);

  return (
    <>
      <div className="admin-topbar">
        <h1>Call requests</h1>
        <a href={academyHref("/call")} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
          Open the booking page ↗
        </a>
      </div>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Parents and learners who booked a free call from the Academy. Open one, set the agreed time (and Zoom
        link) and they get an email with the details.
      </p>
      <div className="admin-tabs" style={{ display: "flex", gap: 8, margin: "16px 0", flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/calls?status=${t}`}
            className={`btn btn--sm ${t === tab ? "btn--primary" : "btn--ghost"}`}
          >
            {t.toLowerCase()} ({count(t)})
          </Link>
        ))}
      </div>
      <div className="panel">
        {rows.length === 0 ? (
          <p>No {tab === "ALL" ? "" : tab.toLowerCase()} call requests.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Requested</th>
                <th>Who</th>
                <th>About</th>
                <th>How</th>
                <th>When</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>{c.createdAt.toISOString().slice(0, 10)}</td>
                  <td>
                    <Link href={`/admin/calls/${c.id}`}>{c.name}</Link>
                    <div style={{ fontSize: "0.8rem", color: "var(--body)" }}>
                      +{c.phone}
                      {c.learnerAge ? ` · child ${c.learnerAge}` : ""}
                    </div>
                  </td>
                  <td>{c.interest}</td>
                  <td>{CALL_MODES[c.mode].label}</td>
                  <td>
                    {c.scheduledAt ? (
                      <strong>{formatNairobi(c.scheduledAt)}</strong>
                    ) : (
                      <span style={{ color: "var(--body)" }}>
                        {[c.preferredDate && formatNairobi(c.preferredDate, false), c.preferredTime]
                          .filter(Boolean)
                          .join(", ") || "Any time"}
                      </span>
                    )}
                  </td>
                  <td>
                    <Badge value={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
