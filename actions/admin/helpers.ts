import "server-only";
import { requireUser, TEAM_HOME } from "@/lib/auth";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import type { Role } from "@prisma/client";
import { type FormState, ok, fail } from "@/lib/form";
import { flattenFieldErrors } from "@/lib/validators";
import type { z } from "zod";

export { ok, fail, audit, requireUser };
export type { FormState };

/** Parse a FormData against a schema, returning either data or a FormState error. */
export function parseForm<T extends z.ZodTypeAny>(
  schema: T,
  formData: FormData,
): { ok: true; data: z.infer<T> } | { ok: false; state: FormState } {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      ok: false,
      state: fail("Please check the highlighted fields.", flattenFieldErrors(parsed.error)),
    };
  }
  return { ok: true, data: parsed.data };
}

export function splitList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function guard(min: Role) {
  return requireUser(min);
}

/**
 * For actions on one original record (e.g. a waitlist entry) that team-only
 * staff may also use when the record is in their inbox. Everyone else needs
 * the usual role.
 */
export async function guardRecord(min: Role, source: string, refId: string) {
  const u = await requireUser("VIEWER", { team: true });
  if (!u.teamOnly) return requireUser(min);
  const { canSeeRecord } = await import("@/lib/inbox");
  if (!(await canSeeRecord(u, source, refId))) redirect(TEAM_HOME);
  return u;
}

/** For inbox actions: anyone who can see the lead, except plain viewers. */
export async function guardLead(leadId: string) {
  const u = await requireUser("VIEWER", { team: true });
  if (!u.teamOnly && u.role === "VIEWER") redirect("/admin/inbox?denied=1");
  const { canSeeLead } = await import("@/lib/inbox");
  if (!(await canSeeLead(u, leadId))) redirect("/admin/inbox");
  return u;
}
