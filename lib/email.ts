import "server-only";
import { SITE_URL } from "@/lib/site";

/** An attached file, e.g. a calendar invite (.ics). */
export type MailAttachment = { filename: string; content: string | Buffer; contentType?: string };

/**
 * Best-effort transactional email via Resend. When RESEND_API_KEY is unset this
 * is a no-op so form submissions never fail just because email isn't configured.
 */
/**
 * Alert staff (NOTIFY_EMAIL_TO). Pass `replyTo` = the customer's email so
 * hitting Reply in Gmail answers them directly. "/admin/..." paths in the body
 * are made absolute so they're clickable in the email.
 */
export async function sendNotification(
  subject: string,
  body: string,
  replyTo?: string,
  attachments?: MailAttachment[],
): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL_TO;
  const from = process.env.EMAIL_FROM ?? "Willary STEM <onboarding@resend.dev>";
  if (!key || !to) {
    console.info(`[email:skipped] ${subject}`);
    return;
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(key);
    await resend.emails.send({
      from,
      to,
      subject,
      text: body.replace(/(^|\s)(\/admin\/?\S*)/g, `$1${SITE_URL}$2`),
      ...(replyTo ? { replyTo } : {}),
      ...(attachments?.length ? { attachments } : {}),
    });
  } catch (err) {
    console.error("[email:error]", err);
  }
}

/**
 * Email a customer. `replyTo` is the department inbox their reply should reach
 * (e.g. settings.emailClasses) — the From address is a sending address, so
 * without it replies would go nowhere useful.
 */
export async function sendMail(
  to: string,
  subject: string,
  body: string,
  replyTo?: string,
  attachments?: MailAttachment[],
): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "Willary STEM <onboarding@resend.dev>";
  if (!key) {
    console.info(`[email:skipped] to=${to} subject=${subject}`);
    return;
  }
  try {
    const { Resend } = await import("resend");
    const resend = new Resend(key);
    await resend.emails.send({
      from,
      to,
      subject,
      text: body,
      ...(replyTo ? { replyTo } : {}),
      ...(attachments?.length ? { attachments } : {}),
    });
  } catch (err) {
    console.error("[email:error]", err);
  }
}
