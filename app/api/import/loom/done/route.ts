import { NextResponse } from "next/server";
import { loomImportAccess } from "@/lib/loom-access";
import { rememberImport } from "@/lib/loom-imported";
import { VIDEO_ID } from "@/lib/video-files";

// POST { id, video, org }: a Loom video was just imported as this video, so it's skipped the next time.
// If this never arrives, the next check finds it in the library itself (lib/loom-imported.ts).

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const input = (await request.json().catch(() => ({}))) as { id?: unknown; video?: unknown; org?: unknown };
  const access = await loomImportAccess(input.org);
  if ("error" in access) return access.error;
  if (typeof input.id !== "string" || !/^[a-f0-9]{32}$/.test(input.id) || typeof input.video !== "string" || !VIDEO_ID.test(input.video)) {
    return NextResponse.json({ error: "bad_id" }, { status: 400 });
  }
  await rememberImport(access.ws, input.video, input.id);
  return NextResponse.json({ ok: true });
}
