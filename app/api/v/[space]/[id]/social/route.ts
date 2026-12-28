import { cookies } from "next/headers";
import { NextResponse, after } from "next/server";
import type { Workspace } from "@/lib/db";
import { getMembership, getPerson, getTeamContext, personCached } from "@/lib/team";
import { managesVideo } from "@/lib/video-files";
import { addPersonal, personalEnabled } from "@/lib/personal";
import { getSession } from "@/lib/session";
import { pageLook } from "@/lib/page-look";
import type { Show } from "@/lib/page-theme";
import { ownerFeatures } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { type Watch, couldWatch, watchAccess } from "@/lib/watch-access";

// Comments, reactions and views for a shared video. They're stored in the video owner's own
// Cloudflare (D1, through their Worker). This route is the only way in: it checks who is
// signed in, then calls the owner's Worker with the key we hold for it. Viewers never get
// that key, and the Worker never has to trust a stranger. For a locked video it only answers people
// who may watch it. What's switched off for this video ("Customize page") isn't sent, and new comments
// or reactions are refused then. Views are still counted.

export const dynamic = "force-dynamic";

const EMOJIS = ["👍", "❤️", "😂", "🎉", "😮", "🔥"];
const VIEW_WINDOW_SECONDS = 30 * 60; // the same browser counts once per half hour

type Params = { params: Promise<{ space: string; id: string }> };

type WorkerComment = {
  id: string;
  userId: string;
  name: string;
  image: string | null;
  body: string;
  atSec: number | null;
  createdAt: number;
  /** Version 8: the top-level comment this one replies to. */
  parentId?: string | null;
};
// Replies arrived with version 8 of the Worker.
const REPLIES_VERSION = 8;
type WorkerSocial = { comments: WorkerComment[]; reactions: { emoji: string; userId: string; atSec: number | null }[]; views: number };

