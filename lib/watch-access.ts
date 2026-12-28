import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { MEDIA_URL } from "@/lib/config";
import { type Workspace, getWorkspaceBySpace } from "@/lib/db";
import { memo } from "@/lib/memo";
import { getSession } from "@/lib/session";
import { getMembership } from "@/lib/team";
import { canManage } from "@/lib/team-access";
import { AI_VERSION } from "@/lib/video-ai";
import { WATCH_VERSION, type WatchRules, confirmedEmail, isLocked, onList } from "@/lib/watch";

// Who may watch a video, checked on the server. Every page and route that returns something about a
// video (its files, title, picture, comments, transcript, buttons) asks `watchAccess` first.
//
// The choice is kept in the owner's own Cloudflare (lib/watch.ts). For someone who may watch a
// locked video, we sign a pass with the Worker's key (which stays here) and put it in the
// addresses of its files. Without it the Worker refuses them, wherever they're asked for.

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;
const HOUR = 60 * 60 * 1000;

const sign = (ws: Workspace, text: string) => createHmac("sha256", ws.upload_key).update(text).digest("base64url");

// ---- The video's rules -------------------------------------------------------------------------

export type Watch = Required<WatchRules> & { recordedBy: string | null };
const OPEN: Watch = { access: null, accessList: [], hasPassword: false, accessVersion: 0, ownAccess: null, lockedBy: null, recordedBy: null };

/**
 * A video's rules, kept ten seconds: with the Worker's own ten and media.showthrough.com's thirty, a
 * video locked now is closed everywhere within a minute. Fails if they can't be read: nobody is let
 * in on a guess.
 */
const rules = memo(10_000, async (key: string): Promise<Watch> => {
  const [space, id] = key.split("/");
  const ws = await getWorkspaceBySpace(space);
  if (!ws || ws.worker_version < WATCH_VERSION) return OPEN;
  const ask = (address: string, headers?: HeadersInit) => fetch(address, { headers, cache: "no-store", signal: AbortSignal.timeout(5000) }).catch(() => null);
  const res = await ask(`${ws.worker_url}/api/access/${id}`, { authorization: `Bearer ${ws.upload_key}` });
  if (!res) {
    // The Worker doesn't answer. media.showthrough.com may still have a copy, and only gives it out
    // for a video that's open: then it plays, as it always has.
    if ((await ask(`${MEDIA_URL}/${space}/videos/${id}/meta.json`))?.ok) return OPEN;
    throw new Error("The Worker didn't answer");
  }
  if (res.ok) {
    const data = (await res.json()) as Pick<Watch, "access" | "hasPassword" | "recordedBy"> & Partial<Pick<Watch, "ownAccess" | "lockedBy">> & { list: string[]; version: number };
    return {
      access: data.access,
      accessList: data.list,
      hasPassword: data.hasPassword,
      accessVersion: data.version,
      ownAccess: data.ownAccess === undefined ? data.access : data.ownAccess, // before version 12
      lockedBy: data.lockedBy ?? null,
      recordedBy: data.recordedBy,
    };
  }
  // Still an older Worker, whatever our database says: it has no locks.
  if (res.status === 404) return OPEN;
  // It doesn't know our key any more (connected again from elsewhere): what's public still plays.
  const lock = await ask(`${ws.worker_url}/lock/${id}`);
  if (lock?.status === 404 || (lock?.ok && ((await lock.json()) as { locked?: boolean }).locked === false)) return OPEN;
  throw new Error(`Could not read who can watch (${res.status})`);
});

export const watchRules = (space: string, id: string) => rules(`${space}/${id}`);
/** After a change: this server uses it straight away. */
export const forgetWatchRules = (space: string, id: string) => {
  rules.clear(`${space}/${id}`);
  recheck.clear(`${space}/${id}`);
};
/** The same after a change to a folder, for every video in it. */
export const forgetAllWatchRules = () => {
  rules.clear();
  recheck.clear();
};

/**
 * Read again, at most once a second. Pages and API routes (and other servers) each remember the rules
 * for themselves, so one of them may not know yet that a video was opened up, someone was added or the
 * password changed. Nobody is refused on something remembered.
 */
const recheck = memo(1000, async (key: string) => {
  rules.clear(key);
  const [space, id] = key.split("/");
  // The space is remembered for a minute. An older version has no locks, so a copy saved right after
  // Update would be open for good: ask again.
  const ws = await getWorkspaceBySpace(space);
  if (ws && ws.worker_version < WATCH_VERSION) getWorkspaceBySpace.clear(space);
  return watchRules(space, id);
});
/** The rules as they are now, for someone who may have just changed them. */
export const currentWatchRules = (space: string, id: string) => recheck(`${space}/${id}`);

