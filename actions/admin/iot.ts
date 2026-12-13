"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { type FormState, ok, fail } from "@/lib/form";
import { iotHref } from "@/lib/sites";
import { hashPassword, newToken } from "@/lib/member-auth";
import { markWatched, newDeviceKey, newDeviceSecret, saveProfile, setRelay } from "@/lib/iot-portal";
import { profileErrors, profileSchema } from "@/lib/iot-profile";
import { guard, audit } from "./helpers";

const INVITE_TTL_MS = 14 * 86_400_000;

function lines(raw: FormDataEntryValue | null): string[] {
  return String(raw ?? "")
    .split(/[\n,;]/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}
const opt = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;

// --- clients -----------------------------------------------------------------

export async function createIotClient(_prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return fail("Enter the client's name.", { name: "Required" });
  const c = await prisma.iotClient.create({
    data: {
      name,
      contactName: opt(fd.get("contactName")),
      contactEmail: opt(fd.get("contactEmail"))?.toLowerCase() ?? null,
      phone: opt(fd.get("phone")),
    },
  });
  await audit(u.id, "create", "IotClient", c.id);
  redirect(`/admin/iot/${c.id}`);
}

export async function updateIotClient(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return fail("Enter the client's name.");
  await prisma.iotClient.update({
    where: { id },
    data: {
      name,
      contactName: opt(fd.get("contactName")),
      contactEmail: opt(fd.get("contactEmail"))?.toLowerCase() ?? null,
      phone: opt(fd.get("phone")),
      notes: opt(fd.get("notes")),
      alertEmails: lines(fd.get("alertEmails")),
      active: fd.get("active") === "on",
    },
  });
  await audit(u.id, "update", "IotClient", id);
  revalidatePath(`/admin/iot/${id}`);
  return ok("Saved.");
}

export async function deleteIotClient(id: string): Promise<void> {
  const u = await guard("ADMIN");
  await prisma.iotClient.delete({ where: { id } });
  await audit(u.id, "delete", "IotClient", id);
  redirect("/admin/iot");
}

// --- people with access --------------------------------------------------------

export async function inviteIotUser(clientId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Enter a valid email address."),
      name: z.string().trim().min(2, "Enter their name.").max(80),
    })
    .safeParse({ email: fd.get("email"), name: fd.get("name") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { email, name } = parsed.data;
  const client = await prisma.iotClient.findUnique({ where: { id: clientId } });
  if (!client) return fail("Client not found.");

  // Reuse an existing member account (e.g. a parent who also has a class login).
  let member = await prisma.member.findUnique({ where: { email } });
  const isNew = !member;
  if (!member) {
    member = await prisma.member.create({
      data: { email, name, passwordHash: await hashPassword(crypto.randomBytes(32).toString("hex")) },
    });
  }
  await prisma.iotAccess.upsert({
    where: { clientId_memberId: { clientId, memberId: member.id } },
    create: { clientId, memberId: member.id },
    update: {},
  });

  const settings = await getSettings();
  let link = iotHref("/login");
  if (isNew) {
    const { token, tokenHash } = newToken();
    await prisma.passwordReset.create({
      data: { memberId: member.id, tokenHash, expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
    });
    link = iotHref(`/welcome?token=${token}`);
  }
  await sendMail(
    email,
    `Your ${client.name} dashboard is ready — Willary STEM IoT`,
    `Hi ${name.split(/\s+/)[0]},\n\n` +
      `You now have access to the live dashboard for ${client.name}'s devices: current readings, history charts and alerts.\n\n` +
      (isNew
        ? `Set your password to get started (link valid for 14 days):\n${link}\n\n`
        : `Log in with your existing Willary STEM account:\n${link}\n\n`) +
      `You'll also get an email if a reading goes outside its limits or a device goes offline.\n\n` +
      `— Willary STEM IoT`,
    settings.emailProjects || settings.email,
  );
  await audit(u.id, "invite", "IotAccess", `${clientId}:${member.id}`);
  revalidatePath(`/admin/iot/${clientId}`);
  return ok(`Invitation sent to ${email}.`);
}

export async function setAccessAlerts(accessId: string, alerts: boolean): Promise<void> {
  await guard("EDITOR");
  const a = await prisma.iotAccess.update({ where: { id: accessId }, data: { alerts } });
  revalidatePath(`/admin/iot/${a.clientId}`);
}

export async function removeAccess(accessId: string): Promise<void> {
  const u = await guard("EDITOR");
  const a = await prisma.iotAccess.delete({ where: { id: accessId } });
  await audit(u.id, "remove", "IotAccess", accessId);
  revalidatePath(`/admin/iot/${a.clientId}`);
}

// --- devices -------------------------------------------------------------------

export type DeviceSecretState = FormState & { deviceId?: string; deviceKey?: string; secret?: string };

export async function createDevice(clientId: string, _prev: DeviceSecretState, fd: FormData): Promise<DeviceSecretState> {
  const u = await guard("EDITOR");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return fail("Give the device a name, e.g. “Tank 1”.");
  const interval = Math.min(3600, Math.max(30, Math.round(Number(fd.get("intervalSec")) || 60)));
  const { secret, secretHash } = newDeviceSecret();
  const d = await prisma.device.create({
    data: { clientId, name, location: opt(fd.get("location")), deviceKey: newDeviceKey(), secretHash, intervalSec: interval },
  });
  await audit(u.id, "create", "Device", d.id);
  revalidatePath(`/admin/iot/${clientId}`);
  return { status: "ok", message: "Device created.", deviceId: d.id, deviceKey: d.deviceKey, secret };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the previous state
export async function regenerateDeviceSecret(deviceId: string, _prev: DeviceSecretState): Promise<DeviceSecretState> {
  const u = await guard("EDITOR");
  const { secret, secretHash } = newDeviceSecret();
  const d = await prisma.device.update({ where: { id: deviceId }, data: { secretHash } });
  await audit(u.id, "regenerate-secret", "Device", deviceId);
  return { status: "ok", message: "New key created — the old one stops working now.", deviceId, deviceKey: d.deviceKey, secret };
}

export async function updateDevice(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 2) return fail("Enter a name.");
  await prisma.device.update({
    where: { id },
    data: {
      name,
      location: opt(fd.get("location")),
      intervalSec: Math.min(3600, Math.max(30, Math.round(Number(fd.get("intervalSec")) || 60))),
      active: fd.get("active") === "on",
    },
  });
  await audit(u.id, "update", "Device", id);
  revalidatePath(`/admin/iot/devices/${id}`);
  return ok("Saved.");
}

export async function deleteDevice(id: string): Promise<void> {
  const u = await guard("ADMIN");
  const d = await prisma.device.delete({ where: { id } });
  await audit(u.id, "delete", "Device", id);
  redirect(`/admin/iot/${d.clientId}`);
}

export async function updateMetric(id: number, _prev: FormState, fd: FormData): Promise<FormState> {
  await guard("EDITOR");
  const num = (k: string) => {
    const s = String(fd.get(k) ?? "").trim();
    return s === "" ? null : Number(s);
  };
  const alertMin = num("alertMin");
  const alertMax = num("alertMax");
  if ([alertMin, alertMax].some((v) => v !== null && !Number.isFinite(v))) return fail("Limits must be numbers.");
  if (alertMin !== null && alertMax !== null && alertMin >= alertMax) return fail("Min must be below max.");
  const m = await prisma.deviceMetric.update({
    where: { id },
    data: {
      label: String(fd.get("label") ?? "").trim().slice(0, 60) || undefined,
      unit: String(fd.get("unit") ?? "").trim().slice(0, 16),
      decimals: Math.min(4, Math.max(0, Math.round(Number(fd.get("decimals")) || 0))),
      order: Math.round(Number(fd.get("order")) || 0),
      hidden: fd.get("hidden") === "on",
      alertMin,
      alertMax,
    },
  });
  revalidatePath(`/admin/iot/devices/${m.deviceId}`);
  return ok("Saved.");
}

export async function deleteMetric(id: number): Promise<void> {
  const u = await guard("ADMIN");
  const m = await prisma.deviceMetric.delete({ where: { id } });
  await audit(u.id, "delete", "DeviceMetric", String(id));
  revalidatePath(`/admin/iot/devices/${m.deviceId}`);
}

// --- hardware profile + switches -------------------------------------------------

export async function saveDeviceProfile(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  let raw: unknown;
  try {
    raw = JSON.parse(String(fd.get("profile") ?? ""));
  } catch {
    return fail("Couldn't read the settings — reload the page and try again.");
  }
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the settings.");
  const errs = profileErrors(parsed.data);
  if (errs.length) return fail(errs.join(" "));
  await saveProfile(id, parsed.data);
  await audit(u.id, "update-profile", "Device", id);
  revalidatePath(`/admin/iot/devices/${id}`);
  return ok("Saved. The board picks this up on its next check-in (within 30 s) and restarts into it.");
}

export async function adminSetRelay(deviceId: string, index: number, on: boolean) {
  const u = await guard("EDITOR");
  const r = await setRelay(deviceId, index, on);
  if (r.ok) await audit(u.id, `relay-${index + 1}-${on ? "on" : "off"}`, "Device", deviceId);
  return r;
}

export async function adminWatchDevice(deviceId: string) {
  await guard("VIEWER");
  await markWatched(deviceId);
}
