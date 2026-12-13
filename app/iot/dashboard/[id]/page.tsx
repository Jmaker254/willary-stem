import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requirePortalMember } from "@/lib/iot-auth";
import { formatValue, getSeries, isOnline, memberCanSeeDevice, RANGES, switchesFor, type RangeKey } from "@/lib/iot-portal";
import { portalSetRelay, portalWatchDevice } from "@/actions/iot-portal";
import RelaySwitches from "@/components/iot/RelaySwitches";
import SeriesChart from "@/components/iot/SeriesChart";
import { AutoRefresh, MetricLimitsForm } from "@/components/iot/PortalForms";

export const metadata: Metadata = { title: "Device", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function DevicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const me = await requirePortalMember(`/dashboard/${id}`);
  if (!(await memberCanSeeDevice(me.id, id))) notFound();
  const device = await prisma.device.findUnique({
    where: { id },
    include: {
      client: { select: { name: true } },
      metrics: { where: { hidden: false }, orderBy: [{ order: "asc" }, { id: "asc" }] },
    },
  });
  if (!device) notFound();
  const range: RangeKey = sp.range && sp.range in RANGES ? (sp.range as RangeKey) : "24h";
  const series = await Promise.all(device.metrics.map((m) => getSeries(m.id, range)));
  const on = isOnline(device);
  const switches = switchesFor(device);

  return (
    <section className="section iot-dash">
      <AutoRefresh />
      <div className="container">
        <p className="breadcrumb">
          <Link href="/dashboard">Dashboard</Link> » {device.name}
        </p>
        <div className="iot-dash__bar">
          <div>
            <h1>{device.name}</h1>
            <p className="iot-dash__sub">
              {device.client.name}
              {device.location ? ` · ${device.location}` : ""} ·{" "}
              <span className={`iot-status ${on ? "is-on" : "is-off"}`}>
                <i aria-hidden /> {on ? "Online" : "Offline"}
              </span>
              {device.lastSeenAt && (
                <> · last reading {device.lastSeenAt.toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" })}</>
              )}
            </p>
          </div>
          <nav className="iot-range" aria-label="Time range">
            {(Object.keys(RANGES) as RangeKey[]).map((k) => (
              <Link key={k} href={`?range=${k}`} aria-current={k === range ? "true" : undefined} scroll={false}>
                {k}
              </Link>
            ))}
          </nav>
        </div>

        {switches && (
          <RelaySwitches
            switches={switches}
            online={on}
            setRelay={portalSetRelay.bind(null, device.id)}
            watch={portalWatchDevice.bind(null, device.id)}
          />
        )}

        {device.metrics.length === 0 ? (
          <div className="iot-empty">
            <h2>Waiting for the first reading</h2>
            <p>As soon as the device sends data, its readings will appear here automatically.</p>
          </div>
        ) : (
          <div className="iot-metrics">
            {device.metrics.map((m, i) => (
              <article key={m.id} className={`iot-metric${m.state !== "OK" ? " is-alert" : ""}`}>
                <header className="iot-metric__head">
                  <div>
                    <h2>{m.label}</h2>
                    <p className="iot-metric__now">
                      {formatValue(m.lastValue, m.decimals)}
                      {m.unit && <small> {m.unit}</small>}
                    </p>
                  </div>
                  {m.state !== "OK" && (
                    <span className="iot-flag">⚠ {m.state === "LOW" ? "Below limit" : "Above limit"}</span>
                  )}
                </header>
                <SeriesChart
                  points={series[i]}
                  range={range}
                  label={m.label}
                  unit={m.unit}
                  decimals={m.decimals}
                  alertMin={m.alertMin}
                  alertMax={m.alertMax}
                />
                <details className="iot-metric__limits">
                  <summary>Email alerts {m.alertMin !== null || m.alertMax !== null ? "· on" : "· off"}</summary>
                  <MetricLimitsForm metricId={m.id} unit={m.unit} alertMin={m.alertMin} alertMax={m.alertMax} />
                </details>
              </article>
            ))}
          </div>
        )}
        <p className="iot-note">
          Times are Nairobi time. The line shows the average; the shaded band shows the lowest and highest
          reading in each period. Updates every minute.
        </p>
      </div>
    </section>
  );
}
