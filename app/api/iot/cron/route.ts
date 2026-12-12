import { NextResponse, type NextRequest } from "next/server";
import { runIotMaintenance } from "@/lib/iot-portal";

/**
 * Offline alerts + raw-reading cleanup. Call every ~5 minutes from an external
 * scheduler (e.g. cron-job.org) with ?key=<CRON_SECRET>, and Vercel's daily
 * cron (vercel.json) calls it with "Authorization: Bearer <CRON_SECRET>".
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: "CRON_SECRET not set" }, { status: 503 });
  const given =
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? req.nextUrl.searchParams.get("key") ?? "";
  if (given !== secret) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const result = await runIotMaintenance();
  return NextResponse.json({ ok: true, ...result });
}
