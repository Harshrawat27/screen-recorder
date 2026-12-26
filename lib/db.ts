import { Pool } from "pg";
import { memo } from "@/lib/memo";
import { isAdded } from "@/lib/org-id";
import { isSealed, open, seal, sealingEnabled } from "@/lib/secret-box";

// One pool per server instance (and one across hot reloads in development).
const globalForDb = globalThis as unknown as { pgPool?: Pool; schemaReady?: Promise<void>; organizationsReady?: Promise<void> };

export const pool = globalForDb.pgPool ?? new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

// Our own tables (Better Auth manages user/session/account/verification separately).
// Created on first use so there's no extra migration step.
const SCHEMA = `
create table if not exists workspace (
  id text primary key,
  owner_id text not null unique references "user"(id) on delete cascade,
  cf_account_id text not null,
  cf_account_name text,
  space text not null,
  worker_url text not null,
  bucket text not null,
  upload_key text not null,
  worker_version integer not null default 1,
  extension_connected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
`;

export function ensureSchema() {
  globalForDb.schemaReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForDb.schemaReady.catch((err) => {
    globalForDb.schemaReady = undefined;
    throw err;
  });
}

// Organizations added on the Business plan. Everyone's first organization isn't here: its id is
// their account id and it stays in the tables it has always been in (workspace, team_member,
// team_invite, team_setting). Added ones get the same things in tables of their own.
const ORGANIZATIONS = `
create table if not exists organization (
  id text primary key,
  admin_id text not null references "user"(id) on delete cascade,
  name text not null,
  slug text,                  -- "halden" in showthrough-halden; never changes on rename
  cf_account_id text,
  opened_at timestamptz,      -- empty until Cloudflare is connected; hidden until then
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organization_admin on organization (admin_id);
create unique index if not exists organization_cloudflare on organization (cf_account_id, slug);
create table if not exists organization_workspace (
  org_id text primary key references organization(id) on delete cascade,
  cf_account_id text not null,
  cf_account_name text,
  space text not null unique,
  worker_url text not null,
  bucket text not null,
  upload_key text not null,
  worker_version integer not null default 1,
  extension_connected_at timestamptz,
  custom_domain text unique,
  custom_domain_cf_id text,
  custom_domain_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists organization_member (
  user_id text not null references "user"(id) on delete cascade,
  org_id text not null references organization(id) on delete cascade,
  member_key text,
  extension_connected_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (user_id, org_id)
);
create index if not exists organization_member_org on organization_member (org_id);
create table if not exists organization_invite (
  token text primary key,
  org_id text not null references organization(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by text
);
create index if not exists organization_invite_org on organization_invite (org_id);
create table if not exists organization_logo (
  org_id text primary key,
  image bytea not null,
  type text not null,
  updated_at timestamptz not null default now()
);
`;

export function ensureOrganizations() {
  globalForDb.organizationsReady ??= pool.query(ORGANIZATIONS).then(() => undefined);
  return globalForDb.organizationsReady.catch((err) => {
    globalForDb.organizationsReady = undefined;
    throw err;
  });
}

export type Workspace = {
  id: string;
  /** The organization (lib/org-id.ts). Its admin's account id only for their first one. */
  owner_id: string;
  /** Whoever connected the Cloudflare: always an account id. Compare people with this one. */
  admin_id: string;
  cf_account_id: string;
  cf_account_name: string | null;
  space: string;
  worker_url: string;
  bucket: string;
  upload_key: string;
  worker_version: number;
  extension_connected_at: Date | null;
  created_at: Date;
  /** Share links on their own domain (lib/custom-domain.ts); set once that's added. */
  custom_domain?: string | null;
  custom_domain_active?: boolean;
};

/**
 * A workspace row with its upload key decrypted (lib/secret-box.ts). A key stored before
 * encryption was turned on is encrypted in the database now, in the background.
 */
function readable(row: Omit<Workspace, "admin_id"> | undefined): Workspace | null {
  if (!row) return null;
  if (!isSealed(row.upload_key) && sealingEnabled()) {
    pool
      .query("update workspace set upload_key = $2 where owner_id = $1 and upload_key = $3", [row.owner_id, seal(row.upload_key), row.upload_key])
      .catch((err) => console.error("Could not encrypt a stored upload key", err));
  }
  return { ...row, admin_id: row.owner_id, upload_key: open(row.upload_key) };
}

/** An added organization's workspace, in the same shape as everyone's first one. */
const ADDED_WORKSPACE = `
  select w.org_id as id, w.org_id as owner_id, o.admin_id, w.cf_account_id, w.cf_account_name, w.space, w.worker_url, w.bucket,
         w.upload_key, w.worker_version, w.extension_connected_at, w.created_at, w.custom_domain, w.custom_domain_active
  from organization_workspace w join organization o on o.id = w.org_id`;

