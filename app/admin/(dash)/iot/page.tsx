import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isOnline } from "@/lib/iot-portal";
import { iotHref } from "@/lib/sites";
import { CreateClientForm } from "@/components/admin/IotForms";

export const dynamic = "force-dynamic";

export default async function IotClientsPage() {
  const user = await requireUser("VIEWER");
  const clients = await prisma.iotClient.findMany({
    orderBy: { name: "asc" },
    include: {
      devices: { select: { lastSeenAt: true, intervalSec: true, active: true } },
      _count: { select: { access: true } },
    },
  });

  return (
    <>
      <div className="admin-topbar">
        <h1>IoT clients</h1>
        <a href={iotHref("/login")} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
          Client login page ↗
        </a>
      </div>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Each client has devices and people who can log in to see them. Add a client, add their devices (you get a
        device ID + key for the firmware), then invite the people who should see the dashboard.
      </p>
      <div className="panel">
        {clients.length === 0 ? (
          <p>No clients yet — add the first one below.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Client</th><th>Devices</th><th>Online now</th><th>People</th><th>Status</th></tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/iot/${c.id}`}>{c.name}</Link></td>
                  <td>{c.devices.length}</td>
                  <td>{c.devices.filter((d) => d.active && isOnline(d)).length}</td>
                  <td>{c._count.access}</td>
                  <td>{c.active ? "Active" : "Paused"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {user.role !== "VIEWER" && (
        <div className="panel">
          <h2>Add a client</h2>
          <CreateClientForm />
        </div>
      )}
    </>
  );
}
