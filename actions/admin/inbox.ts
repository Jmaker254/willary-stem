"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { sendMail, sendNotification } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { guardLead, audit } from "./helpers";
import {
  STAGES,
  STAGE_LABEL,
  MEETING_MODES,
  canManageSharing,
  canSeeLead,
  emailTeam,
  leadUrl,
  logLead,
  meetingIcs,
  nairobiDate,
  nairobiLabel,
} from "@/lib/inbox";
import { SITE_URL } from "@/lib/site";
import type { LeadStage } from "@prisma/client";

const back = (id: string, done?: string) => redirect(`/admin/inbox/${id}${done ? `?done=${done}` : ""}`);

function refresh(id: string) {
  revalidatePath("/admin/inbox");
  revalidatePath(`/admin/inbox/${id}`);
  revalidatePath("/admin/meetings");
}

export async function setLeadStage(id: string, fd: FormData): Promise<void> {
  const u = await guardLead(id);
  const stage = String(fd.get("stage") ?? "") as LeadStage;
  if (!STAGES.some((s) => s.key === stage)) return;
  await prisma.lead.update({ where: { id }, data: { stage } });
  await logLead(id, u.id, "stage", `Stage → ${STAGE_LABEL[stage]}`);
  refresh(id);
}

/** Assign the lead to someone (or "me"); they get an email unless it's themselves. */
export async function assignLead(id: string, fd: FormData): Promise<void> {
  const u = await guardLead(id);
  const raw = String(fd.get("ownerId") ?? "");
  const ownerId = raw === "me" ? u.id : raw || null;
  const owner = ownerId ? await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, name: true, email: true } }) : null;
  if (ownerId && !owner) return;
  const lead = await prisma.lead.update({ where: { id }, data: { ownerId } });
  await logLead(id, u.id, "assign", owner ? `Assigned to ${owner.name}` : "Unassigned");
  if (owner && owner.id !== u.id) {
    await sendMail(
      owner.email,
      `Assigned to you: ${lead.name}${lead.organisation ? ` (${lead.organisation})` : ""}`,
      `Hi ${owner.name.split(/\s+/)[0]},\n\n${u.name} assigned this to you in the team inbox:\n\n${lead.name}${lead.organisation ? ` · ${lead.organisation}` : ""}\n${lead.summary}\n\nOpen it: ${leadUrl(id)}`,
    );
  }
  refresh(id);
}

/** Move the lead to another team (owning team or admin only). */
export async function moveLeadTeam(id: string, fd: FormData): Promise<void> {
  const u = await guardLead(id);
  const lead = await prisma.lead.findUnique({ where: { id }, select: { teamId: true, name: true, organisation: true, summary: true } });
  if (!lead || !(await canManageSharing(u, lead))) return back(id, "no-permission");
  const teamId = String(fd.get("teamId") ?? "") || null;
  const team = teamId ? await prisma.staffTeam.findUnique({ where: { id: teamId } }) : null;
  if (teamId && !team) return;
  await prisma.lead.update({ where: { id }, data: { teamId } });
  await logLead(id, u.id, "team", team ? `Moved to ${team.name}` : "Removed from any team (admins only)");
  if (team) {
    await emailTeam(
      team.id,
      `Moved to ${team.name}: ${lead.name}${lead.organisation ? ` (${lead.organisation})` : ""}`,
      `${u.name} moved this lead to ${team.name}:\n\n${lead.name}${lead.organisation ? ` · ${lead.organisation}` : ""}\n${lead.summary}\n\nOpen it: ${leadUrl(id)}`,
      u.id,
    );
  }
  refresh(id);
}

