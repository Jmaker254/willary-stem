import "server-only";
import { prisma } from "./db";
import { rateLimit } from "./rate-limit";

/**
 * Spam / prank checks for enquiry forms (contact, partner, event and project
 * enquiries). Nothing here tells the sender they were caught: flagged messages
 * are saved with status SPAM (so the admin can still look) and get no
 * notification or reply email. Returns a short reason, or null if it looks real.
 */
const SPAM_WORDS =
  /\b(casino|crypto|bitcoin|forex|binary options|loans?\b|viagra|cialis|seo (?:services|agency|expert)|backlinks?|guest posts?|porn|escort|betting|web traffic|rank your (?:site|website)|whatsapp marketing|telegram me)\b/i;
const URL_RE = /(https?:\/\/|www\.)\S+/gi;

/** How long the form was open (ms), from the hidden "t" field set by FormTimer. */
function formAgeMs(fd: FormData): number | null {
  const t0 = Number(fd.get("t"));
  const now = Date.now();
  if (!(t0 > 0) || t0 > now + 60_000) return null;
  return now - t0;
}

export async function spamReason(
  fd: FormData,
  f: { name?: string | null; email?: string | null; organisation?: string | null; message?: string | null },
  ip: string,
): Promise<string | null> {
  // 1. Bots post instantly, or without running the page's script at all.
  const age = formAgeMs(fd);
  if (age === null) return "no form timer (posted without loading the page)";
  if (age < 4000) return `sent ${Math.round(age / 1000)}s after the page opened`;
  if (age > 3 * 86_400_000) return "form open for days (replayed)";

  const name = (f.name ?? "").trim();
  const org = (f.organisation ?? "").trim();
  const msg = (f.message ?? "").trim();

  // 2. Content.
  if (/(https?:\/\/|www\.|\.(com|net|ru|xyz)\b)/i.test(name) || /(https?:\/\/|www\.)/i.test(org)) return "link in name";
  if ((msg.match(URL_RE) ?? []).length > 2) return "lots of links";
  if (SPAM_WORDS.test(`${name} ${org} ${msg}`)) return "spam words";
  if (/[Ѐ-ӿ]{6,}|[一-鿿]{6,}/.test(msg)) return "foreign-script spam";
  const words = msg.split(/\s+/).filter(Boolean);
  if (msg.length >= 12 && (words.length <= 1 || /[bcdfghjklmnpqrstvwxz]{7,}/i.test(msg.replace(URL_RE, ""))))
    return "gibberish";
  if (msg && name && msg.toLowerCase() === name.toLowerCase()) return "message is just the name";

  // 3. Volume: per network and per address, per day.
  const email = (f.email ?? "").trim().toLowerCase();
  if (!(await rateLimit(`enq-day:${ip}`, { limit: 12, windowMs: 86_400_000 })).ok) return "too many today from this network";
  if (email && !(await rateLimit(`enq-mail:${email}`, { limit: 5, windowMs: 86_400_000 })).ok) return "too many today from this email";

  // 4. The same message again (double-click, or someone pasting it repeatedly).
  if (email && msg) {
    const dup = await prisma.submission.count({
      where: { email: { equals: email, mode: "insensitive" }, message: msg, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    });
    if (dup > 0) return "duplicate";
  }
  return null;
}
