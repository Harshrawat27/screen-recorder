import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { canFind, canManage } from "@/lib/team-access";
import { teamFor } from "@/lib/team";
import { FOLDER_ID, foldersEnabled, getFolder } from "@/lib/folders";
import { forgetFolderOf, forgetLook } from "@/lib/page-look";
import { clearSearchCache } from "@/lib/search";
import { getSession } from "@/lib/session";
import { TITLE_MAX, VIDEO_ID, deleteVideo, getVideo, moveVideo, renameVideo } from "@/lib/video-files";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { FOLDER_LOCK_VERSION, confirmedEmail, isLocked } from "@/lib/watch";
import { forgetWatchRules } from "@/lib/watch-access";

// Rename (PATCH) or delete (DELETE) one of your own recordings.

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/**
 * The workspace a recording is in, if the signed-in person may change it: the admin may change
 * any recording; a team member only the ones they recorded.
 */
async function ownWorkspace(params: Params["params"], org?: unknown) {
  const { id } = await params;
  if (!VIDEO_ID.test(id)) return { error: NextResponse.json({ error: "bad_id" }, { status: 400 }) };
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "sign_in" }, { status: 401 }) };
  const team = await teamFor(session.user, org);
  if (!team) return { error: NextResponse.json({ error: "not_found" }, { status: 404 }) };
  const ws = team.workspace;
  if (!ws) return { error: NextResponse.json({ error: "not_connected" }, { status: 409 }) };
  if (team.role === "member") {
    const video = await getVideo(ws, id).catch(() => null);
    if (!video) return { error: NextResponse.json({ error: "not_found" }, { status: 404 }) };
    if (!canManage(video, session.user.id, ws.admin_id)) return { error: NextResponse.json({ error: "not_yours" }, { status: 403 }) };
  }
  return { ws, id, ownerId: team.ownerId, user: session.user };
}

export async function PATCH(request: Request, { params }: Params) {
  // `org`: the organization it's in, from an upload that may finish after they've switched.
  const input = (await request.json().catch(() => ({}))) as { title?: unknown; folderId?: unknown; keep?: unknown; org?: unknown };
  const found = await ownWorkspace(params, input.org);
  if ("error" in found) return found.error;

  // Move to a folder, or back to the library with folderId: null. `keep`: whether the video's link stays
  // open in a locked folder. Without it, 409 "asks" says what the folder is.
  if ("folderId" in input) {
    const folderId = input.folderId === null ? null : String(input.folderId);
    if (folderId !== null && !FOLDER_ID.test(folderId)) return NextResponse.json({ error: "bad_folder" }, { status: 400 });
    if (!(await ownerFeatures(found.ownerId)).folders) return planRequired();
    if (!foldersEnabled(found.ws)) return NextResponse.json({ error: "update_needed" }, { status: 409 });
    const { ws, id, user } = found;
    try {
      if (folderId && ws.worker_version >= FOLDER_LOCK_VERSION) {
        const [video, folder] = await Promise.all([getVideo(ws, id), getFolder(ws, folderId)]);
        if (!video || !folder || !canFind(folder, user.id, ws.admin_id, confirmedEmail(user))) return NextResponse.json({ error: "not_found" }, { status: 404 });
        if (typeof input.keep !== "boolean" && isLocked(folder) && !video.ownAccess && video.folderId !== folderId) {
          return NextResponse.json({ error: "asks", folder: { name: folder.name, access: folder.access, hasPassword: folder.hasPassword }, open: !isLocked(video) }, { status: 409 });
        }
      }
      const status = await moveVideo(ws, id, folderId, input.keep === true);
      forgetFolderOf(ws, id);
      forgetWatchRules(ws.space, id);
      clearSearchCache(ws.id);
      // The embed's page is kept for a minute: made again now, so its title and picture go too.
      revalidatePath(`/embed/${ws.space}/${id}`);
      return status === 200 ? NextResponse.json({ folderId }) : NextResponse.json({ error: "not_found" }, { status: 404 });
    } catch (err) {
      console.error("Move failed", err);
      return NextResponse.json({ error: "failed" }, { status: 502 });
    }
  }

  const title = String(input.title ?? "").replace(/\s+/g, " ").trim();
  if (!title) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (title.length > TITLE_MAX) return NextResponse.json({ error: "too_long" }, { status: 400 });
  try {
    const ok = await renameVideo(found.ws, found.id, title);
    clearSearchCache(found.ws.id);
    return ok ? NextResponse.json({ title }) : NextResponse.json({ error: "not_found" }, { status: 404 });
  } catch (err) {
    console.error("Rename failed", err);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const found = await ownWorkspace(params);
  if ("error" in found) return found.error;
  try {
    await deleteVideo(found.ws, found.id);
    await forgetLook(found.ws, "video", found.id).catch((err) => console.error("Could not forget a deleted video's look", err));
    clearSearchCache(found.ws.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete failed", err);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
