import { NextResponse } from "next/server";
import { type LoomVideo, eachLimited, inspectLoom, loomIds } from "@/lib/loom";
import { loomImportAccess } from "@/lib/loom-access";
import { importedLoomIds } from "@/lib/loom-imported";
import { sharingAccount } from "@/lib/organizations";
import { getUsage } from "@/lib/usage";
import { getViewer } from "@/lib/watch-access";

// POST { text, waiting, org }: the Loom videos in the pasted text, with their titles, lengths and sizes, and
// how much of that Cloudflare account's storage is already used. Nothing is imported here; the dialog
// shows this so people know what they're about to add (lib/loom.ts).
//
// Up to 100 at a time: each one is converted in their browser, and a very long import may stop halfway.
// Ones already in the library, and ones still `waiting` in this tab, are left out first, so pasting the
// same long list again takes the next 100. With the tab open it goes on by itself
// (components/video-upload.tsx), and `waiting` has everything it saw before.

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PER_ROUND = 100;
/** Videos that can't be imported don't take a place, but looking for others stops after this. */
const LOOK_FOR_MS = 25_000;

export async function POST(request: Request) {
  const input = (await request.json().catch(() => ({}))) as { text?: unknown; waiting?: unknown; org?: unknown };
  const access = await loomImportAccess(input.org);
  if ("error" in access) return access.error;
  const { ws } = access;
  const ids = loomIds(typeof input.text === "string" ? input.text.slice(0, 1_000_000) : "");
  if (!ids.length) return NextResponse.json({ error: "Paste at least one Loom link, like https://www.loom.com/share/…" }, { status: 400 });

  const have = await importedLoomIds(ws, await getViewer());
  if (!have) return NextResponse.json({ error: "We couldn’t reach your Cloudflare just now. Try again in a minute." }, { status: 503 });
  const waiting = new Set(Array.isArray(input.waiting) ? input.waiting : []);
  const next = ids.filter((id) => !have.has(id) && !waiting.has(id));

  // The free 10 GB is per Cloudflare account: the admin's other organizations in it count too.
  const used = sharingAccount(ws.admin_id, ws.owner_id, ws.cf_account_id).then((others) => Promise.all([ws, ...others].map(getUsage)));
  const until = Date.now() + LOOK_FOR_MS;
  const videos: LoomVideo[] = [];
  const good = () => videos.filter((v) => !v.error).length;
  while (videos.length < next.length && good() < PER_ROUND && (!videos.length || Date.now() < until)) {
    const batch = next.slice(videos.length, videos.length + PER_ROUND - good());
    videos.push(...(await eachLimited(batch, 10, inspectLoom)));
  }
  const usages = await used;
  const storageBytes = usages.reduce<number | null>((n, u) => (n === null || "error" in u ? null : n + u.usage.storage.bytes), 0);
  return NextResponse.json(
    {
      // The ones that can't be imported last, so they don't hide the others.
      videos: [...videos.filter((v) => !v.error), ...videos.filter((v) => v.error)],
      storageBytes,
      total: ids.length,
      imported: ids.filter((id) => have.has(id)).length,
      waiting: ids.filter((id) => !have.has(id) && waiting.has(id)).length,
      left: next.length - videos.length,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
