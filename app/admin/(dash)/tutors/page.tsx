import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import TutorInviteForm from "@/components/admin/TutorInviteForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { revokeInvite, setTutorActive } from "@/actions/admin/tutors";

export const dynamic = "force-dynamic";

const fmt = (d: Date) =>
  d.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

export default async function TutorsPage() {
  await requireUser("EDITOR");
  const [tutors, invites] = await Promise.all([
    prisma.tutorProfile.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        member: { select: { name: true, email: true, phone: true } },
        _count: { select: { courses: true } },
      },
    }),
    prisma.tutorInvite.findMany({
      where: { acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <>
      <h1>Tutors</h1>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Invite tutors to teach on Willary STEM. They get their own login at
        /teach to build classes; you approve each class before it goes live.
      </p>

      <div className="panel">
        <h2>Invite a tutor</h2>
        <TutorInviteForm />
      </div>

      {invites.length > 0 && (
        <div className="panel">
          <h2>Pending invitations</h2>
          <table className="admin-table">
            <thead>
              <tr><th>Email</th><th>Name</th><th>Sent</th><th>Expires</th><th /></tr>
            </thead>
            <tbody>
              {invites.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td>{i.name ?? "—"}</td>
                  <td>{fmt(i.createdAt)}</td>
                  <td>{fmt(i.expiresAt)}</td>
                  <td>
                    <form action={revokeInvite.bind(null, i.id)}>
                      <ConfirmButton className="btn-link" message={`Cancel the invitation to ${i.email}?`}>
                        cancel
                      </ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="panel">
        <h2>Tutors ({tutors.length})</h2>
        {tutors.length === 0 ? (
          <p>No tutors yet — send the first invitation above.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Headline</th><th>Classes</th><th>Joined</th><th>Status</th></tr>
            </thead>
            <tbody>
              {tutors.map((t) => (
                <tr key={t.id}>
                  <td>{t.member.name}</td>
                  <td><a href={`mailto:${t.member.email}`}>{t.member.email}</a></td>
                  <td>{t.headline || "—"}</td>
                  <td>{t._count.courses}</td>
                  <td>{fmt(t.createdAt)}</td>
                  <td>
                    <form action={setTutorActive.bind(null, t.id, !t.active)}>
                      <ConfirmButton
                        className="btn-link"
                        message={t.active ? `Deactivate ${t.member.name}? They lose access to /teach.` : `Reactivate ${t.member.name}?`}
                      >
                        {t.active ? "active · deactivate" : "inactive · reactivate"}
                      </ConfirmButton>
                    </form>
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
