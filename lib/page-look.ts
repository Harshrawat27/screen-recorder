import { createHash, randomBytes } from "node:crypto";
import { type Workspace, getWorkspaceBySpace, pool } from "@/lib/db";
import { listVideos } from "@/lib/cloudflare";
import { foldersEnabled, getFolder } from "@/lib/folders";
import { memo } from "@/lib/memo";
import { type LookChoice, NO_CHOICE, OUR_LOOK, PARTS, type PageLogo, type PageLook, type Show, TONES, isColor, lookOn } from "@/lib/page-theme";
import { ownerFeatures } from "@/lib/plan";
import { TEAM_VERSION } from "@/lib/team";
import { getVideo } from "@/lib/video-files";
import type { VideoAi } from "@/lib/video-ai";

// "Customize page": a video page's own logo, colors and parts. Kept in our database, like an
// organization's logo and its share settings, so it works on every version of a customer's Worker.
//
//   page_logo   the pictures. Each one once per organization, so it can be picked again
//   page_look   what was chosen for one video or one folder. An empty column: nothing chosen, so it
//               follows. A video follows its folder, a folder (or a video in none) follows our look
//
// Which folder a video is in is in the customer's own Cloudflare. It's asked only for organizations
// that chose something for a folder.
//
// In every paid plan. When a plan ends the pages go back to our look and the choices stay here.
//
// Hiding a part isn't a lock: we don't send it or take new comments, but the video's own files
// (captions among them) stay readable for people who may watch it.

const SCHEMA = `
create table if not exists page_logo (
  id text primary key,
  org_id text not null,
  hash text not null,
  image bytea not null,
  type text not null,
  width integer not null,
  height integer not null,
  tones jsonb,
  used_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (org_id, hash)
);
create table if not exists page_look (
  org_id text not null,
  kind text not null,
  item_id text not null,
  logo text,
  theme text,
  background text,
  button text,
  show jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (org_id, kind, item_id)
);`;

const globalForLooks = globalThis as unknown as { pageLookReady?: Promise<void> };
function ensureLooks() {
  globalForLooks.pageLookReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForLooks.pageLookReady.catch((err) => {
    globalForLooks.pageLookReady = undefined;
    throw err;
  });
}

// ---- Logos -----------------------------------------------------------------------------------------

/** What the server takes. The browser makes them smaller first (components/app/logo.tsx). */
export const PAGE_LOGO_BYTES = 300 * 1024;
export const PAGE_LOGO_SIDE = 512;
const KEEP_LOGOS = 60;
const LOGO_ID = /^[0-9a-f]{24}$/;

type LogoRow = { id: string; width: number; height: number; tones: number[] | null };
const toLogo = (r: LogoRow): PageLogo => ({ id: r.id, url: `/api/page-logos/${r.id}`, width: r.width, height: r.height, tones: r.tones });

/** The picture behind a logo's address. It never changes: another picture has another address. */
export async function pageLogoFile(id: string): Promise<{ image: Buffer; type: string } | null> {
  if (!LOGO_ID.test(id)) return null;
  await ensureLooks();
  const { rows } = await pool.query<{ image: Buffer; type: string }>("select image, type from page_logo where id = $1", [id]);
  return rows[0] ?? null;
}

/** The logos an organization has used, newest first. */
export async function pageLogos(orgId: string, limit = 5): Promise<PageLogo[]> {
  await ensureLooks();
  const { rows } = await pool.query<LogoRow>("select id, width, height, tones from page_logo where org_id = $1 order by used_at desc, id limit $2", [orgId, limit]);
  return rows.map(toLogo);
}

/** Its size and tones come from the browser. They only decide how it's drawn on this organization's own pages. */
export function cleanLogoFacts(raw: { width: unknown; height: unknown; tones: unknown }): Omit<LogoRow, "id"> | null {
  const side = (v: unknown) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= PAGE_LOGO_SIDE ? (v as number) : null);
  const [width, height] = [side(raw.width), side(raw.height)];
  if (!width || !height) return null;
  if (raw.tones === null) return { width, height, tones: null };
  if (!Array.isArray(raw.tones) || raw.tones.length !== TONES || !raw.tones.every((t) => Number.isInteger(t) && t >= 0 && t <= 100)) return null;
  return { width, height, tones: raw.tones as number[] };
}

/** Keeps a logo, or finds it again if this organization has had the same picture before. */
export async function savePageLogo(orgId: string, image: Buffer, type: string, facts: Omit<LogoRow, "id">): Promise<PageLogo> {
  await ensureLooks();
  const hash = createHash("sha256").update(image).digest("hex");
  const { rows } = await pool.query<LogoRow>(
    `insert into page_logo (id, org_id, hash, image, type, width, height, tones) values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (org_id, hash) do update set used_at = now(), width = excluded.width, height = excluded.height, tones = excluded.tones
     returning id, width, height, tones`,
    [randomBytes(12).toString("hex"), orgId, hash, image, type, facts.width, facts.height, facts.tones && JSON.stringify(facts.tones)],
  );
  // Old ones that no page shows make room.
  await pool.query(
    `delete from page_logo l where org_id = $1 and not exists (select 1 from page_look p where p.logo = l.id)
       and id in (select id from page_logo where org_id = $1 order by used_at desc, id offset $2)`,
    [orgId, KEEP_LOGOS],
  );
  return toLogo(rows[0]);
}

