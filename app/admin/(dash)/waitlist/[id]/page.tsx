import { requireUser } from "@/lib/auth";
import { canSeeRecord } from "@/lib/inbox";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import { saveWaitlistChecks, setWaitlistStatus, decideWaitlist, deleteWaitlist } from "@/actions/admin/waitlist";
import { confirmMessage, cancelMessage, getTeacherInvite, schoolKey } from "@/lib/waitlist";
import { waHref } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  saved: "Checks and notes saved.",
  "confirmed-emailed": "Confirmed on the waitlist, and the email was sent. Use the WhatsApp button if you'd like to message them too.",
  confirmed: "Confirmed on the waitlist (no email sent).",
  "cancelled-emailed": "Cancelled, and the email was sent.",
  cancelled: "Cancelled (no email sent).",
};

const when = (d: Date | null) => (d ? d.toISOString().replace("T", " ").slice(0, 16) : null);

export default async function WaitlistDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser("VIEWER", { team: true });
  const isAdmin = user.role === "ADMIN" && !user.teamOnly;
  // Team-only staff work on the entries in their inbox, whatever their role.
  const canEdit = isAdmin || user.role === "EDITOR" || user.teamOnly;
  const { id } = await params;
  if (!(await canSeeRecord(user, "TEACHER_WAITLIST", id))) notFound();
  const { done } = await searchParams;
  const row = await prisma.teacherWaitlist.findUnique({ where: { id } });
  if (!row) notFound();

  const [verifiedEmails, schools, invite, sameSchool] = await Promise.all([
    verifiedSet([row.email]),
    prisma.school.findMany({ select: { name: true } }),
    getTeacherInvite(),
    prisma.teacherWaitlist.findMany({
      where: { event: row.event, id: { not: row.id }, status: { not: "SPAM" }, school: { equals: row.school, mode: "insensitive" } },
      select: { id: true, name: true, status: true },
      take: 10,
    }),
  ]);
  const emailOk = verifiedEmails.has(row.email.toLowerCase());
  const knownSchool = schools.some((s) => schoolKey(s.name) && schoolKey(s.name) === schoolKey(row.school));
  const first = row.name.split(/\s+/)[0];
  const confirmText = confirmMessage(row.name, invite?.url ?? null);
  const cancelText = cancelMessage(row.name);
  const callText = `Hi ${first}, this is Willary STEM. We're calling about your request to join the teachers' waitlist for WRC 2027 (13 March 2027).`;
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(`${row.school} ${row.location ?? ""} Kenya`)}`;

  return (
    <>
      <p style={{ marginBottom: 8 }}>
        {user.teamOnly ? <Link href="/admin/inbox">← Inbox</Link> : <Link href="/admin/waitlist">← Teacher waitlist</Link>}
      </p>
      <div className="admin-topbar">
        <h1>
          {row.name} <Badge value={row.status} />
        </h1>
      </div>
      {done && DONE[done] && <div className="panel" style={{ borderColor: "var(--ok)" }}>{DONE[done]}</div>}
      {row.spamReason && (
        <div className="panel" style={{ borderColor: "#fca5a5" }}>
          <strong>Caught by the spam filter:</strong> {row.spamReason}. No email was sent. If it&apos;s real, move it back
          to <em>to check</em>.
        </div>
      )}

      <div className="panel">
        <table className="admin-table">
          <tbody>
            <tr><th>Joined</th><td>{when(row.createdAt)}</td></tr>
            <tr>
              <th>School</th>
              <td>
                {row.school}
                {row.location ? `, ${row.location}` : ""}{" "}
                <a className="btn-link" href={searchUrl} target="_blank" rel="noopener noreferrer">Look it up</a>
                {knownSchool && <div style={{ color: "var(--ok)", fontSize: "0.85rem" }}>✓ Matches a school in your Schools list</div>}
                {sameSchool.length > 0 && (
                  <div className="hint">
                    Also from this school:{" "}
                    {sameSchool.map((s, i) => (
                      <span key={s.id}>
                        {i > 0 && ", "}
                        <Link href={`/admin/waitlist/${s.id}`}>{s.name}</Link> ({s.status.toLowerCase()})
                      </span>
                    ))}
                  </div>
                )}
              </td>
            </tr>
            {row.role && <tr><th>Role</th><td>{row.role}</td></tr>}
            <tr>
              <th>Phone</th>
              <td>
                <a href={`tel:+${row.phone}`}>Call +{row.phone}</a>{" "}
                <a className="btn-link" href={waHref(row.phone, callText)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              </td>
            </tr>
            <tr>
              <th>Email</th>
              <td>
                <a href={`mailto:${row.email}`}>{row.email}</a> <EmailCheck ok={emailOk} />
                {!emailOk && <div className="hint">They haven&apos;t tapped the confirm link in our email yet.</div>}
              </td>
            </tr>
            {row.learners != null && <tr><th>Learners they may bring</th><td>{row.learners}</td></tr>}
            {row.message && <tr><th>Their note</th><td style={{ whiteSpace: "pre-wrap" }}>{row.message}</td></tr>}
            {row.decidedAt && <tr><th>Decided</th><td>{when(row.decidedAt)}{row.notifiedAt ? ` · emailed ${when(row.notifiedAt)}` : ""}</td></tr>}
            {row.invitedAt && <tr><th>Invitation sent</th><td>{when(row.invitedAt)}</td></tr>}
          </tbody>
        </table>
      </div>

      {canEdit && (
        <>
          <form className="panel" action={saveWaitlistChecks.bind(null, row.id)}>
            <h2>1. Check they&apos;re real</h2>
            <ul className="waitlist-checks">
              <li>{emailOk ? "✅" : "⬜"} Email confirmed (ticks itself when they tap the link)</li>
              <li>
                <label>
                  <input type="checkbox" name="schoolChecked" defaultChecked={row.schoolChecked} /> The school is real (looked it
                  up, or called the school)
                </label>
              </li>
              <li>
                <label>
                  <input type="checkbox" name="phoneChecked" defaultChecked={row.phoneChecked} /> I spoke to the teacher on this
                  number
                </label>
              </li>
            </ul>
            <div className="field">
              <label htmlFor="w-notes">Call notes (only staff see these)</label>
              <textarea id="w-notes" name="callNotes" rows={4} defaultValue={row.callNotes} placeholder="e.g. Called 30 Dec, confirmed she teaches Grade 8 science, will bring 15 learners." />
            </div>
            <button className="btn btn--ghost btn--sm" type="submit">Save checks</button>
          </form>

          <h2 style={{ margin: "18px 0 10px" }}>2. Confirm or cancel</h2>
          {!(row.schoolChecked && row.phoneChecked) && row.status === "PENDING" && (
            <p className="hint">Tip: tick and save both checks above before confirming.</p>
          )}
          <div className="decide-grid">
            <form className="panel" action={decideWaitlist.bind(null, row.id, "CONFIRMED")}>
              <h2>✅ Confirm on the waitlist</h2>
              <p className="hint">
                {invite
                  ? "The message includes the invitation link."
                  : "No invitation uploaded yet, so the message says it's coming. You can email it to everyone confirmed later from the list."}
              </p>
              <textarea name="message" rows={11} defaultValue={confirmText} />
              <label className="decide-check">
                <input type="checkbox" name="sendEmail" defaultChecked /> Email this to {row.email}
              </label>
              <div className="inline-actions">
                <ConfirmButton className="btn btn--primary btn--sm" message="Confirm this teacher on the waitlist?">
                  Confirm
                </ConfirmButton>
                <a className="btn btn--ghost btn--sm" href={waHref(row.phone, confirmText)} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
              </div>
            </form>

            <form className="panel" action={decideWaitlist.bind(null, row.id, "CANCELLED")}>
              <h2>Cancel</h2>
              <p className="hint">For details you couldn&apos;t confirm. Untick to cancel without emailing.</p>
              <textarea name="message" rows={11} defaultValue={cancelText} />
              <label className="decide-check">
                <input type="checkbox" name="sendEmail" defaultChecked /> Email this to {row.email}
              </label>
              <div className="inline-actions">
                <ConfirmButton className="btn btn--ghost btn--sm" message="Cancel this teacher's request?">
                  Cancel request
                </ConfirmButton>
                <a className="btn btn--ghost btn--sm" href={waHref(row.phone, cancelText)} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
              </div>
            </form>
          </div>
          <p className="hint">
            WhatsApp opens on your phone or computer with the message ready, and you tap send. The website can&apos;t send
            WhatsApp messages by itself.
          </p>

          <div className="panel">
            <h2>Other</h2>
            <div className="inline-actions">
              {(["PENDING", "SPAM"] as const).map((st) => (
                <form key={st} action={setWaitlistStatus.bind(null, row.id, st)}>
                  <button className="btn btn--ghost btn--sm" type="submit" disabled={st === row.status}>
                    {st === "PENDING" ? "Back to “to check”" : "Mark spam"}
                  </button>
                </form>
              ))}
            </div>
            <p className="hint">These don&apos;t contact the teacher.</p>
          </div>
        </>
      )}

      {isAdmin && (
        <form action={deleteWaitlist.bind(null, row.id)} style={{ marginTop: 24 }}>
          <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message="Delete this teacher's entry for good?">
            Delete entry
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
