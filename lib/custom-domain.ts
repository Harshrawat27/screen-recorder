import { type Workspace, ensureOrganizations, ensureSchema, getWorkspaceBySpace, pool } from "@/lib/db";
import { memo } from "@/lib/memo";
import { isAdded } from "@/lib/org-id";

// Share links on a customer's own domain, e.g. https://videos.acme.com/<id>.
//
// The customer points their subdomain at DOMAIN_TARGET with one CNAME record. The domain is added
// to our showthrough.com zone as a Cloudflare for SaaS custom hostname, so Cloudflare checks it and
// issues its certificate. A small Worker there (../domain-proxy) forwards each visit to
// www.showthrough.com: /<id> becomes /v/<space>/<id>, and the page knows which domain it was
// opened on from the x-showthrough-domain header. Vercel only ever sees www.showthrough.com.
//
// Needs CF_SAAS_ZONE_ID (the showthrough.com zone) and CF_SAAS_API_TOKEN (a token with
// "SSL and Certificates: Edit" on that zone) on the server.

/** What customers point their CNAME record at. */
export const DOMAIN_TARGET = process.env.CUSTOM_DOMAIN_TARGET ?? "domains.showthrough.com";

const SCHEMA = `
alter table workspace add column if not exists custom_domain text;
alter table workspace add column if not exists custom_domain_cf_id text;
alter table workspace add column if not exists custom_domain_active boolean not null default false;
create unique index if not exists workspace_custom_domain on workspace (custom_domain);
`;

const globalForDomains = globalThis as unknown as { domainsReady?: Promise<void> };
async function ensureDomains() {
  await Promise.all([ensureSchema(), ensureOrganizations()]);
  globalForDomains.domainsReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForDomains.domainsReady.catch((err) => {
    globalForDomains.domainsReady = undefined;
    throw err;
  });
}

type DomainRow = { custom_domain: string | null; custom_domain_cf_id: string | null; custom_domain_active: boolean };
export type DomainState = { domain: string; active: boolean } | null;

/** The address share links start with: their own domain once it works, otherwise ours. */
export function shareBase(ws: Workspace, origin: string) {
  return ws.custom_domain && ws.custom_domain_active ? `https://${ws.custom_domain}` : `${origin}/v/${ws.space}`;
}

export const shareLink = (ws: Workspace, id: string, origin: string) => `${shareBase(ws, origin)}/${id}`;

/**
 * A domain as typed ("https://Videos.Acme.com/") cleaned up, or an error to show. It has to be a
 * subdomain: a root domain like acme.com can't have a CNAME record at most DNS providers.
 */
export function cleanDomain(input: string): { domain: string } | { error: string } {
  const domain = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.$/, "");
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  const parts = domain.split(".");
  if (!domain || domain.length > 253 || parts.length < 2 || !parts.every((p) => label.test(p)) || /^\d+$/.test(parts[parts.length - 1])) {
    return { error: "That doesn’t look like a domain. Try something like videos.yourcompany.com." };
  }
  if (domain === "showthrough.com" || domain.endsWith(".showthrough.com")) return { error: "Use a domain of your own." };
  if (parts.length < 3) return { error: "Use a subdomain, like videos." + domain + "." };
  return { domain };
}

// ---- Cloudflare for SaaS ---------------------------------------------------------------------

type Hostname = { id: string; hostname: string; status: string; ssl?: { status?: string } };

export const domainsConfigured = () => Boolean(process.env.CF_SAAS_ZONE_ID && process.env.CF_SAAS_API_TOKEN);

