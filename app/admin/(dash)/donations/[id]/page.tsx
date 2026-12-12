import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { formatKes } from "@/lib/money";
import { waHref } from "@/lib/whatsapp";
import { confirmDonation, rejectDonation, reopenDonation, deleteDonation } from "@/actions/admin/donations";

export const dynamic = "force-dynamic";
const METHOD: Record<string, string> = { MPESA: "M-Pesa", PAYPAL: "PayPal", BANK: "Bank transfer", TRANSFER: "Money transfer from abroad (to M-Pesa)", OTHER: "Other" };

export default async function DonationDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("VIEWER");
  const { id } = await params;
  const d = await prisma.donation.findUnique({ where: { id }, include: { campaign: true } });
  if (!d) notFound();
  const shown = d.currency === "KES" ? formatKes(d.amount) : `${d.currency} ${d.amount}`;
  const fmt = (t: Date | null) => (t ? t.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) : "—");

  return (
    <>
      <p className="breadcrumb" style={{ color: "var(--body)" }}>
        <Link href="/admin/donations">← All donations</Link>
      </p>
      <div className="admin-topbar">
        <h1>{shown} · {d.name}</h1>
        <Badge value={d.status} />
      </div>

      <div className="panel">
        <table className="admin-table">
          <tbody>
            <tr><th style={{ width: 190 }}>Supporting</th><td>{d.campaign ? <Link href={`/support/${d.campaign.slug}`} target="_blank">{d.campaign.title} ↗</Link> : "Where it's needed most"}</td></tr>
            {d.needItem && <tr><th>Item to cover</th><td>{d.needItem}</td></tr>}
            <tr><th>Method</th><td>{METHOD[d.method]}</td></tr>
            <tr><th>Amount they say they sent</th><td><strong>{shown}</strong></td></tr>
            {d.mpesaCode && <tr><th>M-Pesa code</th><td style={{ fontFamily: "monospace", fontSize: "1.05rem" }}>{d.mpesaCode}</td></tr>}
            {d.paidAt && <tr><th>Time on M-Pesa message</th><td>{fmt(d.paidAt)}</td></tr>}
            {d.mpesaMessage && <tr><th>M-Pesa message</th><td style={{ whiteSpace: "pre-wrap", fontSize: "0.88rem" }}>{d.mpesaMessage}</td></tr>}
            {d.reference && <tr><th>Reference</th><td style={{ fontFamily: "monospace" }}>{d.reference}</td></tr>}
            <tr><th>Submitted</th><td>{fmt(d.createdAt)}</td></tr>
            <tr><th>Email</th><td><a href={`mailto:${d.email}`}>{d.email}</a></td></tr>
            {d.phone && <tr><th>Phone</th><td>{d.phone} · <a href={waHref(d.phone, `Hi ${d.name.split(" ")[0]}, thank you for supporting Willary STEM!`)} target="_blank" rel="noreferrer">WhatsApp ↗</a></td></tr>}
            <tr><th>Public supporters wall</th><td>{d.anonymous ? "Hidden (wants to stay anonymous)" : `Shown as "${d.name.split(/\s+/)[0]}"`}</td></tr>
            {d.message && <tr><th>Message</th><td>“{d.message}”</td></tr>}
            {d.status === "CONFIRMED" && <tr><th>Counted towards goal</th><td>{formatKes(d.amountKes ?? 0)} · confirmed {fmt(d.confirmedAt)}</td></tr>}
            {d.adminNote && <tr><th>Note</th><td>{d.adminNote}</td></tr>}
          </tbody>
        </table>
      </div>

      {user.role !== "VIEWER" && (
        <div className="panel">
          {d.status === "PENDING" && (
            <>
              <h2>Confirm this gift</h2>
              <p style={{ color: "var(--body)" }}>
                Only confirm once you can see the money on your {METHOD[d.method]} statement. The donor gets a
                thank-you email and the amount is added to the goal.
              </p>
              <form action={confirmDonation.bind(null, d.id)} className="admin-form">
                <div className="field">
                  <label htmlFor="amountKes">Amount received, in KES (counts towards the goal)</label>
                  <input
                    id="amountKes"
                    name="amountKes"
                    type="number"
                    min={0}
                    required
                    defaultValue={d.currency === "KES" ? d.amount : undefined}
                    placeholder={d.currency === "KES" ? undefined : `Convert ${shown} to KES after fees`}
                  />
                </div>
                <div className="field">
                  <label htmlFor="adminNote">Private note (optional)</label>
                  <input id="adminNote" name="adminNote" />
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="submit" className="btn btn--primary">Confirm &amp; send thank-you</button>
                </div>
              </form>
              <form action={rejectDonation.bind(null, d.id)} style={{ marginTop: 14 }}>
                <ConfirmButton className="btn btn--ghost btn--sm" message="Mark as not received? No email is sent to the donor.">
                  Not received — reject
                </ConfirmButton>
              </form>
            </>
          )}
          {d.status !== "PENDING" && (
            <form action={reopenDonation.bind(null, d.id)}>
              <ConfirmButton className="btn btn--ghost btn--sm" message="Move this back to pending? It stops counting towards the goal until confirmed again.">
                Move back to pending
              </ConfirmButton>
            </form>
          )}
          {user.role === "ADMIN" && (
            <form action={deleteDonation.bind(null, d.id)} style={{ marginTop: 14 }}>
              <ConfirmButton className="btn-link" message="Delete this donation record permanently?">
                delete record
              </ConfirmButton>
            </form>
          )}
        </div>
      )}
    </>
  );
}
