import { type VideoSummary, listVideos } from "@/lib/cloudflare";
import { type Workspace, pool } from "@/lib/db";
import { visibleTo } from "@/lib/library";
import { eachLimited, loomId } from "@/lib/loom";
import type { Viewer } from "@/lib/watch-access";

// Which Loom videos an organization already has, so pasting the same list again goes on where the last
// import stopped. The Loom link is in the meta.json of each imported video, in the customer's own
// Cloudflare. What we read there we remember here, so each video is read once.
//
//   loom_import   one row per video in the library we looked at. loom_id is null: not from Loom
//
// A deleted video isn't in the library any more, so it can be imported again.

const SCHEMA = `
create table if not exists loom_import (
  org_id text not null,
  video_id text not null,
  loom_id text,
  primary key (org_id, video_id)
);`;

const globalForImports = globalThis as unknown as { loomImportReady?: Promise<void> };
function ensureImports() {
  globalForImports.loomImportReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForImports.loomImportReady.catch((err) => {
    globalForImports.loomImportReady = undefined;
    throw err;
  });
}

/** A big library is read a part at a time; what is left is read the next time. */
const READ_AT_ONCE = 20;
const READ_FOR_MS = 15_000;

/** The Loom id in a video's meta.json, null when it's not from Loom, undefined when we couldn't read it. */
async function readLoomId(ws: Workspace, videoId: string): Promise<string | null | undefined> {
  try {
    const res = await fetch(`${ws.worker_url}/videos/${videoId}/meta.json`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) return undefined;
    const from = ((await res.json()) as { importedFrom?: unknown }).importedFrom;
    return typeof from === "string" ? loomId(from) : null;
  } catch {
    return undefined;
  }
}

async function save(orgId: string, rows: { videoId: string; loomId: string | null }[]) {
  if (!rows.length) return;
  await pool.query(
    `insert into loom_import (org_id, video_id, loom_id) select $1, * from unnest($2::text[], $3::text[])
     on conflict (org_id, video_id) do update set loom_id = coalesce(excluded.loom_id, loom_import.loom_id)`,
    [orgId, rows.map((r) => r.videoId), rows.map((r) => r.loomId)],
  );
}

/** Right after an import: this video is that Loom video. */
export async function rememberImport(ws: Workspace, videoId: string, id: string) {
  await ensureImports();
  await save(ws.owner_id, [{ videoId, loomId: id }]);
}

/**
 * The Loom videos in the library, of those `viewer` can see there: someone else's private one isn't
 * given away. Null when their Cloudflare can't be reached.
 */
export async function importedLoomIds(ws: Workspace, viewer: Pick<Viewer, "id" | "email">): Promise<Set<string> | null> {
  const [library] = await Promise.all([listVideos(ws.worker_url, ws.upload_key), ensureImports()]);
  if (!library.reachable) return null;
  const videos = visibleTo(library.videos, ws, viewer).filter((v: VideoSummary) => v.ready);
  const { rows } = await pool.query<{ video_id: string; loom_id: string | null }>("select video_id, loom_id from loom_import where org_id = $1", [ws.owner_id]);
  const known = new Map(rows.map((r) => [r.video_id, r.loom_id]));

  const until = Date.now() + READ_FOR_MS;
  const read = await eachLimited(
    videos.filter((v) => !known.has(v.id)),
    READ_AT_ONCE,
    async (v) => ({ videoId: v.id, loomId: Date.now() < until ? await readLoomId(ws, v.id) : undefined }),
  );
  const fresh = read.filter((r): r is { videoId: string; loomId: string | null } => r.loomId !== undefined);
  await save(ws.owner_id, fresh);
  for (const r of fresh) known.set(r.videoId, r.loomId);
  return new Set(videos.map((v) => known.get(v.id)).filter((id) => typeof id === "string"));
}
