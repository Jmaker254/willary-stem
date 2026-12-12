import type { Metadata } from "next";
import Link from "next/link";
import { findCallByToken } from "@/lib/calls";
import { bothTimes } from "@/lib/call-slots";
import { CALL_MODES } from "@/lib/academy";
import { academyHref } from "@/lib/sites";
import ConfirmCallButton from "@/components/forms/ConfirmCallButton";

export const metadata: Metadata = {
  title: "Confirm your call",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Landing page for the link in the "please confirm" email. Confirming takes a
 * button press (not just opening the link), so email scanners that pre-open
 * links can't confirm on someone's behalf.
 */
export default async function ConfirmCallPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const found = await findCallByToken(token);

  if (!found || found.expired) {
    return (
      <section className="section call-page">
        <div className="container" style={{ maxWidth: 560 }}>
          <div className="form-card call-done">
            <div className="call-done__icon" aria-hidden>⏳</div>
            <h1 style={{ fontSize: "1.5rem" }}>{found ? "This link has expired" : "This link isn't valid"}</h1>
            <p>Confirmation links work for 48 hours. Please book your call again — it only takes a minute.</p>
            <Link className="btn btn--primary" href={academyHref("/call")}>Book a call</Link>
          </div>
        </div>
      </section>
    );
  }

  const { row } = found;
  const times = row.slotAt ? bothTimes(row.slotAt, row.timeZone) : null;

  return (
    <section className="section call-page">
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="form-card call-done">
          <div className="call-done__icon" aria-hidden>📞</div>
          <h1 style={{ fontSize: "1.5rem" }}>
            {row.emailConfirmedAt ? "Your call request is confirmed" : `Confirm your call, ${row.name.split(/\s+/)[0]}`}
          </h1>
          <ul className="call-confirm-list">
            {times && (
              <li>
                <span>When</span>
                <strong>{times.local ?? times.nairobi}</strong>
                {times.local && <small>= {times.nairobi}</small>}
              </li>
            )}
            <li>
              <span>How</span>
              <strong>{CALL_MODES[row.mode].icon} {CALL_MODES[row.mode].label}</strong>
            </li>
            <li>
              <span>About</span>
              <strong>{row.interest}</strong>
            </li>
          </ul>
          {row.emailConfirmedAt ? (
            <p>We&apos;ll send the final details{row.mode === "ZOOM" ? " and Zoom link" : ""} soon. Reference: {row.publicRef}</p>
          ) : (
            <ConfirmCallButton token={token} />
          )}
        </div>
      </div>
    </section>
  );
}
