import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { visibleLeadsWhere, myTeamIds, STAGES, STAGE_LABEL, SOURCE_SHORT } from "@/lib/inbox";
import type { LeadStage, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 60_000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
};

const STAGE_BADGE: Record<string, string> = {
  NEW: "is-new",
  CONTACTED: "is-pending",
  MEETING: "is-pending",
  AGREED: "is-ok",
  CLOSED: "is-archived",
};

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; stage?: string; team?: string }>;
}) {
  // Checked here, not only in the layout: Next renders pages alongside their
  // layout, so a layout-only check would still send this page's data.
  const user = await requireUser("VIEWER", { team: true });
  const isAdmin = user.role === "ADMIN" && !user.teamOnly;
  const sp = await searchParams;
  const [visible, teams, mine] = await Promise.all([
    visibleLeadsWhere(user),
    prisma.staffTeam.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    myTeamIds(user.id),
  ]);

  const views = [
    { key: "open", label: "Open" },
    { key: "mine", label: "Assigned to me" },
    { key: "unassigned", label: "Nobody yet" },
    { key: "shared", label: "Shared with my team" },
    { key: "flagged", label: "Flagged" },
    { key: "all", label: "All" },
  ];
  const view = views.some((v) => v.key === sp.view) ? sp.view! : "open";
  const stage = STAGES.some((s) => s.key === sp.stage) ? (sp.stage as LeadStage) : null;
  const team = sp.team && (isAdmin || mine.includes(sp.team)) ? sp.team : null;

  const filters: Prisma.LeadWhereInput[] = [visible];
  if (view === "open") filters.push({ stage: { notIn: ["AGREED", "CLOSED"] } });
  if (view === "mine") filters.push({ ownerId: user.id });
  if (view === "unassigned") filters.push({ ownerId: null, stage: { notIn: ["AGREED", "CLOSED"] } });
  if (view === "shared") filters.push({ shares: { some: { teamId: { in: mine } } } });
  if (view === "flagged") filters.push({ flaggedAt: { not: null } });
  if (stage) filters.push({ stage });
  if (team === "none") filters.push({ teamId: null });
  else if (team) filters.push({ teamId: team });

  const rows = await prisma.lead.findMany({
    where: { AND: filters },
    orderBy: [{ lastActivityAt: "desc" }],
    take: 300,
    include: {
      team: { select: { name: true } },
      owner: { select: { name: true } },
      shares: { select: { team: { select: { name: true } } } },
    },
  });
  const qs = (o: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const all = { view, stage, team, ...o };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    return `?${p}`;
  };
  const noTeams = mine.length === 0 && !isAdmin;

  return (
    <>
      <div className="admin-topbar">
        <h1>Team inbox</h1>
        <Link className="btn btn--ghost btn--sm" href="/admin/meetings">Meetings</Link>
      </div>

      {noTeams && (
        <div className="panel" style={{ borderColor: "var(--warn)" }}>
          You&apos;re not in a team yet, so you only see leads assigned to you. Ask an admin to add you to a team.
        </div>
      )}

      <div className="admin-filters">
        {views.map((v) => (
          <Link key={v.key} href={qs({ view: v.key })} aria-current={view === v.key}>{v.label}</Link>
        ))}
      </div>
      <div className="admin-filters">
        <Link href={qs({ stage: null })} aria-current={!stage}>any stage</Link>
        {STAGES.map((s) => (
          <Link key={s.key} href={qs({ stage: s.key })} aria-current={stage === s.key}>{s.label.toLowerCase()}</Link>
        ))}
      </div>
      {(isAdmin ? teams.length > 0 : mine.length > 1) && (
        <div className="admin-filters">
          <Link href={qs({ team: null })} aria-current={!team}>all teams</Link>
          {teams.filter((t) => isAdmin || mine.includes(t.id)).map((t) => (
            <Link key={t.id} href={qs({ team: t.id })} aria-current={team === t.id}>{t.name}</Link>
          ))}
          {isAdmin && <Link href={qs({ team: "none" })} aria-current={team === "none"}>no team</Link>}
        </div>
      )}

      <div className="panel">
        {rows.length === 0 ? (
          <p>Nothing here right now.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Who</th>
                  <th>What</th>
                  <th>Team</th>
                  <th>Owner</th>
                  <th>Stage</th>
                  <th>Last activity</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/admin/inbox/${r.id}`}>{r.name}</Link>
                      {r.flaggedAt && <span title="Flagged for William"> 🚩</span>}
                      {r.organisation && <div style={{ fontSize: "0.75rem", color: "var(--body)" }}>{r.organisation}</div>}
                    </td>
                    <td>
                      <strong style={{ fontSize: "0.8rem" }}>{SOURCE_SHORT[r.source] ?? r.source}</strong>
                      <div style={{ fontSize: "0.8rem", color: "var(--body)" }}>{r.summary.slice(0, 90)}</div>
                    </td>
                    <td>
                      {r.team?.name ?? <span className="hint">no team</span>}
                      {r.shares.length > 0 && (
                        <div style={{ fontSize: "0.75rem", color: "var(--body)" }}>
                          shared: {r.shares.map((s) => s.team.name).join(", ")}
                        </div>
                      )}
                    </td>
                    <td>{r.owner?.name ?? <span className="hint">nobody yet</span>}</td>
                    <td><span className={`badge ${STAGE_BADGE[r.stage]}`}>{STAGE_LABEL[r.stage].toLowerCase()}</span></td>
                    <td>{ago(r.lastActivityAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
