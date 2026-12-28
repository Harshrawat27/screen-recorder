import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getTeamContext } from "@/lib/team";
import type { Workspace } from "@/lib/db";
import { FOLDER_ID, type Folder, type FolderRules, changeFolder, cleanFolderName, deleteFolder, folderWithVideos, foldersEnabled, getFolder } from "@/lib/folders";
import { logoUrl } from "@/lib/organizations";
import { cleanChoice, forgetLook, lookChoice, pageLogos, saveLook } from "@/lib/page-look";
import { clearSearchCache } from "@/lib/search";
import { getSession } from "@/lib/session";
import { forgetShares, noteShared } from "@/lib/shared-folders";
import { lockOf, ownerAccess, ownerAccessCache, ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { FOLDER_LOCK_VERSION, isLocked } from "@/lib/watch";
import { forgetAllWatchRules } from "@/lib/watch-access";
import { readRules } from "@/lib/watch-input";

// "Folder settings", for the admin.
//   GET     who can open it, the logo, theme and parts of its video pages, and the logos used before
//   PATCH   { name, look, watch }, or only some of them. watch: { access, list, password, version, keep }:
//           `version` is the one that was looked at. `keep`: when it gets a lock, whether the videos that
//           follow it stay open. Without it, 409 "asks" says how many there are. Answers `added`: how
//           many people and companies are new, who still need the link.
//   DELETE  remove it; its videos go back to the library, with the lock it had

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function folder(params: Params["params"]) {
  const { id } = await params;
  if (!FOLDER_ID.test(id)) return { error: NextResponse.json({ error: "bad_id" }, { status: 400 }) };
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "sign_in" }, { status: 401 }) };
  // Renaming and deleting a team's shared folders is for the admin.
  const team = await getTeamContext(session.user);
  if (team.role === "member") return { error: NextResponse.json({ error: "admin_only" }, { status: 403 }) };
  if (!(await ownerFeatures(team.ownerId)).folders) return { error: planRequired() };
  const ws = team.workspace;
  if (!ws || !foldersEnabled(ws)) return { error: NextResponse.json({ error: "update_needed" }, { status: 409 }) };
  return { ws, id, owner: session.user };
}

const answer = (status: number, data: unknown) =>
  status === 200 ? NextResponse.json(data) : NextResponse.json({ error: status === 404 ? "not_found" : "failed" }, { status: status === 404 ? 404 : 502 });

export async function GET(_request: Request, { params }: Params) {
  const found = await folder(params);
  if ("error" in found) return found.error;
  const org = found.ws.owner_id;
  try {
    const [now, { choice, logo }, logos, organizationLogo] = await Promise.all([getFolder(found.ws, found.id), lookChoice(found.ws, "folder", found.id), pageLogos(org), logoUrl(org).catch(() => null)]);
    if (!now) return answer(404, null);
    const watch = { access: now.access ?? "link", hasPassword: Boolean(now.hasPassword), list: now.accessList ?? [], version: now.accessVersion ?? 0 };
    return NextResponse.json({ choice, logo, logos, organizationLogo, watch }, { headers: { "cache-control": "private, no-store" } });
  } catch {
    return answer(502, null);
  }
}

/** Embeds are kept for a minute: made again now, so a title and picture don't stay behind on a locked one. */
async function forgetEmbeds(ws: Workspace, id: string) {
  const found = await folderWithVideos(ws, id).catch(() => null);
  for (const video of found?.videos ?? []) revalidatePath(`/embed/${ws.space}/${video.id}`);
}

export async function PATCH(request: Request, { params }: Params) {
  const found = await folder(params);
  if ("error" in found) return found.error;
  const input = (await request.json().catch(() => ({}))) as { name?: unknown; look?: unknown; watch?: { version?: unknown; keep?: unknown } };
  const cleaned = "name" in input || (!input.look && !input.watch) ? cleanFolderName(input.name) : null;
  if (cleaned && "error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });
  const look = input.look ? await cleanChoice(found.ws.owner_id, input.look) : null;
  if (typeof look === "string") return NextResponse.json({ error: look }, { status: 400 });
  let rules: FolderRules | null = null;
  if (input.watch) {
    const org = found.ws.owner_id;
    let plan = await ownerAccess(org);
    // Remembered for a minute: they may have paid just before this.
    if (lockOf(plan, "folderLock")) {
      ownerAccessCache.clear(org);
      plan = await ownerAccessCache(org);
    }
    const read = await readRules(input.watch, "folderLock", lockOf(plan, "folderLock"), plan);
    if ("error" in read) return read.error;
    rules = read.rules;
    if (found.ws.worker_version < FOLDER_LOCK_VERSION) return NextResponse.json({ error: "update_needed" }, { status: 409 });
  }
  const { version, keep } = input.watch ?? {};
  let added = 0;
  try {
    let now: Folder | null = null;
    if (rules || !cleaned) {
      now = await getFolder(found.ws, found.id);
      if (!now) return answer(404, null);
      const locks = rules && (rules.access !== "link" || typeof rules.password === "string");
      if (locks && !isLocked(now) && now.following && typeof keep !== "boolean") return NextResponse.json({ error: "asks", following: now.following }, { status: 409 });
    }
    if (cleaned || rules) {
      const { status, data } = await changeFolder(found.ws, found.id, { ...(cleaned && { name: cleaned.name }), ...rules, ...(rules && { version: Number.isInteger(version) ? (version as number) : undefined, keep: keep === true }) });
      if (status === 409) return NextResponse.json({ error: "Someone changed who can open this folder. Close this and look again." }, { status: 409 });
      if (status !== 200) return answer(status, data);
      clearSearchCache(found.ws.id);
      if (rules) {
        forgetAllWatchRules();
        const [count] = await Promise.all([
          // It's saved already: a notification that can't be written doesn't undo that.
          noteShared(found.ws, found.id, now, rules, found.owner).catch((err) => {
            console.error("Could not tell people about a shared folder", err);
            return 0;
          }),
          forgetEmbeds(found.ws, found.id),
        ]);
        added = count;
      }
    }
    if (look) await saveLook(found.ws, "folder", found.id, look);
    return NextResponse.json({ ...(cleaned && { name: cleaned.name }), ...(look && { look }), added });
  } catch (err) {
    console.error("Could not save a folder", err);
    return answer(502, null);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const found = await folder(params);
  if ("error" in found) return found.error;
  try {
    const { status, data } = await deleteFolder(found.ws, found.id);
    if (status === 200) {
      clearSearchCache(found.ws.id);
      forgetAllWatchRules();
      await Promise.all([
        forgetLook(found.ws, "folder", found.id).catch((err) => console.error("Could not forget a deleted folder's look", err)),
        forgetShares(found.ws, found.id).catch((err) => console.error("Could not forget who a deleted folder was shared with", err)),
      ]);
    }
    return answer(status, data);
  } catch {
    return answer(502, null);
  }
}