// ---- Passes ------------------------------------------------------------------------------------

/**
 * A pass for a locked video's files, good for 4 to 8 hours. Everyone gets the same one within a
 * four-hour stretch, so a browser can keep what it already loaded.
 */
function pass(ws: Workspace, id: string, version: number, hours = 4) {
  const slot = hours * HOUR;
  const expires = (Math.floor(Date.now() / slot) + 2) * slot;
  return `p.${version}.${expires}.${sign(ws, `watch.${id}.${version}.${expires}`)}`;
}

/** Where a video's files are, for someone who may watch it: "videos/<id>", with a pass if it's locked. */
export const filesPath = (ws: Workspace, id: string, video: WatchRules, hours?: number) =>
  isLocked(video) ? `videos/${id}/${pass(ws, id, video.accessVersion ?? 0, hours)}` : `videos/${id}`;

export const mediaBase = (ws: Workspace, id: string, video: WatchRules, hours?: number) => `${MEDIA_URL}/${ws.space}/${filesPath(ws, id, video, hours)}`;

// ---- Who's asking ------------------------------------------------------------------------------

export type Viewer = {
  id: string | null;
  /** Only if it's confirmed. */
  email: string | null;
  /** Whether they typed this video's (or folder's) password in the last day. */
  opened: (ws: Workspace, id: string, version: number) => boolean;
};

const passwordCookie = (id: string) => `stp_${id}`;
const PASSWORD_HOURS = 24;

export const getViewer = cache(async (): Promise<Viewer> => {
  const [session, jar] = await Promise.all([getSession(), cookies()]);
  return {
    id: session?.user.id ?? null,
    email: session ? confirmedEmail(session.user) : null,
    opened: (ws, id, version) => {
      const [v, expires, sig] = (jar.get(passwordCookie(id))?.value ?? "").split(".");
      return Boolean(sig) && Number(v) === version && Number(expires) > Date.now() && same(sig, sign(ws, `password.${id}.${v}.${expires}`));
    },
  };
});

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Whether someone may watch a video right now, or open a folder. `member`: they're in its organization
 * (the dashboard knows; elsewhere watchAccess looks it up).
 */
export function mayWatch(ws: Workspace, video: WatchRules & { id: string; recordedBy?: string | null }, viewer: Viewer, member: boolean) {
  if (!isLocked(video)) return true;
  if (viewer.id && canManage(video, viewer.id, ws.admin_id)) return true;
  if (video.access === "team") return Boolean(viewer.id) && member;
  if (video.access === "people") return onList(viewer.email, video.accessList);
  // One password for a folder and every video that follows it.
  const by = video.lockedBy ?? { id: video.id, version: video.accessVersion ?? 0 };
  return viewer.opened(ws, by.id, by.version);
}

export type WatchAccess =
  | { ok: true; ws: Workspace; watch: Watch; locked: boolean; /** On media.showthrough.com. */ base: string; /** On the owner's own Worker, never cached. */ workerBase: string }
  | {
      ok: false;
      ws: Workspace | null;
      watch: Watch | null;
      /** What stands in the way. "unavailable": the rules couldn't be read just now. */
      reason: "password" | "sign_in" | "not_shared" | "unavailable" | "not_found";
      email: string | null;
    };

/**
 * Asked once per request for a video, by whoever is signed in (or has the password).
 *
 * `current`: don't answer from memory, which can be ten seconds behind: a pass from before a change
 * is refused by the Worker. "always" for handing out new addresses, "manager" for a page that whoever
 * just saved the change may be looking at.
 */
export const watchAccess = cache(async (space: string, id: string, current?: "always" | "manager"): Promise<WatchAccess> => {
  if (!SPACE.test(space) || !ID.test(id)) return { ok: false, ws: null, watch: null, reason: "not_found", email: null };
  let ws = await getWorkspaceBySpace(space).catch(() => null);
  // Remembered for a minute: its admin may have pressed Update just before this.
  if (ws && ws.worker_version < AI_VERSION && current && (await getViewer()).id === ws.admin_id) {
    getWorkspaceBySpace.clear(space);
    ws = await getWorkspaceBySpace(space).catch(() => null);
  }
  if (!ws) return { ok: false, ws: null, watch: null, reason: "not_found", email: null };
  try {
    if (current !== "always") {
      const kept = await watchRules(space, id);
      const me = current === "manager" ? (await getViewer()).id : null;
      if (!me || !canManage(kept, me, ws.admin_id)) {
        const access = await decide(ws, id, kept);
        if (access.ok) return access;
      }
    }
    return await decide(ws, id, await currentWatchRules(space, id));
  } catch (err) {
    console.error("Could not read who can watch a video", err);
    return { ok: false, ws, watch: null, reason: "unavailable", email: null };
  }
});

