"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { guard, audit } from "./helpers";
import { LEAD_SOURCES } from "@/lib/inbox";

const refresh = () => {
  revalidatePath("/admin/teams");
  revalidatePath("/admin/inbox");
};

export async function createTeam(fd: FormData): Promise<void> {
  const u = await guard("ADMIN");
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  const t = await prisma.staffTeam.create({ data: { name } });
  await audit(u.id, "create", "StaffTeam", t.id);
  refresh();
}

export async function renameTeam(id: string, fd: FormData): Promise<void> {
  const u = await guard("ADMIN");
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  await prisma.staffTeam.update({ where: { id }, data: { name } });
  await audit(u.id, "rename", "StaffTeam", id);
  refresh();
}

/** Its leads stay in the inbox without a team (admins still see them). */
export async function deleteTeam(id: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.staffTeam.deleteMany({ where: { id } });
  await audit(u.id, "delete", "StaffTeam", id);
  refresh();
}

export async function addTeamMember(teamId: string, fd: FormData): Promise<void> {
  const u = await guard("ADMIN");
  const userId = String(fd.get("userId") ?? "");
  if (!userId) return;
  await prisma.staffTeamMember.upsert({
    where: { teamId_userId: { teamId, userId } },
    update: {},
    create: { teamId, userId },
  });
  await audit(u.id, `member:add:${userId}`, "StaffTeam", teamId);
  refresh();
}

export async function removeTeamMember(teamId: string, userId: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.staffTeamMember.deleteMany({ where: { teamId, userId } });
  await audit(u.id, `member:remove:${userId}`, "StaffTeam", teamId);
  refresh();
}

/** Which team each kind of new enquiry goes to. Existing leads stay where they are. */
export async function saveRoutes(fd: FormData): Promise<void> {
  const u = await guard("ADMIN");
  const teams = new Set((await prisma.staffTeam.findMany({ select: { id: true } })).map((t) => t.id));
  for (const s of LEAD_SOURCES) {
    const raw = String(fd.get(`route_${s.key}`) ?? "");
    const teamId = raw && teams.has(raw) ? raw : null;
    await prisma.leadRoute.upsert({ where: { source: s.key }, update: { teamId }, create: { source: s.key, teamId } });
  }
  await audit(u.id, "routes", "LeadRoute", "*");
  refresh();
}
