import { randomBytes } from "node:crypto";
import { cache } from "react";
import { type Workspace, getWorkspace, pool } from "@/lib/db";
import { folderAccess } from "@/lib/folder-access";
import type { Folder, FolderRules } from "@/lib/folders";
import { logoUrl, ownedIds } from "@/lib/organizations";
import { folderLogos } from "@/lib/page-look";
import type { PageLogo } from "@/lib/page-theme";
import { getMemberships, people, personCached } from "@/lib/team";
import { onList } from "@/lib/watch";
import { type Viewer, getViewer } from "@/lib/watch-access";

// Folders shared with people outside the organization ("Only people I add"). Who may open one is in the
// owner's own Cloudflare, and that list always decides (lib/folder-access.ts). Here is only what goes
// with it, in our own database, so it also reaches people who never connected a Cloudflare:
//
//   shared_folder   one row for each person: added by email (shared_at: they get a notification, also
//                   when their account comes later), and when they opened it (then it's in "Shared with me")
//   share_notice    for the owner's bell: someone opened a folder for the first time, or left it
//
// No emails are sent. The owner never learns whether an address has an account: only that it opened it.

const SCHEMA = `
create table if not exists shared_folder (
  org_id text not null,
  folder_id text not null,
  email text not null,
  shared_at timestamptz,
  seen_at timestamptz,
  user_id text,
  opened_at timestamptz,
  last_opened_at timestamptz,
  left_at timestamptz,
  primary key (org_id, folder_id, email)
);
create index if not exists shared_folder_email on shared_folder (email);
create table if not exists share_notice (
  id text primary key,
  user_id text not null,
  kind text not null,
  org_id text not null,
  folder_id text not null,
  folder_name text not null,
  actor_id text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists share_notice_user on share_notice (user_id, created_at desc);`;

const globalForShares = globalThis as unknown as { sharesReady?: Promise<void> };
function ensureShares() {
  globalForShares.sharesReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForShares.sharesReady.catch((err) => {
    globalForShares.sharesReady = undefined;
    throw err;
  });
}

const NOTICES = 30;
const low = (email: string) => email.trim().toLowerCase();
const isPerson = (entry: string) => !entry.startsWith("@");

// ---- The owner's side --------------------------------------------------------------------------------

/**
 * Who can open a folder was saved. New people get their notification, people who were taken off are
 * forgotten. Answers how many entries are new: those have no link yet.
 */
export async function noteShared(ws: Workspace, folderId: string, before: Folder | null, rules: FolderRules, owner: { email: string }): Promise<number> {
  if (rules.access !== "people") return 0;
  await ensureShares();
  const had = new Set(before?.access === "people" ? (before.accessList ?? []) : []);
  const added = rules.list.filter((entry) => !had.has(entry));
  const { rows } = await pool.query<{ email: string }>("select email from shared_folder where org_id = $1 and folder_id = $2", [ws.owner_id, folderId]);
  const gone = rows.map((r) => r.email).filter((email) => !onList(email, rules.list));
  if (gone.length) await pool.query("delete from shared_folder where org_id = $1 and folder_id = $2 and email = any($3)", [ws.owner_id, folderId, gone]);
  const emails = added.filter((entry) => isPerson(entry) && entry !== low(owner.email));
  if (emails.length) {
    await pool.query(
      `insert into shared_folder (org_id, folder_id, email, shared_at) select $1, $2, e, now() from unnest($3::text[]) e
       on conflict (org_id, folder_id, email) do update set shared_at = now(), seen_at = null, left_at = null`,
      [ws.owner_id, folderId, emails],
    );
  }
  return added.length;
}

/** The folder is gone. */
export async function forgetShares(ws: Workspace, folderId: string) {
  await ensureShares();
  await pool.query("delete from shared_folder where org_id = $1 and folder_id = $2", [ws.owner_id, folderId]);
}

/** When each person last opened it, by email. */
export async function lastOpened(ws: Workspace, folderId: string): Promise<Record<string, number>> {
  await ensureShares();
  const { rows } = await pool.query<{ email: string; last_opened_at: Date }>("select email, last_opened_at from shared_folder where org_id = $1 and folder_id = $2 and last_opened_at is not null", [ws.owner_id, folderId]);
  return Object.fromEntries(rows.map((r) => [r.email, r.last_opened_at.getTime()]));
}

async function tellOwner(ws: Workspace, kind: "opened" | "left", folder: Folder, actorId: string) {
  await pool.query("insert into share_notice (id, user_id, kind, org_id, folder_id, folder_name, actor_id) values ($1, $2, $3, $4, $5, $6, $7)", [randomBytes(12).toString("hex"), ws.admin_id, kind, ws.owner_id, folder.id, folder.name, actorId]);
}