// ---- What was chosen ---------------------------------------------------------------------------------

export type LookKind = "video" | "folder";
type LookRow = { item_id: string; logo: string | null; theme: string | null; background: string | null; button: string | null; show: unknown; logo_id: string | null; width: number; height: number; tones: number[] | null };
export type Stored = { choice: LookChoice; logo: PageLogo | null };
const EMPTY: Stored = { choice: NO_CHOICE, logo: null };

const cleanShow = (raw: unknown): Partial<Show> => {
  const show = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(PARTS.flatMap(({ key }) => (typeof show[key] === "boolean" ? [[key, show[key]]] : [])));
};

/** One item's choices, or those of every folder of an organization. */
async function read(orgId: string, kind: LookKind, itemId: string | null = null): Promise<Map<string, Stored>> {
  await ensureLooks();
  const { rows } = await pool.query<LookRow>(
    `select p.item_id, p.logo, p.theme, p.background, p.button, p.show, l.id as logo_id, l.width, l.height, l.tones
     from page_look p left join page_logo l on l.id = p.logo and l.org_id = p.org_id
     where p.org_id = $1 and p.kind = $2 and ($3::text is null or p.item_id = $3)`,
    [orgId, kind, itemId],
  );
  return new Map(
    rows.map((row) => [
      row.item_id,
      {
        choice: {
          logo: row.logo === "none" ? "none" : row.logo_id,
          theme: row.theme === "own" || row.theme === "ours" ? row.theme : null,
          colors: isColor(row.background) && isColor(row.button) ? { background: row.background, button: row.button } : null,
          show: cleanShow(row.show),
        },
        logo: row.logo_id ? toLogo({ id: row.logo_id, width: row.width, height: row.height, tones: row.tones }) : null,
      },
    ]),
  );
}

/** What was chosen, as it is now, for the popups. */
export const lookChoice = async (ws: Workspace, kind: LookKind, id: string): Promise<Stored> => (await read(ws.owner_id, kind, id)).get(id) ?? EMPTY;

// Read by every visit and every refresh of an open page, so it's kept for a moment, like who can watch.
const KEEP = 10_000;
const videoLook = memo(KEEP, async (key: string): Promise<Stored> => {
  const [orgId, id] = key.split("/");
  return (await read(orgId, "video", id)).get(id) ?? EMPTY;
});
const folderLooks = memo(KEEP, (orgId: string) => read(orgId, "folder"));
const folderOf = memo(KEEP, async (key: string): Promise<string | null> => {
  const [space, id] = key.split("/");
  const ws = await getWorkspaceBySpace(space);
  return ws && videoFolder(ws, id);
});

/** The folder a video is in, asked from the customer's Worker. Before version 7 it only knows them all together. */
export async function videoFolder(ws: Workspace, id: string): Promise<string | null> {
  if (!foldersEnabled(ws)) return null;
  if (ws.worker_version >= TEAM_VERSION) return (await getVideo(ws, id))?.folderId ?? null;
  const { videos, reachable } = await listVideos(ws.worker_url, ws.upload_key);
  if (!reachable) throw new Error("The Worker didn't answer");
  return videos.find((v) => v.id === id)?.folderId ?? null;
}

const keyOf = (ws: Workspace, id: string) => `${ws.owner_id}/${id}`;
const placeOf = (ws: Workspace, id: string) => `${ws.space}/${id}`;
/** After a change: this server uses it straight away. */
function forgetKept(ws: Workspace, videoId?: string) {
  folderLooks.clear(ws.owner_id);
  if (!videoId) return;
  videoLook.clear(keyOf(ws, videoId));
  folderOf.clear(placeOf(ws, videoId));
}
/** A video was moved to another folder. */
export const forgetFolderOf = (ws: Workspace, videoId: string) => folderOf.clear(placeOf(ws, videoId));

/**
 * How a video's page looks to the people who open it. `fresh`: don't answer from memory, for someone
 * who may have just changed it.
 */
export async function pageLook(ws: Workspace, videoId: string, fresh = false): Promise<PageLook> {
  try {
    if (!(await ownerFeatures(ws.owner_id)).pageLook) return OUR_LOOK;
    if (fresh) forgetKept(ws, videoId);
    const [own, folders] = await Promise.all([videoLook(keyOf(ws, videoId)), folderLooks(ws.owner_id)]);
    // Without its folder it still has its own choices.
    const inFolder = folders.size
      ? await folderOf(placeOf(ws, videoId)).catch((err) => {
          console.error("Could not read which folder a video is in", err);
          return null;
        })
      : null;
    const folder = inFolder ? folders.get(inFolder) : undefined;
    return lookOn(folder ? lookOn(OUR_LOOK, folder.choice, folder.logo) : OUR_LOOK, own.choice, own.logo);
  } catch (err) {
    // The page matters more than its colors.
    console.error("Could not read a page's look", err);
    return OUR_LOOK;
  }
}

