import { NextResponse } from "next/server";
import { eachLimited, inspectLoom, loomIds } from "@/lib/loom";
import { loomImportAccess } from "@/lib/loom-access";
import { sharingAccount } from "@/lib/organizations";
import { getUsage } from "@/lib/usage";

// POST { text }: the Loom videos in the pasted text (up to 100), with their titles, lengths and
// sizes, and how much of that Cloudflare account's storage is already used. Nothing is imported
// here; the dialog shows this so people know what they're about to add (lib/loom.ts).

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const access = await loomImportAccess();
  if ("error" in access) return access.error;
  const input = (await request.json().catch(() => ({}))) as { text?: unknown };
  const ids = loomIds(typeof input.text === "string" ? input.text.slice(0, 50_000) : "");
  if (!ids.length) return NextResponse.json({ error: "Paste at least one Loom link, like https://www.loom.com/share/…" }, { status: 400 });

  // The free 10 GB is per Cloudflare account: the admin's other organizations in it count too.
  const { ws } = access;
  const used = sharingAccount(ws.admin_id, ws.owner_id, ws.cf_account_id).then((others) => Promise.all([ws, ...others].map(getUsage)));
  const [videos, usages] = await Promise.all([eachLimited(ids, 10, inspectLoom), used]);
  const storageBytes = usages.reduce<number | null>((n, u) => (n === null || "error" in u ? null : n + u.usage.storage.bytes), 0);
  return NextResponse.json(
    { videos, storageBytes },
    { headers: { "cache-control": "no-store" } },
  );
}
