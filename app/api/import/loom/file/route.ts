import { NextResponse } from "next/server";
import { loomFile } from "@/lib/loom";
import { loomImportAccess } from "@/lib/loom-access";

// POST { id }: a fresh address for one Loom video (they expire), asked for right before that
// video is imported, and again if it stops working halfway (lib/loom-reader.ts). The browser then reads it through its own Worker (/api/import).

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const input = (await request.json().catch(() => ({}))) as { id?: unknown; org?: unknown };
  const access = await loomImportAccess(input.org);
  if ("error" in access) return access.error;
  const id = typeof input.id === "string" && /^[a-f0-9]{32}$/.test(input.id) ? input.id : null;
  if (!id) return NextResponse.json({ error: "bad_id" }, { status: 400 });
  const file = await loomFile(id);
  if (!file) return NextResponse.json({ error: "Loom isn't giving us this video right now. Check it's public and plays on Loom, then try again." }, { status: 404 });
  return NextResponse.json({ url: file.url }, { headers: { "cache-control": "no-store" } });
}
