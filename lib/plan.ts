import { cache } from "react";
import { type Access, ownAccess } from "@/lib/billing";
import { pool } from "@/lib/db";
import { memo, purchasesChanged } from "@/lib/memo";
import { adminOf } from "@/lib/organizations";
import { getPerson } from "@/lib/team";

// Free and paid plans.
//
// Free: record without limits into your own Cloudflare, share links, the library (rename, delete,
// search), Recent and Watch later, your photo instead of the camera, download as MP4, and the
// Usage page. Free share pages show "Recorded with Showthrough".
// Paid: everything in PAID_FEATURES below. Their buttons and screens still show for free accounts;
// using one opens the upgrade popup (components/upgrade.tsx) instead.
//
// Each paid feature lists the Worker version it arrived in. Customers whose purchase covers
// updates only up to a version (after the first 50 buyers) get the features from that version
// and older; newer ones stay locked until they buy that update, even if their Worker is newer
// (free accounts and new connections always install the latest Worker).
//
// What a workspace can do depends on its OWNER's own plan (whoever connected the Cloudflare): a
// team member uses the team's, a share page uses the sender's. The paid parts all go through
// this website (only it holds a Worker's main key), so checking here is enough to lock them.

export const PAID_FEATURES = {
  comments: { label: "Comments, reactions and view counts", since: 2 },
  folders: { label: "Folders", since: 4 },
  team: { label: "Team members", since: 7 },
  notifications: { label: "Live notifications", since: 7 },
  // Written while recording from version 11 on (before that they came too late).
  ai: { label: "AI captions, titles, summaries and chapters", since: 11 },
  cta: { label: "Buttons under your videos", since: 0 },
  hideBadge: { label: "Hiding “Recorded with Showthrough”", since: 0 },
  // Kept in our database (lib/page-look.ts): nothing in the customer's Worker. In every paid plan. When
  // it ends, pages go back to our look and what was chosen stays saved.
  pageLook: { label: "Your own logo and colors on video pages", since: 0 },
  // Needs nothing new in the Worker: uploaded files are stored exactly like a recording.
  upload: { label: "Uploading your own videos", since: 0 },
  editor: { label: "Trimming and cutting videos", since: 0 },
  // Taking, marking up and sharing screenshots is free; saving the image file is paid.
  screenshotDownload: { label: "Downloading screenshots", since: 0 },
  // Served by our own Worker in front of this website: nothing new in the customer's Worker.
  customDomain: { label: "Share links on your own domain", since: 0 },
  // Needs version 9 of the customer's Worker, which fetches the Loom video for the browser.
  loomImport: { label: "Importing from Loom", since: 9 },
  // Asked of the person who presses "New organization", not of the organization they're in. Never an
  // update first: a new organization gets a Worker of its own, the latest one, and the old one stays as it is.
  organizations: { label: "Unlimited organizations", since: 0 },
  // A password, only the team, or only people on a list (lib/watch.ts). When the plan ends, locked
  // videos stay locked, and can only be opened up.
  whoCanWatch: { label: "Choosing who can watch", since: 10 },
  // The same for a folder and the videos in it. One anyone with the link can open is part of `folders`.
  folderLock: { label: "Choosing who can open a folder", since: 12 },
} as const;

export type PaidFeature = keyof typeof PAID_FEATURES;
export type Features = Record<PaidFeature, boolean>;
/**
 * Why a feature is locked: on the free plan, paid but this update isn't in their purchase, team
 * members on the Individual plan (which the $40 upgrade unlocks), or more organizations on any
 * plan but Business.
 */
export type Lock = "plan" | "update" | "upgrade" | "business";

export const planOf = (access: Access): "free" | "paid" => (access.paid ? "paid" : "free");

/**
 * Switches AI captions, titles and summaries off for everyone. Every Worker asks this website before
 * writing them (/api/worker/ai), so they stop within ten minutes without a Worker update, and
 * share pages hide them.
 */
export const AI_PAUSED = false;