async function decide(ws: Workspace, id: string, watch: Watch): Promise<WatchAccess> {
  const allowed = () => ({ ok: true as const, ws, watch, locked: isLocked(watch), base: mediaBase(ws, id, watch), workerBase: `${ws.worker_url}/${filesPath(ws, id, watch)}` });
  if (!isLocked(watch)) return allowed();
  const viewer = await getViewer();
  const member = watch.access === "team" && viewer.id ? viewer.id === ws.admin_id || Boolean(await getMembership(viewer.id, ws.owner_id)) : false;
  if (mayWatch(ws, { ...watch, id }, viewer, member)) return allowed();
  const reason = watch.hasPassword ? "password" : viewer.id ? "not_shared" : "sign_in";
  return { ok: false, ws, watch, reason, email: viewer.email };
}

/** Whether someone else could watch it: before telling them about a reply on a locked video. */
export async function couldWatch(ws: Workspace, watch: Watch, person: { id: string; email: string }) {
  if (canManage(watch, person.id, ws.admin_id) || watch.hasPassword) return true;
  if (watch.access === "team") return Boolean(await getMembership(person.id, ws.owner_id));
  return watch.access !== "people" || onList(person.email, watch.accessList);
}

// ---- Passwords ---------------------------------------------------------------------------------
//
// Hashed here with scrypt (slow on purpose: about a tenth of a second and 32 MB for each guess) and
// kept in the owner's own D1. The hash comes back here to be checked, and never goes to a browser.
// The Worker counts wrong ones, per visitor and per video.

const COST = { N: 32768, r: 8, p: 1 };
const derive = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N, r, p, maxmem: 256 * N * r }, (err, key) => (err ? reject(err) : resolve(key))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

async function rightPassword(password: string, stored: string) {
  const [kind, N, r, p, salt, key] = stored.split("$");
  if (kind !== "scrypt" || !key || Number(N) > 1 << 20) return false;
  const expected = Buffer.from(key, "base64url");
  const got = await derive(password, Buffer.from(salt, "base64url"), { N: Number(N), r: Number(r), p: Number(p) });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** Who's guessing: their internet address, as a hash only this workspace can make. Never kept as it is. */
async function visitor(ws: Workspace) {
  const h = await headers();
  // On a customer's own domain everyone arrives through ../domain-proxy, which passes theirs on.
  const address =
    (h.get("x-showthrough-domain") && h.get("cf-connecting-ip")) || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  // An IPv6 connection has a whole /64 to itself: count it as one.
  const place = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  return sign(ws, `visitor.${place}`).slice(0, 32);
}

export type PasswordResult = "ok" | "wrong" | "too_many" | "unavailable";

/** Checks a password typed for a video or a folder. If it's right, this browser can open it for a day. */
export async function openWithPassword(ws: Workspace, id: string, password: string, kind: "video" | "folder" = "video"): Promise<PasswordResult> {
  const call = (action: string, body: object) =>
    fetch(`${ws.worker_url}/api/${kind === "folder" ? "folders" : "access"}/${id}/${action}`, {
      method: "POST",
      headers: { authorization: `Bearer ${ws.upload_key}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
  const who = await visitor(ws);
  let res: Response;
  try {
    res = await call("try", { visitor: who });
  } catch {
    return "unavailable";
  }
  if (res.status === 429) return "too_many";
  if (!res.ok) return "unavailable";
  // `folder`: the video is locked by its folder, so this opens the others in it too.
  const { hash, version, folder } = (await res.json()) as { hash: string; version: number; folder?: string | null };
  if (!(await rightPassword(password.slice(0, 1000), hash))) return "wrong";
  await call("right", { visitor: who }).catch(() => null);
  const expires = Date.now() + PASSWORD_HOURS * HOUR;
  const live = process.env.NODE_ENV === "production";
  const opens = folder ?? id;
  (await cookies()).set(passwordCookie(opens), `${version}.${expires}.${sign(ws, `password.${opens}.${version}.${expires}`)}`, {
    httpOnly: true,
    path: "/",
    maxAge: PASSWORD_HOURS * 3600,
    // Also inside an embed on another website, where it's kept apart for that website.
    ...(live ? { secure: true, sameSite: "none" as const, partitioned: true } : { sameSite: "lax" as const }),
  });
  return "ok";
}
