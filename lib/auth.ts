import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import type { Role } from "@prisma/client";

/**
 * Staff (admin) sessions. The cookie holds a signed JWT with audience "admin";
 * every request re-reads the user from the database, so deleting a user,
 * changing their role or bumping sessionVersion ("sign out everywhere", password
 * or 2FA changes) takes effect immediately rather than when the token expires.
 */
const COOKIE = "ws_session";
const AUDIENCE = "admin";
const MAX_AGE = 60 * 60 * 24 * 3; // 3 days

/** Short-lived "password OK, now enter your code" ticket. */
const PENDING_COOKIE = "ws_2fa";
const PENDING_AUDIENCE = "admin-2fa";
const PENDING_MAX_AGE = 60 * 5;

/** Wrong passwords before an account is locked, and for how long. */
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  totpEnabled: boolean;
  /** Limited to the team inbox, meetings and their own security page. */
  teamOnly: boolean;
}

/** Where team-only staff land, and the only area they can open. */
export const TEAM_HOME = "/admin/inbox";

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    throw new Error("AUTH_SECRET is missing or too short (need 16+ chars)");
  }
  return new TextEncoder().encode(s);
}

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function createSession(user: { id: string; sessionVersion: number }): Promise<void> {
  const token = await new SignJWT({ sv: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const store = await cookies();
  store.set(COOKIE, token, cookieOpts(MAX_AGE));
  store.delete(PENDING_COOKIE);
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
  store.delete(PENDING_COOKIE);
}

/** Read + verify the session cookie against the DB. Null when signed out. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
    if (!payload.sub) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, sessionVersion: true, totpEnabledAt: true, teamOnly: true },
    });
    if (!user || user.sessionVersion !== payload.sv) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      totpEnabled: !!user.totpEnabledAt,
      teamOnly: user.teamOnly,
    };
  } catch {
    return null;
  }
});

const RANK: Record<Role, number> = { VIEWER: 1, EDITOR: 2, ADMIN: 3 };

/**
 * 2-step login is compulsory for staff. Someone signed in without it can only
 * reach /admin/security (to set it up) until they do. ADMIN_2FA_OPTIONAL=1 is
 * an escape hatch for local development only.
 */
export const SETUP_PATH = "/admin/security";

export function twoFactorRequired(): boolean {
  return !(process.env.ADMIN_2FA_OPTIONAL === "1" && process.env.NODE_ENV !== "production");
}

export function needsTwoFactor(user: SessionUser | null): boolean {
  return !!user && !user.totpEnabled && twoFactorRequired();
}

/** Role check for routes and actions. False until the user has 2-step login. */
export function hasRole(user: SessionUser | null, min: Role): boolean {
  // Team-only staff never pass general checks (exports, uploads, files).
  return !!user && !needsTwoFactor(user) && !user.teamOnly && !!RANK[user.role] && RANK[user.role] >= RANK[min];
}

/**
 * For use in server components / actions. Redirects if not permitted.
 * `setup: true` only for the security page and its actions, which must work
 * before 2-step login is on. `team: true` marks the pages and actions that
 * team-only staff may use (the inbox and meetings); everything else sends them
 * to their inbox, so new admin pages are closed to them by default.
 */
export async function requireUser(min: Role = "VIEWER", opts: { setup?: boolean; team?: boolean } = {}): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/admin/login");
  if (needsTwoFactor(user) && !opts.setup) redirect(`${SETUP_PATH}?required=1`);
  if (user.teamOnly && !opts.team && !opts.setup) redirect(TEAM_HOME);
  if (!RANK[user.role] || RANK[user.role] < RANK[min]) redirect("/admin?denied=1");
  return user;
}

export type AuthResult =
  | { ok: true; user: { id: string; sessionVersion: number; totpEnabled: boolean } }
  | { ok: false; reason: "invalid" | "locked"; minutes?: number };

/**
 * Credentials check used by the login action. Counts wrong passwords per
 * account and locks it for LOCK_MINUTES after MAX_FAILED_LOGINS in a row.
 */
export async function authenticate(email: string, password: string): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) {
    // Same work as a real check so timing doesn't reveal which emails exist.
    await bcrypt.compare(password, "$2a$12$0000000000000000000000000000000000000000000000000000a");
    return { ok: false, reason: "invalid" };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { ok: false, reason: "locked", minutes: Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000) };
  }
  const okPw = await verifyPassword(password, user.passwordHash);
  if (!okPw) {
    const fails = user.failedLogins + 1;
    const lock = fails >= MAX_FAILED_LOGINS;
    await prisma.user.update({
      where: { id: user.id },
      data: lock
        ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
        : { failedLogins: fails },
    });
    if (lock) return { ok: false, reason: "locked", minutes: LOCK_MINUTES };
    return { ok: false, reason: "invalid" };
  }
  if (user.failedLogins || user.lockedUntil) {
    await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  }
  return { ok: true, user: { id: user.id, sessionVersion: user.sessionVersion, totpEnabled: !!user.totpEnabledAt } };
}

// --- two-step login ----------------------------------------------------------

export async function startPendingLogin(userId: string, sessionVersion: number, next: string): Promise<void> {
  const token = await new SignJWT({ sv: sessionVersion, next })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(PENDING_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${PENDING_MAX_AGE}s`)
    .sign(secret());
  const store = await cookies();
  store.set(PENDING_COOKIE, token, cookieOpts(PENDING_MAX_AGE));
}

/** The user who passed the password step and still owes a code, if any. */
export async function getPendingLogin(): Promise<{ userId: string; sessionVersion: number; next: string } | null> {
  const store = await cookies();
  const token = store.get(PENDING_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: PENDING_AUDIENCE });
    if (!payload.sub || typeof payload.sv !== "number") return null;
    return { userId: payload.sub, sessionVersion: payload.sv, next: safeAdminNext(String(payload.next ?? "")) };
  } catch {
    return null;
  }
}

export async function clearPendingLogin(): Promise<void> {
  const store = await cookies();
  store.delete(PENDING_COOKIE);
}

/** Only ever send people to a path inside /admin. */
export function safeAdminNext(next: string | null | undefined): string {
  if (!next) return "/admin";
  if (!/^\/admin(\/[A-Za-z0-9\-_/?=&%.()\[\]]*)?$/.test(next)) return "/admin";
  if (next.startsWith("/admin/login")) return "/admin";
  return next;
}
