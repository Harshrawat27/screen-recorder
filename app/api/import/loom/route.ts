import { NextResponse } from "next/server";
import { eachLimited, inspectLoom, loomIds } from "@/lib/loom";
import { loomImportAccess } from "@/lib/loom-access";
import { getUsage } from "@/lib/usage";

// POST { text }: the Loom videos in the pasted text (up to 100), with their titles, lengths and
// sizes, and how much of Cloudflare's storage this workspace already uses. Nothing is imported
// here; the dialog shows this so people know what they're about to add (lib/loom.ts).

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const access = await loomImportAccess();
  if ("error" in access) return access.error;
  const input = (await request.json().catch(() => ({}))) as { text?: unknown };
  const ids = loomIds(typeof input.text === "string" ? input.text.slice(0, 50_000) : "");
  if (!ids.length) return NextResponse.json({ error: "Paste at least one Loom link, like https://www.loom.com/share/…" }, { status: 400 });

  const [videos, usage] = await Promise.all([eachLimited(ids, 10, inspectLoom), getUsage(access.ws)]);
  return NextResponse.json(
    { videos, storageBytes: "usage" in usage ? usage.usage.storage.bytes : null },
    { headers: { "cache-control": "no-store" } },
  );
}
