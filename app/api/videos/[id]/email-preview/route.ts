import { NextResponse } from "next/server";
import { shareLink } from "@/lib/custom-domain";
import { editAccess } from "@/lib/edit-access";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { memberKey } from "@/lib/team";
import { isLocked } from "@/lib/watch";
import { currentWatchRules } from "@/lib/watch-access";

// "Copy for email" (any plan; lib/email-preview.ts). The browser makes the moving preview and saves
// it next to the video in the team's own Worker. This route checks that the person may change this
// video, then says where to upload and which link to use. A locked video gets only its link: a picture in
// an email would show it to anyone the email is forwarded to.

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { space?: unknown };
  const access = await editAccess(session.user.id, String(body.space ?? ""), id);
  if (!access.ok) {
    const error = access.status === 403 ? "Only whoever recorded this video can copy it for email." : access.error;
    return NextResponse.json({ error }, { status: access.status });
  }
  const { ws, role } = access;
  const shareUrl = shareLink(ws, id, await requestOrigin());
  const watch = await currentWatchRules(ws.space, id).catch(() => null);
  if (!watch) return NextResponse.json({ error: "Your Cloudflare didn’t answer. Try again in a moment." }, { status: 502 });
  if (isLocked(watch)) return NextResponse.json({ locked: true, shareUrl }, { headers: { "cache-control": "no-store" } });
  let uploadKey = ws.upload_key;
  if (role === "member") {
    try {
      uploadKey = await memberKey(ws, session.user.id);
    } catch (err) {
      console.error("Could not get a member upload key", err);
      return NextResponse.json({ error: "Your team's video backend needs an update. Ask your admin to press Update." }, { status: 409 });
    }
  }
  return NextResponse.json(
    { id, uploadUrl: ws.worker_url, uploadKey, shareUrl },
    { headers: { "cache-control": "no-store" } },
  );
}
