import "server-only";
import crypto from "node:crypto";
import { Prisma, type MetricState } from "@prisma/client";
import { prisma } from "./db";
import { sendMail, sendNotification } from "./email";
import { getSettings } from "./content";
import { iotHref } from "./sites";
import { fitRelayBits, profileMetrics, readProfile, type DeviceProfile } from "./iot-profile";

/**
 * IoT client portal core: device credentials, ingest, hourly roll-up, alerts.
 *
 * Storage budget (Neon free ≈ 0.5 GB): devices report every minute, so raw
 * readings are kept RAW_DAYS days and ReadingHourly keeps sum/count/min/max per
 * hour forever (one row per metric per hour). Roll-up happens at ingest time,
 * so history is always complete; the cron only deletes old raw rows and checks
 * for devices that went quiet.
 */
export const RAW_DAYS = 7;
export const MAX_METRICS_PER_DEVICE = 16;
export const MAX_BATCH = 120;
/** Reject single (non-batch) posts more often than this, to protect storage. */
export const MIN_POST_GAP_MS = 20_000;
const ALERT_COOLDOWN_MS = 10 * 60_000;

// --- credentials -------------------------------------------------------------

const B32 = "abcdefghijkmnpqrstuvwxyz23456789"; // no l/o/0/1 — easy to read aloud
export function newDeviceKey(): string {
  const bytes = crypto.randomBytes(8);
  return "wsd_" + Array.from(bytes, (b) => B32[b % B32.length]).join("");
}
export function newDeviceSecret(): { secret: string; secretHash: string } {
  const secret = crypto.randomBytes(24).toString("base64url");
  return { secret, secretHash: hashSecret(secret) };
}
export function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}
export function secretMatches(secret: string, hash: string): boolean {
  const a = Buffer.from(hashSecret(secret), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// --- status helpers ----------------------------------------------------------

/** Online if it reported within 3 intervals (at least 3 minutes). */
export function isOnline(d: { lastSeenAt: Date | null; intervalSec: number }, now = Date.now()): boolean {
  if (!d.lastSeenAt) return false;
  return now - d.lastSeenAt.getTime() <= Math.max(3 * d.intervalSec, 180) * 1000;
}
/** Offline alert fires after 5 intervals (at least 10 minutes) of silence. */
export function offlineCutoff(intervalSec: number, now = Date.now()): Date {
  return new Date(now - Math.max(5 * intervalSec, 600) * 1000);
}

export function formatValue(v: number | null | undefined, decimals: number): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return v.toLocaleString("en-KE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function stateFor(value: number, m: { alertMin: number | null; alertMax: number | null }): MetricState {
  if (m.alertMin !== null && value < m.alertMin) return "LOW";
  if (m.alertMax !== null && value > m.alertMax) return "HIGH";
  return "OK";
}

// --- ingest ------------------------------------------------------------------

export type IngestEntry = { ts: Date; values: Record<string, number> };

const KEY_RE = /^[A-Za-z0-9_]{1,32}$/;

/** Parse one {ts?, values} object; returns null if nothing usable. */
export function parseEntry(raw: unknown, now: number, strictTs: boolean): IngestEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const src = (o.values ?? o.readings ?? o.data) as Record<string, unknown> | undefined;
  if (!src || typeof src !== "object") return null;
  const values: Record<string, number> = {};
  for (const [k, v] of Object.entries(src)) {
    if (!KEY_RE.test(k)) continue;
    const n = typeof v === "boolean" ? (v ? 1 : 0) : typeof v === "string" ? Number(v) : v;
    if (typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e12) values[k] = n;
  }
  if (Object.keys(values).length === 0) return null;

  let ts = new Date(now);
  if (o.ts !== undefined && o.ts !== null) {
    const t = typeof o.ts === "number" ? (o.ts < 1e12 ? o.ts * 1000 : o.ts) : Date.parse(String(o.ts));
    const ok = Number.isFinite(t) && t <= now + 5 * 60_000 && t >= now - RAW_DAYS * 86_400_000;
    if (ok) ts = new Date(t);
    else if (strictTs) return null; // a bad timestamp inside a batch: drop that entry
  }
  return { ts, values };
}

type DeviceForIngest = Prisma.DeviceGetPayload<{ include: { metrics: true; client: true } }>;

export async function ingest(device: DeviceForIngest, entries: IngestEntry[], ip: string | null) {
  const now = new Date();
  entries.sort((a, b) => a.ts.getTime() - b.ts.getTime());

  // Make sure every key has a metric (auto-created the first time it's seen).
  const byKey = new Map(device.metrics.map((m) => [m.key, m]));
  const newKeys = [...new Set(entries.flatMap((e) => Object.keys(e.values)))].filter((k) => !byKey.has(k));
  const room = MAX_METRICS_PER_DEVICE - byKey.size;
  for (const key of newKeys.slice(0, Math.max(0, room))) {
    const m = await prisma.deviceMetric.upsert({
      where: { deviceId_key: { deviceId: device.id, key } },
      create: { deviceId: device.id, key, label: key, order: byKey.size },
      update: {},
    });
    byKey.set(key, m);
  }

  // Raw rows + hourly aggregates (pre-merged so one upsert per metric-hour).
  const raw: { metricId: number; ts: Date; value: number }[] = [];
  const hourly = new Map<string, { metricId: number; hour: Date; sum: number; count: number; min: number; max: number }>();
  const latest = new Map<number, { ts: Date; value: number }>();
  for (const e of entries) {
    const hour = new Date(Math.floor(e.ts.getTime() / 3_600_000) * 3_600_000);
    for (const [key, value] of Object.entries(e.values)) {
      const m = byKey.get(key);
      if (!m) continue;
      raw.push({ metricId: m.id, ts: e.ts, value });
      const hk = `${m.id}:${hour.getTime()}`;
      const h = hourly.get(hk);
      if (h) {
        h.sum += value;
        h.count += 1;
        h.min = Math.min(h.min, value);
        h.max = Math.max(h.max, value);
      } else hourly.set(hk, { metricId: m.id, hour, sum: value, count: 1, min: value, max: value });
      latest.set(m.id, { ts: e.ts, value });
    }
  }
  if (raw.length === 0) return { stored: 0 };

  await prisma.reading.createMany({ data: raw });
  const rows = [...hourly.values()].map(
    (h) => Prisma.sql`(${h.metricId}, ${h.hour}, ${h.sum}, ${h.count}, ${h.min}, ${h.max})`,
  );
  await prisma.$executeRaw`
    INSERT INTO "ReadingHourly" ("metricId", "hour", "sum", "count", "min", "max")
    VALUES ${Prisma.join(rows)}
    ON CONFLICT ("metricId", "hour") DO UPDATE SET
      "sum" = "ReadingHourly"."sum" + EXCLUDED."sum",
      "count" = "ReadingHourly"."count" + EXCLUDED."count",
      "min" = LEAST("ReadingHourly"."min", EXCLUDED."min"),
      "max" = GREATEST("ReadingHourly"."max", EXCLUDED."max")`;

  // Latest values + alert state, per metric.
  const alerts: { label: string; unit: string; decimals: number; value: number; state: MetricState; m: { alertMin: number | null; alertMax: number | null } }[] = [];
  for (const [metricId, l] of latest) {
    const m = [...byKey.values()].find((x) => x.id === metricId)!;
    if (m.lastAt && m.lastAt > l.ts) continue; // older buffered data — don't roll back "latest"
    const state = stateFor(l.value, m);
    const changed = state !== m.state;
    const cooled = !m.lastAlertAt || now.getTime() - m.lastAlertAt.getTime() > ALERT_COOLDOWN_MS;
    const notify = changed && (state === "OK" ? m.state !== "OK" : cooled);
    await prisma.deviceMetric.update({
      where: { id: metricId },
      data: { lastValue: l.value, lastAt: l.ts, state, ...(notify ? { lastAlertAt: now } : {}) },
    });
    if (notify) alerts.push({ label: m.label, unit: m.unit, decimals: m.decimals, value: l.value, state, m });
  }

  const wasOffline = device.offlineAlerted;
  await prisma.device.update({
    where: { id: device.id },
    data: { lastSeenAt: now, lastIp: ip, offlineAlerted: false },
  });

  if (alerts.length > 0) await sendMetricAlerts(device, alerts);
  if (wasOffline) await sendDeviceAlert(device, "online");
  return { stored: raw.length };
}

// --- alerts ------------------------------------------------------------------

async function recipients(clientId: string): Promise<string[]> {
  const c = await prisma.iotClient.findUnique({
    where: { id: clientId },
    include: { access: { where: { alerts: true }, include: { member: { select: { email: true } } } } },
  });
  if (!c) return [];
  return [...new Set([...c.alertEmails, ...c.access.map((a) => a.member.email)].map((e) => e.trim().toLowerCase()).filter(Boolean))];
}

async function deliver(clientId: string, subject: string, body: string) {
  const [to, settings] = await Promise.all([recipients(clientId), getSettings()]);
  for (const addr of to) await sendMail(addr, subject, body, settings.emailProjects || settings.email);
  await sendNotification(`[IoT] ${subject}`, body + (to.length ? `\n\nSent to: ${to.join(", ")}` : "\n\n(No client recipients set.)"));
}

async function sendMetricAlerts(
  device: { id: string; name: string; clientId: string; location: string | null },
  alerts: { label: string; unit: string; decimals: number; value: number; state: MetricState; m: { alertMin: number | null; alertMax: number | null } }[],
) {
  const link = iotHref(`/dashboard/${device.id}`);
  const lines = alerts.map((a) => {
    const v = `${formatValue(a.value, a.decimals)}${a.unit ? ` ${a.unit}` : ""}`;
    if (a.state === "OK") return `✅ ${a.label} is back to normal: ${v}`;
    const lim = a.state === "LOW" ? `below the minimum of ${a.m.alertMin}` : `above the maximum of ${a.m.alertMax}`;
    return `⚠️ ${a.label} is ${v} — ${lim}${a.unit ? ` ${a.unit}` : ""}`;
  });
  const bad = alerts.some((a) => a.state !== "OK");
  await deliver(
    device.clientId,
    `${bad ? "Alert" : "Back to normal"}: ${device.name}${device.location ? ` (${device.location})` : ""}`,
    `${lines.join("\n")}\n\nDevice: ${device.name}${device.location ? `, ${device.location}` : ""}\n` +
      `Time: ${new Date().toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} (Nairobi)\n\n` +
      `Open the dashboard: ${link}\n\n— Willary STEM IoT`,
  );
}

export async function sendDeviceAlert(
  device: { id: string; name: string; clientId: string; location: string | null; lastSeenAt?: Date | null },
  kind: "offline" | "online",
) {
  const where = device.location ? ` (${device.location})` : "";
  const last = device.lastSeenAt
    ? device.lastSeenAt.toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })
    : "never";
  await deliver(
    device.clientId,
    kind === "offline" ? `Device offline: ${device.name}${where}` : `Device back online: ${device.name}${where}`,
    (kind === "offline"
      ? `📴 ${device.name} has stopped sending data. Last reading: ${last} (Nairobi).\n\nCommon causes: power cut, Wi-Fi/GSM signal, or a SIM out of data. We'll email again when it reconnects.`
      : `📶 ${device.name} is sending data again.`) +
      `\n\nOpen the dashboard: ${iotHref(`/dashboard/${device.id}`)}\n\n— Willary STEM IoT`,
  );
}