/** How a folder's own page looks (app/(main)/f). `fresh` as above. */
export async function folderPageLook(ws: Workspace, folderId: string, fresh = false): Promise<PageLook> {
  try {
    if (!(await ownerFeatures(ws.owner_id)).pageLook) return OUR_LOOK;
    if (fresh) forgetKept(ws);
    const folder = (await folderLooks(ws.owner_id)).get(folderId);
    return folder ? lookOn(OUR_LOOK, folder.choice, folder.logo) : OUR_LOOK;
  } catch (err) {
    console.error("Could not read a folder's look", err);
    return OUR_LOOK;
  }
}

/** Whether each of a folder's videos says when it was made: that can be off for all of them, or for one. */
export async function datesIn(ws: Workspace, folderId: string): Promise<(videoId: string) => boolean> {
  try {
    if (!(await ownerFeatures(ws.owner_id)).pageLook) return () => true;
    const [folder, videos] = await Promise.all([folderPageLook(ws, folderId), read(ws.owner_id, "video")]);
    return (id) => videos.get(id)?.choice.show.date ?? folder.show.date;
  } catch (err) {
    console.error("Could not read which videos show their date", err);
    return () => false;
  }
}

/** What a video follows, for its popup: its folder's name and look, or null when it's in none. */
export async function folderLookOf(ws: Workspace, videoId: string): Promise<{ id: string; name: string; look: PageLook; colors: LookChoice["colors"] } | null> {
  const id = await videoFolder(ws, videoId);
  if (!id) return null;
  const [folder, { choice, logo }] = await Promise.all([getFolder(ws, id), lookChoice(ws, "folder", id)]);
  if (!folder) throw new Error("Could not read the folder's name");
  return { id, name: folder.name, look: lookOn(OUR_LOOK, choice, logo), colors: choice.colors };
}

/** The logos of an organization's folders, for the dashboard. Always as they are now. */
export async function folderLogos(ws: Workspace): Promise<Map<string, PageLogo>> {
  try {
    if (!(await ownerFeatures(ws.owner_id)).pageLook) return new Map();
    return new Map([...(await read(ws.owner_id, "folder"))].flatMap(([id, { logo }]) => (logo ? [[id, logo] as const] : [])));
  } catch (err) {
    console.error("Could not read the logos of folders", err);
    return new Map();
  }
}

/** What the browser sent, checked, or what's wrong with it. */
export async function cleanChoice(orgId: string, raw: unknown): Promise<LookChoice | string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "Something went wrong. Try again.";
  const input = raw as Record<string, unknown>;
  const theme = input.theme ?? null;
  if (theme !== null && theme !== "ours" && theme !== "own") return "Something went wrong. Try again.";
  let colors: LookChoice["colors"] = null;
  if (input.colors) {
    const { background, button } = input.colors as Record<string, unknown>;
    if (!isColor(background) || !isColor(button)) return "Pick a color like #17493a.";
    colors = { background, button };
  }
  if (theme === "own" && !colors) return "Pick a background and a button color.";
  const logo = input.logo ?? null;
  if (logo !== null && logo !== "none") {
    if (typeof logo !== "string" || !LOGO_ID.test(logo)) return "Add the logo again.";
    await ensureLooks();
    // Only this organization's own logos.
    const { rowCount } = await pool.query("update page_logo set used_at = now() where id = $1 and org_id = $2", [logo, orgId]);
    if (!rowCount) return "Add the logo again.";
  }
  return { logo: logo as string | null, theme, colors, show: cleanShow(input.show) };
}

export async function saveLook(ws: Workspace, kind: LookKind, id: string, { logo, theme, colors, show }: LookChoice) {
  if (!logo && !theme && !colors && !Object.keys(show).length) return forgetLook(ws, kind, id);
  await ensureLooks();
  await pool.query(
    `insert into page_look (org_id, kind, item_id, logo, theme, background, button, show) values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (org_id, kind, item_id) do update set logo = excluded.logo, theme = excluded.theme, background = excluded.background,
       button = excluded.button, show = excluded.show, updated_at = now()`,
    [ws.owner_id, kind, id, logo, theme, colors?.background ?? null, colors?.button ?? null, JSON.stringify(show)],
  );
  forgetKept(ws, kind === "video" ? id : undefined);
}

/** Everything back to the default, or the video or folder is gone. */
export async function forgetLook(ws: Workspace, kind: LookKind, id: string) {
  await ensureLooks();
  await pool.query("delete from page_look where org_id = $1 and kind = $2 and item_id = $3", [ws.owner_id, kind, id]);
  forgetKept(ws, kind === "video" ? id : undefined);
}

/** What was written about a video, without the parts that are off. Its captions are on the video itself, and stay. */
export const shownAi = (ai: VideoAi, show: Show): VideoAi => ({
  ...ai,
  transcript: show.transcript ? ai.transcript : null,
  summary: show.summary ? ai.summary : null,
  chapters: show.chapters ? ai.chapters : [],
});
