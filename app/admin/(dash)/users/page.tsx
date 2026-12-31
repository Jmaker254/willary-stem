import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { setUserRole, deleteUser, resetUserTwoFactor, setUserTeamOnly } from "@/actions/admin/users";
import Link from "next/link";
import { CreateUserForm, ResetPasswordForm } from "@/components/admin/UserAdmin";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const me = await requireUser("ADMIN");
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: { staffTeams: { include: { team: { select: { name: true } } } } },
  });

  return (
    <>
      <h1>Staff &amp; roles</h1>

      <div className="panel">
        <h2>Add a staff member</h2>
        <CreateUserForm />
      </div>

      <div className="panel">
        <h2>Staff</h2>
        <p className="hint">
          Click <strong>full admin / team-only</strong> to switch. Team-only staff (e.g. partnerships, marketing) see only their
          teams&apos; inbox, meetings and their own security page. Put people in teams on the <Link href="/admin/teams">Teams</Link> page.
        </p>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Access</th>
              <th>2-step login</th>
              <th>Password</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.name}
                  {u.id === me.id ? " (you)" : ""}
                </td>
                <td>{u.email}</td>
                <td>
                  <span className="inline-actions">
                    {Object.values(Role).map((r) => (
                      <form key={r} action={setUserRole.bind(null, u.id, r)}>
                        <button
                          className="btn-link"
                          type="submit"
                          disabled={u.role === r || u.id === me.id}
                          style={{ fontWeight: u.role === r ? 700 : 400 }}
                        >
                          {r.toLowerCase()}
                        </button>
                      </form>
                    ))}
                  </span>
                </td>
                <td>
                  <form action={setUserTeamOnly.bind(null, u.id, !u.teamOnly)}>
                    <button className="btn-link" type="submit" disabled={u.id === me.id} title={u.teamOnly ? "Sees only their teams' inbox and meetings" : "Sees the whole admin (by role)"}>
                      {u.teamOnly ? "team-only" : "full admin"}
                    </button>
                  </form>
                  <div style={{ fontSize: "0.75rem", color: "var(--body)" }}>
                    {u.staffTeams.length ? u.staffTeams.map((m) => m.team.name).join(", ") : "no team"}
                  </div>
                </td>
                <td>
                  {u.totpEnabledAt ? (
                    <span className="inline-actions">
                      <span className="badge is-ok">On</span>
                      {u.id !== me.id && (
                        <form action={resetUserTwoFactor.bind(null, u.id)}>
                          <ConfirmButton className="btn-link" message={`Turn off 2-step login for ${u.email}? Use this if they lost their phone. They will be signed out.`}>
                            reset
                          </ConfirmButton>
                        </form>
                      )}
                    </span>
                  ) : u.lockedUntil && u.lockedUntil > new Date() ? (
                    <span className="badge is-cancelled">Locked</span>
                  ) : (
                    <span className="badge is-archived">Off</span>
                  )}
                </td>
                <td>
                  <ResetPasswordForm id={u.id} />
                </td>
                <td>
                  {u.id !== me.id && (
                    <form action={deleteUser.bind(null, u.id)}>
                      <ConfirmButton className="btn-link" message={`Delete ${u.email}?`}>
                        delete
                      </ConfirmButton>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
