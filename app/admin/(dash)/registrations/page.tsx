import { requireUser } from "@/lib/auth";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import Link from "next/link";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import { setRegistrationStatus, bulkRegistrations } from "@/actions/admin/leads";
import ConfirmButton from "@/components/admin/ConfirmButton";
import SelectAll from "@/components/admin/SelectAll";
import { RegistrationStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const STATUSES = ["ALL", ...Object.values(RegistrationStatus)];

const PAY_BADGE: Record<string, string> = {
  PAID: "is-ok",
  PROCESSING: "is-pending",
  PENDING: "is-new",
  FAILED: "is-spam",
  CANCELLED: "is-cancelled",
};

export default async function RegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status ?? "") ? sp.status! : "ALL";
  const where: Prisma.EventRegistrationWhereInput =
    status !== "ALL" ? { status: status as RegistrationStatus } : {};

  const [rows, headAgg, capRow, paidAgg] = await Promise.all([
    prisma.eventRegistration.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    prisma.eventRegistration.aggregate({
      where: { status: { in: ["PENDING", "CONFIRMED"] } },
      _sum: { quantity: true },
    }),
    prisma.setting.findUnique({ where: { key: "buildFestCapacity" } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
  ]);
  const verified = await verifiedSet(rows.map((r) => r.email));
  const headcount = headAgg._sum.quantity ?? 0;
  const capacity = Number(capRow?.value ?? 300);
  const collected = paidAgg._sum.amount ?? 0;

  return (
    <>
      <div className="admin-topbar">
        <h1>BuildFest registrations (event cancelled)</h1>
        <a
          className="btn btn--ghost btn--sm"
          href={`/admin/registrations/export?status=${status}`}
        >
          Export CSV
        </a>
      </div>

      <div className="admin-cards">
        <div className="admin-card">
          <div className="num">
            {headcount}{" "}
            <span style={{ fontSize: "1rem", color: "var(--body)" }}>/ {capacity}</span>
          </div>
          <div className="lbl">Confirmed + pending head-count</div>
        </div>
        <div className="admin-card">
          <div className="num">KES {collected.toLocaleString()}</div>
          <div className="lbl">Collected via M-Pesa</div>
        </div>
        <div className="admin-card">
          <div className="num">{rows.length}</div>
          <div className="lbl">Rows shown</div>
        </div>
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
          <p>No registrations match.</p>
        ) : (
          <>
          {/* The row checkboxes join this form with form="reg-bulk": the table
              can't sit inside it because each row's "move to" buttons are forms. */}
          <form id="reg-bulk" className="admin-bulk" action={bulkRegistrations}>
            <span>With selected:</span>
            <button className="btn btn--ghost btn--sm" type="submit" name="op" value="CANCELLED">
              Mark cancelled
            </button>
            {isAdmin && (
              <ConfirmButton
                className="btn btn--ghost btn--sm btn--danger"
                message="Delete the ticked registrations for good? Paid ones are kept."
                name="op"
                value="delete"
              >
                Delete
              </ConfirmButton>
            )}
          </form>
          <table className="admin-table">
            <thead>
              <tr>
                <th><SelectAll form="reg-bulk" /></th>
                <th>When</th>
                <th>Name</th>
                <th>Email</th>
                <th>Type</th>
                <th>Qty</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Move to</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const pay = r.payments[0];
                return (
                  <tr key={r.id}>
                    <td>
                      <input type="checkbox" name="ids" value={r.id} form="reg-bulk" aria-label={`Select ${r.name}`} />
                    </td>
                    <td>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td>
                      {r.name}
                      {r.teamName ? ` (${r.teamName})` : ""}
                      {r.members.length > 1 && (
                        <div style={{ fontSize: "0.72rem", color: "var(--body)" }}>
                          {r.members.join(", ")}
                        </div>
                      )}
                    </td>
                    <td>{r.email} <EmailCheck ok={verified.has(r.email.toLowerCase())} /></td>
                    <td>{r.ticketType}</td>
                    <td>{r.quantity}</td>
                    <td>KES {r.amount.toLocaleString()}</td>
                    <td>
                      {pay ? (
                        <>
                          <span className={`badge ${PAY_BADGE[pay.status] ?? "is-read"}`}>
                            {pay.status.toLowerCase()}
                          </span>
                          {pay.mpesaReceipt && pay.mpesaReceipt !== "DEV-BYPASS" && (
                            <div style={{ fontSize: "0.72rem", color: "var(--body)" }}>
                              {pay.mpesaReceipt}
                            </div>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <Badge value={r.status} />
                    </td>
                    <td>
                      <span className="inline-actions">
                        {Object.values(RegistrationStatus)
                          .filter((s) => s !== r.status)
                          .map((s) => (
                            <form
                              key={s}
                              action={setRegistrationStatus.bind(null, r.id, s)}
                            >
                              <button className="btn-link" type="submit">
                                {s.toLowerCase()}
                              </button>
                            </form>
                          ))}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}
      </div>
    </>
  );
}
