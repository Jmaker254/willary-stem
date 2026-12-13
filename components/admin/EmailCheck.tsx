/** Small badge beside an email in admin lists: did the owner confirm it? */
export default function EmailCheck({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="email-check is-ok" title="The owner clicked our confirm link — this inbox is real and theirs.">✓ confirmed</span>
  ) : (
    <span className="email-check" title="Not confirmed yet — they haven't clicked the link we emailed. Could be a typo, a spam folder, or a fake/bot entry.">unconfirmed</span>
  );
}
