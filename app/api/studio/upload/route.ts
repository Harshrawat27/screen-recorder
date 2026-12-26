import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { MEDIA_URL } from "@/lib/config";
import { shareLink } from "@/lib/custom-domain";
import type { Workspace } from "@/lib/db";
import { editAccess } from "@/lib/edit-access";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { getTeamContext, memberKey } from "@/lib/team";
import { copyWatch } from "@/lib/video-files";
import { isLocked } from "@/lib/watch";
import { currentWatchRules } from "@/lib/watch-access";

// Saving a Studio recording to Cloudflare (any plan; the free plan's video carries "Created using
// Showthrough"). The Studio editor makes the video in the browser and sends it straight to the
// team's own Worker. This route hands out a new video id and where to upload it.
//
// A video opened from the cloud and saved again names the one it's made from ({ space, id }): the
// copy goes to the same organization, whichever the dashboard shows, and is locked the same way.

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Sign in to save your video." }, { status: 401 });
  const { user } = session;
  const body = (await request.json().catch(() => null)) as { space?: unknown; id?: unknown } | null;
  const from = body && (body.space !== undefined || body.id !== undefined) ? { space: String(body.space ?? ""), id: String(body.id ?? "") } : null;
  let ws: Workspace;
  let role: "owner" | "member";
  if (from) {
    const access = await editAccess(user.id, from.space, from.id);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
    ({ ws, role } = access);
  } else {
    const team = await getTeamContext(user);
    if (!team.workspace) {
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
    ws = team.workspace;
    role = team.role;
  }
  // The admin uploads with the workspace key, like their extension. A team member gets their
  // own member key, so the video is theirs (and stops working if they leave the team).
  let uploadKey = ws.upload_key;
  if (role === "member") {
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
  // Before any of it is uploaded.
  if (from) {
    const copied = await currentWatchRules(ws.space, from.id)
      .then((watch) => (isLocked(watch) ? copyWatch(ws, from.id, id) : undefined))
      .then(() => true, (err) => (console.error("Could not lock a Studio copy", err), false));
    if (!copied) return NextResponse.json({ error: "Your Cloudflare didn’t answer. Try again in a moment." }, { status: 502 });
  }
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
