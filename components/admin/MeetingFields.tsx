import { MEETING_MODES } from "@/lib/inbox";

/** The fields of a meeting form. Times are entered in Nairobi time. */
export default function MeetingFields({
  d = {},
  guestDefault = true,
}: {
  d?: {
    title?: string;
    date?: string;
    time?: string;
    durationMin?: number;
    mode?: string;
    place?: string;
    withName?: string;
    withEmail?: string | null;
    notes?: string;
  };
  guestDefault?: boolean;
}) {
  return (
    <>
      <div className="field">
        <label>What is it?</label>
        <input name="title" required defaultValue={d.title ?? ""} placeholder="e.g. WRC sponsorship chat with Acme Ltd" />
      </div>
      <div className="meeting-row">
        <div className="field">
          <label>Date</label>
          <input name="date" type="date" required defaultValue={d.date ?? ""} />
        </div>
        <div className="field">
          <label>Time (Nairobi)</label>
          <input name="time" type="time" required defaultValue={d.time ?? ""} />
        </div>
        <div className="field">
          <label>Length</label>
          <select name="durationMin" defaultValue={String(d.durationMin ?? 30)}>
            {[15, 30, 45, 60, 90, 120, 180].map((n) => (
              <option key={n} value={n}>{n < 60 ? `${n} min` : `${n / 60} h`}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="meeting-row">
        <div className="field">
          <label>How</label>
          <select name="mode" defaultValue={d.mode ?? "in-person"}>
            {Object.entries(MEETING_MODES).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>
        <div className="field" style={{ gridColumn: "span 2" }}>
          <label>Where (address, meeting link or phone number)</label>
          <input name="place" defaultValue={d.place ?? ""} placeholder="e.g. Their office, Westlands · or a Zoom/Meet link" />
        </div>
      </div>
      <div className="meeting-row">
        <div className="field">
          <label>With (name)</label>
          <input name="withName" defaultValue={d.withName ?? ""} />
        </div>
        <div className="field" style={{ gridColumn: "span 2" }}>
          <label>Their email (for the calendar invite)</label>
          <input name="withEmail" type="email" defaultValue={d.withEmail ?? ""} />
        </div>
      </div>
      <div className="field">
        <label>Notes (agenda, who from our side is going)</label>
        <textarea name="notes" rows={3} defaultValue={d.notes ?? ""} />
      </div>
      <label className="decide-check">
        <input type="checkbox" name="inviteGuest" defaultChecked={guestDefault} /> Email the invite to them too
      </label>
      <p className="hint">William always gets an email with a calendar invite.</p>
    </>
  );
}
