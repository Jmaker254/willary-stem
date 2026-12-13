import Link from "next/link";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import { formatKes } from "@/lib/money";

export const dynamic = "force-dynamic";

const TABS = ["PENDING", "CONFIRMED", "REJECTED", "ALL"] as const;
type Tab = (typeof TABS)[number];
const METHOD: Record<string, string> = { MPESA: "M-Pesa", PAYPAL: "PayPal", BANK: "Bank", TRANSFER: "Transfer from abroad", OTHER: "Other" };

export default async function DonationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser("VIEWER");
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.status ?? "") ? (sp.status as Tab) : "PENDING";
  const [rows, counts, total] = await Promise.all([
    prisma.donation.findMany({
      where: tab === "ALL" ? {} : { status: tab },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { campaign: { select: { title: true } } },
    }),
    prisma.donation.findMany({ select: { status: true } }),
    prisma.donation.aggregate({ where: { status: "CONFIRMED" }, _sum: { amountKes: true } }),
  ]);
  const verified = await verifiedSet(rows.map((r) => r.email));
  const count = (s: string) => (s === "ALL" ? counts.length : counts.filter((c) => c.status === s).length);

  return (
    <>
      <div className="admin-topbar">
        <h1>Donations</h1>
        <Link href="/admin/content/campaigns" className="btn btn--ghost btn--sm">Fundraising goals</Link>
      </div>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Confirmed through the website so far: <strong>{formatKes(total._sum.amountKes ?? 0)}</strong>. Check each
        pending gift against your M-Pesa / PayPal / bank statement before confirming — only confirmed gifts count
        towards goals, and the donor gets a thank-you email when you confirm.
      </p>
      <div className="admin-tabs" style={{ display: "flex", gap: 8, margin: "16px 0" }}>
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/donations?status=${t}`}
            className={`btn btn--sm ${t === tab ? "btn--primary" : "btn--ghost"}`}
          >
            {t.toLowerCase()} ({count(t)})
          </Link>
        ))}
      </div>
      <div className="panel">
        {rows.length === 0 ? (
          <p>No {tab === "ALL" ? "" : tab.toLowerCase()} donations.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Date</th><th>Donor</th><th>For</th><th>Method</th><th>Amount</th><th>Status</th></tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td>{d.createdAt.toISOString().slice(0, 10)}</td>
                  <td>
                    <Link href={`/admin/donations/${d.id}`}>{d.name}</Link>
                    <div style={{ fontSize: "0.8rem", color: "var(--body)" }}>{d.email} <EmailCheck ok={verified.has(d.email.toLowerCase())} /></div>
                  </td>
                  <td>{d.campaign?.title ?? "Where most needed"}</td>
                  <td>
                    {METHOD[d.method]}
                    {d.mpesaCode && <div style={{ fontSize: "0.8rem", fontFamily: "monospace" }}>{d.mpesaCode}</div>}
                  </td>
                  <td>
                    {d.currency === "KES" ? formatKes(d.amount) : `${d.currency} ${d.amount}`}
                    {d.status === "CONFIRMED" && d.currency !== "KES" && d.amountKes != null && (
                      <div style={{ fontSize: "0.8rem", color: "var(--body)" }}>= {formatKes(d.amountKes)}</div>
                    )}
                  </td>
                  <td><Badge value={d.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