export function lockOf(access: Access, feature: PaidFeature): Lock | null {
  if (feature === "ai" && AI_PAUSED) return "plan";
  if (!access.paid) return "plan";
  // Individual plan: no team members, no own domain, no choosing who can watch. Every other
  // purchase has all three: Team, the upgrade, every plan sold before Individual existed, and all AppSumo codes.
  if ((feature === "team" || feature === "customDomain" || feature === "whoCanWatch" || feature === "folderLock") && access.teams === false) return "upgrade";
  if (feature === "organizations" && !access.organizations) return "business";
  const since = PAID_FEATURES[feature].since;
  if (access.free || !access.purchase || since === 0) return null;
  const until = access.purchase.updates_until;
  return until === null || until >= since ? null : "update";
}

export const can = (access: Access, feature: PaidFeature) => lockOf(access, feature) === null;

export function featuresFor(access: Access): Features {
  return Object.fromEntries((Object.keys(PAID_FEATURES) as PaidFeature[]).map((f) => [f, can(access, f)])) as Features;
}

const FREE: Access = { paid: false, purchase: null, free: false };

/**
 * The plan of an organization: its admin's, which covers all of theirs. Asked by every share page,
 * embed and view count, so it's kept in memory for a minute (lib/memo.ts); a purchase or refund
 * clears it (lib/billing.ts, lib/appsumo.ts).
 */
export const ownerAccessCache = memo(60_000, async (ownerId: string): Promise<Access> => {
  const adminId = await adminOf(ownerId).catch(() => null);
  const owner = adminId ? await getPerson(adminId).catch(() => null) : null;
  return owner ? ownAccess(owner) : FREE;
});
export const ownerAccess = cache((ownerId: string) => ownerAccessCache(ownerId));
purchasesChanged.listeners.add(() => ownerAccessCache.clear());

export const ownerFeatures = async (ownerId: string) => featuresFor(await ownerAccess(ownerId));

// ---- Share page settings ----------------------------------------------------------------------
// Kept per organization, in a table of its own. Paid admins can hide the badge.

const SETTINGS_SCHEMA = `
create table if not exists share_setting (
  owner_id text primary key,
  hide_badge boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table share_setting add column if not exists captions_off boolean not null default false;`;

const globalForSettings = globalThis as unknown as { shareSettingReady?: Promise<void> };
function ensureSettings() {
  globalForSettings.shareSettingReady ??= pool.query(SETTINGS_SCHEMA).then(() => undefined);
  return globalForSettings.shareSettingReady.catch((err) => {
    globalForSettings.shareSettingReady = undefined;
    throw err;
  });
}

export const getHideBadge = memo(60_000, async (ownerId: string): Promise<boolean> => {
  await ensureSettings();
  const { rows } = await pool.query<{ hide_badge: boolean }>("select hide_badge from share_setting where owner_id = $1", [ownerId]);
  return rows[0]?.hide_badge ?? false;
});

export async function setHideBadge(ownerId: string, hide: boolean) {
  await ensureSettings();
  await pool.query(
    `insert into share_setting (owner_id, hide_badge) values ($1, $2)
     on conflict (owner_id) do update set hide_badge = excluded.hide_badge, updated_at = now()`,
    [ownerId, hide],
  );
  getHideBadge.clear(ownerId);
}

export const getCaptionsOff = memo(60_000, async (ownerId: string): Promise<boolean> => {
  await ensureSettings();
  const { rows } = await pool.query<{ captions_off: boolean }>("select captions_off from share_setting where owner_id = $1", [ownerId]);
  return rows[0]?.captions_off ?? false;
});

export async function setCaptionsOff(ownerId: string, off: boolean) {
  await ensureSettings();
  await pool.query(
    `insert into share_setting (owner_id, captions_off) values ($1, $2)
     on conflict (owner_id) do update set captions_off = excluded.captions_off, updated_at = now()`,
    [ownerId, off],
  );
  getCaptionsOff.clear(ownerId);
}

/** Whether captions are written for an organization's videos, and shown: in its plan, and not switched off. */
export async function writesCaptions(ownerId: string): Promise<boolean> {
  return (await ownerFeatures(ownerId)).ai && !(await getCaptionsOff(ownerId).catch(() => false));
}

/** Whether a share page shows "Recorded with Showthrough": always on free; paid owners choose. */
export async function showsBadge(ownerId: string): Promise<boolean> {
  if (!(await ownerFeatures(ownerId)).hideBadge) return true;
  return !(await getHideBadge(ownerId).catch(() => false));
}
