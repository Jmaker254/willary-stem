import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import ConfirmButton from "@/components/admin/ConfirmButton";
import MeetingFields from "@/components/admin/MeetingFields";
import { updateMeeting, cancelMeeting, completeMeeting } from "@/actions/admin/inbox";
import { canSeeLead, MEETING_MODES, nairobiLabel, nairobiParts } from "@/lib/inbox";

export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  created: "Meeting booked. William has been emailed a calendar invite.",
  updated: "Meeting updated, and the new details were emailed.",
  cancelled: "Meeting cancelled, and the cancellation was emailed.",
  done: "Saved what happened.",
  "meeting-invalid": "Please give the meeting a title, a date and a time.",
};

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser("VIEWER", { team: true });
  const { id } = await params;
  const { done } = await searchParams;
  const m = await prisma.meeting.findUnique({
    where: { id },
    include: { lead: { select: { id: true, name: true, organisation: true } }, createdBy: { select: { name: true } } },
  });
  if (!m) notFound();
  const isAdmin = user.role === "ADMIN" && !user.teamOnly;
  const allowed = isAdmin || m.createdById === user.id || (m.leadId ? await canSeeLead(user, m.leadId) : false);
  if (!allowed) notFound();
  const { date, time } = nairobiParts(m.startsAt);
  const scheduled = m.status === "SCHEDULED";

  return (
    <>
      <p style={{ marginBottom: 8 }}>
        <Link href="/admin/meetings">← Meetings</Link>
      </p>
      <div className="admin-topbar">
        <h1>{m.title}</h1>
      </div>
      {done && DONE[done] && (
        <div className="panel" style={{ borderColor: done === "meeting-invalid" ? "var(--warn)" : "var(--ok)" }}>{DONE[done]}</div>
      )}

      <div className="panel">
        <table className="admin-table">
          <tbody>
            <tr><th>When</th><td>{nairobiLabel(m.startsAt)} · {m.durationMin} min</td></tr>
            <tr><th>How</th><td>{MEETING_MODES[m.mode]?.label ?? m.mode}{m.place ? ` · ${m.place}` : ""}</td></tr>
            <tr><th>With</th><td>{[m.withName, m.withEmail].filter(Boolean).join(" · ") || "—"}</td></tr>
            {m.lead && (
              <tr><th>Lead</th><td><Link href={`/admin/inbox/${m.lead.id}`}>{m.lead.name}{m.lead.organisation ? ` · ${m.lead.organisation}` : ""}</Link></td></tr>
            )}
            <tr><th>Set up by</th><td>{m.createdBy?.name ?? "—"}</td></tr>
            <tr><th>Status</th><td>{m.status.toLowerCase()}</td></tr>
            {m.notes && <tr><th>Notes</th><td style={{ whiteSpace: "pre-wrap" }}>{m.notes}</td></tr>}
            {m.outcome && <tr><th>What happened</th><td style={{ whiteSpace: "pre-wrap" }}>{m.outcome}</td></tr>}
          </tbody>
        </table>
      </div>

      {scheduled && (
        <div className="decide-grid">
          <form className="panel" action={completeMeeting.bind(null, m.id)}>
            <h2>After the meeting</h2>
            <textarea name="outcome" rows={5} placeholder="What was agreed? Next steps?" />
            <button className="btn btn--primary btn--sm" type="submit">Mark as held</button>
          </form>
          <form className="panel" action={cancelMeeting.bind(null, m.id)}>
            <h2>Cancel</h2>
            <p className="hint">William&apos;s calendar copy is removed. Tick to tell the other person too.</p>
            <label className="decide-check">
              <input type="checkbox" name="inviteGuest" defaultChecked={!!m.withEmail} disabled={!m.withEmail} /> Email {m.withEmail ?? "them"}
            </label>
            <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message="Cancel this meeting?">Cancel meeting</ConfirmButton>
          </form>
        </div>
      )}

      {scheduled && (
        <details className="panel">
          <summary><strong>Change the time or details</strong></summary>
          <form action={updateMeeting.bind(null, m.id)} style={{ marginTop: 12 }}>
            <MeetingFields
              d={{ title: m.title, date, time, durationMin: m.durationMin, mode: m.mode, place: m.place, withName: m.withName, withEmail: m.withEmail, notes: m.notes }}
              guestDefault={!!m.withEmail}
            />
            <button className="btn btn--primary btn--sm" type="submit">Save and send the update</button>
          </form>
        </details>
      )}
    </>
  );
}
