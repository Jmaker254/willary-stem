import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import MeetingFields from "@/components/admin/MeetingFields";
import { scheduleMeeting } from "@/actions/admin/inbox";
import { visibleLeadsWhere, MEETING_MODES, nairobiLabel } from "@/lib/inbox";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);

export default async function MeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; done?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser("VIEWER", { team: true });
  const isAdmin = user.role === "ADMIN" && !user.teamOnly;
  const { show, done } = await searchParams;
  const past = show === "past";
  const access: Prisma.MeetingWhereInput = isAdmin
    ? {}
    : { OR: [{ createdById: user.id }, { lead: await visibleLeadsWhere(user) }] };
  const cutoff = hoursAgo(3);
  const rows = await prisma.meeting.findMany({
    where: { AND: [access, past ? { OR: [{ startsAt: { lt: cutoff } }, { status: { not: "SCHEDULED" } }] } : { startsAt: { gte: cutoff }, status: "SCHEDULED" }] },
    orderBy: { startsAt: past ? "desc" : "asc" },
    take: 200,
    include: { lead: { select: { id: true, name: true, organisation: true } }, createdBy: { select: { name: true } } },
  });

  return (
    <>
      <div className="admin-topbar">
        <h1>Meetings</h1>
        <Link className="btn btn--ghost btn--sm" href="/admin/inbox">Team inbox</Link>
      </div>
      {done === "meeting-invalid" && (
        <div className="panel" style={{ borderColor: "var(--warn)" }}>Please give the meeting a title, a date and a time.</div>
      )}
      <div className="admin-filters">
        <Link href="?show=upcoming" aria-current={!past}>upcoming</Link>
        <Link href="?show=past" aria-current={past}>past &amp; cancelled</Link>
      </div>

      <div className="panel">
        {rows.length === 0 ? (
          <p>{past ? "No past meetings." : "No meetings coming up."}</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>What</th>
                  <th>With</th>
                  <th>How</th>
                  <th>Set up by</th>
                  {past && <th>Status</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td>{nairobiLabel(m.startsAt).replace(" (Nairobi time)", "")}</td>
                    <td>
                      <Link href={`/admin/meetings/${m.id}`}>{m.title}</Link>
                      {m.lead && (
                        <div style={{ fontSize: "0.75rem" }}>
                          <Link href={`/admin/inbox/${m.lead.id}`}>{m.lead.organisation || m.lead.name}</Link>
                        </div>
                      )}
                    </td>
                    <td>{m.withName || m.withEmail || "—"}</td>
                    <td>{MEETING_MODES[m.mode]?.label ?? m.mode}</td>
                    <td>{m.createdBy?.name ?? "—"}</td>
                    {past && <td>{m.status.toLowerCase()}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">Times are Nairobi time.</p>
      </div>

      <details className="panel">
        <summary><strong>Schedule a meeting that isn&apos;t from the inbox</strong></summary>
        <form action={scheduleMeeting} style={{ marginTop: 12 }}>
          <MeetingFields guestDefault={false} />
          <button className="btn btn--primary btn--sm" type="submit">Book it and alert William</button>
        </form>
      </details>
    </>
  );
}
