import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { createTeam, renameTeam, deleteTeam, addTeamMember, removeTeamMember, saveRoutes } from "@/actions/admin/teams";
import { LEAD_SOURCES } from "@/lib/inbox";

export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  await requireUser("ADMIN");
  const [teams, users, routes] = await Promise.all([
    prisma.staffTeam.findMany({
      orderBy: { name: "asc" },
      include: {
        members: { include: { user: { select: { id: true, name: true, email: true, role: true, teamOnly: true } } } },
        _count: { select: { leads: true } },
      },
    }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
    prisma.leadRoute.findMany(),
  ]);
  const routeOf = (source: string) => routes.find((r) => r.source === source)?.teamId ?? "";

  return (
    <>
      <div className="admin-topbar">
        <h1>Teams</h1>
        <Link className="btn btn--ghost btn--sm" href="/admin/users">Staff &amp; roles</Link>
      </div>
      <p className="hint" style={{ marginBottom: 16 }}>
        Each team sees the enquiries sent to it in the <Link href="/admin/inbox">Team inbox</Link>, plus anything another team
        shares with it. Staff marked <strong>team-only</strong> (in Staff &amp; roles) see nothing else in the admin.
      </p>

      <form className="panel" action={saveRoutes}>
        <h2>Who gets what</h2>
        <p className="hint">New enquiries of each kind go to this team, and its members get an email. Without a team, only admins see them.</p>
        <table className="admin-table">
          <tbody>
            {LEAD_SOURCES.map((s) => (
              <tr key={s.key}>
                <th>{s.label}</th>
                <td>
                  <select name={`route_${s.key}`} defaultValue={routeOf(s.key)} aria-label={s.label}>
                    <option value="">No team (admins only)</option>
                    {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn btn--primary btn--sm" type="submit" style={{ marginTop: 10 }}>Save</button>
      </form>

      {teams.map((t) => {
        const outside = users.filter((u) => !t.members.some((m) => m.userId === u.id));
        return (
          <div className="panel" key={t.id}>
            <div className="inline-actions" style={{ justifyContent: "space-between" }}>
              <form action={renameTeam.bind(null, t.id)} className="inline-actions">
                <input name="name" defaultValue={t.name} aria-label="Team name" style={{ fontWeight: 700 }} />
                <button className="btn-link" type="submit">rename</button>
              </form>
              <span className="hint">{t._count.leads} leads</span>
            </div>
            <h3 style={{ margin: "12px 0 6px" }}>Members</h3>
            {t.members.length === 0 ? (
              <p className="hint">Nobody yet.</p>
            ) : (
              <ul className="plain-list">
                {t.members.map((m) => (
                  <li key={m.userId} className="inline-actions">
                    {m.user.name} <span className="hint">{m.user.email} · {m.user.role.toLowerCase()}{m.user.teamOnly ? " · team-only" : ""}</span>
                    <form action={removeTeamMember.bind(null, t.id, m.userId)}>
                      <button className="btn-link" type="submit">remove</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            {outside.length > 0 && (
              <form action={addTeamMember.bind(null, t.id)} className="inline-actions" style={{ marginTop: 8 }}>
                <select name="userId" aria-label="Add a member">
                  {outside.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
                </select>
                <button className="btn btn--ghost btn--sm" type="submit">Add to team</button>
              </form>
            )}
            <form action={deleteTeam.bind(null, t.id)} style={{ marginTop: 12 }}>
              <ConfirmButton className="btn-link" message={`Delete the ${t.name} team? Its leads stay in the inbox without a team.`}>
                delete team
              </ConfirmButton>
            </form>
          </div>
        );
      })}

      <form className="panel" action={createTeam}>
        <h2>Add a team</h2>
        <div className="inline-actions">
          <input name="name" required placeholder="e.g. Marketing" aria-label="New team name" />
          <button className="btn btn--primary btn--sm" type="submit">Add team</button>
        </div>
        <p className="hint">New staff are added in <Link href="/admin/users">Staff &amp; roles</Link>, then to a team here.</p>
      </form>
    </>
  );
}
