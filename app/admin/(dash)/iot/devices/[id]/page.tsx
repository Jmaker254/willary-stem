import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatValue, getSeries, isOnline, switchesFor } from "@/lib/iot-portal";
import { DEFAULT_PROFILE, readProfile } from "@/lib/iot-profile";
import DeviceProfileForm from "@/components/admin/DeviceProfileForm";
import RelaySwitches from "@/components/iot/RelaySwitches";
import { iotHref } from "@/lib/sites";
import ConfirmButton from "@/components/admin/ConfirmButton";
import SeriesChart from "@/components/iot/SeriesChart";
import { DeviceEditForm, MetricRowForm, RegenerateSecretForm } from "@/components/admin/IotForms";
import { adminSetRelay, adminWatchDevice, deleteDevice, deleteMetric } from "@/actions/admin/iot";

export const dynamic = "force-dynamic";

function firmware(deviceKey: string, interval: number, url: string) {
  return `// ESP32 (Wi-Fi) — sends readings to Willary STEM IoT every ${interval} s
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

const char* WIFI_SSID  = "your-wifi";
const char* WIFI_PASS  = "your-wifi-password";
const char* DEVICE_ID  = "${deviceKey}";
const char* DEVICE_KEY = "PASTE-THE-DEVICE-KEY-HERE";
const char* URL        = "${url}";
const unsigned long INTERVAL_MS = ${interval}000UL;

void setup() {
  Serial.begin(115200);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(500);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) WiFi.reconnect();

  // Replace with your sensors. Keys become the reading names on the dashboard.
  float soil = analogRead(34) * 100.0 / 4095.0;
  float temp = 25.0;
  String body = String("{\\"values\\":{\\"soil\\":") + soil + ",\\"temp\\":" + temp + "}}";

  WiFiClientSecure tls;
  tls.setInsecure();  // simplest; for production, pin the server's root CA instead
  HTTPClient http;
  http.begin(tls, URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Id", DEVICE_ID);
  http.addHeader("X-Device-Key", DEVICE_KEY);
  int code = http.POST(body);
  Serial.printf("POST %d %s\\n", code, http.getString().c_str());
  http.end();

  delay(INTERVAL_MS);
}`;
}

