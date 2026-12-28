import { NextResponse } from "next/server";
import { editAccess } from "@/lib/edit-access";
import { pageLook, shownAi } from "@/lib/page-look";
import { can, ownerAccess, writesCaptions } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";
import { memberKey } from "@/lib/team";
import { AI_VERSION } from "@/lib/video-ai";
import { NO_AI, readAi } from "@/lib/video-ai-server";
import { managesVideo } from "@/lib/video-files";
import { watchAccess } from "@/lib/watch-access";

// Captions, title, summary and chapters of a shared video, written by the sender's own Worker with
// Workers AI and kept next to the video.
//   GET   what there is, for people who may watch the video. Asked every second while it's written.
//   POST  { action: "write" }    where to send the sound, for a video that wasn't written while it
//                                was recorded (lib/write-captions.ts does the work in the browser)
//         { action: "summary" }  the summary again, if it didn't come
//         Both only for whoever may change the video.

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ space: string; id: string }> };
const noStore = { "cache-control": "private, no-store" };

export async function GET(_request: Request, { params }: Params) {
  const { space, id } = await params;
  const access = await watchAccess(space, id);
  if (!access.ok || access.ws.worker_version < AI_VERSION || !(await writesCaptions(access.ws.owner_id))) return NextResponse.json(NO_AI, { headers: noStore });
  const ai = await readAi(access, true);
  const problem = ai.status === "wanted" || ai.status === "failed" || ai.status === "quota";
  const seen = problem && !(await managesVideo(access.ws, id, (await getSession())?.user.id)) ? await readAi(access, false) : ai;
  // Without the parts that are switched off for this video.
  return NextResponse.json(shownAi(seen, (await pageLook(access.ws, id)).show), { headers: noStore });
}

export async function POST(request: Request, { params }: Params) {
  const { space, id } = await params;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const access = await editAccess(session.user.id, space, id);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  const { ws, role } = access;
  if (!can(await ownerAccess(ws.owner_id), "ai")) return planRequired("Captions and summaries come with the paid plan.");
  if (ws.worker_version < AI_VERSION || !(await writesCaptions(ws.owner_id))) return NextResponse.json({ error: "Captions are off for this organization." }, { status: 409 });

  const { action } = (await request.json().catch(() => ({}))) as { action?: unknown };
  if (action === "summary") {
    const res = await fetch(`${ws.worker_url}/api/ai/${id}/summary`, {
      method: "POST",
      headers: { authorization: `Bearer ${ws.upload_key}` },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    return NextResponse.json({ ok: Boolean(res?.ok) }, { status: res?.ok ? 200 : 502 });
  }
  // The admin sends with the workspace key, a member with their own, like uploads and edits.
  let uploadKey = ws.upload_key;
  if (role === "member") {
    try {
      uploadKey = await memberKey(ws, session.user.id);
    } catch (err) {
      console.error("Could not get a member upload key", err);
      return NextResponse.json({ error: "Your Cloudflare didn’t answer. Try again in a moment." }, { status: 502 });
    }
  }
  return NextResponse.json({ id, uploadUrl: ws.worker_url, uploadKey }, { headers: noStore });
}
