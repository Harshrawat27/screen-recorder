import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { getTeamContext, memberKey } from "@/lib/team";
import { canManage } from "@/lib/team-access";
import { VIDEO_ID, getVideo } from "@/lib/video-files";

// Saving an edit from the video editor (paid plan). The browser does the work (lib/edit-video.ts)
// and uploads straight to the workspace's own Worker. This route is the gate: it checks the
// plan and that the person may change this video, then says where to upload: a new id for
// "Save as new", the same id for "Replace".

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!VIDEO_ID.test(id)) return NextResponse.json({ error: "Not found." }, { status: 400 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in to edit." }, { status: 401 });
  const { user } = session;
  const team = await getTeamContext(user);
  const ws = team.workspace;
  if (!ws) return NextResponse.json({ error: "Connect Cloudflare first, from the Library page." }, { status: 409 });
  if (!(await ownerFeatures(team.ownerId)).editor) return planRequired("Editing videos comes with the paid plan.");

  const body = (await request.json().catch(() => ({}))) as { mode?: unknown };
  const mode = body.mode === "replace" ? "replace" : "new";

  // The admin may edit any video; a team member only their own.
  if (team.role === "member") {
    const video = await getVideo(ws, id).catch(() => null);
    if (!video) return NextResponse.json({ error: "This video wasn't found." }, { status: 404 });
    if (!canManage(video, user.id, ws.owner_id)) return NextResponse.json({ error: "Only whoever recorded this video can edit it." }, { status: 403 });
  }

  // Like uploads: the admin uses the workspace key, a member their own key (so a new video is theirs).
  let uploadKey = ws.upload_key;
  if (team.role === "member") {
    try {
      uploadKey = await memberKey(ws, user.id);
    } catch (err) {
      console.error("Could not get a member upload key", err);
      return NextResponse.json({ error: "Your team's video backend needs an update. Ask your admin to press Update." }, { status: 409 });
    }
  }

  const target = mode === "replace" ? id : randomBytes(16).toString("hex");
  return NextResponse.json(
    { id: target, uploadUrl: ws.worker_url, uploadKey, shareUrl: `${await requestOrigin()}/v/${ws.space}/${target}` },
    { headers: { "cache-control": "no-store" } },
  );
}
