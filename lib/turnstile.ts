import "server-only";
import { clientIp } from "./rate-limit";

/**
 * Cloudflare Turnstile ("are you human?") check for public forms.
 *
 * Off until both keys are set in the environment:
 *   NEXT_PUBLIC_TURNSTILE_SITE_KEY  (shown to browsers)
 *   TURNSTILE_SECRET_KEY            (server only)
 * Most visitors never see a puzzle; Cloudflare decides in the background.
 */
export const HUMAN_FAIL = "Please complete the “I'm human” check above the button, then try again.";

export function humanCheckEnabled(): boolean {
  return !!(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export async function verifyHuman(fd: FormData): Promise<boolean> {
  if (!humanCheckEnabled()) return true;
  const token = String(fd.get("cf-turnstile-response") ?? "");
  if (!token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY!,
      response: token,
      remoteip: await clientIp(),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) console.warn("[turnstile:rejected]", data["error-codes"]);
    return !!data.success;
  } catch (err) {
    // Cloudflare unreachable: let the person through rather than lose a real
    // lead. Rate limits and the honeypot still apply.
    console.error("[turnstile:unreachable]", err);
    return true;
  }
}
