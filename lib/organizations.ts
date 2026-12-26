import { randomBytes } from "node:crypto";
import { type Workspace, ensureOrganizations, ensureSchema, pool } from "@/lib/db";
import { memo } from "@/lib/memo";
import { ADDED, isAdded } from "@/lib/org-id";
import { open } from "@/lib/secret-box";

// Organizations. Everyone has one from the start (its id is their account id), and the Business
// plan adds more. Each has its own people, library, settings, domain and storage. The person who
// made an organization is its admin, and their plan covers all of theirs.
//
// Two ids that must not be mixed up:
//   the organization's id   what its people, invites, name, logo, settings and storage hang on
//   the admin's account id  who may change it, whose plan counts, and who recorded a video that
//                           has no "recorded by" (the Worker leaves it out for the admin)
// For someone's first organization both are the same text; for added ones they aren't.

export type Organization = {
  id: string;
  admin_id: string;
  name: string;
  /** "halden" in showthrough-halden: its part of the names in Cloudflare. Never changes. */
  slug: string | null;
  cf_account_id: string | null;
  /** When Cloudflare was first connected. Until then it's a draft and shown nowhere. */
  opened_at: Date | null;
  created_at: Date;
};

const newId = () => ADDED + randomBytes(12).toString("hex");

export async function getOrganization(orgId: string): Promise<Organization | null> {
  if (!isAdded(orgId)) return null;
  await ensureOrganizations();
  const { rows } = await pool.query<Organization>("select * from organization where id = $1", [orgId]);
  return rows[0] ?? null;
}

/** The organizations someone added and finished setting up, oldest first (their first one isn't here). */
export async function addedOrganizations(userId: string): Promise<Organization[]> {
  await ensureOrganizations();
  const { rows } = await pool.query<Organization>("select * from organization where admin_id = $1 and opened_at is not null order by created_at", [userId]);
  return rows;
}

/** Every organization someone is the admin of, by id: their first one, then the ones they added. */
export const ownedIds = async (userId: string) => [userId, ...(await addedOrganizations(userId)).map((o) => o.id)];

/**
 * This admin's other organizations in the same Cloudflare account. The free 10 GB is per Cloudflare
 * account, so they share it. `name` is empty for the first one: it may not have been given one.
 */
export async function sharingAccount(adminId: string, orgId: string, accountId: string): Promise<(Pick<Workspace, "worker_url" | "upload_key" | "worker_version"> & { org: string; name: string })[]> {
  await Promise.all([ensureSchema(), ensureOrganizations()]);
  const { rows } = await pool.query(
    `select * from (
       select owner_id as org, '' as name, worker_url, upload_key, worker_version, created_at from workspace where owner_id = $1 and cf_account_id = $3
       union all
       select o.id, o.name, w.worker_url, w.upload_key, w.worker_version, o.created_at
         from organization_workspace w join organization o on o.id = w.org_id where o.admin_id = $1 and w.cf_account_id = $3
     ) shared where org <> $2 order by created_at`,
    [adminId, orgId, accountId],
  );
  return rows.map((r) => ({ ...r, upload_key: open(r.upload_key) }));
}

/** The account id of an organization's admin. It never changes, so it's kept a while. */
export const adminOf = memo(10 * 60_000, async (orgId: string): Promise<string | null> => (isAdded(orgId) ? ((await getOrganization(orgId))?.admin_id ?? null) : orgId));

/**
 * The organization a settings change is about, if this account is its admin; otherwise null. The
 * page says which one it shows (`sent`), so a change can't land in another organization that was
 * opened in a second tab. Pages from before organizations send nothing: that's their first one.
 */
export async function adminOrg(userId: string, sent: unknown): Promise<string | null> {
  if (sent === undefined || sent === null || sent === "") return userId;
  if (typeof sent !== "string") return null;
  return (await adminOf(sent)) === userId ? sent : null;
}

export const ORG_NAME_MAX = 60;
export const cleanName = (raw: unknown) => String(raw ?? "").replace(/\s+/g, " ").trim();

