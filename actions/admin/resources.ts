"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { getSettings } from "@/lib/content";
import { guard, audit, ok, fail, type FormState } from "./helpers";
import {
  MAX_RESOURCE_BYTES,
  allowedFileName,
  deleteFile,
  isLocalKey,
  isOurBlobUrl,
  type FileStore,
} from "@/lib/resource-files";
import { githubEnabled, inviteCollaborator, parseRepo, removeCollaborator } from "@/lib/github";
import { accessEmailLines, grantLearnerAccess } from "@/lib/learn";

const KINDS = ["FILE", "LINK", "VIDEO", "GITHUB"] as const;

const schema = z.object({
  title: z.string().trim().min(2, "Give it a title.").max(140),
  description: z.string().trim().max(1000).default(""),
  kind: z.enum(KINDS),
  url: z.string().trim().max(1000).default(""),
  githubRepo: z.string().trim().max(200).default(""),
  order: z.coerce.number().int().min(-1000).max(1000).default(0),
  fileKey: z.string().trim().max(1000).default(""),
  fileStore: z.string().trim().max(20).default(""),
  fileName: z.string().trim().max(200).default(""),
  fileType: z.string().trim().max(120).default(""),
  fileSize: z.coerce.number().int().min(0).default(0),
});

function validFileRef(store: string, key: string): store is FileStore {
  if (store === "local") return isLocalKey(key) && !process.env.VERCEL;
  if (store === "private" || store === "public") return isOurBlobUrl(key, store);
  return false;
}

/** Create (id = null) or update a class material. */
export async function saveResource(id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const u = await guard("EDITOR");
  const parsed = schema.safeParse({
    title: fd.get("title"),
    description: fd.get("description") ?? "",
    kind: fd.get("kind"),
    url: fd.get("url") ?? "",
    githubRepo: fd.get("githubRepo") ?? "",
    order: fd.get("order") || 0,
    fileKey: fd.get("fileKey") ?? "",
    fileStore: fd.get("fileStore") ?? "",
    fileName: fd.get("fileName") ?? "",
    fileType: fd.get("fileType") ?? "",
    fileSize: fd.get("fileSize") || 0,
  });
  if (!parsed.success) {
    const fe: Record<string, string> = {};
    for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
    return fail("Please check the highlighted fields.", fe);
  }
  const d = parsed.data;
  const cohortIds = fd.getAll("cohorts").map(String).filter(Boolean);
  const existing = id ? await prisma.resource.findUnique({ where: { id } }) : null;
  if (id && !existing) return fail("This material no longer exists.");

  const data: Omit<Prisma.ResourceCreateInput, "cohorts"> = {
    title: d.title,
    description: d.description,
    kind: d.kind,
    order: d.order,
    published: fd.get("published") === "on",
    watermark: fd.get("watermark") === "on",
    url: null,
    githubRepo: null,
  };

  let replacedFile: { store: string | null; key: string | null } | null = null;
  if (d.kind === "FILE") {
    if (d.fileKey) {
      if (!validFileRef(d.fileStore, d.fileKey)) return fail("That upload couldn't be verified. Please upload the file again.");
      if (!allowedFileName(d.fileName)) return fail("That file type isn't allowed.", { file: "Use PDF, ZIP, Office, image, text or code files." });
      if (d.fileSize > MAX_RESOURCE_BYTES) return fail("That file is over 100 MB.", { file: "Over 100 MB." });
      Object.assign(data, {
        fileKey: d.fileKey,
        fileStore: d.fileStore,
        fileName: d.fileName,
        fileType: d.fileType || null,
        fileSize: d.fileSize || null,
      });
      if (existing?.fileKey && existing.fileKey !== d.fileKey) {
        replacedFile = { store: existing.fileStore, key: existing.fileKey };
      }
    } else if (!existing?.fileKey) {
      return fail("Upload the file first.", { file: "Choose a file to upload." });
    }
  } else {
    // Not a file any more: forget the old one.
    if (existing?.fileKey) replacedFile = { store: existing.fileStore, key: existing.fileKey };
    Object.assign(data, { fileKey: null, fileStore: null, fileName: null, fileType: null, fileSize: null });
    if (d.kind === "LINK" || d.kind === "VIDEO") {
      if (!/^https:\/\/\S+$/i.test(d.url)) return fail("Enter a full link starting with https://", { url: "Must start with https://" });
      data.url = d.url;
    } else {
      const repo = parseRepo(d.githubRepo);
      if (!repo) return fail("Enter the repository as owner/name.", { githubRepo: "e.g. willarystem/robotics-cohort-2" });
      data.githubRepo = repo;
    }
  }

  const cohorts = { set: cohortIds.map((cid) => ({ id: cid })) };
  const row = id
    ? await prisma.resource.update({ where: { id }, data: { ...data, cohorts } })
    : await prisma.resource.create({ data: { ...data, cohorts: { connect: cohortIds.map((cid) => ({ id: cid })) } } });
  if (replacedFile) await deleteFile(replacedFile.store, replacedFile.key);

  await audit(u.id, id ? "update" : "create", "Resource", row.id);
  revalidatePath("/admin/resources");
  revalidatePath("/academy/learn");
  if (!id) redirect(`/admin/resources/${row.id}?created=1`);
  revalidatePath(`/admin/resources/${row.id}`);
  return ok(cohortIds.length ? "Saved." : "Saved — but it isn't attached to any class yet, so no one can see it.");
}

