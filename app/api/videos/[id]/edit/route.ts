import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { editAccess } from "@/lib/edit-access";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { shareLink } from "@/lib/custom-domain";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { memberKey } from "@/lib/team";
import { copyWatch } from "@/lib/video-files";
import { isLocked } from "@/lib/watch";
import { currentWatchRules } from "@/lib/watch-access";

// Saving an edit from the video editor (paid plan). The browser does the work (lib/edit-video.ts)
// and uploads straight to the team's own Worker. This route is the gate: it checks the plan and
// that the person may change this video, then says where to upload: a new id for "Save as new",
// the same id for "Replace".

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in to edit." }, { status: 401 });
  const { user } = session;
  const body = (await request.json().catch(() => ({}))) as { mode?: unknown; space?: unknown };
  const access = await editAccess(user.id, String(body.space ?? ""), id);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  const { ws, role } = access;
  if (!(await ownerFeatures(ws.owner_id)).editor) return planRequired("Editing videos comes with the paid plan.");
  const mode = body.mode === "replace" ? "replace" : "new";

  // Like uploads: the admin uses the workspace key, a member their own key (so a new video is theirs).
  let uploadKey = ws.upload_key;
  if (role === "member") {
    try {
      uploadKey = await memberKey(ws, user.id);
    } catch (err) {
      console.error("Could not get a member upload key", err);
      return NextResponse.json({ error: "Your team's video backend needs an update. Ask your admin to press Update." }, { status: 409 });
    }
  }

  const target = mode === "replace" ? id : randomBytes(16).toString("hex");
  // A new video made from a locked one is locked the same way, before any of it is uploaded.
  if (mode === "new") {
    const copied = await currentWatchRules(ws.space, id)
      .then((watch) => (isLocked(watch) ? copyWatch(ws, id, target) : undefined))
      .then(() => true, (err) => (console.error("Could not lock an edited copy", err), false));
    if (!copied) return NextResponse.json({ error: "Your Cloudflare didn’t answer. Try again in a moment." }, { status: 502 });
  }
  return NextResponse.json(
    { id: target, uploadUrl: ws.worker_url, uploadKey, shareUrl: shareLink(ws, target, await requestOrigin()) },
    { headers: { "cache-control": "no-store" } },
  );
}
