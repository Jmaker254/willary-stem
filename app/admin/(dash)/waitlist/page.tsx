import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import SelectAll from "@/components/admin/SelectAll";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import { bulkWaitlist } from "@/actions/admin/waitlist";
import { WAITLIST_EVENT, getTeacherInvite, schoolKey } from "@/lib/waitlist";
import type { Prisma, WaitlistStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const STATUSES = ["ALL", "PENDING", "CONFIRMED", "CANCELLED", "SPAM"];
const LABEL: Record<string, string> = {
  ALL: "all (not spam)",
  PENDING: "to check",
  CONFIRMED: "confirmed",
  CANCELLED: "cancelled",
  SPAM: "spam",
};

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; note?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const canEdit = isAdmin || user.role === "EDITOR";
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status ?? "") ? sp.status! : "ALL";

  const where: Prisma.TeacherWaitlistWhereInput = {
    event: WAITLIST_EVENT,
    ...(status !== "ALL" ? { status: status as WaitlistStatus } : { status: { not: "SPAM" } }),
  };
  const [rows, counts, schools, invite] = await Promise.all([
    prisma.teacherWaitlist.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 }),
    Promise.all(
      (["PENDING", "CONFIRMED", "CANCELLED", "SPAM"] as const).map(async (st) => ({
        status: st as string,
        n: await prisma.teacherWaitlist.count({ where: { event: WAITLIST_EVENT, status: st } }),
      })),
    ),
    prisma.school.findMany({ select: { name: true } }),
    getTeacherInvite(),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const known = new Set(schools.map((s) => schoolKey(s.name)).filter(Boolean));
  const verified = await verifiedSet(rows.map((r) => r.email));
  const learners = rows.filter((r) => r.status === "CONFIRMED").reduce((n, r) => n + (r.learners ?? 0), 0);

  const note = sp.note ?? "";
  const invitedNote = /^invited-(\d+)-of-(\d+)$/.exec(note);

  return (
    <>
      <div className="admin-topbar">
        <h1>Teacher waitlist · WRC 2027</h1>
        <a className="btn btn--ghost btn--sm" href="/wrc/teachers" target="_blank" rel="noopener noreferrer">
          View the form
        </a>
      </div>

      {invitedNote && (
        <div className="panel" style={{ borderColor: "var(--ok)" }}>
          Invitation emailed to {invitedNote[1]} of {invitedNote[2]} ticked teachers (only confirmed teachers get it).
        </div>
      )}
      {note === "no-invite" && (
        <div className="panel" style={{ borderColor: "var(--warn)" }}>
          There&apos;s no invitation file yet. Upload it first (see below), then send it.
        </div>
      )}

      <div className="admin-cards">
        <Link className="admin-card" href="?status=PENDING">
          <div className="num">{count("PENDING")}</div>
          <div className="lbl">To check (call them)</div>
        </Link>
        <Link className="admin-card" href="?status=CONFIRMED">
          <div className="num">{count("CONFIRMED")}</div>
          <div className="lbl">Confirmed teachers</div>
        </Link>
        <Link className="admin-card" href="?status=CANCELLED">
          <div className="num">{count("CANCELLED")}</div>
          <div className="lbl">Cancelled</div>
        </Link>
      </div>

      <div className="panel">
        <strong>Invitation:</strong>{" "}
        {invite ? (
          <>
            <a href={invite.url} target="_blank" rel="noopener noreferrer">{invite.fileName ?? "invitation"}</a> is uploaded.
            New confirmations include the link, and you can email it to confirmed teachers below.
          </>
        ) : (
          <>not uploaded yet. When it&apos;s ready, upload it in{" "}
          <Link href="/admin/content/wrc-documents">WRC documents</Link> → &ldquo;Teacher invitation&rdquo;. It isn&apos;t
          shown on the public page; only teachers you send it to get the link.</>
        )}
      </div>

      <div className="admin-filters">
        {STATUSES.map((s) => (
          <Link key={s} href={`?status=${s}`} aria-current={status === s}>
            {LABEL[s]}
            {s !== "ALL" && count(s) > 0 ? ` (${count(s)})` : ""}
          </Link>
        ))}
      </div>

      {isAdmin && status === "SPAM" && count("SPAM") > 0 && (
        <form action={bulkWaitlist} style={{ marginBottom: 12 }}>
          <input type="hidden" name="op" value="purge-spam" />
          <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message={`Delete all ${count("SPAM")} spam entries for good?`}>
            Delete all spam ({count("SPAM")})
          </ConfirmButton>
        </form>
      )}

      <form className="panel" action={bulkWaitlist}>
        {rows.length === 0 ? (
          <p>No teachers here yet.</p>
        ) : (
          <>
            {canEdit && (
              <div className="admin-bulk">
                <span>With selected:</span>
                {invite && (
                  <ConfirmButton className="btn btn--primary btn--sm" message="Email the invitation to the ticked confirmed teachers?" name="op" value="invite">
                    Email the invitation
                  </ConfirmButton>
                )}
                <button className="btn btn--ghost btn--sm" type="submit" name="op" value="PENDING">Back to &ldquo;to check&rdquo;</button>
                <button className="btn btn--ghost btn--sm" type="submit" name="op" value="SPAM">Mark spam</button>
                {isAdmin && (
                  <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message="Delete the ticked teachers for good?" name="op" value="delete">
                    Delete
                  </ConfirmButton>
                )}
              </div>
            )}
            <div style={{ overflowX: "auto" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th><SelectAll /></th>
                    <th>When</th>
                    <th>Teacher</th>
                    <th>School</th>
                    <th>Phone</th>
                    <th>Checks</th>
                    <th>Learners</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.name}`} /></td>
                      <td>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                      <td>
                        <Link href={`/admin/waitlist/${r.id}`}>{r.name}</Link>
                        <div style={{ fontSize: "0.75rem", color: "var(--body)" }}>
                          {r.email} <EmailCheck ok={verified.has(r.email.toLowerCase())} />
                        </div>
                      </td>
                      <td>
                        {r.school}
                        {r.location ? <div style={{ fontSize: "0.75rem", color: "var(--body)" }}>{r.location}</div> : null}
                        {known.has(schoolKey(r.school)) && (
                          <div style={{ fontSize: "0.75rem", color: "var(--ok)" }}>✓ a school we know</div>
                        )}
                      </td>
                      <td><a href={`tel:+${r.phone}`}>+{r.phone}</a></td>
                      <td title="School checked · spoke on the phone">
                        {r.schoolChecked ? "🏫✓" : "🏫–"} {r.phoneChecked ? "📞✓" : "📞–"}
                      </td>
                      <td>{r.learners ?? "—"}</td>
                      <td>
                        <Badge value={r.status} />
                        {r.invitedAt && <div style={{ fontSize: "0.75rem", color: "var(--ok)" }}>invited</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {status === "CONFIRMED" && learners > 0 && (
              <p className="hint">Confirmed teachers say they may bring about {learners} learners in total.</p>
            )}
          </>
        )}
      </form>
    </>
  );
}
