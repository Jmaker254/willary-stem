import "server-only";
import { resolveMx, resolve4 } from "node:dns/promises";

/**
 * "Could this address really receive email?" — checked before we accept a
 * form. It can't prove a person owns the inbox (only the confirm link can),
 * but it stops throwaway inboxes, obvious typos and made-up domains.
 */

/** Throwaway / temporary inbox services (and domains seen in bot sign-ups). */
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com",
  "10minutemail.net", "tempmail.com", "temp-mail.org", "temp-mail.io", "tempmail.net", "tempr.email",
  "throwawaymail.com", "yopmail.com", "yopmail.net", "getnada.com", "nada.email", "trashmail.com",
  "trashmail.de", "maildrop.cc", "dispostable.com", "fakeinbox.com", "mailnesia.com", "mintemail.com",
  "mohmal.com", "emailondeck.com", "spamgourmet.com", "mytemp.email", "tempinbox.com", "moakt.com",
  "burnermail.io", "inboxkitten.com", "mailcatch.com", "spambox.us", "33mail.com", "getairmail.com",
  "fakemail.net", "emailfake.com", "tmail.ws", "tmpmail.org", "tmpmail.net", "1secmail.com",
  "1secmail.net", "1secmail.org", "byom.de", "dropmail.me", "linshiyouxiang.net", "mailpoof.com",
  "discard.email", "anonaddy.me", "mail.tm", "mailto.plus", "fexpost.com", "fexbox.org", "rover.info",
  "educolm.us", "cyclelove.cc", "kisoq.com", "vintomaper.com", "dmxs8.com",
]);

/** Common misspellings of big providers → what they probably meant. */
const TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com",
  "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmaill.com": "gmail.com", "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com", "gmal.com": "gmail.com", "gmail.comm": "gmail.com", "gmail.kom": "gmail.com",
  "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.co": "yahoo.com", "yahoo.con": "yahoo.com",
  "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com", "outlook.co": "outlook.com", "outlook.con": "outlook.com", "iclod.com": "icloud.com",
  "icloud.co": "icloud.com",
};

/** Big providers we know accept mail — skip the network lookup for them. */
const KNOWN = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "hotmail.com", "outlook.com", "live.com",
  "msn.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "ymail.com", "zoho.com",
  "gmx.com", "mail.com", "yandex.com", "hotmail.co.uk",
]);

const cache = new Map<string, { ok: boolean; at: number }>();
const DAY = 24 * 60 * 60_000;

async function domainReceivesMail(domain: string): Promise<boolean> {
  const hit = cache.get(domain);
  if (hit && Date.now() - hit.at < DAY) return hit.ok;
  const timeout = <T,>(p: Promise<T>) =>
    Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), 3000))]);
  let ok = true;
  try {
    const mx = await timeout(resolveMx(domain));
    // A "null MX" (RFC 7505) means the domain says it accepts no mail.
    ok = mx.some((r) => r.exchange && r.exchange !== ".");
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ENOTFOUND" || code === "ENODATA") {
      // No MX: mail falls back to the domain's own address (A record), if any.
      ok = await timeout(resolve4(domain)).then((a) => a.length > 0).catch(() => false);
    } else {
      return true; // DNS trouble on our side — don't turn real people away.
    }
  }
  cache.set(domain, { ok, at: Date.now() });
  return ok;
}

/** null when the address looks deliverable; otherwise a message for the form. */
export async function emailProblem(email: string): Promise<string | null> {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1) return "Enter a valid email address.";
  const local = e.slice(0, at);
  const domain = e.slice(at + 1);
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain) || domain.includes("..")) return "Enter a valid email address.";
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes(".."))
    return "Enter a valid email address.";
  if (TYPOS[domain]) return `Did you mean ${local}@${TYPOS[domain]}? Please check your email address.`;
  if (DISPOSABLE.has(domain) || [...DISPOSABLE].some((d) => domain.endsWith(`.${d}`)))
    return "Please use your own email address — temporary inboxes can't receive our replies.";
  if (KNOWN.has(domain)) return null;
  if (!(await domainReceivesMail(domain)))
    return `We can't find a mail server for “${domain}”. Please check your email address.`;
  return null;
}
