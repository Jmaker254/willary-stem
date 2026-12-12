import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { waHref } from "@/lib/whatsapp";
import { CALL_MODES, formatNairobi, toNairobiLocal } from "@/lib/academy";
import { scheduleCall, setCallStatus, deleteCall, markCallConfirmed } from "@/actions/admin/calls";
import { bothTimes, countryName, feeFor, formatSlot, NAIROBI } from "@/lib/call-slots";
import { FEE_ANSWERS, START_WHEN, TIER_LABEL, type Reason } from "@/lib/lead-score";
import { getSettings } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function CallDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requireUser("VIEWER");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [c, settings] = await Promise.all([prisma.callRequest.findUnique({ where: { id } }), getSettings()]);
  if (!c) notFound();
  const reasons = (Array.isArray(c.scoreReasons) ? c.scoreReasons : []) as unknown as Reason[];
  const want = c.slotAt ? bothTimes(c.slotAt, c.timeZone) : null;
  const fee = feeFor(c.country ?? "", settings.classFeeKes, settings.classFeeUsd);
  const first = c.name.split(/\s+/)[0];
  const prefers =
    [c.preferredDate && formatNairobi(c.preferredDate, false), c.preferredTime].filter(Boolean).join(", ") ||
    "Any time";
  // Pre-fill the time picker with the agreed time, the slot they picked, or 10am on their preferred day.
  const defaultAt = c.scheduledAt
    ? toNairobiLocal(c.scheduledAt)
    : c.slotAt
      ? toNairobiLocal(c.slotAt)
      : c.preferredDate
      ? toNairobiLocal(c.preferredDate).slice(0, 10) + "T10:00"
      : "";
  const waText = c.scheduledAt
    ? `Hi ${first}, this is Willary STEM Academy. Confirming our call on ${formatSlot(c.scheduledAt, c.timeZone || NAIROBI)}${c.timeZone && c.timeZone !== NAIROBI ? " (your time)" : ""}${
        c.meetingLink ? ` — Zoom link: ${c.meetingLink}` : ""
      }. See you then!`
    : `Hi ${first}, this is Willary STEM Academy — thanks for booking a call about "${c.interest}". When works best for you?`;

  return (
    <>
      <p className="breadcrumb" style={{ color: "var(--body)" }}>
        <Link href="/admin/calls">← All call requests</Link>
      </p>
      <div className="admin-topbar">
        <h1>
          {c.name} · {CALL_MODES[c.mode].label}
        </h1>
        <Badge value={c.status} />
      </div>
      {sp.ok && (
        <p className="form-feedback is-ok">
          {sp.ok === "sent" ? `Saved — ${first} has been emailed the time.` : "Saved."}
        </p>
      )}
      {sp.err === "time" && <p className="form-feedback is-error">Pick a date and time for the call.</p>}

      <div className="panel lead-panel">
        <div className="lead-panel__head">
          <span className={`badge ${c.tier === "HOT" ? "is-hot" : c.tier === "WARM" ? "is-pending" : "is-archived"}`}>
            {TIER_LABEL[c.tier]}
          </span>
          <strong>{c.score}/100</strong>
          {!c.emailConfirmedAt && <span className="badge is-archived">email not confirmed</span>}
        </div>
        {reasons.length > 0 && (
          <ul className="lead-reasons">
            {reasons.map((r, i) => (
              <li key={i} className={r.points > 0 ? "is-plus" : r.points < 0 ? "is-minus" : ""}>
                <span>{r.points > 0 ? `+${r.points}` : r.points}</span> {r.label}
              </li>
            ))}
          </ul>
        )}
        {!c.emailConfirmedAt && user.role !== "VIEWER" && (
          <form action={markCallConfirmed.bind(null, c.id)} style={{ marginTop: 10 }}>
            <button className="btn btn--ghost btn--sm">Mark as confirmed (they reached us another way)</button>
          </form>
        )}
      </div>

      <div className="panel">
        <table className="admin-table">
          <tbody>
            <tr><th style={{ width: 190 }}>About</th><td><strong>{c.interest}</strong></td></tr>
            <tr><th>How</th><td>{CALL_MODES[c.mode].icon} {CALL_MODES[c.mode].label}</td></tr>
            {want ? (
              <tr>
                <th>They picked</th>
                <td>
                  <strong>{want.nairobi}</strong>
                  {want.local && <div style={{ color: "var(--body)" }}>{want.local}</div>}
                </td>
              </tr>
            ) : (
              <tr><th>They prefer</th><td>{prefers}</td></tr>
            )}
            <tr><th>Country</th><td>{c.country ? countryName(c.country) : "—"}{c.timeZone ? ` · ${c.timeZone.replace(/_/g, " ")}` : ""}</td></tr>
            <tr>
              <th>Class fee{fee ? ` (${fee.label})` : ""}</th>
              <td>{c.feeAnswer ? FEE_ANSWERS[c.feeAnswer as keyof typeof FEE_ANSWERS] : "—"}</td>
            </tr>
            <tr><th>Wants to start</th><td>{c.startWhen ? START_WHEN[c.startWhen as keyof typeof START_WHEN] : "—"}</td></tr>
            {c.scheduledAt && (
              <tr>
                <th>Agreed time</th>
                <td>
                  <strong>{bothTimes(c.scheduledAt, c.timeZone).nairobi}</strong>
                  {bothTimes(c.scheduledAt, c.timeZone).local && (
                    <div style={{ color: "var(--body)" }}>{bothTimes(c.scheduledAt, c.timeZone).local}</div>
                  )}
                </td>
              </tr>
            )}
            {c.meetingLink && <tr><th>Meeting link</th><td><a href={c.meetingLink} target="_blank" rel="noreferrer">{c.meetingLink}</a></td></tr>}
            <tr>
              <th>Phone</th>
              <td>
                <a href={`tel:+${c.phone}`}>+{c.phone}</a> ·{" "}
                <a href={waHref(c.phone, waText)} target="_blank" rel="noreferrer">WhatsApp ↗</a>
              </td>
            </tr>
            <tr><th>Email</th><td><a href={`mailto:${c.email}`}>{c.email}</a></td></tr>
            {(c.learnerName || c.learnerAge) && (
              <tr><th>Child</th><td>{[c.learnerName, c.learnerAge && `age ${c.learnerAge}`].filter(Boolean).join(", ")}</td></tr>
            )}
            {c.notes && <tr><th>Notes</th><td style={{ whiteSpace: "pre-wrap" }}>{c.notes}</td></tr>}
            <tr><th>Requested</th><td>{formatNairobi(c.createdAt)} · ref {c.publicRef}</td></tr>
          </tbody>
        </table>
      </div>

      {user.role !== "VIEWER" && (
        <div className="panel">
          <h2>{c.scheduledAt ? "Change the time" : "Schedule the call"}</h2>
          <form action={scheduleCall.bind(null, c.id)} className="admin-form">
            <div className="field">
              <label htmlFor="scheduledAt">Date &amp; time (Nairobi time — we convert it for them)</label>
              <input id="scheduledAt" name="scheduledAt" type="datetime-local" required defaultValue={defaultAt} />
            </div>
            {c.mode === "ZOOM" && (
              <div className="field">
                <label htmlFor="meetingLink">Zoom link (optional — you can send it later)</label>
                <input id="meetingLink" name="meetingLink" type="url" placeholder="https://zoom.us/j/…" defaultValue={c.meetingLink ?? ""} />
              </div>
            )}
            <div className="field">
              <label htmlFor="adminNote">Private note (optional)</label>
              <input id="adminNote" name="adminNote" defaultValue={c.adminNote ?? ""} />
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "6px 0 14px" }}>
              <input type="checkbox" name="notify" defaultChecked /> Email {first} the time{c.mode === "ZOOM" ? " and link" : ""}
            </label>
            <button type="submit" className="btn btn--primary">Save{" "}&amp; notify</button>
          </form>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            {c.status !== "DONE" && (
              <form action={setCallStatus.bind(null, c.id, "DONE")}>
                <button className="btn btn--ghost btn--sm">✓ Mark as done</button>
              </form>
            )}
            {c.status !== "CANCELLED" && (
              <form action={setCallStatus.bind(null, c.id, "CANCELLED")}>
                <ConfirmButton className="btn btn--ghost btn--sm" message="Mark this call as cancelled? No email is sent.">
                  Cancel
                </ConfirmButton>
              </form>
            )}
            {(c.status === "DONE" || c.status === "CANCELLED") && (
              <form action={setCallStatus.bind(null, c.id, "NEW")}>
                <button className="btn btn--ghost btn--sm">Reopen</button>
              </form>
            )}
          </div>
          {user.role === "ADMIN" && (
            <form action={deleteCall.bind(null, c.id)} style={{ marginTop: 14 }}>
              <ConfirmButton className="btn-link" message="Delete this call request permanently?">
                delete record
              </ConfirmButton>
            </form>
          )}
        </div>
      )}
    </>
  );
}
