import "server-only";
import { headers } from "next/headers";
import { prisma } from "./db";

/**
 * Fixed-window rate limiter backed by Postgres, so every serverless instance
 * shares the same counters (an in-memory map resets on every cold start and
 * is per-instance, which made limits easy to dodge on Vercel).
 *
 * One atomic upsert per call. If the database is unreachable we fall back to
 * an in-memory window rather than blocking real visitors.
 */

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Vercel overwrites x-forwarded-for with the real client address.
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") ?? "unknown";
}

export interface RateResult {
  ok: boolean;
  retryAfter: number; // seconds
}

export async function rateLimit(
  key: string,
  { limit = 5, windowMs = 60_000 }: { limit?: number; windowMs?: number } = {},
): Promise<RateResult> {
  const k = key.slice(0, 200);
  try {
    const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${k}, 1, now() + (${windowMs}::int * interval '1 millisecond'))
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count", "resetAt"`;
    const row = rows[0];
    // Opportunistic cleanup (~1% of calls) so the table stays tiny.
    if (Math.random() < 0.01) void pruneRateLimits();
    if (row && row.count > limit) {
      return { ok: false, retryAfter: Math.max(1, Math.ceil((row.resetAt.getTime() - Date.now()) / 1000)) };
    }
    return { ok: true, retryAfter: 0 };
  } catch (err) {
    console.error("[rate-limit:db-fallback]", err);
    return memoryLimit(k, limit, windowMs);
  }
}

/** Clear a counter early (e.g. after a successful login). */
export async function resetRateLimit(key: string): Promise<void> {
  await prisma.rateLimit.deleteMany({ where: { key: key.slice(0, 200) } }).catch(() => {});
}

export async function pruneRateLimits(): Promise<number> {
  try {
    const r = await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
    return r.count;
  } catch {
    return 0;
  }
}

// --- in-memory fallback ----------------------------------------------------
const buckets = new Map<string, { count: number; resetAt: number }>();

function memoryLimit(key: string, limit: number, windowMs: number): RateResult {
  const now = Date.now();
  if (buckets.size > 5000) for (const [kk, v] of buckets) if (v.resetAt < now) buckets.delete(kk);
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  b.count += 1;
  if (b.count > limit) return { ok: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
  return { ok: true, retryAfter: 0 };
}
