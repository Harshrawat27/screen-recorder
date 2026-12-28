import { NextResponse } from "next/server";
import { getTeamContext } from "@/lib/team";
import { cleanFolderName, createFolder, deleteFolder, foldersEnabled, publicFolder } from "@/lib/folders";
import { foldersOf } from "@/lib/dashboard-data";
import { cleanChoice, saveLook } from "@/lib/page-look";
import { clearSearchCache } from "@/lib/search";
import { getSession } from "@/lib/session";
import { noteShared } from "@/lib/shared-folders";
import { lockOf, ownerAccess, ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { FOLDER_LOCK_VERSION, isLocked } from "@/lib/watch";
import { readRules } from "@/lib/watch-input";

// GET: your folders. POST { name, look, watch }: create one. From an admin also `look`, the logo, theme
// and parts of its video pages (lib/page-look.ts), and `watch`, who can open it (lib/watch-input.ts).

export const dynamic = "force-dynamic";

async function workspace() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "sign_in" }, { status: 401 }) };
  // Folders are shared by the whole team: anyone in it can see them and create new ones.
  const team = await getTeamContext(session.user);
  const ws = team.workspace;
  if (!ws) return { error: NextResponse.json({ error: "not_connected" }, { status: 409 }) };
  if (!(await ownerFeatures(team.ownerId)).folders) return { error: planRequired() };

  if (!foldersEnabled(ws)) return { error: NextResponse.json({ error: "update_needed" }, { status: 409 }) };
  return { ws, user: session.user, admin: team.role !== "member" };
}

export async function GET() {
  const found = await workspace();
  if ("error" in found) return found.error;
  return NextResponse.json({ folders: (await foldersOf(found.ws)).map(publicFolder) });
}

export async function POST(request: Request) {
  const found = await workspace();
  if ("error" in found) return found.error;
  const input = (await request.json().catch(() => ({}))) as { name?: unknown; look?: unknown; watch?: unknown };
  const cleaned = cleanFolderName(input.name);
  if ("error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });
  // How its video pages look, and who can open it, is for the admin, like changing the folder later.
  if ((input.look || input.watch) && !found.admin) return NextResponse.json({ error: "admin_only" }, { status: 403 });
  const look = input.look ? await cleanChoice(found.ws.owner_id, input.look) : null;
  if (typeof look === "string") return NextResponse.json({ error: look }, { status: 400 });
  const plan = await ownerAccess(found.ws.owner_id);
  const read = input.watch ? await readRules(input.watch, "folderLock", lockOf(plan, "folderLock"), plan) : null;
  if (read && "error" in read) return read.error;
  // Anyone with the link is what every folder starts as, on any version.
  const rules = read && isLocked({ access: read.rules.access, hasPassword: Boolean(read.rules.password) }) ? read.rules : null;
  if (rules && found.ws.worker_version < FOLDER_LOCK_VERSION) return NextResponse.json({ error: "update_needed" }, { status: 409 });
  try {
    const { status, data } = await createFolder(found.ws, cleaned.name, rules);
    if (status !== 200 || !data) return NextResponse.json({ error: "failed" }, { status: 502 });
    if (look) {
      try {
        await saveLook(found.ws, "folder", data.folder.id, look);
      } catch (err) {
        // All of it or nothing: they can press Create again.
        console.error("Could not save a new folder's look", err);
        await deleteFolder(found.ws, data.folder.id).catch(() => null);
        return NextResponse.json({ error: "failed" }, { status: 502 });
      }
    }
    clearSearchCache(found.ws.id);
    const added = rules
      ? await noteShared(found.ws, data.folder.id, null, rules, found.user).catch((err) => {
          console.error("Could not tell people about a shared folder", err);
          return 0;
        })
      : 0;
    return NextResponse.json({ folder: publicFolder(data.folder), added });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