/** Cron work: offline alerts + delete raw readings past retention. */
export async function runIotMaintenance() {
  const now = Date.now();
  const devices = await prisma.device.findMany({
    where: { active: true, offlineAlerted: false, lastSeenAt: { not: null } },
    select: { id: true, name: true, clientId: true, location: true, lastSeenAt: true, intervalSec: true },
  });
  let offline = 0;
  for (const d of devices) {
    if (d.lastSeenAt! < offlineCutoff(d.intervalSec, now)) {
      await prisma.device.update({ where: { id: d.id }, data: { offlineAlerted: true } });
      await sendDeviceAlert(d, "offline");
      offline++;
    }
  }
  const cutoff = new Date(now - RAW_DAYS * 86_400_000);
  const deleted = await prisma.reading.deleteMany({ where: { ts: { lt: cutoff } } });
  return { offline, deletedRaw: deleted.count };
}

// --- reading series for charts -----------------------------------------------

export const RANGES = {
  "24h": { label: "24 hours", ms: 86_400_000 },
  "7d": { label: "7 days", ms: 7 * 86_400_000 },
  "30d": { label: "30 days", ms: 30 * 86_400_000 },
  "1y": { label: "1 year", ms: 365 * 86_400_000 },
} as const;
export type RangeKey = keyof typeof RANGES;

