import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { hashPassword, verifyPassword } from "./auth";
import { rateLimit, resetRateLimit } from "./rate-limit";

/**
 * Student / tutor accounts ("members"). Deliberately separate from staff auth
 * (lib/auth.ts): its own table, its own cookie and a distinct JWT audience, so
 * a member session can never be mistaken for an admin one — the /admin proxy
 * only reads `ws_session`.
 */
const COOKIE = "ws_member";
const AUDIENCE = "member";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface MemberSession {
  id: string;
  email: string;
  name: string;
  tutorId: string | null;
}

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    throw new Error("AUTH_SECRET is missing or too short (need 16+ chars)");
  }
  return new TextEncoder().encode(s);
}

export { hashPassword, verifyPassword };

export async function createMemberSession(memberId: string): Promise<void> {
  const m = await prisma.member.findUniqueOrThrow({ where: { id: memberId }, select: { sessionVersion: true } });
  const token = await new SignJWT({ sv: m.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(memberId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroyMemberSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

/**
 * The signed-in member, read fresh from the DB (so name changes and new tutor
 * profiles apply immediately). Null when signed out or the account is gone.
 */
export async function getMember(): Promise<MemberSession | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
    if (!payload.sub) return null;
    const m = await prisma.member.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, sessionVersion: true, tutor: { select: { id: true, active: true } } },
    });
    // Tokens from before session versions existed carry no "sv" and count as 0.
    if (!m || m.sessionVersion !== (typeof payload.sv === "number" ? payload.sv : 0)) return null;
    return {
      id: m.id,
      email: m.email,
      name: m.name,
      tutorId: m.tutor?.active ? m.tutor.id : null,
    };
  } catch {
    return null;
  }
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/admin")) {
    return fallback;
  }
  return next;
}

export async function requireMember(next?: string): Promise<MemberSession> {
  const m = await getMember();
  if (!m) redirect(`/account/login?next=${encodeURIComponent(safeNext(next))}`);
  return m;
}

export async function requireTutor(): Promise<MemberSession & { tutorId: string }> {
  const m = await requireMember("/teach");
  if (!m.tutorId) redirect("/account?notTutor=1");
  return m as MemberSession & { tutorId: string };
}

/** Sign-in attempts allowed per email address in LOGIN_WINDOW_MS, from any network. */
const LOGIN_LIMIT = 8;
const LOGIN_WINDOW_MS = 15 * 60_000;

export type MemberAuthResult = { ok: true; id: string } | { ok: false; lockedMinutes?: number };

/**
 * Password check for member sign-in. Besides the per-IP limit in the actions,
 * each email gets LOGIN_LIMIT tries per window, so a password can't be guessed
 * by spreading attempts over many networks. A correct sign-in clears the count.
 */
export async function authenticateMember(email: string, password: string): Promise<MemberAuthResult> {
  const addr = email.trim().toLowerCase();
  const key = `member-login:${addr}`;
  const rl = await rateLimit(key, { limit: LOGIN_LIMIT, windowMs: LOGIN_WINDOW_MS });
  if (!rl.ok) return { ok: false, lockedMinutes: Math.max(1, Math.ceil(rl.retryAfter / 60)) };
  const m = await prisma.member.findUnique({
    where: { email: addr },
    select: { id: true, passwordHash: true },
  });
  if (!m) {
    await bcrypt.compare(password, "$2a$12$0000000000000000000000000000000000000000000000000000a");
    return { ok: false };
  }
  if (!(await verifyPassword(password, m.passwordHash))) return { ok: false };
  await resetRateLimit(key);
  return { ok: true, id: m.id };
}

/** Hint shown when an account has had too many wrong passwords. */
export function lockedMessage(minutes: number): string {
  return `Too many wrong passwords for this account. Try again in ${minutes} min, or reset your password.`;
}

// --- one-time tokens (password reset, tutor invites) -------------------------

/** Returns the raw token (goes in the emailed link) and its hash (stored). */
export function newToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "tutor"
  );
}
