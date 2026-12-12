import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isOnline } from "@/lib/iot-portal";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { ClientEditForm, CreateDeviceForm, InviteUserForm } from "@/components/admin/IotForms";
import { deleteIotClient, removeAccess, setAccessAlerts } from "@/actions/admin/iot";

export const dynamic = "force-dynamic";

function ago(d: Date | null) {
  if (!d) return "never";
  return d.toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });
}

export default async function IotClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("VIEWER");
  const { id } = await params;
  const c = await prisma.iotClient.findUnique({
    where: { id },
    include: {
      devices: { orderBy: { name: "asc" }, include: { _count: { select: { metrics: true } } } },
      access: { orderBy: { createdAt: "asc" }, include: { member: { select: { name: true, email: true, emailVerifiedAt: true } } } },
    },
  });
  if (!c) notFound();
  const canEdit = user.role !== "VIEWER";

  return (
    <>
      <p className="breadcrumb" style={{ color: "var(--body)" }}>
        <Link href="/admin/iot">← All IoT clients</Link>
      </p>
      <div className="admin-topbar">
        <h1>{c.name}</h1>
        <span className={`badge ${c.active ? "is-ok" : "is-archived"}`}>{c.active ? "active" : "paused"}</span>
      </div>

      <div className="panel">
        <h2>Devices</h2>
        {c.devices.length === 0 ? (
          <p>No devices yet.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Device</th><th>ID</th><th>Readings</th><th>Status</th><th>Last reading</th></tr>
            </thead>
            <tbody>
              {c.devices.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link href={`/admin/iot/devices/${d.id}`}>{d.name}</Link>
                    {d.location && <div style={{ fontSize: "0.8rem", color: "var(--body)" }}>{d.location}</div>}
                  </td>
                  <td><code>{d.deviceKey}</code></td>
                  <td>{d._count.metrics}</td>
                  <td>{!d.active ? "Disabled" : isOnline(d) ? "🟢 Online" : "⚪ Offline"}</td>
                  <td>{ago(d.lastSeenAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {canEdit && (
          <>
            <h3 style={{ marginTop: 20 }}>Add a device</h3>
            <CreateDeviceForm clientId={c.id} />
          </>
        )}
      </div>

      <div className="panel">
        <h2>People who can log in</h2>
        {c.access.length === 0 ? (
          <p>Nobody yet. Invite the client below — they get an email to set a password.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Account</th><th>Alert emails</th><th></th></tr>
            </thead>
            <tbody>
              {c.access.map((a) => (
                <tr key={a.id}>
                  <td>{a.member.name}</td>
                  <td>{a.member.email}</td>
                  <td>{a.member.emailVerifiedAt ? "Password set" : "Invited"}</td>
                  <td>
                    {canEdit ? (
                      <form action={setAccessAlerts.bind(null, a.id, !a.alerts)}>
                        <button className="btn-link">{a.alerts ? "On — turn off" : "Off — turn on"}</button>
                      </form>
                    ) : a.alerts ? "On" : "Off"}
                  </td>
                  <td>
                    {canEdit && (
                      <form action={removeAccess.bind(null, a.id)}>
                        <ConfirmButton className="btn-link" message={`Remove ${a.member.email}'s access to ${c.name}?`}>
                          remove
                        </ConfirmButton>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {canEdit && (
          <>
            <h3 style={{ marginTop: 20 }}>Invite someone</h3>
            <InviteUserForm clientId={c.id} />
          </>
        )}
      </div>

      {canEdit && (
        <div className="panel">
          <h2>Client details</h2>
          <ClientEditForm client={c} />
          {user.role === "ADMIN" && (
            <form action={deleteIotClient.bind(null, c.id)} style={{ marginTop: 18 }}>
              <ConfirmButton className="btn-link" message={`Delete ${c.name}, all its devices and ALL their readings? This cannot be undone.`}>
                delete client and all data
              </ConfirmButton>
            </form>
          )}
        </div>
      )}
    </>
  );
}
