import { randomBytes } from "node:crypto";
import { MEDIA_URL } from "@/lib/config";
import { shareBase } from "@/lib/custom-domain";
import { type Workspace, getWorkspace, pool } from "@/lib/db";
import { addedOrganizations, adminOf, logoUrls } from "@/lib/organizations";
import { open, seal } from "@/lib/secret-box";
import { getMemberships, getPerson, getTeamName, listMembers, memberKey, teamLabel } from "@/lib/team";

// Connecting the Mac app. The browser page (signed in) collects every place this person can
// record into, stores it under a one-time code for a few minutes, and opens
// showthrough://connect?code=…. The app trades the code for the accounts with one POST, and
// the code is gone. Upload keys never travel in a URL.
//
// A table of its own, so it never touches the rest of the schema:
//   select code, user_id, created_at from mac_handoff;

const SCHEMA = `
create table if not exists mac_handoff (
  code text primary key,
  user_id text not null,
  accounts jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists mac_handoff_created on mac_handoff (created_at);
`;

const TTL_MINUTES = 10;

const globalForHandoff = globalThis as unknown as { macHandoffReady?: Promise<void> };

function ensureSchema() {
  globalForHandoff.macHandoffReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForHandoff.macHandoffReady.catch((err) => {
    globalForHandoff.macHandoffReady = undefined;
    throw err;
  });
}

/** One place the Mac app can save recordings to. Same fields as the extension's config. */
export type MacAccount = {
  email: string;
  userId: string;
  space: string;
  uploadUrl: string;
  uploadKey: string;
  ownerId: string;
  teamName: string;
  mediaBase: string;
  playerBase: string;
};

/**
 * Their own organizations (the ones with Cloudflare connected) and every team they're on. A team whose
 * backend is too old for member keys is skipped and reported, so the page can say so.
 */
export async function macAccounts(user: { id: string; email: string }, origin: string) {
  const accounts: MacAccount[] = [];
  const orgs: string[] = []; // whose each of them is, for the logos on the page
  const needsUpdate: string[] = [];
  const [own, added] = await Promise.all([getWorkspace(user.id), addedOrganizations(user.id)]);
  if (own) {
    accounts.push(account(user, own, own.upload_key, user.id, await ownPlaceName(user.id, added.length > 0), origin));
    orgs.push(user.id);
  }
  // The app takes "ownerId is my own id" to mean it's theirs, so an organization's admin is sent, not its id.
  for (const organization of added) {
    const ws = await getWorkspace(organization.id);
    if (!ws) continue;
    accounts.push(account(user, ws, ws.upload_key, user.id, organization.name, origin));
    orgs.push(organization.id);
  }
  for (const membership of await getMemberships(user.id)) {
    const adminId = await adminOf(membership.owner_id);
    const [ws, owner] = await Promise.all([getWorkspace(membership.owner_id), adminId ? getPerson(adminId) : null]);
    if (!ws) continue;
    const name = owner ? teamLabel(owner, await getTeamName(membership.owner_id).catch(() => null)) : "Your team";
    // The same member key the extension uses, so connecting the Mac doesn't log the extension out.
    const key = await memberKey(ws, user.id).catch(() => null);
    if (key) {
      accounts.push(account(user, ws, key, adminId ?? membership.owner_id, name, origin));
      orgs.push(membership.owner_id);
    } else needsUpdate.push(name);
  }
  const logos = await logoUrls(orgs).catch(() => new Map<string, string>());
  return { accounts, needsUpdate, places: accounts.map((a, i) => ({ name: a.teamName, logo: logos.get(orgs[i]) ?? null })) };
}

/** What the extension and the Mac app call someone's first organization: its name once they have several. */
export async function ownPlaceName(userId: string, several: boolean) {
  const name = several ? await getTeamName(userId).catch(() => null) : null;
  return name ?? ((await listMembers(userId)).length ? "Your team" : "Personal");
}

function account(
  user: { id: string; email: string },
  ws: Workspace,
  uploadKey: string,
  ownerId: string,
  teamName: string,
  origin: string,
): MacAccount {
  return {
    email: user.email,
    userId: user.id,
    space: ws.space,
    uploadUrl: ws.worker_url,
    uploadKey,
    ownerId,
    teamName,
    mediaBase: `${MEDIA_URL}/${ws.space}`,
    playerBase: shareBase(ws, origin),
  };
}

export async function createHandoff(userId: string, accounts: MacAccount[]) {
  await ensureSchema();
  const code = randomBytes(24).toString("base64url");
  await pool.query(`delete from mac_handoff where created_at < now() - interval '${TTL_MINUTES} minutes'`);
  // The accounts hold upload keys: stored encrypted, as one string (lib/secret-box.ts).
  await pool.query("insert into mac_handoff (code, user_id, accounts) values ($1, $2, $3)", [code, userId, JSON.stringify(seal(JSON.stringify(accounts)))]);
  return code;
}

/** Uses up a code: returns its accounts once, or null if it's unknown, used or expired. */
export async function redeemHandoff(code: string): Promise<MacAccount[] | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(code)) return null;
  await ensureSchema();
  const { rows } = await pool.query<{ accounts: MacAccount[] | string }>(
    `delete from mac_handoff where code = $1 and created_at > now() - interval '${TTL_MINUTES} minutes' returning accounts`,
    [code],
  );
  const stored = rows[0]?.accounts;
  if (stored == null) return null;
  return typeof stored === "string" ? (JSON.parse(open(stored)) as MacAccount[]) : stored;
}
