import { headers } from "next/headers";
import { z } from "zod";
import { ninaTurn as turnRaw } from "@/lib/nina-knowledge";
import { refreshNinaLive } from "@/lib/nina";
import { saveNinaEntry, type NinaEntry } from "@/lib/nina-save";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const body = z.object({
  message: z.string().max(1500),
  state: z.record(z.string(), z.unknown()).optional(),
});

type Turn = { reply: string; buttons: string[]; state: Record<string, unknown>; matched: boolean };
// lib/nina-knowledge.ts is plain JavaScript (ts-nocheck), so give ninaTurn its real shape here.
const ninaTurn = turnRaw as unknown as (
  message: string,
  state: Record<string, unknown>,
  save: (entry: NinaEntry) => Promise<string>,
) => Promise<Turn>;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/**
 * One step of Nina's built-in conversation (facts + sign-up forms). No AI here:
 * when she has no matching fact the reply comes back with matched:false and
 * the chat asks /api/nina instead. The browser keeps `state` between steps;
 * ninaTurn re-checks every answer in it.
 */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Bad request" }, 400);
  const state = parsed.data.state ?? {};
  if (JSON.stringify(state).length > 8000) return json({ error: "Bad request" }, 400);

  const ip = await clientIp();
  if (!(await rateLimit(`nina-turn:${ip}`, { limit: 60, windowMs: 10 * 60_000 })).ok) return json({ busy: true }, 429);

  await refreshNinaLive();
  const ua = (await headers()).get("user-agent") ?? undefined;
  const turn = await ninaTurn(parsed.data.message, state, (entry: NinaEntry) => saveNinaEntry(entry, ip, ua));
  return json(turn);
}
