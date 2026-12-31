import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import ConfirmButton from "@/components/admin/ConfirmButton";
import EmailCheck from "@/components/admin/EmailCheck";
import MeetingFields from "@/components/admin/MeetingFields";
import { verifiedSet } from "@/lib/email-verify";
import { waHref } from "@/lib/whatsapp";
import {
  STAGES,
  STAGE_LABEL,
  SOURCE_LABEL,
  MEETING_MODES,
  canSeeLead,
  canManageSharing,
  recordHref,
  nairobiLabel,
} from "@/lib/inbox";
import {
  setLeadStage,
  assignLead,
  moveLeadTeam,
  shareLead,
  unshareLead,
  addLeadNote,
  flagLead,
  clearFlag,
  scheduleMeeting,
} from "@/actions/admin/inbox";

export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  shared: "Shared. That team has been emailed and can now see this lead.",
  flagged: "William has been emailed.",
  "no-permission": "Only the team that owns this lead (or an admin) can move or share it.",
  "meeting-invalid": "Please give the meeting a title, a date and a time.",
};

const when = (d: Date) => d.toISOString().replace("T", " ").slice(0, 16);
/** Scheduled and not more than an hour past. */
const isUpcoming = (m: { status: string; startsAt: Date }) => m.status === "SCHEDULED" && m.startsAt.getTime() > Date.now() - 3600_000;