export type SeriesPoint = { t: number; v: number; lo: number; hi: number };

/**
 * Points for one metric. 24h: raw readings in 5-minute buckets. 7d / 30d:
 * hourly roll-ups (30d merged to 3-hour buckets). 1y: daily from hourly.
 */
export async function getSeries(metricId: number, range: RangeKey): Promise<SeriesPoint[]> {
  const since = new Date(Date.now() - RANGES[range].ms);
  type Row = { t: Date; v: number; lo: number; hi: number };
  let rows: Row[];
  if (range === "24h") {
    rows = await prisma.$queryRaw<Row[]>`
      SELECT date_bin('5 minutes', "ts", TIMESTAMP '2000-01-01') AS t,
             avg("value")::float8 AS v, min("value")::float8 AS lo, max("value")::float8 AS hi
      FROM "Reading" WHERE "metricId" = ${metricId} AND "ts" >= ${since}
      GROUP BY 1 ORDER BY 1`;
  } else {
    const bucket = range === "7d" ? "1 hour" : range === "30d" ? "3 hours" : "1 day";
    rows = await prisma.$queryRaw<Row[]>`
      SELECT date_bin(${bucket}::interval, "hour", TIMESTAMP '2000-01-01') AS t,
             (sum("sum") / NULLIF(sum("count"), 0))::float8 AS v,
             min("min")::float8 AS lo, max("max")::float8 AS hi
      FROM "ReadingHourly" WHERE "metricId" = ${metricId} AND "hour" >= ${since}
      GROUP BY 1 ORDER BY 1`;
  }
  return rows.filter((r) => r.v !== null).map((r) => ({ t: new Date(r.t).getTime(), v: r.v, lo: r.lo, hi: r.hi }));
}

