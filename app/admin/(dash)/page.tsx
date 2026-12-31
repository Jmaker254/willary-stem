import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  await requireUser();
  const { denied } = await searchParams;

  const [newSubs, pendingRegs, activeSubscribers, recent, newCalls, newApps, teachersToCheck, unowned, flagged] = await Promise.all([
    prisma.submission.count({ where: { status: "NEW" } }),
    prisma.eventRegistration.count({ where: { status: "PENDING" } }),
    prisma.subscriber.count({ where: { status: "ACTIVE" } }),
    prisma.submission.findMany({
      where: { status: { not: "SPAM" } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.callRequest.count({ where: { status: "NEW", emailConfirmedAt: { not: null } } }),
    prisma.application.count({ where: { status: "NEW" } }),
    prisma.teacherWaitlist.count({ where: { status: "PENDING" } }),
    prisma.lead.count({ where: { ownerId: null, stage: { notIn: ["AGREED", "CLOSED"] } } }),
    prisma.lead.count({ where: { flaggedAt: { not: null } } }),
  ]);

  return (
    <>
      <h1>Dashboard</h1>
      {denied && (
        <div className="panel" style={{ borderColor: "var(--warn)" }}>
          You don&apos;t have permission for that area.
        </div>
      )}

      <div className="admin-cards">
        <Link className="admin-card" href="/admin/inbox?view=flagged">
          <div className="num">{flagged}</div>
          <div className="lbl">Flagged for you</div>
        </Link>
        <Link className="admin-card" href="/admin/inbox?view=unassigned">
          <div className="num">{unowned}</div>
          <div className="lbl">Leads nobody has taken</div>
        </Link>
        <Link className="admin-card" href="/admin/calls?status=NEW">
          <div className="num">{newCalls}</div>
          <div className="lbl">Calls to schedule</div>
        </Link>
        <Link className="admin-card" href="/admin/submissions?status=NEW">
          <div className="num">{newSubs}</div>
          <div className="lbl">New submissions</div>
        </Link>
        <Link className="admin-card" href="/admin/applications?status=NEW">
          <div className="num">{newApps}</div>
          <div className="lbl">New team applications</div>
        </Link>
        <Link className="admin-card" href="/admin/waitlist?status=PENDING">
          <div className="num">{teachersToCheck}</div>
          <div className="lbl">Teachers to call (WRC waitlist)</div>
        </Link>
        <Link className="admin-card" href="/admin/registrations?status=PENDING">
          <div className="num">{pendingRegs}</div>
          <div className="lbl">Pending registrations</div>
        </Link>
        <Link className="admin-card" href="/admin/subscribers?status=ACTIVE">
          <div className="num">{activeSubscribers}</div>
          <div className="lbl">Active subscribers</div>
        </Link>
      </div>

      <div className="panel">
        <h2>Latest submissions</h2>
        {recent.length === 0 ? (
          <p>No submissions yet.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Type</th>
                <th>Name</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {recent.map((s) => (
                <tr key={s.id}>
                  <td>{s.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td>{s.type}</td>
                  <td>{s.name}</td>
                  <td>
                    <Badge value={s.status} />
                  </td>
                  <td>
                    <Link href={`/admin/submissions/${s.id}`}>Open</Link>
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
