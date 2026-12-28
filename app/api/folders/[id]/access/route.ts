import { NextResponse } from "next/server";
import { folderPath } from "@/lib/folder-access";
import { FOLDER_ID, foldersEnabled, getFolder } from "@/lib/folders";
import { requestOrigin } from "@/lib/origin";
import { lockOf, ownerAccess, ownerAccessCache } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { lastOpened } from "@/lib/shared-folders";
import { getTeamContext, getTeamName, teamLabel, teamPeople } from "@/lib/team";

// GET: "Who can open" a folder, for its admin, with who opened it already. In the same words as a video's
// (app/api/v/[space]/[id]/access). Saving goes through PATCH /api/folders/<id>, which asks first.

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!FOLDER_ID.test(id)) return NextResponse.json({ error: "bad_id" }, { status: 400 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  const team = await getTeamContext(session.user);
  if (team.role === "member") return NextResponse.json({ error: "admin_only" }, { status: 403 });
  const ws = team.workspace;
  if (!ws || !foldersEnabled(ws)) return NextResponse.json({ error: "update_needed" }, { status: 409 });
  let plan = await ownerAccess(ws.owner_id);
  // Remembered for a minute: they may have paid just before this.
  if (lockOf(plan, "folderLock")) {
    ownerAccessCache.clear(ws.owner_id);
    plan = await ownerAccessCache(ws.owner_id);
  }
  try {
    const [folder, people, name, opened] = await Promise.all([
      getFolder(ws, id),
      teamPeople(ws.owner_id),
      getTeamName(ws.owner_id).catch(() => null),
      lastOpened(ws, id).catch(() => ({})),
    ]);
    if (!folder) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(
      {
        access: folder.access ?? "link",
        folder: null,
        hasPassword: Boolean(folder.hasPassword),
        list: folder.accessList ?? [],
        version: folder.accessVersion ?? 0,
        chosen: null,
        always: [{ name: team.owner.name, email: team.owner.email, image: team.owner.image, you: true }],
        // Names and photos only for people in this organization. Nothing says who else has an account.
        people: people.map((p) => ({ name: p.name, email: p.email.toLowerCase(), image: p.image })),
        opened,
        organization: teamLabel(team.owner, name),
        link: `${await requestOrigin()}${folderPath(ws.space, id)}`,
        lock: lockOf(plan, "folderLock"),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (err) {
    console.error("Could not read who can open a folder", err);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