// --- access ------------------------------------------------------------------

/** Devices a member may see (through any client they have access to). */
export async function portalClientsFor(memberId: string) {
  return prisma.iotClient.findMany({
    where: { active: true, access: { some: { memberId } } },
    orderBy: { name: "asc" },
    include: {
      devices: {
        where: { active: true },
        orderBy: { name: "asc" },
        include: { metrics: { where: { hidden: false }, orderBy: [{ order: "asc" }, { id: "asc" }] } },
      },
    },
  });
}

export async function memberCanSeeDevice(memberId: string, deviceId: string): Promise<boolean> {
  const n = await prisma.device.count({
    where: { id: deviceId, active: true, client: { active: true, access: { some: { memberId } } } },
  });
  return n > 0;
}

// --- profile + remote switching (universal firmware) ---------------------------

/** Save a hardware profile: bumps the version (the board restarts into it) and pre-creates its readings. */
export async function saveProfile(deviceId: string, profile: DeviceProfile) {
  const d = await prisma.device.findUniqueOrThrow({ where: { id: deviceId }, include: { metrics: true } });
  await prisma.device.update({
    where: { id: deviceId },
    data: {
      config: profile as unknown as Prisma.InputJsonValue,
      configVersion: d.configVersion + 1,
      relayWanted: fitRelayBits(d.relayWanted, profile.relays.length),
    },
  });
  const have = new Map(d.metrics.map((m) => [m.key, m]));
  let order = d.metrics.length;
  for (const m of profileMetrics(profile)) {
    const cur = have.get(m.key);
    if (cur) {
      // Relay names follow the profile; other labels may have been customised — leave them.
      if (m.key.startsWith("relay") && cur.label !== m.label)
        await prisma.deviceMetric.update({ where: { id: cur.id }, data: { label: m.label } });
    } else if (have.size < MAX_METRICS_PER_DEVICE) {
      const created = await prisma.deviceMetric.create({
        data: { deviceId, key: m.key, label: m.label, unit: m.unit, decimals: m.decimals, hidden: m.hidden ?? false, order: order++ },
      });
      have.set(m.key, created);
    }
  }
}

/** Ask the board to switch a relay. It picks this up on its next check-in (seconds). */
export async function setRelay(deviceId: string, index: number, on: boolean): Promise<{ ok: boolean; message?: string }> {
  const d = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!d?.config) return { ok: false, message: "This device has no switches set up." };
  const count = readProfile(d.config).relays.length;
  if (!Number.isInteger(index) || index < 0 || index >= count) return { ok: false, message: "Unknown switch." };
  const bits = fitRelayBits(d.relayWanted, count).split("");
  bits[index] = on ? "1" : "0";
  await prisma.device.update({ where: { id: deviceId }, data: { relayWanted: bits.join(""), watchedAt: new Date() } });
  return { ok: true };
}

/** Someone is looking at the switches — the board checks in every few seconds for a while. */
export async function markWatched(deviceId: string) {
  await prisma.device.update({ where: { id: deviceId }, data: { watchedAt: new Date() } }).catch(() => {});
}

export type SwitchView = { index: number; name: string; wanted: boolean; actual: boolean | null };

/** Relay switches for a device page (null if it has none). */
export function switchesFor(d: { config: Prisma.JsonValue | null; relayWanted: string; relayActual: string | null }): SwitchView[] | null {
  if (!d.config) return null;
  const relays = readProfile(d.config).relays;
  if (!relays.length) return null;
  const wanted = fitRelayBits(d.relayWanted, relays.length);
  const actual = d.relayActual ?? "";
  return relays.map((r, i) => ({
    index: i,
    name: r.name,
    wanted: wanted[i] === "1",
    actual: actual.length > i ? actual[i] === "1" : null,
  }));
}
