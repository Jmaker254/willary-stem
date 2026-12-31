import "server-only";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { SITE_URL } from "@/lib/site";
import type { SessionUser } from "@/lib/auth";
import type { LeadStage, Prisma } from "@prisma/client";

/**
 * The team inbox. Every real enquiry (not spam) becomes a Lead, which goes to
 * the team chosen for its kind in Admin → Teams. People see the leads of their
 * own teams, leads another team shared with them, and leads they own; admins
 * see everything.
 */

/** Kinds of lead, in the order shown on the Teams page. */
export const LEAD_SOURCES: { key: string; label: string }[] = [
  { key: "PARTNER", label: "Partner / sponsor enquiries" },
  { key: "WRC_SCHOOL", label: "WRC school registrations" },
  { key: "TEACHER_WAITLIST", label: "WRC teachers' waitlist" },
  { key: "PROJECT", label: "Project / IoT enquiries" },
  { key: "CONTACT", label: "Contact form messages" },
  { key: "GENERAL", label: "General enquiries" },
];
export const SOURCE_LABEL: Record<string, string> = Object.fromEntries(LEAD_SOURCES.map((s) => [s.key, s.label]));
/** Short label for lists. */
export const SOURCE_SHORT: Record<string, string> = {
  PARTNER: "Partner",
  WRC_SCHOOL: "WRC school",
  TEACHER_WAITLIST: "Teacher waitlist",
  PROJECT: "Project",
  CONTACT: "Contact",
  GENERAL: "General",
};

export const STAGES: { key: LeadStage; label: string }[] = [
  { key: "NEW", label: "New" },
  { key: "CONTACTED", label: "Contacted" },
  { key: "MEETING", label: "Meeting booked" },
  { key: "AGREED", label: "Agreed / done" },
  { key: "CLOSED", label: "Not now / closed" },
];
export const STAGE_LABEL: Record<string, string> = Object.fromEntries(STAGES.map((s) => [s.key, s.label]));

export const MEETING_MODES: Record<string, { label: string; placeLabel: string }> = {
  "in-person": { label: "In person", placeLabel: "Address / place" },
  zoom: { label: "Zoom", placeLabel: "Zoom link" },
  meet: { label: "Google Meet", placeLabel: "Meet link" },
  phone: { label: "Phone call", placeLabel: "Phone number" },
};

/** The admin page for the original record, when there is one. */
export function recordHref(source: string, refId: string): string {
  return source === "TEACHER_WAITLIST" ? `/admin/waitlist/${refId}` : `/admin/submissions/${refId}`;
}

export async function myTeamIds(userId: string): Promise<string[]> {
  const rows = await prisma.staffTeamMember.findMany({ where: { userId }, select: { teamId: true } });
  return rows.map((r) => r.teamId);
}

/** Prisma filter for the leads this person may see. */
export async function visibleLeadsWhere(user: SessionUser): Promise<Prisma.LeadWhereInput> {
  if (user.role === "ADMIN" && !user.teamOnly) return {};
  const teams = await myTeamIds(user.id);
  return {
    OR: [
      { ownerId: user.id },
      ...(teams.length ? [{ teamId: { in: teams } }, { shares: { some: { teamId: { in: teams } } } }] : []),
    ],
  };
}

export async function canSeeLead(user: SessionUser, leadId: string): Promise<boolean> {
  const n = await prisma.lead.count({ where: { AND: [{ id: leadId }, await visibleLeadsWhere(user)] } });
  return n > 0;
}

/** For original records (e.g. a waitlist entry) opened by team-only staff. */
export async function canSeeRecord(user: SessionUser, source: string, refId: string): Promise<boolean> {
  if (!user.teamOnly) return true;
  const n = await prisma.lead.count({ where: { AND: [{ source, refId }, await visibleLeadsWhere(user)] } });
  return n > 0;
}

/** Owning-team members and admins may move a lead to another team or (un)share it. */
export async function canManageSharing(user: SessionUser, lead: { teamId: string | null }): Promise<boolean> {
  if (user.role === "ADMIN" && !user.teamOnly) return true;
  if (!lead.teamId) return false;
  return (await myTeamIds(user.id)).includes(lead.teamId);
}

export const leadUrl = (id: string) => `${SITE_URL}/admin/inbox/${id}`;

/** Emails every member of a team (optionally skipping one person). */
export async function emailTeam(teamId: string, subject: string, body: string, skipUserId?: string): Promise<void> {
  const members = await prisma.staffTeamMember.findMany({
    where: { teamId, ...(skipUserId ? { userId: { not: skipUserId } } : {}) },
    select: { user: { select: { email: true } } },
  });
  for (const m of members) await sendMail(m.user.email, subject, body);
}

