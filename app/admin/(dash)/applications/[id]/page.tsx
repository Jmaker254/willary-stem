import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import { setApplicationStatus, decideApplication, deleteApplication } from "@/actions/admin/applications";
import { STAGE_LABEL, KIND_LABEL, acceptMessage, rejectMessage } from "@/lib/join";
import { waHref } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  "accepted-emailed": "Accepted, and the email was sent. Use the WhatsApp button below if you'd like to message them too.",
  accepted: "Accepted (no email sent).",
  "declined-emailed": "Declined, and the email was sent.",
  declined: "Declined (no email sent).",
};

export default async function ApplicationDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const canEdit = user.role === "ADMIN" || user.role === "EDITOR";
  const { id } = await params;
  const { done } = await searchParams;
  const row = await prisma.application.findUnique({
    where: { id },
    include: {
      opening: { select: { title: true, kind: true, certification: true, certNote: true } },
      files: { select: { id: true, kind: true, fileName: true, size: true } },
    },
  });
  if (!row) notFound();
  const verified = (await verifiedSet([row.email])).has(row.email.toLowerCase());
  const accept = acceptMessage(row.name, row.opening.title);
  const decline = rejectMessage(row.name, row.opening.title);
  const cert = row.files.find((f) => f.kind === "certificate");

  return (
    <>
      <p style={{ marginBottom: 8 }}>
        <Link href="/admin/applications">← All applications</Link>
      </p>
      <div className="admin-topbar">
        <h1>
          {row.name} <Badge value={row.status} />
        </h1>
      </div>
      {done && DONE[done] && <div className="panel" style={{ borderColor: "var(--ok)" }}>{DONE[done]}</div>}
      {row.spamReason && (
        <div className="panel" style={{ borderColor: "#fca5a5" }}>
          <strong>Caught by the spam filter:</strong> {row.spamReason}. No email was sent. If it&apos;s real, move it to
          <em> new</em>.
        </div>
      )}

      <div className="panel">
        <table className="admin-table">
          <tbody>
            <tr><th>Role</th><td>{row.opening.title} · {KIND_LABEL[row.opening.kind]}</td></tr>
            <tr><th>Applied</th><td>{row.createdAt.toISOString().replace("T", " ").slice(0, 16)}</td></tr>
            <tr>
              <th>Email</th>
              <td><a href={`mailto:${row.email}`}>{row.email}</a> <EmailCheck ok={verified} /></td>
            </tr>
            <tr>
              <th>Phone</th>
              <td>
                <a href={`tel:+${row.phone}`}>+{row.phone}</a>{" "}
                <a className="btn-link" href={waHref(row.phone, `Hi ${row.name.split(/\s+/)[0]}, this is Willary STEM about your application for "${row.opening.title}".`)} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              </td>
            </tr>
            <tr><th>Stage</th><td>{STAGE_LABEL[row.stage] ?? row.stage}</td></tr>
            {row.institution && <tr><th>School / employer</th><td>{row.institution}</td></tr>}
            {row.field && <tr><th>Course / profession</th><td>{row.field}</td></tr>}
            {row.availability && <tr><th>Available</th><td>{row.availability}</td></tr>}
            {row.link && (
              <tr>
                <th>Link</th>
                <td><a href={row.link} target="_blank" rel="noopener noreferrer nofollow">{row.link}</a></td>
              </tr>
            )}
            <tr>
              <th>Certificate</th>
              <td>
                {cert ? (
                  <a href={`/admin/applications/file/${cert.id}`} target="_blank" rel="noopener noreferrer">{cert.fileName}</a>
                ) : row.opening.certification === "REQUIRED" ? (
                  "Missing (this role requires one)"
                ) : (
                  "None sent"
                )}
                {row.opening.certNote && <span className="hint"> · asked for: {row.opening.certNote}</span>}
              </td>
            </tr>
            {row.files.filter((f) => f.kind === "cv").map((f) => (
              <tr key={f.id}>
                <th>CV</th>
                <td><a href={`/admin/applications/file/${f.id}`} target="_blank" rel="noopener noreferrer">{f.fileName}</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h2>Skills and experience</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{row.skills}</p>
        {row.message && (
          <>
            <h2 style={{ marginTop: 18 }}>Why this role</h2>
            <p style={{ whiteSpace: "pre-wrap" }}>{row.message}</p>
          </>
        )}
      </div>

      {canEdit && (
        <>
          <div className="panel">
            <h2>Status</h2>
            <div className="inline-actions">
              {(["NEW", "SHORTLISTED", "SPAM"] as const).map((st) => (
                <form key={st} action={setApplicationStatus.bind(null, row.id, st)}>
                  <button className="btn btn--ghost btn--sm" type="submit" disabled={st === row.status}>
                    {st === "SHORTLISTED" ? "Shortlist" : st.toLowerCase()}
                  </button>
                </form>
              ))}
            </div>
            <p className="hint">These don&apos;t contact the applicant.</p>
          </div>

          <div className="decide-grid">
            <form className="panel" action={decideApplication.bind(null, row.id, "ACCEPTED")}>
              <h2>✅ Accept</h2>
              <p className="hint">They passed your criteria. Edit the message if you like.</p>
              <textarea name="message" rows={9} defaultValue={accept} />
              <label className="decide-check">
                <input type="checkbox" name="sendEmail" defaultChecked /> Email this to {row.email}
              </label>
              <div className="inline-actions">
                <ConfirmButton className="btn btn--primary btn--sm" message="Accept this applicant?">
                  Accept
                </ConfirmButton>
                <a className="btn btn--ghost btn--sm" href={waHref(row.phone, accept)} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
              </div>
            </form>

            <form className="panel" action={decideApplication.bind(null, row.id, "REJECTED")}>
              <h2>Decline</h2>
              <p className="hint">A kind &ldquo;thank you&rdquo; note. Untick to decline without emailing.</p>
              <textarea name="message" rows={9} defaultValue={decline} />
              <label className="decide-check">
                <input type="checkbox" name="sendEmail" defaultChecked /> Email this to {row.email}
              </label>
              <ConfirmButton className="btn btn--ghost btn--sm" message="Decline this applicant?">
                Decline
              </ConfirmButton>
            </form>
          </div>
          <p className="hint">
            WhatsApp opens on your phone or computer with the message ready, and you tap send. The website
            can&apos;t send WhatsApp messages by itself.
          </p>
        </>
      )}

      {isAdmin && (
        <form action={deleteApplication.bind(null, row.id)} style={{ marginTop: 24 }}>
          <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message="Delete this application and its files for good?">
            Delete application
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
