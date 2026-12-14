import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { MEDIA_URL } from "@/lib/config";
import { shareLink } from "@/lib/custom-domain";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { getTeamContext, memberKey } from "@/lib/team";

// Saving a Studio recording to Cloudflare (any plan; the free plan's video carries "Created using
// Showthrough"). The Studio editor makes the video in the browser and sends it straight to the
// team's own Worker. This route hands out a new video id and where to upload it.

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Sign in to save your video." }, { status: 401 });
  const { user } = session;
  const team = await getTeamContext(user);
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
