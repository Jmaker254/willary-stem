import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { hashPassword, verifyPassword } from "./auth";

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
  const token = await new SignJWT({})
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
      select: { id: true, email: true, name: true, tutor: { select: { id: true, active: true } } },
    });
    if (!m) return null;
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

export async function authenticateMember(
  email: string,
  password: string,
): Promise<string | null> {
  const m = await prisma.member.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, passwordHash: true },
  });
  if (!m) {
    await bcrypt.compare(password, "$2a$12$0000000000000000000000000000000000000000000000000000a");
    return null;
  }
  return (await verifyPassword(password, m.passwordHash)) ? m.id : null;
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
