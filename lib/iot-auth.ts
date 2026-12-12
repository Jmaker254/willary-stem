import "server-only";
import { redirect } from "next/navigation";
import { getMember, safeNext, type MemberSession } from "./member-auth";

/**
 * The IoT portal reuses member accounts (ws_member cookie, set on the iot host).
 * Redirects are relative: the portal is only served on iot.willarystem.com.
 */
export async function requirePortalMember(next = "/dashboard"): Promise<MemberSession> {
  const m = await getMember();
  if (!m) redirect(`/login?next=${encodeURIComponent(safeNext(next, "/dashboard"))}`);
  return m;
}