// ---- The other person's side ---------------------------------------------------------------------------

/** In "Shared with me" once they open it: they're on its list, and not in its organization. */
export const isSharedWith = (folder: Folder, viewer: Viewer, member: boolean) => Boolean(viewer.id && viewer.email && !member && folder.access === "people" && onList(viewer.email, folder.accessList));

/** Added by their own email, and not also through their company: after leaving, the link stops working for them. */
export const byEmailOnly = (folder: Folder, email: string) => folder.access === "people" && onList(email, folder.accessList) && !onList(email, (folder.accessList ?? []).filter((e) => e !== low(email)));

/** Someone opened a folder, who may (checked just before this). `saved`: it's new in their dashboard. */
export async function noteOpened(ws: Workspace, folder: Folder, viewer: Viewer, member: boolean): Promise<{ saved: boolean }> {
  if (!viewer.id || !viewer.email) return { saved: false };
  await ensureShares();
  const key = [ws.owner_id, folder.id, low(viewer.email)];
  if (!isSharedWith(folder, viewer, member)) {
    await pool.query("update shared_folder set last_opened_at = now() where org_id = $1 and folder_id = $2 and email = $3", key);
    return { saved: false };
  }
  const { rows } = await pool.query<{ first: boolean; was_left: boolean | null }>(
    `insert into shared_folder (org_id, folder_id, email, user_id, seen_at, opened_at, last_opened_at) values ($1, $2, $3, $4, now(), now(), now())
     on conflict (org_id, folder_id, email) do update set user_id = excluded.user_id, seen_at = coalesce(shared_folder.seen_at, now()),
       opened_at = coalesce(shared_folder.opened_at, now()), last_opened_at = now(), left_at = null
     returning opened_at = last_opened_at as first,
       (select o.left_at is not null from shared_folder o where o.org_id = $1 and o.folder_id = $2 and o.email = $3) as was_left`,
    [...key, viewer.id],
  );
  const { first, was_left } = rows[0];
  if (first) await tellOwner(ws, "opened", folder, viewer.id);
  return { saved: first || Boolean(was_left) };
}

/**
 * They leave: only ever themselves, by the confirmed email they're signed in with. Added by that email,
 * it's taken off the list in the owner's Cloudflare. Otherwise it only goes from their dashboard.
 */
export async function noteLeft(ws: Workspace, folder: Folder, viewer: Viewer, offList: boolean) {
  if (!viewer.id || !viewer.email) return;
  await ensureShares();
  const key = [ws.owner_id, folder.id, low(viewer.email)];
  const { rowCount } = offList
    ? await pool.query("delete from shared_folder where org_id = $1 and folder_id = $2 and email = $3", key)
    : await pool.query("update shared_folder set left_at = now(), shared_at = null where org_id = $1 and folder_id = $2 and email = $3 and left_at is null", key);
  if (rowCount || offList) await tellOwner(ws, "left", folder, viewer.id);
}

export type SharedItem = {
  space: string;
  id: string;
  name: string;
  /** How many of its videos they can watch. */
  videos: number;
  logo: PageLogo | null;
  by: { name: string; image: string | null; /** The organization's logo, if it has one. */ logo: string | null };
  /** Leaving takes them off the list, so the link stops working for them. */
  offList: boolean;
  /** Not opened yet: only the notification says so. */
  fresh: boolean;
};

type ShareRow = { org_id: string; folder_id: string; shared_at: Date | null; seen_at: Date | null; opened_at: Date | null };

/** What this person has, without the folders of organizations they're in themselves. */
const myRows = cache(async (): Promise<ShareRow[]> => {
  const viewer = await getViewer();
  if (!viewer.id || !viewer.email) return [];
  await ensureShares();
  const { rows } = await pool.query<ShareRow>(
    "select org_id, folder_id, shared_at, seen_at, opened_at from shared_folder where email = $1 and left_at is null order by coalesce(opened_at, shared_at) desc limit 100",
    [low(viewer.email)],
  );
  if (!rows.length) return [];
  const [memberships, own] = await Promise.all([getMemberships(viewer.id), ownedIds(viewer.id)]);
  const mine = new Set([...memberships.map((m) => m.owner_id), ...own]);
  return rows.filter((r) => !mine.has(r.org_id));
});

/** Whether the dashboard opens for them without a setup of their own. */
export const hasShares = () =>
  myRows().then(
    (rows) => rows.length > 0,
    () => false,
  );

