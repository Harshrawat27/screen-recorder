import { getWorkspaceBySpace, type Workspace } from "@/lib/db";
import { getMembership } from "@/lib/team";
import { canManage } from "@/lib/team-access";
import { VIDEO_ID, getVideo } from "@/lib/video-files";

// Who may edit a video in the editor (/editor/<space>/<id>). The address names the team's
// space, so the editor opens the right video whichever team the dashboard is switched to:
// the admin may edit any of the team's videos, a member only the ones they recorded.

export type EditAccess =
  | { ok: true; ws: Workspace; role: "owner" | "member" }
  | { ok: false; status: 400 | 403 | 404; error: string };

export async function editAccess(userId: string, space: string, id: string): Promise<EditAccess> {
  if (!VIDEO_ID.test(id) || !/^[a-z0-9-]{1,63}$/.test(space)) return { ok: false, status: 400, error: "This video wasn't found." };
  const ws = await getWorkspaceBySpace(space).catch(() => null);
  if (!ws) return { ok: false, status: 404, error: "This video wasn't found." };
  if (ws.owner_id === userId) return { ok: true, ws, role: "owner" };
  if (!(await getMembership(userId, ws.owner_id))) return { ok: false, status: 403, error: "This video is in a team you're not on." };
  const video = await getVideo(ws, id).catch(() => null);
  if (!video) return { ok: false, status: 404, error: "This video wasn't found." };
  if (!canManage(video, userId, ws.owner_id)) return { ok: false, status: 403, error: "Only whoever recorded this video can edit it." };
  return { ok: true, ws, role: "member" };
}
