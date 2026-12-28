import { NextResponse } from "next/server";
import { folderAccess } from "@/lib/folder-access";
import { noteOpened } from "@/lib/shared-folders";
import { getViewer } from "@/lib/watch-access";

// POST: this folder is open in front of someone. The first time, it's saved under "Shared with me" and
// its owner's bell says so. Asked by the page itself, so a link that's only fetched ahead doesn't count.

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ space: string; id: string }> }) {
  const { space, id } = await params;
  const access = await folderAccess(space, id);
  if (!access.ok) return NextResponse.json({ saved: false }, { status: access.reason === "not_found" ? 404 : 403 });
  try {
    return NextResponse.json(await noteOpened(access.ws, access.folder, await getViewer(), access.member));
  } catch (err) {
    console.error("Could not save that a folder was opened", err);
    return NextResponse.json({ saved: false }, { status: 502 });
  }
}
