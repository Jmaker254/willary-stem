import "server-only";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

/**
 * Proving an email is real: we email a link, and the owner clicks
 * "Confirm" on the page it opens. Links are signed (no database row until
 * they're used) and last 30 days. Confirmed addresses go in VerifiedEmail,
 * which every admin list checks.
 */

const LINK_DAYS = 30;

function sign(email: string, exp: number): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return crypto.createHmac("sha256", secret).update(`verify-email:${email}:${exp}`).digest("base64url").slice(0, 32);
}

const norm = (email: string) => email.trim().toLowerCase();

/** Absolute link the person clicks to confirm their address. */
export function verifyLink(email: string, via: string): string {
  const e = norm(email);
  const exp = Math.floor(Date.now() / 1000) + LINK_DAYS * 86400;
  const q = new URLSearchParams({ e, x: String(exp), v: via, s: sign(e, exp) });
  return `${SITE_URL}/verify-email?${q}`;
}

/** Checks a link's signature and expiry; returns the email when valid. */
export function readVerifyLink(p: { e?: string; x?: string; s?: string }): string | null {
  const e = norm(p.e ?? "");
  const exp = Number(p.x);
  if (!e || !Number.isFinite(exp) || !p.s) return null;
  if (exp < Date.now() / 1000) return null;
  const want = Buffer.from(sign(e, exp));
  const got = Buffer.from(p.s);
  return want.length === got.length && crypto.timingSafeEqual(want, got) ? e : null;
}

export async function markVerified(email: string, via: string): Promise<void> {
  const e = norm(email);
  await prisma.verifiedEmail.upsert({ where: { email: e }, update: {}, create: { email: e, via: via.slice(0, 40) } });
}

/** Which of these addresses have been confirmed (by any confirm link or a learner/member sign-up). */
export async function verifiedSet(emails: (string | null | undefined)[]): Promise<Set<string>> {
  const list = [...new Set(emails.filter(Boolean).map((e) => norm(e!)))];
  if (!list.length) return new Set();
  try {
    const [v, m] = await Promise.all([
      prisma.verifiedEmail.findMany({ where: { email: { in: list } }, select: { email: true } }),
      prisma.member.findMany({ where: { email: { in: list }, emailVerifiedAt: { not: null } }, select: { email: true } }),
    ]);
    return new Set([...v.map((x) => x.email), ...m.map((x) => norm(x.email))]);
  } catch {
    return new Set();
  }
}

export async function isVerified(email: string): Promise<boolean> {
  return (await verifiedSet([email])).has(norm(email));
}

/**
 * Lines to append to an acknowledgement email asking the person to confirm
 * their address. Empty when they've already confirmed it.
 */
export async function confirmEmailLines(email: string, via: string): Promise<string> {
  if (await isVerified(email)) return "";
  return (
    `\n\nP.S. Please confirm this is your email address, so we know our replies will reach you (one click):\n` +
    `${verifyLink(email, via)}\n`
  );
}
