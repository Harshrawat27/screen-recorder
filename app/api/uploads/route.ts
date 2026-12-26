import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { MEDIA_URL } from "@/lib/config";
import { shareLink } from "@/lib/custom-domain";
import { requestOrigin } from "@/lib/origin";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";
import { memberKey, teamFor } from "@/lib/team";

// Uploading a video file from the dashboard (paid plan). The browser turns the file into the
// same streaming pieces a recording is made of and sends them straight to the workspace's own
// Worker, so video never passes through this website. This route is the gate: it checks the
// plan (the workspace owner's, like every paid feature) and only then hands out a new video id
// and where to upload it. The body says which organization the upload was started in ({ org }).

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Sign in to upload." }, { status: 401 });
  const { user } = session;
  const { org } = (await request.json().catch(() => ({}))) as { org?: unknown };
  const team = await teamFor(user, org);
  if (!team) return NextResponse.json({ error: "You’re not in that organization any more." }, { status: 403 });
  const ws = team.workspace;
  if (!ws) {
    return NextResponse.json(
      {
        error:
          team.role === "member"
            ? "Your team's admin hasn't connected Cloudflare yet."
            : "Connect Cloudflare first, from the Library page.",
      },
      { status: 409 },
    );
  }
  if (!(await ownerFeatures(team.ownerId)).upload)
    return planRequired("Uploading your own videos comes with the paid plan.");

  // The admin uploads with the workspace key, like their extension. A team member gets their
  // own member key, so the video is theirs (and stops working if they leave the team).
  let uploadKey = ws.upload_key;
  if (team.role === "member") {
    try {
      uploadKey = await memberKey(ws, user.id);
    } catch (err) {
      console.error("Could not get a member upload key", err);
      return NextResponse.json(
        {
          error:
            "Your team's video backend needs an update. Ask your admin to press Update.",
        },
        { status: 409 },
      );
    }
  }

  const id = randomBytes(16).toString("hex");
  return NextResponse.json(
    {
      id,
      uploadUrl: ws.worker_url,
      uploadKey,
      mediaBase: `${MEDIA_URL}/${ws.space}`,
      shareUrl: shareLink(ws, id, await requestOrigin()),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
