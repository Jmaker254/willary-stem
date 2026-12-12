import type { Metadata } from "next";
import Link from "next/link";
import { requirePortalMember } from "@/lib/iot-auth";
import { portalClientsFor, isOnline, formatValue } from "@/lib/iot-portal";
import { portalSignOut } from "@/actions/iot-portal";
import { AutoRefresh } from "@/components/iot/PortalForms";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";

function ago(d: Date | null): string {
  if (!d) return "never";
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [me, sp] = await Promise.all([requirePortalMember("/dashboard"), searchParams]);
  const clients = await portalClientsFor(me.id);
  const devices = clients.flatMap((c) => c.devices);
  const online = devices.filter((d) => isOnline(d)).length;
  const alerts = devices.flatMap((d) => d.metrics.filter((m) => m.state !== "OK")).length;

  return (
    <section className="section iot-dash">
      <AutoRefresh />
      <div className="container">
        <div className="iot-dash__bar">
          <div>
            <span className="eyebrow">Client dashboard</span>
            <h1>Hi {me.name.split(/\s+/)[0]}</h1>
          </div>
          <form action={portalSignOut}>
            <button className="btn btn--ghost btn--sm">Log out</button>
          </form>
        </div>
        {sp.welcome && <p className="form-feedback is-ok">Your password is set — welcome to your dashboard.</p>}

        {devices.length === 0 ? (
          <div className="iot-empty">
            <h2>No devices linked yet</h2>
            <p>
              Your account is ready, but no devices are linked to it yet. If you expected to see devices here,
              reply to your invitation email or <Link href="/quote">contact the lab</Link>.
            </p>
          </div>
        ) : (
          <>
            <ul className="iot-summary" aria-label="Summary">
              <li>
                <strong>{devices.length}</strong> device{devices.length === 1 ? "" : "s"}
              </li>
              <li className={online === devices.length ? "is-ok" : "is-warn"}>
                <strong>{online}</strong> online
              </li>
              <li className={alerts ? "is-alert" : "is-ok"}>
                <strong>{alerts}</strong> {alerts === 1 ? "reading" : "readings"} outside limits
              </li>
            </ul>
            {clients.map((c) => (
              <div key={c.id} className="iot-client">
                {clients.length > 1 && <h2 className="iot-client__name">{c.name}</h2>}
                <div className="iot-devices">
                  {c.devices.map((d) => {
                    const on = isOnline(d);
                    return (
                      <Link key={d.id} href={`/dashboard/${d.id}`} className="iot-device">
                        <div className="iot-device__head">
                          <div>
                            <h3>{d.name}</h3>
                            {d.location && <p>{d.location}</p>}
                          </div>
                          <span className={`iot-status ${on ? "is-on" : "is-off"}`}>
                            <i aria-hidden /> {on ? "Online" : "Offline"}
                          </span>
                        </div>
                        {d.metrics.length === 0 ? (
                          <p className="iot-device__none">Waiting for the first reading…</p>
                        ) : (
                          <ul className="iot-device__vals">
                            {d.metrics.slice(0, 6).map((m) => (
                              <li key={m.id} className={m.state !== "OK" ? "is-alert" : undefined}>
                                <span>{m.label}</span>
                                <strong>
                                  {formatValue(m.lastValue, m.decimals)}
                                  {m.unit && <small> {m.unit}</small>}
                                </strong>
                                {m.state !== "OK" && <em>⚠ {m.state === "LOW" ? "Below limit" : "Above limit"}</em>}
                              </li>
                            ))}
                          </ul>
                        )}
                        <p className="iot-device__foot">Last reading {ago(d.lastSeenAt)} · View history →</p>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