export default async function DeviceAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("VIEWER");
  const { id } = await params;
  const d = await prisma.device.findUnique({
    where: { id },
    include: { client: { select: { id: true, name: true } }, metrics: { orderBy: [{ order: "asc" }, { id: "asc" }] } },
  });
  if (!d) notFound();
  const canEdit = user.role !== "VIEWER";
  const url = iotHref("/api/iot/ingest");
  const series = await Promise.all(d.metrics.map((m) => getSeries(m.id, "24h")));
  const switches = switchesFor(d);
  const profile = d.config ? readProfile(d.config) : DEFAULT_PROFILE;
  const boardState =
    d.appliedVersion === null
      ? "The board hasn't checked in yet."
      : d.configVersion === 0
        ? "Board is connected — no profile saved yet."
        : d.appliedVersion === d.configVersion
          ? `✅ Board is running the latest settings (v${d.configVersion}).`
          : `⏳ Board is on v${d.appliedVersion}; v${d.configVersion} is waiting for its next check-in.`;
  const curl = `curl -X POST ${url} \\
  -H "Content-Type: application/json" \\
  -H "X-Device-Id: ${d.deviceKey}" \\
  -H "X-Device-Key: YOUR-DEVICE-KEY" \\
  -d '{"values":{"test":1}}'`;

  return (
    <>
      <p className="breadcrumb" style={{ color: "var(--body)" }}>
        <Link href={`/admin/iot/${d.client.id}`}>← {d.client.name}</Link>
      </p>
      <div className="admin-topbar">
        <h1>{d.name}</h1>
        <span>{!d.active ? "Disabled" : isOnline(d) ? "🟢 Online" : "⚪ Offline"}</span>
      </div>
      <p style={{ color: "var(--body)", marginTop: -8 }}>
        Device ID <code>{d.deviceKey}</code> · reports every {d.intervalSec}s · last reading{" "}
        {d.lastSeenAt ? d.lastSeenAt.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) : "never"}
        {d.lastIp ? ` from ${d.lastIp}` : ""}
      </p>

      {switches && (
        <div className="panel">
          <RelaySwitches
            switches={switches}
            online={isOnline(d)}
            setRelay={adminSetRelay.bind(null, d.id)}
            watch={adminWatchDevice.bind(null, d.id)}
          />
        </div>
      )}

      <div className="panel">
        <h2>Board setup</h2>
        <p style={{ color: "var(--body)" }}>
          {boardState}
          {d.firmware ? ` Firmware ${d.firmware}.` : ""}
        </p>
        <p style={{ color: "var(--body)", fontSize: "0.92rem" }}>
          Choose what&apos;s fitted on this board. Saving sends it to the board — it restarts into the new settings
          within about 30 seconds. No reflashing. The readings appear on the client&apos;s dashboard automatically.
        </p>
        <DeviceProfileForm deviceId={d.id} initial={profile} disabled={!canEdit} />
      </div>

      <div className="panel">
        <h2>Readings</h2>
        {d.metrics.length === 0 ? (
          <p>
            No readings yet. Each key the device sends (e.g. <code>soil</code>, <code>temp</code>) appears here
            automatically the first time — then give it a label, unit and alert limits.
          </p>
        ) : (
          <>
            <p style={{ color: "var(--body)", fontSize: "0.9rem" }}>
              key · label · unit · decimals · alert below · alert above · order · hide from client
            </p>
            {d.metrics.map((m) => (
              <div key={m.id} className="iot-admin-metric">
                {canEdit ? <MetricRowForm m={m} /> : <strong>{m.label}</strong>}
                <div className="iot-admin-metric__now">
                  Now: <strong>{formatValue(m.lastValue, m.decimals)} {m.unit}</strong> · state {m.state.toLowerCase()}
                  {user.role === "ADMIN" && (
                    <form action={deleteMetric.bind(null, m.id)} style={{ display: "inline", marginLeft: 10 }}>
                      <ConfirmButton className="btn-link" message={`Delete "${m.label}" and all its readings?`}>
                        delete
                      </ConfirmButton>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {d.metrics.length > 0 && (
        <div className="panel">
          <h2>Last 24 hours</h2>
          {d.metrics.map((m, i) => (
            <div key={m.id} style={{ marginBottom: 24 }}>
              <h3 style={{ fontSize: "1rem" }}>{m.label}</h3>
              <SeriesChart
                points={series[i]}
                range="24h"
                label={m.label}
                unit={m.unit}
                decimals={m.decimals}
                alertMin={m.alertMin}
                alertMax={m.alertMax}
              />
            </div>
          ))}
        </div>
      )}

      {canEdit && (
        <div className="panel">
          <h2>Device settings</h2>
          <DeviceEditForm device={d} />
          <h3 style={{ marginTop: 22 }}>Device key</h3>
          <p style={{ color: "var(--body)" }}>
            The key was shown once when the device was created. If it&apos;s lost or leaked, create a new one and
            update the firmware.
          </p>
          <RegenerateSecretForm deviceId={d.id} />
        </div>
      )}

      <div className="panel">
        <h2>Connecting the board</h2>
        <h3>Willary universal firmware (recommended)</h3>
        <ol>
          <li>
            Flash <code>firmware/willary-home/willary-home.ino</code> from the website repo once — the same file for
            every board (libraries are listed at the top of the file).
          </li>
          <li>
            Power the board. It opens a Wi-Fi hotspot called <strong>Willary-Setup-XXXX</strong>. Join it with a phone;
            the setup page opens (or go to <code>192.168.4.1</code>).
          </li>
          <li>
            Enter the home&apos;s Wi-Fi, Device ID <code>{d.deviceKey}</code> and the device key, then save. The board
            connects, downloads the settings above and starts.
          </li>
          <li>
            To change Wi-Fi later: hold the <strong>BOOT</strong> button for 5 seconds — the hotspot comes back. On the
            home network the board&apos;s own page is at <code>http://willary-{d.deviceKey.slice(4)}.local</code>.
          </li>
        </ol>
        <details>
        <summary><strong>Writing your own firmware instead</strong></summary>
        <p>
          The device sends a small JSON message over HTTPS to <code>{url}</code> with its ID and key in headers.
          Each key in <code>values</code> becomes a reading on the dashboard.
        </p>
        <h3>Test from a computer</h3>
        <pre className="iot-code">{curl}</pre>
        <h3>ESP32 on Wi-Fi</h3>
        <pre className="iot-code">{firmware(d.deviceKey, d.intervalSec, url)}</pre>
        <h3>GSM devices</h3>
        <ul>
          <li>
            Use a module that supports <strong>TLS 1.2</strong> (A7670, SIM7600 / SIM7080 family) — the old SIM800
            can&apos;t connect to modern HTTPS sites.
          </li>
          <li>
            Send the same request with TinyGSM + its SSL client, or AT HTTP commands. If headers are awkward, put{" "}
            <code>&quot;device&quot;</code> and <code>&quot;key&quot;</code> in the JSON body instead.
          </li>
          <li>
            When there&apos;s no signal, keep readings in memory and send them later as{" "}
            <code>{`{"batch":[{"ts":1765540000,"values":{...}}, ...]}`}</code> (ts = unix seconds, up to 120 per
            message, up to 7 days old).
          </li>
        </ul>
        <p style={{ color: "var(--body)", fontSize: "0.9rem" }}>
          Single messages closer than 20 seconds apart are refused (reply 429) to protect storage. Raw readings are
          kept 7 days; hourly averages, lows and highs are kept for long-term history.
        </p>
        </details>
      </div>

      {user.role === "ADMIN" && (
        <form action={deleteDevice.bind(null, d.id)} style={{ margin: "10px 0 30px" }}>
          <ConfirmButton className="btn-link" message={`Delete ${d.name} and ALL its readings? This cannot be undone.`}>
            delete device and its data
          </ConfirmButton>
        </form>
      )}
    </>
  );
}
