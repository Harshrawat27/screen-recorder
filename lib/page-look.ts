import { createHash, randomBytes } from "node:crypto";
import { type Workspace, pool } from "@/lib/db";
import { memo } from "@/lib/memo";
import { type LookChoice, NO_CHOICE, OUR_LOOK, PARTS, type PageLogo, type PageLook, SHOW_ALL, type Show, TONES, isColor } from "@/lib/page-theme";
import { ownerFeatures } from "@/lib/plan";
import type { VideoAi } from "@/lib/video-ai";

// "Customize page": a video page's own logo, colors and parts. Kept in our database, like an
// organization's logo and its share settings, so it works on every version of a customer's Worker.
//
//   page_logo   the pictures. Each one once per organization, so it can be picked again
//   page_look   what was chosen for one video. An empty column: nothing chosen, it follows the default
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

type LookRow = { logo: string | null; theme: string | null; background: string | null; button: string | null; show: Record<string, unknown> | null };
type Stored = { choice: LookChoice; logo: PageLogo | null };
const EMPTY: Stored = { choice: NO_CHOICE, logo: null };

const cleanShow = (raw: unknown): Partial<Show> => {
  const show = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(PARTS.flatMap(({ key }) => (typeof show[key] === "boolean" ? [[key, show[key]]] : [])));
};

/** Read by every visit and every refresh of an open page, so it's kept for a moment, like who can watch. */
const stored = memo(10_000, async (key: string): Promise<Stored> => {
  const [orgId, videoId] = key.split("/");
  await ensureLooks();
  const { rows } = await pool.query<LookRow & { logo_id: string | null; width: number; height: number; tones: number[] | null }>(
    `select p.logo, p.theme, p.background, p.button, p.show, l.id as logo_id, l.width, l.height, l.tones
     from page_look p left join page_logo l on l.id = p.logo and l.org_id = p.org_id
     where p.org_id = $1 and p.kind = 'video' and p.item_id = $2`,
    [orgId, videoId],
  );
  const row = rows[0];
  if (!row) return EMPTY;
  return {
    choice: {
      logo: row.logo === "none" ? "none" : row.logo_id,
      theme: row.theme === "own" || row.theme === "ours" ? row.theme : null,
      colors: isColor(row.background) && isColor(row.button) ? { background: row.background, button: row.button } : null,
      show: cleanShow(row.show),
    },
    logo: row.logo_id ? toLogo({ id: row.logo_id, width: row.width, height: row.height, tones: row.tones }) : null,
  };
});
const keyOf = (ws: Workspace, videoId: string) => `${ws.owner_id}/${videoId}`;

/** What was chosen for a video, as it is now, for the popup. */
export async function lookChoice(ws: Workspace, videoId: string): Promise<Stored> {
  stored.clear(keyOf(ws, videoId));
  return stored(keyOf(ws, videoId));
}

/**
 * How a video's page looks to the people who open it. `fresh`: don't answer from memory, for someone
 * who may have just changed it.
 */
export async function pageLook(ws: Workspace, videoId: string, fresh = false): Promise<PageLook> {
  try {
    if (!(await ownerFeatures(ws.owner_id)).pageLook) return OUR_LOOK;
    const { choice, logo } = await (fresh ? lookChoice(ws, videoId) : stored(keyOf(ws, videoId)));
    return { logo, colors: choice.theme === "own" ? choice.colors : null, show: { ...SHOW_ALL, ...choice.show } };
  } catch (err) {
    // The page matters more than its colors.
    console.error("Could not read a page's look", err);
    return OUR_LOOK;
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

export async function saveLook(ws: Workspace, videoId: string, { logo, theme, colors, show }: LookChoice) {
  await ensureLooks();
  if (!logo && !theme && !colors && !Object.keys(show).length) return forgetLook(ws, videoId);
  await pool.query(
    `insert into page_look (org_id, kind, item_id, logo, theme, background, button, show) values ($1, 'video', $2, $3, $4, $5, $6, $7)
     on conflict (org_id, kind, item_id) do update set logo = excluded.logo, theme = excluded.theme, background = excluded.background,
       button = excluded.button, show = excluded.show, updated_at = now()`,
    [ws.owner_id, videoId, logo, theme, colors?.background ?? null, colors?.button ?? null, JSON.stringify(show)],
  );
  stored.clear(keyOf(ws, videoId));
}

/** Everything back to the default, or the video is gone. */
export async function forgetLook(ws: Workspace, videoId: string) {
  await ensureLooks();
  await pool.query("delete from page_look where org_id = $1 and kind = 'video' and item_id = $2", [ws.owner_id, videoId]);
  stored.clear(keyOf(ws, videoId));
}

/** What was written about a video, without the parts that are off. Its captions are on the video itself, and stay. */
export const shownAi = (ai: VideoAi, show: Show): VideoAi => ({
  ...ai,
  transcript: show.transcript ? ai.transcript : null,
  summary: show.summary ? ai.summary : null,
  chapters: show.chapters ? ai.chapters : [],
});