/**
 * Starts a new organization. It stays hidden until its Cloudflare is connected. Starting again
 * with the same name after a connection that didn't finish carries on with the same one, so what
 * was already made in their Cloudflare is used and not left behind.
 */
export async function createOrganization(adminId: string, name: string): Promise<string> {
  await ensureOrganizations();
  const { rows } = await pool.query<{ id: string }>(
    "select id from organization where admin_id = $1 and opened_at is null and lower(name) = lower($2) order by slug is null, created_at limit 1",
    [adminId, name],
  );
  if (rows[0]) {
    await renameOrganization(rows[0].id, name);
    return rows[0].id;
  }
  const id = newId();
  await pool.query("insert into organization (id, admin_id, name) values ($1, $2, $3)", [id, adminId, name]);
  return id;
}

export async function renameOrganization(orgId: string, name: string) {
  await ensureOrganizations();
  await pool.query("update organization set name = $2, updated_at = now() where id = $1", [orgId, name]);
}

/** Cloudflare is connected: from now on it's in the switcher. */
export async function openOrganization(orgId: string) {
  await ensureOrganizations();
  await pool.query("update organization set opened_at = coalesce(opened_at, now()), updated_at = now() where id = $1", [orgId]);
}

/**
 * Keeps a Cloudflare name for this organization, before anything is created there. False when
 * another of our organizations on the same Cloudflare account already has it.
 */
export async function reserveSlug(orgId: string, accountId: string, slug: string): Promise<boolean> {
  await ensureOrganizations();
  try {
    const { rowCount } = await pool.query("update organization set cf_account_id = $2, slug = $3, updated_at = now() where id = $1", [orgId, accountId, slug]);
    return Boolean(rowCount);
  } catch (err) {
    if ((err as { code?: string }).code === "23505") return false;
    throw err;
  }
}

export async function releaseSlug(orgId: string) {
  await pool.query("update organization set cf_account_id = null, slug = null where id = $1 and opened_at is null", [orgId]);
}

// ---- Logos --------------------------------------------------------------------------------------
// Small (the browser makes them at most 256 px) and shown on every dashboard page, so they're kept
// here and served by /api/organizations/<id>/logo with their version in the address.

export const LOGO_MAX_BYTES = 300 * 1024;

/** The picture's real type, from its first bytes: what the file says it is doesn't count. */
export function logoType(bytes: Buffer): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length > 24 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length > 24 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 24 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function getLogo(orgId: string): Promise<{ image: Buffer; type: string } | null> {
  await ensureOrganizations();
  const { rows } = await pool.query<{ image: Buffer; type: string }>("select image, type from organization_logo where org_id = $1", [orgId]);
  return rows[0] ?? null;
}

export async function setLogo(orgId: string, image: Buffer, type: string) {
  await ensureOrganizations();
  await pool.query(
    `insert into organization_logo (org_id, image, type) values ($1, $2, $3)
     on conflict (org_id) do update set image = excluded.image, type = excluded.type, updated_at = now()`,
    [orgId, image, type],
  );
}

export async function removeLogo(orgId: string) {
  await ensureOrganizations();
  await pool.query("delete from organization_logo where org_id = $1", [orgId]);
}

/** Where each organization's logo is, for the ones that have one. The address changes with the picture. */
export async function logoUrls(orgIds: string[]): Promise<Map<string, string>> {
  if (!orgIds.length) return new Map();
  await ensureOrganizations();
  const { rows } = await pool.query<{ org_id: string; updated_at: Date }>("select org_id, updated_at from organization_logo where org_id = any($1)", [orgIds]);
  return new Map(rows.map((r) => [r.org_id, `/api/organizations/${encodeURIComponent(r.org_id)}/logo?v=${r.updated_at.getTime().toString(36)}`]));
}

export const logoUrl = async (orgId: string) => (await logoUrls([orgId])).get(orgId) ?? null;
