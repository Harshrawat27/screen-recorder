import { NextResponse } from "next/server";
import { getTeamContext } from "@/lib/team";
import { FOLDER_ID, cleanFolderName, deleteFolder, foldersEnabled, getFolder, renameFolder } from "@/lib/folders";
import { logoUrl } from "@/lib/organizations";
import { cleanChoice, forgetLook, lookChoice, pageLogos, saveLook } from "@/lib/page-look";
import { clearSearchCache } from "@/lib/search";
import { getSession } from "@/lib/session";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";

// "Folder settings", for the admin.
//   GET     the logo, theme and parts of its video pages, and the logos used before
//   PATCH   { name, look }, or only one of them
//   DELETE  remove it; its videos go back to the library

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
  return { ws, id };
}

const answer = (status: number, data: unknown) =>
  status === 200 ? NextResponse.json(data) : NextResponse.json({ error: status === 404 ? "not_found" : "failed" }, { status: status === 404 ? 404 : 502 });

export async function GET(_request: Request, { params }: Params) {
  const found = await folder(params);
  if ("error" in found) return found.error;
  const org = found.ws.owner_id;
  const [{ choice, logo }, logos, organizationLogo] = await Promise.all([lookChoice(found.ws, "folder", found.id), pageLogos(org), logoUrl(org).catch(() => null)]);
  return NextResponse.json({ choice, logo, logos, organizationLogo }, { headers: { "cache-control": "private, no-store" } });
}

export async function PATCH(request: Request, { params }: Params) {
  const found = await folder(params);
  if ("error" in found) return found.error;
  const input = (await request.json().catch(() => ({}))) as { name?: unknown; look?: unknown };
  const cleaned = "name" in input || !input.look ? cleanFolderName(input.name) : null;
  if (cleaned && "error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });
  const look = input.look ? await cleanChoice(found.ws.owner_id, input.look) : null;
  if (typeof look === "string") return NextResponse.json({ error: look }, { status: 400 });
  try {
    if (cleaned) {
      const { status, data } = await renameFolder(found.ws, found.id, cleaned.name);
      if (status !== 200) return answer(status, data);
      clearSearchCache(found.ws.id);
    } else if (!(await getFolder(found.ws, found.id))) return answer(404, null);
    if (look) await saveLook(found.ws, "folder", found.id, look);
    return NextResponse.json({ ...(cleaned && { name: cleaned.name }), ...(look && { look }) });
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
      await forgetLook(found.ws, "folder", found.id).catch((err) => console.error("Could not forget a deleted folder's look", err));
    }
    return answer(status, data);
  } catch {
    return answer(502, null);
  }
}