/** Who shared it, as the other person sees them. */
export const sharer = cache(async (ws: Workspace): Promise<SharedItem["by"]> => {
  const [person, logo] = await Promise.all([personCached(ws.admin_id).catch(() => null), logoUrl(ws.owner_id).catch(() => null)]);
  return { name: person?.name ?? "Someone", image: person?.image ?? null, logo };
});

/** One folder as it is now, or null when they may not open it (any more). Never from what we kept. */
const itemOf = cache(async (orgId: string, folderId: string, fresh: boolean): Promise<SharedItem | null> => {
  const ws = await getWorkspace(orgId);
  const [access, viewer] = await Promise.all([ws ? folderAccess(ws.space, folderId) : null, getViewer()]);
  if (!ws || !access?.ok || access.member) return null;
  const [logos, by] = await Promise.all([folderLogos(ws), sharer(ws)]);
  const { folder, videos } = access;
  return { space: ws.space, id: folder.id, name: folder.name, videos: videos.length, logo: logos.get(folder.id) ?? null, by, offList: byEmailOnly(folder, viewer.email ?? ""), fresh };
});

/** "Shared with me": what they opened, and what's waiting for them (`fresh`). */
export const sharedWithMe = cache(async (): Promise<SharedItem[]> => {
  const rows = await myRows().catch((err) => {
    console.error("Could not read what's shared with someone", err);
    return [];
  });
  const items = await Promise.all(rows.map((r) => itemOf(r.org_id, r.folder_id, !r.opened_at).catch(() => null)));
  return items.filter((item) => item !== null).sort((a, b) => a.name.localeCompare(b.name));
});

// ---- The bell --------------------------------------------------------------------------------------------

export type ShareNotice = {
  id: string;
  kind: "folder_shared" | "folder_opened" | "folder_left";
  actor: { name: string; image: string | null };
  folder: { name: string; logo: PageLogo | null; videos: number | null };
  createdAt: number;
  read: boolean;
  href: string | null;
};

/** The bell doesn't wait long for someone else's Cloudflare: that folder is in it the next time. */
const PATIENCE = 3000;
const soon = <T,>(work: Promise<T>) => Promise.race([work.catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), PATIENCE))]);

/** For both sides, newest first. Works without a Cloudflare and on every plan. */
export async function shareNotices(): Promise<ShareNotice[]> {
  const viewer = await getViewer();
  if (!viewer.id) return [];
  await ensureShares();
  const [mine, { rows }] = await Promise.all([
    myRows(),
    pool.query<{ id: string; kind: "opened" | "left"; org_id: string; folder_id: string; folder_name: string; actor_id: string; created_at: Date; read_at: Date | null }>(
      `select id, kind, org_id, folder_id, folder_name, actor_id, created_at, read_at from share_notice where user_id = $1 order by created_at desc limit ${NOTICES}`,
      [viewer.id],
    ),
  ]);
  const actors = await people([...new Set(rows.map((r) => r.actor_id))]);
  const told = rows.map((r): ShareNotice => {
    const actor = actors.get(r.actor_id);
    return {
      id: r.id,
      kind: r.kind === "left" ? "folder_left" : "folder_opened",
      actor: { name: actor?.name ?? "Someone", image: actor?.image ?? null },
      folder: { name: r.folder_name, logo: null, videos: null },
      createdAt: r.created_at.getTime(),
      read: Boolean(r.read_at),
      href: `/dashboard/folders/${r.folder_id}`,
    };
  });
  const shared = await Promise.all(
    mine.filter((r) => r.shared_at).map(async (r): Promise<ShareNotice | null> => {
      // Taken off the list, or the folder is gone: then there's nothing to say about it.
      const item = await soon(itemOf(r.org_id, r.folder_id, !r.opened_at));
      return (
        item && {
          id: `${r.org_id}.${r.folder_id}`,
          kind: "folder_shared",
          actor: { name: item.by.name, image: item.by.image },
          folder: { name: item.name, logo: item.logo, videos: item.videos },
          createdAt: (r.shared_at as Date).getTime(),
          read: Boolean(r.seen_at),
          href: `/f/${item.space}/${item.id}`,
        }
      );
    }),
  );
  return [...told, ...shared.filter((n) => n !== null)].sort((a, b) => b.createdAt - a.createdAt).slice(0, NOTICES);
}

/** The bell was opened. */
export async function readShareNotices() {
  const viewer = await getViewer();
  if (!viewer.id) return;
  await ensureShares();
  await Promise.all([
    pool.query("update share_notice set read_at = now() where user_id = $1 and read_at is null", [viewer.id]),
    viewer.email && pool.query("update shared_folder set seen_at = now() where email = $1 and seen_at is null", [low(viewer.email)]),
  ]);
}
