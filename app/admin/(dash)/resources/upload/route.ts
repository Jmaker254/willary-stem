import { NextRequest, NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSession, hasRole } from "@/lib/auth";
import {
  MAX_RESOURCE_BYTES,
  UPLOAD_CONTENT_TYPES,
  allowedFileName,
  saveLocal,
  tokenFor,
  uploadStore,
} from "@/lib/resource-files";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Class-material uploads.
 *  - With Blob storage: the browser uploads straight to Vercel Blob (so files
 *    can be bigger than a function's 4.5 MB request limit). This route only
 *    hands out a short-lived upload token, after checking the admin session.
 *  - Local development: the file is posted here and kept in .data/resources.
 */
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!hasRole(user, "EDITOR")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  const store = uploadStore();

  if (store === "local") {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return NextResponse.json({ error: "Couldn't read the upload." }, { status: 400 });
    }
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "No file" }, { status: 400 });
    if (!allowedFileName(file.name)) return NextResponse.json({ error: "That file type isn't allowed." }, { status: 400 });
    if (file.size > MAX_RESOURCE_BYTES) return NextResponse.json({ error: "That file is over 100 MB." }, { status: 400 });
    try {
      const key = await saveLocal(file);
      return NextResponse.json({ fileKey: key, fileStore: "local" });
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 500 });
    }
  }

  let body: HandleUploadBody;
  try {
    body = (await req.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  try {
    const json = await handleUpload({
      body,
      request: req,
      token: tokenFor(store),
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("resources/") || !allowedFileName(pathname)) {
          throw new Error("That file type isn't allowed.");
        }
        return {
          allowedContentTypes: UPLOAD_CONTENT_TYPES,
          maximumSizeInBytes: MAX_RESOURCE_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