export async function deleteResource(id: string): Promise<void> {
  const u = await guard("EDITOR");
  const r = await prisma.resource.findUnique({ where: { id } });
  if (!r) redirect("/admin/resources");
  await prisma.resource.delete({ where: { id } });
  await deleteFile(r.fileStore, r.fileKey);
  await audit(u.id, "delete", "Resource", id);
  revalidatePath("/admin/resources");
  redirect("/admin/resources?deleted=1");
}

// --- GitHub requests --------------------------------------------------------------

export async function githubInviteNow(inviteId: string): Promise<void> {
  const u = await guard("EDITOR");
  const inv = await prisma.githubInvite.findUnique({ where: { id: inviteId }, include: { resource: true } });
  if (!inv?.resource.githubRepo || !githubEnabled()) return;
  const r = await inviteCollaborator(inv.resource.githubRepo, inv.username);
  await prisma.githubInvite.update({
    where: { id: inviteId },
    data: r.ok ? { status: "INVITED", invitedAt: new Date(), error: null } : { status: "FAILED", error: r.error },
  });
  await audit(u.id, r.ok ? "github-invite" : "github-invite-failed", "GithubInvite", inviteId);
  revalidatePath("/admin/resources");
}

export async function githubMark(inviteId: string, status: "INVITED" | "REMOVED"): Promise<void> {
  const u = await guard("EDITOR");
  await prisma.githubInvite.update({
    where: { id: inviteId },
    data: { status, error: null, ...(status === "INVITED" ? { invitedAt: new Date() } : {}) },
  });
  await audit(u.id, `github-mark-${status.toLowerCase()}`, "GithubInvite", inviteId);
  revalidatePath("/admin/resources");
}

export async function githubRemoveNow(inviteId: string): Promise<void> {
  const u = await guard("EDITOR");
  const inv = await prisma.githubInvite.findUnique({ where: { id: inviteId }, include: { resource: true } });
  if (!inv?.resource.githubRepo || !githubEnabled()) return;
  const r = await removeCollaborator(inv.resource.githubRepo, inv.username);
  await prisma.githubInvite.update({
    where: { id: inviteId },
    data: r.ok ? { status: "REMOVED", error: null } : { error: r.error },
  });
  await audit(u.id, r.ok ? "github-remove" : "github-remove-failed", "GithubInvite", inviteId);
  revalidatePath("/admin/resources");
}

// --- learner access -------------------------------------------------------------

async function emailAccess(bookingId: string): Promise<boolean> {
  const b = await prisma.cohortBooking.findUnique({ where: { id: bookingId }, include: { cohort: true } });
  if (!b || b.status !== "CONFIRMED") return false;
  const access = await grantLearnerAccess(b.id);
  if (!access) return false;
  await sendMail(
    b.email,
    `Your class materials — ${b.cohort.title}`,
    `Hi ${b.name.split(/\s+/)[0]},\n\n` +
      `Notes, files and code for "${b.cohort.title}" are in your Willary STEM learner area.\n\n` +
      accessEmailLines(access) +
      `\nNew materials are added there as the class goes on.\n\n— Willary STEM Academy`,
    (await getSettings()).emailClasses,
  );
  return true;
}

/** Booking detail page: (re)send the learner-area email for one confirmed booking. */
export async function sendLearnerAccess(bookingId: string): Promise<void> {
  const u = await guard("EDITOR");
  const sent = await emailAccess(bookingId);
  if (sent) await audit(u.id, "learner-access", "CohortBooking", bookingId);
  revalidatePath(`/admin/cohort-bookings/${bookingId}`);
  redirect(`/admin/cohort-bookings/${bookingId}?${sent ? "access=1" : "accessFail=1"}`);
}

/** Give every confirmed learner in a class who isn't linked yet their access email. */
export async function inviteCohortLearners(cohortId: string): Promise<void> {
  const u = await guard("EDITOR");
  const pending = await prisma.cohortBooking.findMany({
    where: { cohortId, status: "CONFIRMED", memberId: null },
    select: { id: true },
  });
  let n = 0;
  for (const b of pending) if (await emailAccess(b.id)) n++;
  await audit(u.id, `learner-access-bulk:${n}`, "Cohort", cohortId);
  revalidatePath("/admin/resources");
  redirect(`/admin/resources?invited=${n}`);
}
