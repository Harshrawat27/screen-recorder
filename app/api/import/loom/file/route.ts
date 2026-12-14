import { NextResponse } from "next/server";
import { loomFile } from "@/lib/loom";
import { loomImportAccess } from "@/lib/loom-access";

// POST { id }: a fresh address for one Loom video's MP4 (they expire), asked for right before
// that video is imported. The browser then reads it through its own Worker (/api/import).

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const access = await loomImportAccess();
  if ("error" in access) return access.error;
  const input = (await request.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof input.id === "string" && /^[a-f0-9]{32}$/.test(input.id) ? input.id : null;
  if (!id) return NextResponse.json({ error: "bad_id" }, { status: 400 });
  const url = await loomFile(id);
  if (!url) return NextResponse.json({ error: "Loom didn't give us this video's file. It may be private now." }, { status: 404 });
  return NextResponse.json({ url }, { headers: { "cache-control": "no-store" } });
}
