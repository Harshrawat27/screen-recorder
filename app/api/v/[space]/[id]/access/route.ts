import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { shareLink } from "@/lib/custom-domain";
import { type Workspace, getWorkspaceBySpace } from "@/lib/db";
import { getFolder } from "@/lib/folders";
import { requestOrigin } from "@/lib/origin";
import { lockOf, ownerAccess, ownerAccessCache } from "@/lib/plan";
import { clearSearchCache } from "@/lib/search";
import { getSession } from "@/lib/session";
import { getPerson, getTeamName, teamLabel, teamPeople } from "@/lib/team";
import { canManage, recorderOf } from "@/lib/team-access";
import { getVideo, setWatch } from "@/lib/video-files";
import { FOLDER_LOCK_VERSION, WATCH_VERSION, isLocked } from "@/lib/watch";
import { forgetWatchRules } from "@/lib/watch-access";
import { lockRequired, readRules } from "@/lib/watch-input";

// "Who can watch", for the admin and whoever recorded the video. Found by the video's own space, not
// by the team the viewer has open in the dashboard, so it works from any share link.
//   GET    the current choice, the list, and what the plan and the video backend allow
//   PATCH  { access: "link" | "team" | "people", list?, password? }   password: null removes it,
//          left out keeps it. "folder" (version 12): whoever can open the folder it's in

export const dynamic = "force-dynamic";

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;
type Params = { params: Promise<{ space: string; id: string }> };

async function load(params: Params["params"]) {
  const { space, id } = await params;
  if (!SPACE.test(space) || !ID.test(id)) return null;
  const session = await getSession();
  if (!session) return null;
  let ws = await getWorkspaceBySpace(space);
  // Remembered for a minute: they may have pressed Update just before this.
  if (ws && ws.worker_version < WATCH_VERSION) {
    getWorkspaceBySpace.clear(space);
    ws = await getWorkspaceBySpace(space);
  }
  if (!ws) return null;
  const me = session.user.id;
  // Before version 7 every recording is the admin's, and older Workers have no answer for one video.
  const video = ws.worker_version >= 7 ? await getVideo(ws, id).catch(() => null) : me === ws.admin_id ? { recordedBy: null } : null;
  if (!video || !canManage(video, me, ws.admin_id)) return null;
  let access = await ownerAccess(ws.owner_id);
  // The same for a payment.
  if (lockOf(access, "whoCanWatch")) {
    ownerAccessCache.clear(ws.owner_id);
    access = await ownerAccessCache(ws.owner_id);
  }
  return { ws, id, me, video, access, lock: lockOf(access, "whoCanWatch") };
}

/** The folder it can follow (version 12), if it's in one. */
const folderOf = async (ws: Workspace, video: object) => {
  const id = "folderId" in video && typeof video.folderId === "string" ? video.folderId : null;
  return id && ws.worker_version >= FOLDER_LOCK_VERSION ? getFolder(ws, id).catch(() => null) : null;
};

export async function GET(_request: Request, { params }: Params) {
  const found = await load(params);
  if (!found) return NextResponse.json({ error: "not_allowed" }, { status: 403 });
  const { ws, id, me, video, lock } = found;
  const [people, name, folder] = await Promise.all([teamPeople(ws.owner_id), getTeamName(ws.owner_id).catch(() => null), folderOf(ws, video)]);
  const owner = people.find((p) => p.id === ws.admin_id) ?? (await getPerson(ws.admin_id));
  // Who can always watch, "You" first. Someone who recorded it and has left the team isn't listed.
  const always = [...new Set([me, ws.admin_id, recorderOf(video, ws.admin_id)])].flatMap((pid) => {
    const p = people.find((x) => x.id === pid);
    return p ? [{ name: p.name, email: p.email, image: p.image, you: pid === me }] : [];
  });
  const chosen = ws.worker_version >= WATCH_VERSION && "access" in video && !video.access && video.visibility === "chosen" ? people.filter((p) => video.sharedWith?.includes(p.id)) : null;
  return NextResponse.json({
    // Nothing chosen for the video itself: it follows its folder.
    access: folder && "access" in video && !video.ownAccess ? "folder" : ("access" in video && video.access) || "link",
    folder: folder && { name: folder.name, access: folder.access ?? "link", hasPassword: Boolean(folder.hasPassword) },
    hasPassword: "hasPassword" in video && Boolean(video.hasPassword),
    list: ("accessList" in video && video.accessList) || [],
    // Saved in "Who can see this" before: only these teammates find it, until this is saved.
    chosen: chosen?.map((p) => ({ name: p.name, email: p.email.toLowerCase() })) ?? null,
    always,
    // Names and photos for emails on the list, only for people in this organization.
    people: people.map((p) => ({ name: p.name, email: p.email.toLowerCase(), image: p.image })),
    organization: owner ? teamLabel(owner, name) : "your organization",
    link: shareLink(ws, id, await requestOrigin()),
    lock,
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const found = await load(params);
  if (!found) return NextResponse.json({ error: "not_allowed" }, { status: 403 });
  const { ws, id, me, video, access: plan, lock } = found;
  const input = (await request.json().catch(() => ({}))) as { access?: unknown };
  if (ws.worker_version < WATCH_VERSION) return NextResponse.json({ error: "update_needed" }, { status: 409 });
  let rules: Parameters<typeof setWatch>[2];
  if (input.access === "folder") {
    const folder = await folderOf(ws, video);
    if (!folder) return NextResponse.json({ error: "This video isn’t in a folder any more. Close this and look again." }, { status: 400 });
    // Without the plan a video can only be opened up.
    if (lock && isLocked(folder)) return lockRequired("whoCanWatch", lock, plan);
    rules = { access: "folder" };
  } else {
    const read = await readRules(input, "whoCanWatch", lock, plan);
    if ("error" in read) return read.error;
    rules = read.rules;
  }

  try {
    const saved = await setWatch(ws, id, rules);
    if (!saved) return NextResponse.json({ error: "not_found" }, { status: 404 });
    forgetWatchRules(ws.space, id);
    clearSearchCache(ws.id);
    // The embed's page is kept for a minute: make it again now, so its title and picture go too.
    revalidatePath(`/embed/${ws.space}/${id}`);
    return NextResponse.json({ access: saved.access ?? "link", list: canManage(video, me, ws.admin_id) ? saved.list : [], hasPassword: saved.hasPassword });
  } catch (err) {
    console.error("Could not save who can watch the video", err);
    return NextResponse.json({ error: "Couldn’t save this. Try again in a moment." }, { status: 502 });
  }
}
