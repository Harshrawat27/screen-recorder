import { NextResponse } from "next/server";
import { folderAccess } from "@/lib/folder-access";
import { leaveFolder } from "@/lib/folders";
import { clearSearchCache } from "@/lib/search";
import { byEmailOnly, noteLeft } from "@/lib/shared-folders";
import { onList } from "@/lib/watch";
import { forgetAllWatchRules, getViewer } from "@/lib/watch-access";

// POST: whoever is signed in leaves a folder that was shared with them. Nothing in the request says who:
// it's always their own confirmed email. `gone`: the link doesn't work for them any more.

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ space: string; id: string }> }) {
  const { space, id } = await params;
  const viewer = await getViewer();
  if (!viewer.id || !viewer.email) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  const access = await folderAccess(space, id);
  // Taken off the list meanwhile: they're already out.
  if (!access.ok) return access.reason === "unavailable" ? NextResponse.json({ error: "failed" }, { status: 502 }) : NextResponse.json({ ok: true, gone: true });
  if (access.member) return NextResponse.json({ error: "own_team" }, { status: 409 });
  const { ws, folder } = access;
  const email = viewer.email.toLowerCase();
  const gone = byEmailOnly(folder, email);
  try {
    if (folder.access === "people" && onList(email, folder.accessList) && folder.accessList?.includes(email)) {
      const { status } = await leaveFolder(ws, id, email);
      if (status !== 200) return NextResponse.json({ error: "failed" }, { status: 502 });
      forgetAllWatchRules();
      clearSearchCache(ws.id);
    }
    await noteLeft(ws, folder, viewer, gone);
    return NextResponse.json({ ok: true, gone });
  } catch (err) {
    console.error("Could not leave a folder", err);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