async function workerCall<T>(ws: Workspace, path: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const res = await fetch(`${ws.worker_url}/api/social/${path}`, {
      method: init?.method ?? "GET",
      headers: { authorization: `Bearer ${ws.upload_key}`, "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    return { ok: res.ok, status: res.status, data: (await res.json().catch(() => null)) as T | null };
  } catch {
    return { ok: false, status: 502, data: null };
  }
}

async function resolve(params: Params["params"]) {
  const { space, id } = await params;
  const access = await watchAccess(space, id);
  return access.ok ? { ws: access.ws, id, watch: access.watch, locked: access.locked } : { refused: access.reason === "not_found" ? ("not_found" as const) : ("locked" as const) };
}

/**
 * A reply on a locked video: whoever it answers hears about it only if they may still watch, and the
 * words stay on the video's page.
 */
async function replyRules(ws: Workspace, id: string, watch: Watch, parentId: string) {
  const { data } = await workerCall<WorkerSocial>(ws, id);
  const author = data?.comments.find((c) => c.id === parentId)?.userId;
  const person = author ? await getPerson(author).catch(() => null) : null;
  return { hideReply: true, tellParent: Boolean(person && (await couldWatch(ws, watch, person))) };
}

const viewer = (user: { id: string; name: string; image?: string | null }) => ({ id: user.id, name: user.name, image: user.image ?? null });

/**
 * Reactions with the moment they were tapped, for the comments panel ("Priya 🔥 at 0:42").
 * Repeated taps of the same emoji by the same person within a second show once.
 */
async function moments(data: WorkerSocial, meId: string | null) {
  const seen = new Set<string>();
  const list = data.reactions.filter((r) => {
    const key = `${r.userId}|${r.emoji}|${r.atSec === null ? "-" : Math.floor(r.atSec)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const recent = list.slice(-300);
  const ids = [...new Set(recent.map((r) => r.userId))];
  const names = new Map(
    (await Promise.all(ids.map((uid) => personCached(uid).catch(() => null)))).flatMap((p, i) => (p ? [[ids[i], p] as const] : [])),
  );
  return recent.map((r, i) => {
    const person = names.get(r.userId);
    return {
      key: `r${i}`,
      name: person?.name ?? "Someone",
      image: person?.image ?? null,
      emoji: r.emoji,
      atSec: r.atSec,
      mine: Boolean(meId && r.userId === meId),
    };
  });
}

/** What a viewer sees. Other people's account ids are never sent to the browser. */
function shape(all: WorkerSocial, meId: string | null, isOwner: boolean, show: Show) {
  const data = { comments: show.comments ? all.comments : [], reactions: show.reactions ? all.reactions : [], views: show.date ? all.views : null };
  const ids = new Set(data.comments.map((c) => c.id));
  const counts: Record<string, number> = Object.fromEntries(EMOJIS.map((e) => [e, 0]));
  const mine = new Set<string>();
  for (const r of data.reactions) {
    counts[r.emoji] = (counts[r.emoji] ?? 0) + 1;
    if (meId && r.userId === meId) mine.add(r.emoji);
  }
  return {
    views: data.views,
    comments: data.comments.map((c) => ({
      id: c.id,
      name: c.name,
      image: c.image,
      body: c.body,
      atSec: c.atSec,
      createdAt: c.createdAt,
      // A reply whose comment is gone (shouldn't happen: they're deleted together) shows on its own.
      parentId: c.parentId && ids.has(c.parentId) ? c.parentId : null,
      mine: Boolean(meId && c.userId === meId),
      canDelete: isOwner || Boolean(meId && c.userId === meId),
    })),
    reactions: show.reactions ? EMOJIS.map((emoji) => ({ emoji, count: counts[emoji] ?? 0, mine: mine.has(emoji) })) : [],
  };
}

export async function GET(_request: Request, { params }: Params) {
  const found = await resolve(params);
  if ("refused" in found) return NextResponse.json({ enabled: false, reason: found.refused });
  const { ws, id } = found;
  const session = await getSession();
  // The admin, or (on a team) whoever recorded this video.
  const isOwner = await managesVideo(ws, id, session?.user.id);
  const me = session ? viewer(session.user) : null;
  // Comments, reactions and views are a paid feature of the sender's plan. On the free plan,
  // viewers don't see them at all; the sender still sees the panel (locked), and using it opens
  // the upgrade popup.
  const locked = !(await ownerFeatures(ws.owner_id)).comments;
  if (locked && !isOwner) return NextResponse.json({ enabled: false, reason: "plan", isOwner, me });
  // Comments arrived with version 2 of the Worker; older ones need the owner to update.
  if (ws.worker_version < 2) return NextResponse.json({ enabled: false, reason: "update", isOwner, me });
  const { show } = await pageLook(ws, id, isOwner);
  // Nothing of it is on the page: no need to ask for it.
  const none = !show.comments && !show.reactions && !show.date;
  const res = none ? { ok: true, data: { comments: [], reactions: [], views: 0 } } : await workerCall<WorkerSocial>(ws, id);
  if (!res.ok || !res.data) return NextResponse.json({ enabled: false, reason: "unreachable", isOwner, me });
  return NextResponse.json({
    enabled: true,
    locked,
    replies: ws.worker_version >= REPLIES_VERSION,
    isOwner,
    me,
    ...shape(res.data, me?.id ?? null, isOwner, show),
    // Who reacted when: they're between the comments.
    moments: show.comments && show.reactions ? await moments(res.data, me?.id ?? null) : [],
  });
}

export async function POST(request: Request, { params }: Params) {
  const found = await resolve(params);
  if ("refused" in found) return NextResponse.json({ error: found.refused }, { status: found.refused === "locked" ? 403 : 404 });
  const { ws, id, watch } = found;
  if (ws.worker_version < 2) return NextResponse.json({ error: "not_enabled" }, { status: 409 });
  // Free plan: no comments, reactions, view counts or notifications on the sender's videos.
  // (Recent still works for the viewer, below: that's the viewer's own plan.)
  const paid = (await ownerFeatures(ws.owner_id)).comments;
  const input = (await request.json().catch(() => ({}))) as {
    action?: string;
    body?: string;
    atSec?: number | null;
    emoji?: string;
    commentId?: string;
    parentId?: string | null;
  };
  const session = await getSession();

  // On this team: the admin or a member. Whose account the Worker tells about comments and views is
  // the admin's (ownerId in what it's sent).
  const onTeam = async () => Boolean(session && (session.user.id === ws.admin_id || (await getMembership(session.user.id, ws.owner_id).catch(() => null))));

  // Views: anyone, counted once per browser per half hour. The owner's own plays don't count.
  if (input.action === "view") {
    // Every play by a signed-in person also goes into their Recent, after the answer is sent: this
    // organization's if they're in it, otherwise the one they have open.
    const teammate = session && (await onTeam()) ? viewer(session.user) : null;
    if (session) {
      const viewerId = session.user.id;
      after(async () => {
        const mine = teammate ? ws : (await getTeamContext(session.user)).workspace;
        if (personalEnabled(mine)) await addPersonal(mine, viewerId, "recent", ws.space, id).catch(() => {});
      });
    }
    // Someone on this team (the admin or a member) watching: whoever recorded it gets "Rahul
    // watched" (version 7). Outsiders stay anonymous; their first view is announced without a name.
    const about = { ownerId: ws.admin_id, viewer: teammate };
    if (!paid) return NextResponse.json({ counted: false });
    if (await managesVideo(ws, id, session?.user.id)) {
      // Their plays don't count as views, but the admin watching a member's video still tells them.
      if (teammate && ws.worker_version >= 7) after(() => workerCall(ws, `${id}/views`, { method: "POST", body: { ...about, count: false } }).then(() => {}));
      return NextResponse.json({ counted: false });
    }
    const jar = await cookies();
    const cookie = `stv_${id}`;
    if (jar.get(cookie)) return NextResponse.json({ counted: false });
    const res = await workerCall<{ views: number }>(ws, `${id}/views`, { method: "POST", body: about });
    if (!res.ok) return NextResponse.json({ counted: false }, { status: 502 });
    jar.set(cookie, "1", { maxAge: VIEW_WINDOW_SECONDS, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
    const { show } = await pageLook(ws, id);
    return NextResponse.json({ counted: true, views: show.date ? (res.data?.views ?? null) : null });
  }

  if (!paid) return planRequired();
  if (input.action === "comment" || input.action === "react") {
    const { show } = await pageLook(ws, id);
    if (!(input.action === "comment" ? show.comments : show.reactions)) return NextResponse.json({ error: "off" }, { status: 403 });
  }
  // Everything else needs a signed-in account.
  if (!session) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  const me = viewer(session.user);

  if (input.action === "comment") {
    const body = String(input.body ?? "").trim();
    if (!body) return NextResponse.json({ error: "empty" }, { status: 400 });
    if (body.length > 2000) return NextResponse.json({ error: "too_long" }, { status: 400 });
    const parentId = input.parentId ?? null;
    if (parentId !== null && !/^[0-9a-f-]{36}$/.test(parentId)) return NextResponse.json({ error: "bad_id" }, { status: 400 });
    // An older Worker would post a reply as a new comment: refuse instead.
    if (parentId && ws.worker_version < REPLIES_VERSION) return NextResponse.json({ error: "update" }, { status: 409 });
    const res = await workerCall<{ comment: WorkerComment }>(ws, `${id}/comments`, {
      method: "POST",
      body: {
        body,
        atSec: parentId ? null : typeof input.atSec === "number" ? input.atSec : null,
        parentId,
        user: me,
        ownerId: ws.admin_id,
        ...(parentId && found.locked ? await replyRules(ws, id, watch, parentId) : {}),
      },
    });
    if (res.status === 404) return NextResponse.json({ error: "no_parent" }, { status: 404 });
    if (!res.ok || !res.data) return NextResponse.json({ error: "failed" }, { status: 502 });
    const c = res.data.comment;
    return NextResponse.json({
      comment: {
        id: c.id,
        name: c.name,
        image: c.image,
        body: c.body,
        atSec: c.atSec,
        createdAt: c.createdAt,
        parentId: c.parentId ?? null,
        mine: true,
        canDelete: true,
      },
    });
  }

  if (input.action === "react") {
    if (!input.emoji || !EMOJIS.includes(input.emoji)) return NextResponse.json({ error: "bad_reaction" }, { status: 400 });
    const res = await workerCall(ws, `${id}/reactions`, {
      method: "POST",
      body: { emoji: input.emoji, atSec: typeof input.atSec === "number" ? input.atSec : null, user: me, ownerId: ws.admin_id },
    });
    return res.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "failed" }, { status: 502 });
  }

  if (input.action === "delete") {
    if (!input.commentId || !/^[0-9a-f-]{36}$/.test(input.commentId)) return NextResponse.json({ error: "bad_id" }, { status: 400 });
    const res = await workerCall(ws, `${id}/comments/${input.commentId}`, {
      method: "DELETE",
      body: { userId: me.id, isOwner: await managesVideo(ws, id, me.id) },
    });
    return res.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "failed" }, { status: res.status === 403 ? 403 : 502 });
  }

  return NextResponse.json({ error: "unknown_action" }, { status: 400 });
}