/** Let another team see (and help with) this lead. Their members get an email. */
export async function shareLead(id: string, fd: FormData): Promise<void> {
  const u = await guardLead(id);
  const lead = await prisma.lead.findUnique({ where: { id }, select: { teamId: true, name: true, organisation: true, summary: true } });
  if (!lead || !(await canManageSharing(u, lead))) return back(id, "no-permission");
  const teamId = String(fd.get("teamId") ?? "");
  const team = await prisma.staffTeam.findUnique({ where: { id: teamId } });
  if (!team || team.id === lead.teamId) return;
  const why = String(fd.get("note") ?? "").trim().slice(0, 1000);
  await prisma.leadShare.upsert({
    where: { leadId_teamId: { leadId: id, teamId } },
    update: {},
    create: { leadId: id, teamId, sharedById: u.id },
  });
  await logLead(id, u.id, "share", `Shared with ${team.name}${why ? `: ${why}` : ""}`);
  await emailTeam(
    team.id,
    `Shared with ${team.name}: ${lead.name}${lead.organisation ? ` (${lead.organisation})` : ""}`,
    `${u.name} shared this with ${team.name}${why ? `:\n\n"${why}"` : "."}\n\n${lead.name}${lead.organisation ? ` · ${lead.organisation}` : ""}\n${lead.summary}\n\nOpen it: ${leadUrl(id)}`,
    u.id,
  );
  refresh(id);
  back(id, "shared");
}

export async function unshareLead(id: string, teamId: string): Promise<void> {
  const u = await guardLead(id);
  const lead = await prisma.lead.findUnique({ where: { id }, select: { teamId: true } });
  if (!lead || !(await canManageSharing(u, lead))) return back(id, "no-permission");
  const team = await prisma.staffTeam.findUnique({ where: { id: teamId }, select: { name: true } });
  await prisma.leadShare.deleteMany({ where: { leadId: id, teamId } });
  await logLead(id, u.id, "share", `Stopped sharing with ${team?.name ?? "a team"}`);
  refresh(id);
}

export async function addLeadNote(id: string, fd: FormData): Promise<void> {
  const u = await guardLead(id);
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return;
  await logLead(id, u.id, "note", body);
  refresh(id);
}

/** "Flag for William": emails the admin inbox with the note and marks the lead. */
export async function flagLead(id: string, fd: FormData): Promise<void> {
  const u = await guardLead(id);
  const note = String(fd.get("note") ?? "").trim().slice(0, 2000);
  const lead = await prisma.lead.update({ where: { id }, data: { flaggedAt: new Date() } });
  await logLead(id, u.id, "flag", `Flagged for William${note ? `: ${note}` : ""}`);
  await sendNotification(
    `${u.name} flagged: ${lead.name}${lead.organisation ? ` (${lead.organisation})` : ""}`,
    [
      `${u.name} needs you on this lead.`,
      note ? `\n"${note}"\n` : "",
      `${lead.name}${lead.organisation ? ` · ${lead.organisation}` : ""}`,
      `${lead.email}${lead.phone ? ` · +${lead.phone}` : ""}`,
      `Stage: ${STAGE_LABEL[lead.stage]}`,
      "",
      `Open it: /admin/inbox/${id}`,
    ].join("\n"),
    u.email,
  );
  refresh(id);
  back(id, "flagged");
}

export async function clearFlag(id: string): Promise<void> {
  const u = await guardLead(id);
  await prisma.lead.update({ where: { id }, data: { flaggedAt: null } });
  await logLead(id, u.id, "flag", "Flag cleared");
  refresh(id);
}

// --- meetings ----------------------------------------------------------------

/** The admin inbox address (first of NOTIFY_EMAIL_TO): William's copy of every meeting. */
function adminEmail(): string | null {
  return (process.env.NOTIFY_EMAIL_TO ?? "").split(",").map((s) => s.trim()).find(Boolean) ?? null;
}

async function canSeeMeeting(u: Awaited<ReturnType<typeof requireUser>>, m: { leadId: string | null; createdById: string | null }) {
  if (u.role === "ADMIN" && !u.teamOnly) return true;
  if (m.createdById === u.id) return true;
  return m.leadId ? canSeeLead(u, m.leadId) : false;
}