async function cf<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; result: T; errors: { code: number; message: string }[] }> {
  if (!domainsConfigured()) throw new Error("Custom domains aren't set up on this server (CF_SAAS_ZONE_ID, CF_SAAS_API_TOKEN).");
  const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${process.env.CF_SAAS_ZONE_ID}/custom_hostnames${path}`, {
    ...init,
    headers: { authorization: `Bearer ${process.env.CF_SAAS_API_TOKEN}`, "content-type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => null)) as { success?: boolean; result?: T; errors?: { code: number; message: string }[] } | null;
  return { ok: Boolean(res.ok && body?.success), result: body?.result as T, errors: body?.errors ?? [] };
}

const works = (h: Hostname) => h.status === "active" && h.ssl?.status === "active";

async function findHostname(domain: string): Promise<Hostname | null> {
  const found = await cf<Hostname[]>(`?hostname=${encodeURIComponent(domain)}`);
  return found.ok ? (found.result.find((h) => h.hostname === domain) ?? null) : null;
}

// ---- The workspace's domain ------------------------------------------------------------------

/** Where an organization's storage and domain are kept: added ones have a table of their own (lib/db.ts). */
const tableOf = (orgId: string) => (isAdded(orgId) ? { name: "organization_workspace", id: "org_id" } : { name: "workspace", id: "owner_id" });

async function row(ownerId: string): Promise<DomainRow | null> {
  await ensureDomains();
  const t = tableOf(ownerId);
  const { rows } = await pool.query<DomainRow>(`select custom_domain, custom_domain_cf_id, custom_domain_active from ${t.name} where ${t.id} = $1`, [ownerId]);
  return rows[0] ?? null;
}

export async function getDomain(ownerId: string): Promise<DomainState> {
  const r = await row(ownerId);
  return r?.custom_domain ? { domain: r.custom_domain, active: r.custom_domain_active } : null;
}

/** Adds (or replaces) the workspace's domain. Returns an error to show, or the new state. */
export async function addDomain(ownerId: string, domain: string): Promise<{ error: string } | { state: DomainState }> {
  const current = await row(ownerId);
  if (!current) return { error: "Connect Cloudflare first." };
  if (current.custom_domain === domain) return { state: await refreshDomain(ownerId) };
  const { rows: taken } = await pool.query(
    `select 1 from workspace where custom_domain = $1 and owner_id <> $2
     union all
     select 1 from organization_workspace where custom_domain = $1 and org_id <> $2`,
    [domain, ownerId],
  );
  if (taken.length) return { error: "That domain is already used by another organization." };

  const created = await cf<Hostname>("", {
    method: "POST",
    body: JSON.stringify({ hostname: domain, ssl: { method: "http", type: "dv", settings: { min_tls_version: "1.2" } } }),
  });
  // Added before (a retry, or removed from here but not from Cloudflare): use that one.
  const hostname = created.ok ? created.result : await findHostname(domain);
  if (!hostname) {
    console.error("Could not add a custom hostname", domain, created.errors);
    return { error: created.errors[0]?.message ?? "Couldn’t add that domain. Try again." };
  }
  if (current.custom_domain && current.custom_domain_cf_id) await cf(`/${current.custom_domain_cf_id}`, { method: "DELETE" }).catch(() => null);
  const t = tableOf(ownerId);
  await pool.query(
    `update ${t.name} set custom_domain = $2, custom_domain_cf_id = $3, custom_domain_active = $4, updated_at = now() where ${t.id} = $1`,
    [ownerId, domain, hostname.id, works(hostname)],
  );
  forget();
  return { state: { domain, active: works(hostname) } };
}

/** Asks Cloudflare whether the domain works yet (DNS record found, certificate issued). */
export async function refreshDomain(ownerId: string): Promise<DomainState> {
  const r = await row(ownerId);
  if (!r?.custom_domain) return null;
  if (!r.custom_domain_cf_id) return { domain: r.custom_domain, active: r.custom_domain_active };
  const got = await cf<Hostname>(`/${r.custom_domain_cf_id}`).catch(() => null);
  if (!got?.ok) return { domain: r.custom_domain, active: r.custom_domain_active };
  const active = works(got.result);
  if (active !== r.custom_domain_active) {
    const t = tableOf(ownerId);
    await pool.query(`update ${t.name} set custom_domain_active = $2, updated_at = now() where ${t.id} = $1`, [ownerId, active]);
    forget();
  }
  return { domain: r.custom_domain, active };
}

export async function removeDomain(ownerId: string) {
  const r = await row(ownerId);
  if (r?.custom_domain_cf_id) await cf(`/${r.custom_domain_cf_id}`, { method: "DELETE" }).catch((err) => console.error("Could not remove a custom hostname", err));
  const t = tableOf(ownerId);
  await pool.query(
    `update ${t.name} set custom_domain = null, custom_domain_cf_id = null, custom_domain_active = false, updated_at = now() where ${t.id} = $1`,
    [ownerId],
  );
  forget();
}

/** The space a working custom domain belongs to (for the Worker), or null. Kept a minute. */
export const spaceForDomain = memo(60_000, async (domain: string): Promise<string | null> => {
  await ensureDomains();
  const { rows } = await pool.query<{ space: string }>(
    `select space from workspace where custom_domain = $1 and custom_domain_active
     union all
     select space from organization_workspace where custom_domain = $1 and custom_domain_active`,
    [domain],
  );
  return rows[0]?.space ?? null;
});

/** After a domain change: share pages pick it up straight away (on this server). */
function forget() {
  getWorkspaceBySpace.clear();
  spaceForDomain.clear();
}
