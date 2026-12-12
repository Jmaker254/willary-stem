import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ingest, MAX_BATCH, MIN_POST_GAP_MS, parseEntry, secretMatches } from "@/lib/iot-portal";

/**
 * Devices POST readings here (https://iot.willarystem.com/api/iot/ingest).
 *
 * Auth: headers X-Device-Id + X-Device-Key (or "device" / "key" in the body,
 * for GSM modules where custom headers are awkward).
 *
 * Body (JSON), either:
 *   { "values": { "soil": 41.2, "temp": 26.5 } }                 — timestamped now
 *   { "ts": 1765540000, "values": { ... } }                       — unix seconds
 *   { "batch": [ { "ts": 1765539940, "values": { ... } }, ... ] } — buffered, ≤120
 */
export const dynamic = "force-dynamic";

function bad(status: number, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 64_000) return bad(413, "body too large");
    body = JSON.parse(text);
  } catch {
    return bad(400, "invalid JSON");
  }

  const deviceKey = req.headers.get("x-device-id") ?? (typeof body.device === "string" ? body.device : "");
  const secret = req.headers.get("x-device-key") ?? (typeof body.key === "string" ? body.key : "");
  if (!deviceKey || !secret) return bad(401, "missing device credentials");

  const device = await prisma.device.findUnique({
    where: { deviceKey },
    include: { metrics: true, client: true },
  });
  if (!device || !secretMatches(secret, device.secretHash)) return bad(401, "unknown device or wrong key");
  if (!device.active || !device.client.active) return bad(403, "device disabled");

  const now = Date.now();
  const isBatch = Array.isArray(body.batch);
  if (!isBatch && device.lastSeenAt && now - device.lastSeenAt.getTime() < MIN_POST_GAP_MS) {
    const retry = Math.ceil((MIN_POST_GAP_MS - (now - device.lastSeenAt.getTime())) / 1000);
    return bad(429, "too frequent", { retryAfter: retry, interval: device.intervalSec });
  }

  const entries = isBatch
    ? (body.batch as unknown[]).slice(0, MAX_BATCH).map((e) => parseEntry(e, now, true)).filter((e) => e !== null)
    : [parseEntry(body, now, false)].filter((e) => e !== null);
  if (entries.length === 0) return bad(422, "no numeric values found");

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const { stored } = await ingest(device, entries, ip);
  return NextResponse.json({ ok: true, stored, interval: device.intervalSec });
}

export function GET() {
  return NextResponse.json({ ok: true, hint: "POST readings here — see the device page in the admin for an example." });
}
