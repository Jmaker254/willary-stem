import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uploadStore } from "@/lib/resource-files";
import { deleteResource } from "@/actions/admin/resources";
import ResourceForm from "@/components/admin/ResourceForm";
import ConfirmButton from "@/components/admin/ConfirmButton";

export const metadata = { title: "Class material" };
export const dynamic = "force-dynamic";

const fmt = (d: Date) =>
  d.toLocaleString("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });

export default async function ResourcePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const user = await requireUser("VIEWER");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const r = await prisma.resource.findUnique({
    where: { id },
    include: {
      cohorts: { select: { id: true } },
      views: { orderBy: { createdAt: "desc" }, take: 200, include: { member: { select: { name: true, email: true } } } },
      _count: { select: { views: true } },
    },
  });
  if (!r) notFound();
  const cohorts = await prisma.cohort.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    select: { id: true, title: true, status: true },
  });

  // Per learner: how often and when they last opened it.
  const byLearner = new Map<string, { name: string; email: string; count: number; last: Date }>();
  for (const v of r.views) {
    const cur = byLearner.get(v.memberId);
    if (cur) cur.count++;
    else byLearner.set(v.memberId, { name: v.member.name, email: v.member.email, count: 1, last: v.createdAt });
  }

  return (
    <>
      <p><Link href="/admin/resources">← Class materials</Link></p>
      <h1>{r.title}</h1>
      {sp.created && <p className="form-feedback is-ok">Material added.</p>}
      {user.role !== "VIEWER" && (
        <div className="panel">
          <ResourceForm
            store={uploadStore()}
            cohorts={cohorts}
            initial={{
              id: r.id,
              title: r.title,
              description: r.description,
              kind: r.kind,
              url: r.url ?? "",
              githubRepo: r.githubRepo ?? "",
              order: r.order,
              published: r.published,
              watermark: r.watermark,
              fileName: r.fileName,
              fileSize: r.fileSize,
              cohortIds: r.cohorts.map((c) => c.id),
            }}
          />
        </div>
      )}

      <div className="panel">
        <h2>Who opened it ({r._count.views} time{r._count.views === 1 ? "" : "s"})</h2>
        {byLearner.size === 0 ? (
          <p>No one yet.</p>
        ) : (
          <table className="admin-table">
            <thead><tr><th>Learner</th><th>Times</th><th>Last opened (Nairobi)</th></tr></thead>
            <tbody>
              {[...byLearner.values()].map((l) => (
                <tr key={l.email}>
                  <td>{l.name}<div className="muted-sm">{l.email}</div></td>
                  <td>{l.count}</td>
                  <td>{fmt(l.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {r._count.views > 200 && <p className="form-note">Showing the latest 200 opens.</p>}
      </div>

      {user.role !== "VIEWER" && (
        <div className="panel">
          <h2>Delete</h2>
          <form action={deleteResource.bind(null, r.id)}>
            <ConfirmButton className="btn btn--ghost btn--sm" message="Delete this material (and its file)? Learners lose access immediately.">
              Delete material
            </ConfirmButton>
          </form>
        </div>
      )}
    </>
  );
}
