import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getMember } from "@/lib/member-auth";
import { resourceFor } from "@/lib/learn";
import { rateLimit } from "@/lib/rate-limit";
import {
  MAX_WATERMARK_BYTES,
  openFile,
  readWhole,
  serveAs,
  watermarkPdf,
  extOf,
  type FileStore,
} from "@/lib/resource-files";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * A relative redirect, so the browser stays on the host it's on
 * (academy.willarystem.com) — behind the subdomain rewrite the request URL the
 * handler sees isn't reliably the public one.
 */
function to(_req: NextRequest, path: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { Location: path } });
}

function disposition(kind: "inline" | "attachment", name: string): string {
  const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * Open a class material. Checks the learner is signed in, verified and has a
 * confirmed place in a cohort using it; logs the view; then streams the file
 * (PDFs stamped with their name) or redirects to the link.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await getMember();
  if (!me) return to(req, `/learn/login?next=${encodeURIComponent("/learn")}`);

  const rl = await rateLimit(`learn-open:${me.id}`, { limit: 120, windowMs: 60 * 60_000 });
  if (!rl.ok) return new NextResponse("Too many downloads — please try again later.", { status: 429 });

  const r = await resourceFor(me.id, id);
  if (!r) return to(req, "/learn?missing=1");

  await prisma.resourceView.create({ data: { resourceId: r.id, memberId: me.id } });

  if (r.kind === "GITHUB") return to(req, "/learn");
  if (r.kind === "LINK" || r.kind === "VIDEO") {
    if (!r.url || !/^https?:\/\//i.test(r.url)) return to(req, "/learn?missing=1");
    return NextResponse.redirect(r.url, 303);
  }

  const store = r.fileStore as FileStore | null;
  if (!store || !r.fileKey || !r.fileName) return to(req, "/learn?missing=1");
  const how = serveAs(r.fileName);
  const headers = new Headers({
    "Content-Type": how.type,
    "Content-Disposition": disposition(how.inline ? "inline" : "attachment", r.fileName),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    // Nothing here should ever run script; downloads get a fully locked-down sandbox.
    "Content-Security-Policy": how.inline
      ? "default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'none'"
      : "sandbox; default-src 'none'; frame-ancestors 'none'",
  });

  if (extOf(r.fileName) === "pdf" && r.watermark && (r.fileSize ?? 0) <= MAX_WATERMARK_BYTES) {
    const original = await readWhole(store, r.fileKey);
    if (!original) return new NextResponse("This file is missing. Please let us know.", { status: 404 });
    const stamped = await watermarkPdf(original, me.name, me.email);
    const body = stamped ?? original;
    headers.set("Content-Length", String(body.byteLength));
    return new NextResponse(Buffer.from(body), { headers });
  }

  const stream = await openFile(store, r.fileKey);
  if (!stream) return new NextResponse("This file is missing. Please let us know.", { status: 404 });
  return new NextResponse(stream, { headers });
}
