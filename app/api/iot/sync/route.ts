import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { secretMatches } from "@/lib/iot-portal";
import { fitRelayBits, readProfile } from "@/lib/iot-profile";
import { rateLimit } from "@/lib/rate-limit";

/**
 * The universal firmware checks in here (GET https://iot.willarystem.com/api/iot/sync).
 *
 * Auth: headers X-Device-Id + X-Device-Key (same as /api/iot/ingest).
 * Query: v  = profile version the board is running (0 = none)
 *        fw = firmware version, r = relay states it has right now ("0101")
 *
 * Reply: { ok, v, cfg?, relays, poll, interval, name }
 *   cfg is only included when the board's v is out of date — it saves it and restarts.
 *   relays = states the dashboard wants; poll = seconds until the next check
 *   (fast while someone has the switches open or a switch is pending, slow otherwise).
 */
export const dynamic = "force-dynamic";

const FAST_POLL = 3;
const SLOW_POLL = 30;
const WATCH_MS = 3 * 60_000;

function bad(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function GET(req: NextRequest) {
  const deviceKey = req.headers.get("x-device-id") ?? "";
  const secret = req.headers.get("x-device-key") ?? "";
  if (!deviceKey || !secret) return bad(401, "missing device credentials");

  const device = await prisma.device.findUnique({
    where: { deviceKey },
    include: { client: { select: { active: true } } },
  });
  if (!device || !secretMatches(secret, device.secretHash)) return bad(401, "unknown device or wrong key");
  if (!device.active || !device.client.active) return bad(403, "device disabled");

  const rl = await rateLimit(`iot-sync:${device.id}`, { limit: 40, windowMs: 60_000 });
  if (!rl.ok) return NextResponse.json({ ok: false, error: "too frequent", poll: rl.retryAfter }, { status: 429 });

  const sp = req.nextUrl.searchParams;
  const boardV = Number(sp.get("v") ?? "0");
  const fw = (sp.get("fw") ?? "").slice(0, 24) || null;
  const actual = (sp.get("r") ?? "").replace(/[^01]/g, "").slice(0, 16);

  const profile = device.config ? readProfile(device.config) : null;
  const relayCount = profile?.relays.length ?? 0;
  const wanted = fitRelayBits(device.relayWanted, relayCount);

  // Write only when something changed (the board checks in often).
  const now = new Date();
  const data: Record<string, unknown> = {};
  if (Number.isFinite(boardV) && boardV !== device.appliedVersion) data.appliedVersion = boardV;
  if (fw && fw !== device.firmware) data.firmware = fw;
  if (actual !== (device.relayActual ?? "")) data.relayActual = actual;
  // (lastSeenAt is left to /ingest — it also spaces out readings.)
  if (Object.keys(data).length) await prisma.device.update({ where: { id: device.id }, data });

  const watched = device.watchedAt && now.getTime() - device.watchedAt.getTime() < WATCH_MS;
  const pending = relayCount > 0 && actual !== wanted;
  const outdated = boardV !== device.configVersion;

  return NextResponse.json({
    ok: true,
    v: device.configVersion,
    ...(outdated ? { cfg: profile } : {}),
    relays: wanted,
    poll: watched || pending ? FAST_POLL : SLOW_POLL,
    interval: device.intervalSec,
    name: device.name.slice(0, 20),
  });
}