export default async function LeadPage({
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
  if (!(await canSeeLead(user, id))) notFound();
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      team: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true } },
      shares: { include: { team: { select: { id: true, name: true } } } },
      notes: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } }, take: 200 },
      meetings: { orderBy: { startsAt: "asc" } },
    },
  });
  if (!lead) notFound();

  const isAdmin = user.role === "ADMIN" && !user.teamOnly;
  const canAct = user.teamOnly || user.role !== "VIEWER";
  const canShare = await canManageSharing(user, lead);
  const [teams, people, verified] = await Promise.all([
    prisma.staffTeam.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    // Who it can be assigned to: the owning team's members, plus admins.
    prisma.user.findMany({
      where: {
        OR: [
          ...(lead.teamId ? [{ staffTeams: { some: { teamId: lead.teamId } } }] : []),
          { role: "ADMIN", teamOnly: false },
        ],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    verifiedSet([lead.email]),
  ]);
  const shareable = teams.filter((t) => t.id !== lead.teamId && !lead.shares.some((s) => s.teamId === t.id));
  // Team-only staff can open the waitlist entry (it's in their inbox), not other records.
  const showRecord = !user.teamOnly || lead.source === "TEACHER_WAITLIST";
  const first = lead.name.split(/\s+/)[0];
  const upcoming = lead.meetings.filter(isUpcoming);

  return (
    <>
      <p style={{ marginBottom: 8 }}>
        <Link href="/admin/inbox">← Team inbox</Link>
      </p>
      <div className="admin-topbar">
        <h1>
          {lead.name}
          {lead.organisation ? <span style={{ fontWeight: 400 }}> · {lead.organisation}</span> : null}
          {lead.flaggedAt && <span title="Flagged for William"> 🚩</span>}
        </h1>
      </div>
      {done && DONE[done] && (
        <div className="panel" style={{ borderColor: done === "no-permission" || done === "meeting-invalid" ? "var(--warn)" : "var(--ok)" }}>
          {DONE[done]}
        </div>
      )}

      <div className="inbox-grid">
        <div>
          <div className="panel">
            <table className="admin-table">
              <tbody>
                <tr><th>Kind</th><td>{SOURCE_LABEL[lead.source] ?? lead.source}</td></tr>
                <tr><th>Came in</th><td>{when(lead.createdAt)}</td></tr>
                <tr>
                  <th>Phone</th>
                  <td>
                    {lead.phone ? (
                      <>
                        <a href={`tel:+${lead.phone}`}>Call +{lead.phone}</a>{" "}
                        <a className="btn-link" href={waHref(lead.phone, `Hi ${first}, this is Willary STEM following up on your message.`)} target="_blank" rel="noopener noreferrer">
                          WhatsApp
                        </a>
                      </>
                    ) : (
                      <span className="hint">not given</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Email</th>
                  <td>
                    <a href={`mailto:${lead.email}`}>{lead.email}</a> <EmailCheck ok={verified.has(lead.email.toLowerCase())} />
                  </td>
                </tr>
              </tbody>
            </table>
            <h2 style={{ marginTop: 16 }}>{lead.summary}</h2>
            <p style={{ whiteSpace: "pre-wrap" }}>{lead.details}</p>
            {showRecord && (
              <p>
                <Link className="btn btn--ghost btn--sm" href={recordHref(lead.source, lead.refId)}>
                  {lead.source === "TEACHER_WAITLIST" ? "Open the waitlist entry (call checks, confirm or cancel)" : "Open the original message"}
                </Link>
              </p>
            )}
          </div>

          {canAct && (
            <form className="panel" action={addLeadNote.bind(null, lead.id)}>
              <h2>Add a note</h2>
              <textarea name="body" rows={3} required placeholder="e.g. Called, they want a proposal by Friday." style={{ width: "100%", font: "inherit" }} />
              <button className="btn btn--primary btn--sm" type="submit">Save note</button>
            </form>
          )}

          <div className="panel">
            <h2>History</h2>
            {lead.notes.length === 0 ? (
              <p className="hint">Nothing yet. Notes, calls and changes show here, newest first.</p>
            ) : (
              <ul className="lead-timeline">
                {lead.notes.map((n) => (
                  <li key={n.id} className={`is-${n.kind}`}>
                    <div className="lead-timeline__meta">
                      {n.user?.name ?? "System"} · {when(n.createdAt)}
                    </div>
                    <div style={{ whiteSpace: "pre-wrap" }}>{n.body}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div>
          {canAct && (
            <div className="panel">
              <h2>Progress</h2>
              <form action={setLeadStage.bind(null, lead.id)} className="inline-actions">
                <select name="stage" defaultValue={lead.stage} aria-label="Stage">
                  {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <button className="btn btn--ghost btn--sm" type="submit">Set stage</button>
              </form>

              <p style={{ margin: "14px 0 6px" }}>
                <strong>Owner:</strong> {lead.owner?.name ?? "nobody yet"}
              </p>
              <div className="inline-actions">
                {lead.owner?.id !== user.id && (
                  <form action={assignLead.bind(null, lead.id)}>
                    <input type="hidden" name="ownerId" value="me" />
                    <button className="btn btn--primary btn--sm" type="submit">Assign to me</button>
                  </form>
                )}
                <form action={assignLead.bind(null, lead.id)} className="inline-actions">
                  <select name="ownerId" defaultValue={lead.owner?.id ?? ""} aria-label="Owner">
                    <option value="">Nobody</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <button className="btn btn--ghost btn--sm" type="submit">Assign</button>
                </form>
              </div>
            </div>
          )}

          <div className="panel">
            <h2>Team &amp; sharing</h2>
            <p><strong>Team:</strong> {lead.team?.name ?? "none (only admins see it)"}</p>
            {canShare && (
              <form action={moveLeadTeam.bind(null, lead.id)} className="inline-actions" style={{ marginBottom: 12 }}>
                <select name="teamId" defaultValue={lead.teamId ?? ""} aria-label="Team">
                  {isAdmin && <option value="">No team</option>}
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <button className="btn btn--ghost btn--sm" type="submit">Move</button>
              </form>
            )}
            <p style={{ marginBottom: 6 }}><strong>Shared with:</strong> {lead.shares.length ? "" : "nobody"}</p>
            {lead.shares.length > 0 && (
              <ul className="plain-list">
                {lead.shares.map((s) => (
                  <li key={s.teamId} className="inline-actions">
                    {s.team.name}
                    {canShare && (
                      <form action={unshareLead.bind(null, lead.id, s.teamId)}>
                        <button className="btn-link" type="submit">stop sharing</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canShare && shareable.length > 0 && (
              <form action={shareLead.bind(null, lead.id)} style={{ marginTop: 10 }}>
                <div className="inline-actions">
                  <select name="teamId" required aria-label="Share with team">
                    {shareable.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <input name="note" placeholder="Why? (optional, they'll see it)" style={{ width: "100%", margin: "8px 0" }} />
                <button className="btn btn--ghost btn--sm" type="submit">Share</button>
              </form>
            )}
            {canShare && teams.length < 2 && (
              <p className="hint">To share with another team, an admin first creates it in Teams.</p>
            )}
          </div>

          {canAct && (
            <div className="panel">
              <h2>Need William?</h2>
              {lead.flaggedAt ? (
                <div className="inline-actions">
                  <span>🚩 Flagged {when(lead.flaggedAt)}</span>
                  <form action={clearFlag.bind(null, lead.id)}>
                    <button className="btn-link" type="submit">clear flag</button>
                  </form>
                </div>
              ) : null}
              <form action={flagLead.bind(null, lead.id)}>
                <textarea name="note" rows={2} placeholder="What do you need? (emailed to William)" style={{ width: "100%", font: "inherit" }} />
                <ConfirmButton className="btn btn--ghost btn--sm" message="Email William about this lead?">
                  🚩 Flag for William
                </ConfirmButton>
              </form>
            </div>
          )}

          <div className="panel">
            <h2>Meetings</h2>
            {lead.meetings.length === 0 ? (
              <p className="hint">None yet.</p>
            ) : (
              <ul className="plain-list">
                {lead.meetings.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/meetings/${m.id}`}>{m.title}</Link>
                    <div className="hint">
                      {nairobiLabel(m.startsAt)} · {MEETING_MODES[m.mode]?.label ?? m.mode} · {m.status.toLowerCase()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {canAct && (
              <details style={{ marginTop: 10 }} open={upcoming.length === 0 && lead.stage === "CONTACTED"}>
                <summary className="btn btn--primary btn--sm">Schedule a meeting</summary>
                <form action={scheduleMeeting} style={{ marginTop: 12 }}>
                  <input type="hidden" name="leadId" value={lead.id} />
                  <MeetingFields
                    d={{
                      title: `Meeting with ${lead.organisation || lead.name}`,
                      withName: lead.name,
                      withEmail: lead.email,
                    }}
                  />
                  <button className="btn btn--primary btn--sm" type="submit">Book it and alert William</button>
                </form>
              </details>
            )}
          </div>
        </div>
      </div>
      {!canAct && (
        <p className="hint">You can view this lead ({STAGE_LABEL[lead.stage].toLowerCase()}). Ask an admin if you need to update it.</p>
      )}
    </>
  );
}
