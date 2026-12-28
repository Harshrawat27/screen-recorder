import { cache } from "react";
import type { VideoSummary } from "@/lib/cloudflare";
import { type Workspace, getWorkspaceBySpace } from "@/lib/db";
import { FOLDER_ID, type Folder, folderWithVideos } from "@/lib/folders";
import { getMembership } from "@/lib/team";
import { canSee } from "@/lib/team-access";
import { FOLDER_LOCK_VERSION, isLocked } from "@/lib/watch";
import { getViewer, mayWatch } from "@/lib/watch-access";

// Who may open a folder's own page (/f/<space>/<folder>), checked on the server. The same choices as
// for a video (lib/watch-access.ts), always read from the owner's Cloudflare: nothing here is remembered.

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export const folderPath = (space: string, id: string) => `/f/${space}/${id}`;
/** A video opened from a folder's page: with the way back, and the next one. */
export const inFolder = (space: string, video: string, folder: string) => `/v/${space}/${video}?folder=${folder}`;

export type FolderAccess =
  | {
      ok: true;
      ws: Workspace;
      folder: Folder;
      /** The ones this person may watch: a video with a choice of its own can leave them out. */
      videos: VideoSummary[];
      locked: boolean;
      /** In the folder's organization (or its admin). */
      member: boolean;
    }
  | { ok: false; reason: "password" | "sign_in" | "not_shared" | "unavailable" | "not_found"; ws: Workspace | null; folder: Folder | null; email: string | null };

export const folderAccess = cache(async (space: string, id: string): Promise<FolderAccess> => {
  const missing = { ok: false as const, reason: "not_found" as const, ws: null, folder: null, email: null };
  if (!SPACE.test(space) || !FOLDER_ID.test(id)) return missing;
  let ws = await getWorkspaceBySpace(space).catch(() => null);
  // Remembered for a minute: its admin may have pressed Update, and locked it, just before this.
  if (ws && ws.worker_version < FOLDER_LOCK_VERSION) {
    getWorkspaceBySpace.clear(space);
    ws = await getWorkspaceBySpace(space).catch(() => null);
  }
  if (!ws) return missing;
  try {
    const [found, viewer] = await Promise.all([folderWithVideos(ws, id), getViewer()]);
    if (!found) return { ...missing, ws };
    const { folder, videos } = found;
    const member = Boolean(viewer.id) && (viewer.id === ws.admin_id || Boolean(await getMembership(viewer.id as string, ws.owner_id)));
    if (!mayWatch(ws, { ...folder, recordedBy: null }, viewer, member)) {
      return { ok: false, reason: folder.hasPassword ? "password" : viewer.id ? "not_shared" : "sign_in", ws, folder, email: viewer.email };
    }
    const at = ws;
    const shown = videos.filter((v) => mayWatch(at, v, viewer, member) && canSee(v, viewer.id ?? "", at.admin_id, viewer.email));
    return { ok: true, ws, folder, videos: shown, locked: isLocked(folder), member };
  } catch (err) {
    console.error("Could not open a folder", err);
    return { ok: false, reason: "unavailable", ws, folder: null, email: null };
  }
});
