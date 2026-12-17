import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import Badge from "@/components/admin/Badge";
import ConfirmButton from "@/components/admin/ConfirmButton";
import SelectAll from "@/components/admin/SelectAll";
import EmailCheck from "@/components/admin/EmailCheck";
import { verifiedSet } from "@/lib/email-verify";
import { bulkApplications } from "@/actions/admin/applications";
import { STAGE_LABEL } from "@/lib/join";
import type { ApplicationStatus, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const STATUSES = ["ALL", "NEW", "SHORTLISTED", "ACCEPTED", "REJECTED", "SPAM"];

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; role?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status ?? "") ? sp.status! : "ALL";
  const role = sp.role ?? "ALL";

  const where: Prisma.ApplicationWhereInput = {
    ...(status !== "ALL" ? { status: status as ApplicationStatus } : { status: { not: "SPAM" } }),
    ...(role !== "ALL" ? { openingId: role } : {}),
  };
  const [rows, openings, spamCount] = await Promise.all([
    prisma.application.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { opening: { select: { title: true } }, _count: { select: { files: true } } },
    }),
    prisma.opening.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true } }),
    prisma.application.count({ where: { status: "SPAM" } }),
  ]);
  const verified = await verifiedSet(rows.map((r) => r.email));
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ status, role, ...o }).toString();

  return (
    <>
      <div className="admin-topbar">
        <h1>Applications</h1>
        <Link className="btn btn--ghost btn--sm" href="/admin/content/openings">
          Manage openings
        </Link>
      </div>

      <div className="admin-filters">
        <Link href={qs({ role: "ALL" })} aria-current={role === "ALL"}>all roles</Link>
        {openings.map((o) => (
          <Link key={o.id} href={qs({ role: o.id })} aria-current={role === o.id}>
            {o.title}
          </Link>
        ))}
      </div>
      <div className="admin-filters">
        {STATUSES.map((s) => (
          <Link key={s} href={qs({ status: s })} aria-current={status === s}>
            {s === "ALL" ? "all (not spam)" : s.toLowerCase()}
            {s === "SPAM" && spamCount > 0 ? ` (${spamCount})` : ""}
          </Link>
        ))}
      </div>

      {isAdmin && status === "SPAM" && spamCount > 0 && (
        <form action={bulkApplications} style={{ marginBottom: 12 }}>
          <input type="hidden" name="op" value="purge-spam" />
          <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message={`Delete all ${spamCount} spam applications for good?`}>
            Delete all spam ({spamCount})
          </ConfirmButton>
        </form>
      )}

      <form className="panel" action={bulkApplications}>
        {rows.length === 0 ? (
          <p>No applications match.</p>
        ) : (
          <>
            <div className="admin-bulk">
              <span>With selected:</span>
              <button className="btn btn--ghost btn--sm" type="submit" name="op" value="SHORTLISTED">Shortlist</button>
              <button className="btn btn--ghost btn--sm" type="submit" name="op" value="SPAM">Mark spam</button>
              {isAdmin && (
                <ConfirmButton className="btn btn--ghost btn--sm btn--danger" message="Delete the ticked applications for good?" name="op" value="delete">
                  Delete
                </ConfirmButton>
              )}
            </div>
            <table className="admin-table">
              <thead>
                <tr>
                  <th><SelectAll /></th>
                  <th>When</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Background</th>
                  <th>Files</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.name}`} /></td>
                    <td>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td>
                      <Link href={`/admin/applications/${r.id}`}>{r.name}</Link>
                      <div style={{ fontSize: "0.75rem", color: "var(--body)" }}>
                        {r.email} <EmailCheck ok={verified.has(r.email.toLowerCase())} />
                      </div>
                    </td>
                    <td>{r.opening.title}</td>
                    <td>
                      {STAGE_LABEL[r.stage] ?? r.stage}
                      {r.institution ? ` · ${r.institution}` : ""}
                    </td>
                    <td>{r._count.files || "—"}</td>
                    <td><Badge value={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </form>
    </>
  );
}