async function addedWorkspace(where: "w.org_id = $1" | "w.space = $1", value: string): Promise<Workspace | null> {
  await ensureOrganizations();
  const { rows } = await pool.query<Workspace>(`${ADDED_WORKSPACE} where ${where}`, [value]);
  return rows[0] ? { ...rows[0], upload_key: open(rows[0].upload_key) } : null;
}

/** An organization's Cloudflare, or null while it isn't connected. */
export async function getWorkspace(orgId: string): Promise<Workspace | null> {
  if (isAdded(orgId)) return addedWorkspace("w.org_id = $1", orgId);
  await ensureSchema();
  const { rows } = await pool.query<Workspace>("select * from workspace where owner_id = $1", [orgId]);
  return readable(rows[0]);
}

export async function saveWorkspace(w: Omit<Workspace, "id" | "admin_id" | "created_at" | "extension_connected_at">) {
  if (isAdded(w.owner_id)) return saveAddedWorkspace(w);
  await ensureSchema();
  // Encrypted keys never compare equal in SQL (each encryption is different), so compare here.
  const current = await getWorkspace(w.owner_id);
  const sameKey = current?.upload_key === w.upload_key;
  await pool.query(
    `insert into workspace (id, owner_id, cf_account_id, cf_account_name, space, worker_url, bucket, upload_key, worker_version)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (owner_id) do update set
       cf_account_id = excluded.cf_account_id, cf_account_name = excluded.cf_account_name, space = excluded.space,
       worker_url = excluded.worker_url, bucket = excluded.bucket, upload_key = excluded.upload_key,
       worker_version = excluded.worker_version,
       -- An update keeps the same upload key, so the extension stays connected.
       extension_connected_at = case when $10 then workspace.extension_connected_at else null end,
       updated_at = now()`,
    [crypto.randomUUID(), w.owner_id, w.cf_account_id, w.cf_account_name, w.space, w.worker_url, w.bucket, seal(w.upload_key), w.worker_version, sameKey],
  );
  getWorkspaceBySpace.clear();
}

async function saveAddedWorkspace(w: Omit<Workspace, "id" | "admin_id" | "created_at" | "extension_connected_at">) {
  const sameKey = (await getWorkspace(w.owner_id))?.upload_key === w.upload_key;
  await pool.query(
    `insert into organization_workspace (org_id, cf_account_id, cf_account_name, space, worker_url, bucket, upload_key, worker_version)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (org_id) do update set
       cf_account_id = excluded.cf_account_id, cf_account_name = excluded.cf_account_name, space = excluded.space,
       worker_url = excluded.worker_url, bucket = excluded.bucket, upload_key = excluded.upload_key,
       worker_version = excluded.worker_version,
       extension_connected_at = case when $9 then organization_workspace.extension_connected_at else null end,
       updated_at = now()`,
    [w.owner_id, w.cf_account_id, w.cf_account_name, w.space, w.worker_url, w.bucket, seal(w.upload_key), w.worker_version, sameKey],
  );
  getWorkspaceBySpace.clear();
}

/** Forgets one organization's Cloudflare connection. Nothing in their Cloudflare is touched. */
export async function deleteWorkspace(orgId: string) {
  if (isAdded(orgId)) {
    await ensureOrganizations();
    await pool.query("delete from organization_workspace where org_id = $1", [orgId]);
  } else {
    await ensureSchema();
    await pool.query("delete from workspace where owner_id = $1", [orgId]);
  }
  getWorkspaceBySpace.clear();
}

/**
 * The workspace behind a share link (/v/<space>/<id>). Asked on every share page, embed and view
 * count, so it's kept in memory for a minute (lib/memo.ts); changes here clear it. An added
 * organization's space always has "--" in it (lib/cloudflare-names.ts), so other links ask once.
 */
export const getWorkspaceBySpace = memo(60_000, async (space: string): Promise<Workspace | null> => {
  await ensureSchema();
  const { rows } = await pool.query<Workspace>("select * from workspace where space = $1 limit 1", [space]);
  return readable(rows[0]) ?? (space.includes("--") ? addedWorkspace("w.space = $1", space) : null);
});

export async function markExtensionConnected(orgId: string) {
  if (isAdded(orgId)) {
    await ensureOrganizations();
    await pool.query("update organization_workspace set extension_connected_at = now(), updated_at = now() where org_id = $1", [orgId]);
    return;
  }
  await ensureSchema();
  await pool.query("update workspace set extension_connected_at = now(), updated_at = now() where owner_id = $1", [orgId]);
}
