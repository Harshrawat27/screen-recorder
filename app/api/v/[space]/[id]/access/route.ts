import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isSumoIndividual } from "@/lib/billing";
import { shareLink } from "@/lib/custom-domain";
import { getWorkspaceBySpace } from "@/lib/db";
import { requestOrigin } from "@/lib/origin";
import { lockOf, ownerAccess, ownerAccessCache } from "@/lib/plan";
import { planRequired, upgradeRequired } from "@/lib/plan-response";
import { clearSearchCache } from "@/lib/search";
import { getSession } from "@/lib/session";
import { getPerson, getTeamName, teamLabel, teamPeople } from "@/lib/team";
import { canManage, recorderOf } from "@/lib/team-access";
import { getVideo, setWatch } from "@/lib/video-files";
import { LIST_MAX, PASSWORD_MAX, PASSWORD_MIN, WATCH_VERSION, type WatchChoice, cleanEntry } from "@/lib/watch";
import { forgetWatchRules, hashPassword } from "@/lib/watch-access";

// "Who can watch", for the admin and whoever recorded the video. Found by the video's own space, not
// by the team the viewer has open in the dashboard, so it works from any share link.
//   GET    the current choice, the list, and what the plan and the video backend allow
//   PATCH  { access: "link" | "team" | "people", list?, password? }   password: null removes it,
//          left out keeps it

export const dynamic = "force-dynamic";

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;
type Params = { params: Promise<{ space: string; id: string }> };

async function load(params: Params["params"]) {
  const { space, id } = await params;
  if (!SPACE.test(space) || !ID.test(id)) return null;
  const session = await getSession();
  if (!session) return null;
  let ws = await getWorkspaceBySpace(space);
  // Remembered for a minute: they may have pressed Update just before this.
  if (ws && ws.worker_version < WATCH_VERSION) {
    getWorkspaceBySpace.clear(space);
    ws = await getWorkspaceBySpace(space);
  }
  if (!ws) return null;
  const me = session.user.id;
  // Before version 7 every recording is the admin's, and older Workers have no answer for one video.
  const video = ws.worker_version >= 7 ? await getVideo(ws, id).catch(() => null) : me === ws.admin_id ? { recordedBy: null } : null;
  if (!video || !canManage(video, me, ws.admin_id)) return null;
  let access = await ownerAccess(ws.owner_id);
  // The same for a payment.
  if (lockOf(access, "whoCanWatch")) {
    ownerAccessCache.clear(ws.owner_id);
    access = await ownerAccessCache(ws.owner_id);
  }
  return { ws, id, me, video, access, lock: lockOf(access, "whoCanWatch") };
}

export async function GET(_request: Request, { params }: Params) {
  const found = await load(params);
  if (!found) return NextResponse.json({ error: "not_allowed" }, { status: 403 });
  const { ws, id, me, video, lock } = found;
  const [people, name] = await Promise.all([teamPeople(ws.owner_id), getTeamName(ws.owner_id).catch(() => null)]);
  const owner = people.find((p) => p.id === ws.admin_id) ?? (await getPerson(ws.admin_id));
  // Who can always watch, "You" first. Someone who recorded it and has left the team isn't listed.
  const always = [...new Set([me, ws.admin_id, recorderOf(video, ws.admin_id)])].flatMap((pid) => {
    const p = people.find((x) => x.id === pid);
    return p ? [{ name: p.name, email: p.email, image: p.image, you: pid === me }] : [];
  });
  const chosen = ws.worker_version >= WATCH_VERSION && "access" in video && !video.access && video.visibility === "chosen" ? people.filter((p) => video.sharedWith?.includes(p.id)) : null;
  return NextResponse.json({
    access: ("access" in video && video.access) || "link",
    hasPassword: "hasPassword" in video && Boolean(video.hasPassword),
    list: ("accessList" in video && video.accessList) || [],
    // Saved in "Who can see this" before: only these teammates find it, until this is saved.
    chosen: chosen?.map((p) => ({ name: p.name, email: p.email.toLowerCase() })) ?? null,
    always,
    // Names and photos for emails on the list, only for people in this organization.
    people: people.map((p) => ({ name: p.name, email: p.email.toLowerCase(), image: p.image })),
    organization: owner ? teamLabel(owner, name) : "your organization",
    link: shareLink(ws, id, await requestOrigin()),
    lock,
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const found = await load(params);
  if (!found) return NextResponse.json({ error: "not_allowed" }, { status: 403 });
  const { ws, id, me, video, access: plan, lock } = found;
  const input = (await request.json().catch(() => ({}))) as { access?: unknown; list?: unknown; password?: unknown };
  if (input.access !== "link" && input.access !== "team" && input.access !== "people") return NextResponse.json({ error: "bad_choice" }, { status: 400 });
  const access: WatchChoice = input.access;
  if (ws.worker_version < WATCH_VERSION) return NextResponse.json({ error: "update_needed" }, { status: 409 });

  let password: string | null | undefined = access === "link" ? (input.password === null ? null : undefined) : null;
  if (access === "link" && typeof input.password === "string") {
    if (input.password.length < PASSWORD_MIN) return NextResponse.json({ error: `Use at least ${PASSWORD_MIN} characters.` }, { status: 400 });
    if (input.password.length > PASSWORD_MAX) return NextResponse.json({ error: "That password is too long." }, { status: 400 });
    password = input.password;
  }
  // Without the plan, a video can only be opened up: anyone with the link, no password.
  const opens = access === "link" && password === null;
  if (lock && !opens) {
    const text = "Choosing who can watch comes with the Team plan.";
    return lock === "upgrade" ? upgradeRequired(text, isSumoIndividual(plan), "whoCanWatch") : planRequired(text, "whoCanWatch");
  }

  let list: string[] = [];
  if (access === "people") {
    if (!Array.isArray(input.list) || input.list.length > LIST_MAX) return NextResponse.json({ error: `Add up to ${LIST_MAX} people or companies.` }, { status: 400 });
    for (const raw of input.list) {
      const cleaned = cleanEntry(String(raw));
      if ("error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });
      list.push(cleaned.entry);
    }
    list = [...new Set(list)];
  }

  try {
    const saved = await setWatch(ws, id, { access, list, password: typeof password === "string" ? await hashPassword(password) : password });
    if (!saved) return NextResponse.json({ error: "not_found" }, { status: 404 });
    forgetWatchRules(ws.space, id);
    clearSearchCache(ws.id);
    // The embed's page is kept for a minute: make it again now, so its title and picture go too.
    revalidatePath(`/embed/${ws.space}/${id}`);
    return NextResponse.json({ access: saved.access, list: canManage(video, me, ws.admin_id) ? saved.list : [], hasPassword: saved.hasPassword });
  } catch (err) {
    console.error("Could not save who can watch the video", err);
    return NextResponse.json({ error: "Couldn’t save this. Try again in a moment." }, { status: 502 });
  }
}
