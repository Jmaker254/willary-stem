import "server-only";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./db";
import { audit } from "./audit";
import { sendMail } from "./email";
import { clientIp } from "./rate-limit";
import { SITE_URL } from "./site";

/**
 * "New sign-in" alerts for staff. A browser that has signed in before carries a
 * long-lived signed cookie listing the staff accounts it is known for; a sign-in
 * from a browser without it emails the account owner, so a stolen password (or
 * session) is noticed quickly.
 */
const COOKIE = "ws_dev";
const AUDIENCE = "admin-device";
const MAX_AGE = 60 * 60 * 24 * 400; // browsers cap cookies at ~400 days
const MAX_USERS = 5;

function secret(): Uint8Array {
  return new TextEncoder().encode(process.env.AUTH_SECRET ?? "");
}

async function knownUsers(): Promise<string[]> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return [];
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
    return Array.isArray(payload.u) ? payload.u.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Describe a user-agent in a few words ("Chrome on Windows"). */
export function describeBrowser(ua: string): string {
  const browser =
    /Edg\//.test(ua) ? "Edge" :
    /OPR\//.test(ua) ? "Opera" :
    /SamsungBrowser/.test(ua) ? "Samsung Internet" :
    /Firefox\//.test(ua) ? "Firefox" :
    /Chrome\//.test(ua) ? "Chrome" :
    /Safari\//.test(ua) ? "Safari" : "A browser";
  const os =
    /Android/.test(ua) ? "Android" :
    /iPhone|iPad/.test(ua) ? "iPhone/iPad" :
    /Windows/.test(ua) ? "Windows" :
    /Mac OS X/.test(ua) ? "Mac" :
    /Linux/.test(ua) ? "Linux" : "an unknown system";
  return `${browser} on ${os}`;
}

/**
 * Call after a successful staff sign-in. Emails the user if this browser hasn't
 * signed in to their account before, then remembers it. Never throws.
 */
export async function noteStaffSignIn(userId: string): Promise<void> {
  try {
    const known = await knownUsers();
    if (!known.includes(userId)) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
      if (user) {
        const h = await headers();
        const where = describeBrowser(h.get("user-agent") ?? "");
        const ip = await clientIp();
        const country = h.get("x-vercel-ip-country");
        const city = h.get("x-vercel-ip-city");
        const place = [city && decodeURIComponent(city), country].filter(Boolean).join(", ");
        const when = new Date().toLocaleString("en-GB", {
          timeZone: "Africa/Nairobi",
          dateStyle: "medium",
          timeStyle: "short",
        });
        await audit(userId, "login-new-device", "User", userId);
        await sendMail(
          user.email,
          "New sign-in to your Willary STEM admin account",
          [
            `Hi ${user.name},`,
            "",
            "Your Willary STEM admin account was just signed in to from a browser it hasn't used before:",
            "",
            `  When:    ${when} (Nairobi time)`,
            `  Device:  ${where}`,
            `  Network: ${ip}${place ? ` (${place})` : ""}`,
            "",
            "If this was you, there's nothing to do.",
            "",
            "If it wasn't you, sign in now and, under Security, change your password and press",
            `"Sign out other devices": ${SITE_URL}/admin/security`,
            "",
            "— Willary STEM",
          ].join("\n"),
        );
      }
    }
    const next = [userId, ...known.filter((u) => u !== userId)].slice(0, MAX_USERS);
    const token = await new SignJWT({ u: next })
      .setProtectedHeader({ alg: "HS256" })
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .sign(secret());
    (await cookies()).set(COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE,
    });
  } catch (e) {
    console.error("[login-alert]", e);
  }
}
