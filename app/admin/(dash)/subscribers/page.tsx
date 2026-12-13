import { requireUser } from "@/lib/auth";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import Link from "next/link";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import {
  setSubscriberStatus,
  deleteSubscriber,
  removeUnconfirmedSubscribers,
  resendSubscriberConfirm,
} from "@/actions/admin/leads";
import AddSubscriberForm from "@/components/admin/AddSubscriberForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { SubscriberStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const STATUSES = ["ALL", ...Object.values(SubscriberStatus)];

export default async function SubscribersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; removed?: string; sent?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  await requireUser();
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status ?? "") ? sp.status! : "ALL";
  const where: Prisma.SubscriberWhereInput =
    status !== "ALL" ? { status: status as SubscriberStatus } : {};

  // Unconfirmed sign-ups older than 14 days are dropped: the owner never
  // clicked the link, so they're bots, typos or people who changed their mind.
  await prisma.subscriber
    .deleteMany({ where: { status: "PENDING", createdAt: { lt: new Date(Date.now() - 14 * 24 * 60 * 60_000) } } })
    .catch(() => {});
  const rows = await prisma.subscriber.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  const verified = await verifiedSet(rows.map((r) => r.email));
  const unconfirmed = rows.filter((r) => r.source !== "admin" && !verified.has(r.email.toLowerCase())).length;

  return (
    <>
      <div className="admin-topbar">
        <h1>Subscribers</h1>
        <a
          className="btn btn--ghost btn--sm"
          href={`/admin/subscribers/export?status=${status}`}
        >
          Export CSV
        </a>
      </div>

      {sp.sent && (
        <div className={`form-feedback ${sp.sent === "1" ? "is-ok" : "is-warn"}`} role="status">
          {sp.sent === "1" ? "Confirm link sent." : "A confirm link already went to that address in the last 24 hours."}
        </div>
      )}
      {sp.removed && (
        <div className="form-feedback is-ok" role="status">
          Removed {sp.removed} unconfirmed sign-up{sp.removed === "1" ? "" : "s"}.
        </div>
      )}

      <div className="panel">
        <h2>Is this a real person?</h2>
        <p>
          Everyone who signs up is emailed a confirm link. <strong>✓ confirmed</strong> means the owner clicked it, so the
          inbox is real and theirs. <strong>unconfirmed</strong> means they never did — usually a bot typing a
          stranger&apos;s address, a typo, or someone who changed their mind. Only email people who are confirmed.
          Unconfirmed sign-ups are removed automatically after 14 days.
        </p>
        {unconfirmed > 0 && status === "ALL" && (
          <form action={removeUnconfirmedSubscribers}>
            <ConfirmButton
              className="btn btn--ghost btn--sm"
              message={`Remove all ${unconfirmed} unconfirmed sign-ups? People you added by hand are kept.`}
            >
              Remove {unconfirmed} unconfirmed sign-up{unconfirmed === 1 ? "" : "s"}
            </ConfirmButton>
          </form>
        )}
      </div>

      <div className="panel">
        <h2>Add a subscriber</h2>
        <AddSubscriberForm />
      </div>

      <div className="admin-filters">
        {STATUSES.map((s) => (
          <Link key={s} href={`?status=${s}`} aria-current={status === s}>
            {s.toLowerCase()}
          </Link>
        ))}
      </div>

      <div className="panel">
        {rows.length === 0 ? (
          <p>No subscribers match.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Email</th>
                <th>Name</th>
                <th>Source</th>
                <th>Tags</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.createdAt.toISOString().slice(0, 10)}</td>
                  <td>{r.email} <EmailCheck ok={verified.has(r.email.toLowerCase())} /></td>
                  <td>{r.name ?? "—"}</td>
                  <td>{r.source ?? "—"}</td>
                  <td>{r.tags.join(", ") || "—"}</td>
                  <td>
                    <Badge value={r.status} />
                  </td>
                  <td>
                    <span className="inline-actions">
                      {r.status !== "ACTIVE" && (
                        <form action={setSubscriberStatus.bind(null, r.id, "ACTIVE")}>
                          {verified.has(r.email.toLowerCase()) ? (
                            <button className="btn-link" type="submit">
                              activate
                            </button>
                          ) : (
                            <ConfirmButton
                              className="btn-link"
                              message="They never confirmed this email — it may be fake. Only activate if they asked you directly."
                            >
                              activate
                            </ConfirmButton>
                          )}
                        </form>
                      )}
                      {r.status !== "UNSUBSCRIBED" && !verified.has(r.email.toLowerCase()) && (
                        <form action={resendSubscriberConfirm.bind(null, r.id)}>
                          <ConfirmButton className="btn-link" message={`Email ${r.email} a confirm link?`}>
                            send confirm link
                          </ConfirmButton>
                        </form>
                      )}
                      {r.status !== "UNSUBSCRIBED" && (
                        <form
                          action={setSubscriberStatus.bind(null, r.id, "UNSUBSCRIBED")}
                        >
                          <button className="btn-link" type="submit">
                            unsubscribe
                          </button>
                        </form>
                      )}
                      <form action={deleteSubscriber.bind(null, r.id)}>
                        <ConfirmButton className="btn-link" message="Delete this subscriber?">
                          delete
                        </ConfirmButton>
                      </form>
                    </span>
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