export type NewLead = {
  source: string;
  refId: string;
  name: string;
  organisation?: string | null;
  email: string;
  phone?: string | null;
  summary: string;
  details: string;
};

/**
 * Adds an enquiry to the inbox and emails the team it's routed to. Never
 * throws: a problem here must not break the public form that called it.
 */
export async function createLead(d: NewLead): Promise<void> {
  try {
    const route = await prisma.leadRoute.findUnique({ where: { source: d.source }, select: { teamId: true, team: { select: { name: true } } } });
    const lead = await prisma.lead.upsert({
      where: { source_refId: { source: d.source, refId: d.refId } },
      update: {},
      create: {
        source: d.source,
        refId: d.refId,
        name: d.name.slice(0, 160),
        organisation: d.organisation?.slice(0, 200) || null,
        email: d.email,
        phone: d.phone || null,
        summary: d.summary.slice(0, 300),
        details: d.details.slice(0, 8000),
        teamId: route?.teamId ?? null,
      },
    });
    if (route?.teamId) {
      await emailTeam(
        route.teamId,
        `New for ${route.team?.name ?? "your team"}: ${d.name}${d.organisation ? ` (${d.organisation})` : ""}`,
        [
          `A new ${SOURCE_SHORT[d.source]?.toLowerCase() ?? "enquiry"} has come in for ${route.team?.name ?? "your team"}.`,
          "",
          `${d.name}${d.organisation ? ` · ${d.organisation}` : ""}`,
          `Email: ${d.email}${d.phone ? ` · Phone: +${d.phone}` : ""}`,
          "",
          d.details.slice(0, 1500),
          "",
          `Open it (and take it with "Assign to me"): ${leadUrl(lead.id)}`,
        ].join("\n"),
      );
    }
  } catch (err) {
    console.error("[inbox:createLead]", err);
  }
}

/** Removes the inbox copies of deleted or spam records. */
export async function removeLeads(refIds: string[]): Promise<void> {
  if (!refIds.length) return;
  try {
    await prisma.lead.deleteMany({ where: { refId: { in: refIds } } });
  } catch (err) {
    console.error("[inbox:removeLeads]", err);
  }
}

/** Adds a line to a lead's timeline and marks it as recently active. */
export async function logLead(leadId: string, userId: string | null, kind: string, body: string): Promise<void> {
  await prisma.$transaction([
    prisma.leadNote.create({ data: { leadId, userId, kind, body: body.slice(0, 4000) } }),
    prisma.lead.update({ where: { id: leadId }, data: { lastActivityAt: new Date() } }),
  ]);
}

// --- times & calendar invites ------------------------------------------------

/** "2027-01-14" + "10:30" in Nairobi time (UTC+3, no daylight saving) → Date. */
export function nairobiDate(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → { date: "2027-01-14", time: "10:30" } in Nairobi time, for form fields. */
export function nairobiParts(d: Date): { date: string; time: string } {
  const n = new Date(d.getTime() + 3 * 3600_000).toISOString();
  return { date: n.slice(0, 10), time: n.slice(11, 16) };
}

export function nairobiLabel(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d) + " (Nairobi time)";
}

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** Lines longer than 75 bytes are folded, as the calendar format requires. */
const fold = (line: string) => {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = " " + rest.slice(74);
  }
  out.push(rest);
  return out.join("\r\n");
};

export type IcsMeeting = {
  id: string;
  title: string;
  startsAt: Date;
  durationMin: number;
  place: string;
  description: string;
  sequence: number;
  cancelled?: boolean;
  attendees: { name?: string; email: string }[];
};

/** A calendar invite (.ics) that Gmail / Google Calendar / Outlook understand. */
export function meetingIcs(m: IcsMeeting): string {
  const organizer = (process.env.EMAIL_FROM ?? "noreply@willarystem.com").match(/[^<\s]+@[^>\s]+/)?.[0] ?? "noreply@willarystem.com";
  const end = new Date(m.startsAt.getTime() + m.durationMin * 60_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//Willary STEM//Team inbox//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    `METHOD:${m.cancelled ? "CANCEL" : "REQUEST"}`,
    "BEGIN:VEVENT",
    `UID:meeting-${m.id}@willarystem.com`,
    `SEQUENCE:${m.sequence}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(m.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(m.title)}`,
    ...(m.place ? [`LOCATION:${icsText(m.place)}`] : []),
    `DESCRIPTION:${icsText(m.description)}`,
    `ORGANIZER;CN=Willary STEM:mailto:${organizer}`,
    ...m.attendees.map(
      (a) => `ATTENDEE;CN=${icsText(a.name || a.email)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${a.email}`,
    ),
    `STATUS:${m.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(m.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