type MeetingRow = Awaited<ReturnType<typeof prisma.meeting.findUniqueOrThrow>>;

function describe(m: MeetingRow, by: string): string {
  const mode = MEETING_MODES[m.mode]?.label ?? m.mode;
  return [
    `When: ${nairobiLabel(m.startsAt)}, ${m.durationMin} min`,
    `How: ${mode}${m.place ? ` · ${m.place}` : ""}`,
    m.withName || m.withEmail ? `With: ${[m.withName, m.withEmail].filter(Boolean).join(" · ")}` : null,
    `Set up by: ${by}`,
    m.notes ? `\n${m.notes}` : null,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

/** Emails William (always) and, when asked, the other person, each with a calendar invite. */
async function sendMeetingEmails(m: MeetingRow, by: string, what: "new" | "changed" | "cancelled", inviteGuest: boolean) {
  const admin = adminEmail();
  const attendees = [
    ...(admin ? [{ name: "William", email: admin }] : []),
    ...(m.withEmail ? [{ name: m.withName, email: m.withEmail }] : []),
  ];
  const ics = meetingIcs({
    id: m.id,
    title: m.title,
    startsAt: m.startsAt,
    durationMin: m.durationMin,
    place: m.place,
    description: describe(m, by),
    sequence: m.sequence,
    cancelled: what === "cancelled",
    attendees,
  });
  const attach = [{ filename: "invite.ics", content: ics, contentType: `text/calendar; charset=utf-8; method=${what === "cancelled" ? "CANCEL" : "REQUEST"}` }];
  const verb = what === "new" ? "New meeting" : what === "changed" ? "Meeting changed" : "Meeting cancelled";
  await sendNotification(
    `${verb}: ${m.title} — ${nairobiLabel(m.startsAt)}`,
    `${verb}${what === "new" ? ` set up by ${by}` : ""}.\n\n${describe(m, by)}\n\n${m.leadId ? `Lead: /admin/inbox/${m.leadId}\n` : ""}Meetings: /admin/meetings/${m.id}\n\nThe attached invite adds it to your calendar.`,
    undefined,
    attach,
  );
  if (inviteGuest && m.withEmail) {
    const settings = await getSettings();
    const first = (m.withName || "there").split(/\s+/)[0];
    await sendMail(
      m.withEmail,
      what === "cancelled" ? `Cancelled: ${m.title}` : what === "changed" ? `Updated: ${m.title}` : `Meeting: ${m.title}`,
      what === "cancelled"
        ? `Hi ${first},\n\nOur meeting "${m.title}" on ${nairobiLabel(m.startsAt)} has been cancelled. We'll be in touch to find another time.\n\n— ${settings.siteName}`
        : `Hi ${first},\n\n${what === "changed" ? "Our meeting has changed. The new details are" : "Thank you, here are the details of our meeting"}:\n\n${m.title}\n${describe(m, by)}\n\nThe attached invite adds it to your calendar. If the time doesn't work, just reply to this email.\n\n— ${settings.siteName}\n${SITE_URL}`,
      settings.emailPartners || settings.email,
      attach,
    );
  }
}

function readMeeting(fd: FormData) {
  const title = String(fd.get("title") ?? "").trim().slice(0, 200);
  const startsAt = nairobiDate(String(fd.get("date") ?? ""), String(fd.get("time") ?? ""));
  const durationMin = Math.min(480, Math.max(10, Number(fd.get("durationMin")) || 30));
  const mode = String(fd.get("mode") ?? "in-person");
  const place = String(fd.get("place") ?? "").trim().slice(0, 500);
  const withName = String(fd.get("withName") ?? "").trim().slice(0, 160);
  const withEmailRaw = String(fd.get("withEmail") ?? "").trim().toLowerCase().slice(0, 200);
  const withEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(withEmailRaw) ? withEmailRaw : null;
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 3000);
  if (!title || !startsAt || !(mode in MEETING_MODES)) return null;
  return { title, startsAt, durationMin, mode, place, withName, withEmail, notes };
}

/** Schedule a meeting, from a lead page or the Meetings page. */
export async function scheduleMeeting(fd: FormData): Promise<void> {
  const leadId = String(fd.get("leadId") ?? "") || null;
  const u = leadId ? await guardLead(leadId) : await requireUser("VIEWER", { team: true });
  const data = readMeeting(fd);
  if (!data) redirect(leadId ? `/admin/inbox/${leadId}?done=meeting-invalid` : "/admin/meetings?done=meeting-invalid");
  const m = await prisma.meeting.create({ data: { ...data, leadId, createdById: u.id } });
  if (leadId) {
    await prisma.lead.update({ where: { id: leadId }, data: { stage: "MEETING" } });
    await logLead(leadId, u.id, "meeting", `Meeting booked: ${m.title}, ${nairobiLabel(m.startsAt)}`);
  }
  await sendMeetingEmails(m, u.name, "new", fd.get("inviteGuest") === "on");
  await audit(u.id, "meeting:create", "Meeting", m.id);
  revalidatePath("/admin/meetings");
  if (leadId) refresh(leadId);
  redirect(`/admin/meetings/${m.id}?done=created`);
}

export async function updateMeeting(id: string, fd: FormData): Promise<void> {
  const u = await requireUser("VIEWER", { team: true });
  const old = await prisma.meeting.findUnique({ where: { id } });
  if (!old || !(await canSeeMeeting(u, old))) redirect("/admin/meetings");
  const data = readMeeting(fd);
  if (!data) redirect(`/admin/meetings/${id}?done=meeting-invalid`);
  const m = await prisma.meeting.update({ where: { id }, data: { ...data, sequence: { increment: 1 } } });
  if (m.leadId) await logLead(m.leadId, u.id, "meeting", `Meeting changed: ${m.title}, ${nairobiLabel(m.startsAt)}`);
  await sendMeetingEmails(m, u.name, "changed", fd.get("inviteGuest") === "on");
  await audit(u.id, "meeting:update", "Meeting", id);
  revalidatePath("/admin/meetings");
  redirect(`/admin/meetings/${id}?done=updated`);
}

export async function cancelMeeting(id: string, fd: FormData): Promise<void> {
  const u = await requireUser("VIEWER", { team: true });
  const old = await prisma.meeting.findUnique({ where: { id } });
  if (!old || !(await canSeeMeeting(u, old))) redirect("/admin/meetings");
  const m = await prisma.meeting.update({ where: { id }, data: { status: "CANCELLED", sequence: { increment: 1 } } });
  if (m.leadId) await logLead(m.leadId, u.id, "meeting", `Meeting cancelled: ${m.title}`);
  await sendMeetingEmails(m, u.name, "cancelled", fd.get("inviteGuest") === "on");
  await audit(u.id, "meeting:cancel", "Meeting", id);
  revalidatePath("/admin/meetings");
  redirect(`/admin/meetings/${id}?done=cancelled`);
}

/** After the meeting: what happened. No emails. */
export async function completeMeeting(id: string, fd: FormData): Promise<void> {
  const u = await requireUser("VIEWER", { team: true });
  const old = await prisma.meeting.findUnique({ where: { id } });
  if (!old || !(await canSeeMeeting(u, old))) redirect("/admin/meetings");
  const outcome = String(fd.get("outcome") ?? "").trim().slice(0, 4000);
  const m = await prisma.meeting.update({ where: { id }, data: { status: "DONE", outcome } });
  if (m.leadId) await logLead(m.leadId, u.id, "meeting", `Meeting held: ${m.title}${outcome ? `\n${outcome}` : ""}`);
  revalidatePath("/admin/meetings");
  redirect(`/admin/meetings/${id}?done=done`);
}
