import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { academyHref } from "@/lib/sites";
import { formatBytes, uploadStore } from "@/lib/resource-files";
import { githubEnabled, repoUrl } from "@/lib/github";
import { stillEntitled } from "@/lib/learn";
import {
  githubInviteNow,
  githubMark,
  githubRemoveNow,
  inviteCohortLearners,
} from "@/actions/admin/resources";
import ConfirmButton from "@/components/admin/ConfirmButton";

export const metadata = { title: "Class materials" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { FILE: "File", LINK: "Link", VIDEO: "Video", GITHUB: "GitHub repo" };

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ invited?: string; deleted?: string }>;
}) {
  const user = await requireUser("VIEWER");
  const sp = await searchParams;
  const canEdit = user.role !== "VIEWER";

  const [resources, invites, cohorts] = await Promise.all([
    prisma.resource.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      include: { cohorts: { select: { id: true, title: true } }, _count: { select: { views: true } } },
    }),
    prisma.githubInvite.findMany({
      where: { status: { in: ["PENDING", "FAILED", "INVITED"] } },
      orderBy: { createdAt: "asc" },
      include: { resource: { select: { title: true, githubRepo: true } }, member: { select: { name: true, email: true } } },
    }),
    prisma.cohort.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      include: {
        bookings: {
          where: { status: "CONFIRMED" },
          select: { memberId: true, member: { select: { emailVerifiedAt: true } } },
        },
        _count: { select: { resources: true } },
      },
    }),
  ]);

  const todo = invites.filter((i) => i.status !== "INVITED");
  // Invited learners whose place has since been cancelled — should come off GitHub.
  const ended = [];
  for (const i of invites.filter((x) => x.status === "INVITED")) {
    if (!(await stillEntitled(i.memberId, i.resourceId))) ended.push(i);
  }
  const store = uploadStore();
  const gh = githubEnabled();
  const classes = cohorts.filter((c) => c.bookings.length > 0 || c._count.resources > 0);

  return (
    <>
      <div className="admin-topbar">
        <h1>Class materials</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <a href={academyHref("/learn")} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
            Learner area ↗
          </a>
          {canEdit && <Link href="/admin/resources/new" className="btn btn--primary btn--sm">Add material</Link>}
        </div>
      </div>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Notes, files, links and private GitHub repos for paying students. Learners with a <strong>confirmed</strong> booking
        see the materials of their class at academy.willarystem.com/learn — confirming a payment emails them the link.
      </p>
      {sp.invited && <p className="form-feedback is-ok">Sent access emails to {sp.invited} learner{sp.invited === "1" ? "" : "s"}.</p>}
      {sp.deleted && <p className="form-feedback is-ok">Material deleted.</p>}
      {store !== "private" && (
        <p className="form-feedback is-warn">
          {store === "public"
            ? "Files are stored under secret names in the public Blob store. For full protection, create a private Blob store in Vercel and connect it with the prefix PRIVATE_BLOB (adds PRIVATE_BLOB_READ_WRITE_TOKEN); new uploads then go there."
            : "Development mode: files are stored on this computer."}
        </p>
      )}

      <div className="panel">
        {resources.length === 0 ? (
          <p>No materials yet. {canEdit && <Link href="/admin/resources/new">Add the first one</Link>}</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Title</th><th>Type</th><th>Classes</th><th>Opened</th><th>Status</th></tr>
            </thead>
            <tbody>
              {resources.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/admin/resources/${r.id}`}>{r.title}</Link>
                    {r.kind === "FILE" && r.fileName && (
                      <div className="muted-sm">{r.fileName} {formatBytes(r.fileSize)}</div>
                    )}
                  </td>
                  <td>{KIND[r.kind]}</td>
                  <td>{r.cohorts.length ? r.cohorts.map((c) => c.title).join(", ") : <span className="badge is-pending">No class</span>}</td>
                  <td>{r._count.views}</td>
                  <td>{r.published ? <span className="badge is-ok">Visible</span> : <span className="badge is-archived">Hidden</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>GitHub access requests</h2>
        <p className="form-note">
          {gh
            ? "Invites are sent automatically. Anything listed here needs a look."
            : "GitHub isn't connected, so add these people by hand: on the repository, Settings → Collaborators → Add people (Read access). Then mark them invited. To automate this, set GITHUB_TOKEN in Vercel."}
        </p>
        {todo.length === 0 && ended.length === 0 ? (
          <p>Nothing to do.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Learner</th><th>GitHub user</th><th>Repository</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {todo.map((i) => (
                <tr key={i.id}>
                  <td>{i.member.name}<div className="muted-sm">{i.member.email}</div></td>
                  <td><a href={`https://github.com/${i.username}`} target="_blank" rel="noreferrer">@{i.username}</a></td>
                  <td>
                    <a href={repoUrl(i.resource.githubRepo ?? "")} target="_blank" rel="noreferrer">{i.resource.githubRepo}</a>
                  </td>
                  <td>
                    {i.status === "FAILED" ? <span className="badge is-cancelled">Failed</span> : <span className="badge is-pending">To add</span>}
                    {i.error && <div className="muted-sm">{i.error}</div>}
                  </td>
                  <td>
                    {canEdit && (
                      <div className="res-actions">
                        {gh && (
                          <form action={githubInviteNow.bind(null, i.id)}>
                            <button className="btn btn--primary btn--sm">Invite on GitHub</button>
                          </form>
                        )}
                        <form action={githubMark.bind(null, i.id, "INVITED")}>
                          <button className="btn btn--ghost btn--sm">Mark invited</button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {ended.map((i) => (
                <tr key={i.id}>
                  <td>{i.member.name}<div className="muted-sm">{i.member.email}</div></td>
                  <td>@{i.username}</td>
                  <td>{i.resource.githubRepo}</td>
                  <td><span className="badge is-cancelled">Place ended — remove</span></td>
                  <td>
                    {canEdit && (
                      <div className="res-actions">
                        {gh && (
                          <form action={githubRemoveNow.bind(null, i.id)}>
                            <button className="btn btn--primary btn--sm">Remove on GitHub</button>
                          </form>
                        )}
                        <form action={githubMark.bind(null, i.id, "REMOVED")}>
                          <button className="btn btn--ghost btn--sm">Mark removed</button>
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>Learner access by class</h2>
        <p className="form-note">
          Confirming a payment sends the learner their access email. Bookings confirmed before this feature existed
          haven&apos;t had one — send them here.
        </p>
        {classes.length === 0 ? (
          <p>No confirmed bookings yet.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Class</th><th>Confirmed</th><th>Active learner accounts</th><th>Materials</th><th></th></tr>
            </thead>
            <tbody>
              {classes.map((c) => {
                const unlinked = c.bookings.filter((b) => !b.memberId).length;
                const active = c.bookings.filter((b) => b.member?.emailVerifiedAt).length;
                return (
                  <tr key={c.id}>
                    <td>{c.title}</td>
                    <td>{c.bookings.length}</td>
                    <td>{active}</td>
                    <td>{c._count.resources}</td>
                    <td>
                      {canEdit && unlinked > 0 && (
                        <form action={inviteCohortLearners.bind(null, c.id)}>
                          <ConfirmButton
                            className="btn btn--primary btn--sm"
                            message={`Email ${unlinked} learner${unlinked === 1 ? "" : "s"} a link to their class materials?`}
                          >
                            Send access to {unlinked}
                          </ConfirmButton>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
