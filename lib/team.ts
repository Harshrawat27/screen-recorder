import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { type Workspace, ensureOrganizations, getWorkspace, pool } from "@/lib/db";
import { isSealed, open, seal, sealingEnabled } from "@/lib/secret-box";
import { memo } from "@/lib/memo";
import { isAdded } from "@/lib/org-id";
import { addedOrganizations, adminOf, getOrganization, logoUrls, renameOrganization } from "@/lib/organizations";

// Teams. The admin is the account owner who connected Cloudflare; everyone they invite records
// into the same Cloudflare with their own Showthrough login. Teams are keyed by the admin's
// account (not their workspace), so a team survives the admin disconnecting and reconnecting.
//
// One person can be in several teams and have their own Cloudflare too (a freelancer working
// with two agencies). The dashboard shows one of them at a time: the "current team", kept in a
// cookie and changed with the switcher in the sidebar.
//
// Each member's extension gets its own key (team_member.member_key). The Worker only stores its
// hash, and that key can upload the member's own recordings and nothing else. Removing a member
// deletes their key in the Worker, so their extension stops working at once.
//
// "ownerId" is the organization's id: the admin's account id for someone's first organization,
// "org_…" for ones added on the Business plan (lib/organizations.ts), whose people and invites are
// in tables of their own. "adminId" is always the admin's account id: compare people with that.

const globalForTeam = globalThis as unknown as { teamSchema?: Promise<void> };

const SCHEMA = `
create table if not exists team_member (
  user_id text not null references "user"(id) on delete cascade,
  owner_id text not null references "user"(id) on delete cascade,
  member_key text,
  extension_connected_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (user_id, owner_id)
);
-- An early build allowed one team per person (primary key on user_id alone).
do $$ begin
  if (select count(*) from information_schema.key_column_usage
      where table_name = 'team_member' and constraint_name = 'team_member_pkey') = 1 then
    alter table team_member drop constraint team_member_pkey;
    alter table team_member add primary key (user_id, owner_id);
  end if;
end $$;
create index if not exists team_member_owner on team_member (owner_id);
create table if not exists team_invite (
  token text primary key,
  owner_id text not null references "user"(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by text
);
create index if not exists team_invite_owner on team_invite (owner_id);
-- The team's own name ("Acme Inc."), set by the admin. Empty: "Harsh's team".
create table if not exists team_setting (
  owner_id text primary key references "user"(id) on delete cascade,
  name text,
  updated_at timestamptz not null default now()
);
`;

function ensureSchema() {
  globalForTeam.teamSchema ??= pool.query(SCHEMA).then(() => undefined);
  return globalForTeam.teamSchema.catch((err) => {
    globalForTeam.teamSchema = undefined;
    throw err;
  });
}

/** Where an organization's people and invites are kept. Same columns, except the one with its id. */
const FIRST = { members: "team_member", invites: "team_invite", org: "owner_id" } as const;
const MORE = { members: "organization_member", invites: "organization_invite", org: "org_id" } as const;
async function tablesOf(orgId: string) {
  await (isAdded(orgId) ? ensureOrganizations() : ensureSchema());
  return isAdded(orgId) ? MORE : FIRST;
}

/** Teams need version 7 of the video backend (member keys and "recorded by"). */
export const TEAM_VERSION = 7;
export const teamsEnabled = (ws: Workspace | null): ws is Workspace => Boolean(ws && ws.worker_version >= TEAM_VERSION);

export type Person = { id: string; name: string; email: string; image: string | null };

/** Names and photos for a set of account ids (missing ids are left out). */
export async function people(ids: string[]): Promise<Map<string, Person>> {
  if (!ids.length) return new Map();
  const { rows } = await pool.query<Person>('select id, name, email, image from "user" where id = any($1)', [ids]);
  return new Map(rows.map((p) => [p.id, p]));
}

/** One person's name and photo, kept a minute: share pages show them on every refresh. */
export const personCached = memo(60_000, async (id: string): Promise<Person | null> => (await people([id])).get(id) ?? null);

export async function getPerson(id: string): Promise<Person | null> {
  return (await people([id])).get(id) ?? null;
}

// ---- Where a signed-in person belongs ---------------------------------------------------------

export type TeamContext = {
  /** "owner": their own account (and Cloudflare, if connected). "member": recording into an admin's. */
  role: "owner" | "member";
  /** The organization's id (lib/org-id.ts). */
  ownerId: string;
  /** The admin's account id: their own id for owners. */
  adminId: string;
  /** The admin, for showing "Harsh's team" to members. */
  owner: Person;
  /** The Cloudflare everyone in the team records into, if connected. */
  workspace: Workspace | null;
  /** Whether this person's own extension is connected (to this team). */
  extensionConnected: boolean;
};

type MemberRow = { user_id: string; owner_id: string; member_key: string | null; extension_connected_at: Date | null; joined_at: Date };

/** A membership with its key decrypted (lib/secret-box.ts); an old unencrypted key is encrypted in the background. */
function readableMember(row: MemberRow): MemberRow {
  if (!row.member_key) return row;
  if (!isSealed(row.member_key) && sealingEnabled() && !isAdded(row.owner_id)) {
    pool
      .query("update team_member set member_key = $3 where user_id = $1 and owner_id = $2 and member_key = $4", [
        row.user_id,
        row.owner_id,
        seal(row.member_key),
        row.member_key,
      ])
      .catch((err) => console.error("Could not encrypt a stored member key", err));
  }
  return { ...row, member_key: open(row.member_key) };
}

/** Every team someone is a member of (not counting their own), oldest first. */
export async function getMemberships(userId: string): Promise<MemberRow[]> {
  await Promise.all([ensureSchema(), ensureOrganizations()]);
  const { rows } = await pool.query<MemberRow>(
    `select user_id, owner_id, member_key, extension_connected_at, joined_at from team_member where user_id = $1
     union all
     select user_id, org_id, member_key, extension_connected_at, joined_at from organization_member where user_id = $1
     order by joined_at`,
    [userId],
  );
  return rows.map(readableMember);
}

/** Their membership of one team, or null. */
export async function getMembership(userId: string, ownerId: string): Promise<MemberRow | null> {
  const t = await tablesOf(ownerId);
  const { rows } = await pool.query<MemberRow>(
    `select user_id, ${t.org} as owner_id, member_key, extension_connected_at, joined_at from ${t.members} where user_id = $1 and ${t.org} = $2`,
    [userId, ownerId],
  );
  return rows[0] ? readableMember(rows[0]) : null;
}

/** The cookie that remembers which team the dashboard shows. */
export const CURRENT_TEAM_COOKIE = "st_team";

async function chosenTeam(): Promise<string | null> {
  try {
    return (await cookies()).get(CURRENT_TEAM_COOKIE)?.value ?? null;
  } catch {
    return null; // outside a request
  }
}

/** Opens an organization in the dashboard: after switching, joining one or adding one. */
export async function openTeam(orgId: string) {
  (await cookies()).set(CURRENT_TEAM_COOKIE, orgId, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}

/** An organization someone can switch to: one of their own, or one they're a member of. */
export type TeamChoice = {
  ownerId: string;
  label: string;
  /** Their first one. */
  personal: boolean;
  /** They're its admin. */
  admin: boolean;
  logo: string | null;
};

/**
 * The organizations in the switcher: their first one, the ones they added, then the ones they're
 * on. Their first one appears when they have their own Cloudflare or bought Showthrough
 * themselves (so they can connect one), or have no team.
 */
export async function teamChoices(user: { id: string; name: string; email: string }, ownPaid: boolean): Promise<TeamChoice[]> {
  const [own, memberships, ownName, added] = await Promise.all([
    getWorkspace(user.id),
    getMemberships(user.id),
    teamNameNow(user.id).catch(() => null),
    addedOrganizations(user.id),
  ]);
  const adminIds = await Promise.all(memberships.map((m) => adminOf(m.owner_id)));
  const [admins, names, logos] = await Promise.all([
    people(adminIds.filter((id) => id !== null)),
    Promise.all(memberships.map((m) => getTeamName(m.owner_id).catch(() => null))),
    logoUrls([user.id, ...added.map((o) => o.id), ...memberships.map((m) => m.owner_id)]).catch(() => new Map<string, string>()),
  ]);
  const logo = (id: string) => logos.get(id) ?? null;
  const teams = memberships.flatMap((m, i) => {
    const admin = admins.get(adminIds[i] ?? "");
    return admin ? [{ ownerId: m.owner_id, label: teamLabel(admin, names[i]), personal: false, admin: false, logo: logo(m.owner_id) }] : [];
  });
  const mine = added.map((o) => ({ ownerId: o.id, label: o.name, personal: false, admin: true, logo: logo(o.id) }));
  const personal = { ownerId: user.id, label: teamLabel({ ...user, image: null }, ownName), personal: true, admin: true, logo: logo(user.id) };
  return own || ownPaid || !(teams.length || mine.length) ? [personal, ...mine, ...teams] : [...mine, ...teams];
}

/**
 * Where the dashboard is: the organization chosen in the switcher if they still belong to it;
 * otherwise their own Cloudflare if they have one, else one they added, else their oldest team.
 */
export async function getTeamContext(user: { id: string; name: string; email: string; image?: string | null }, open?: string): Promise<TeamContext> {
  const [chosen, memberships, ownWorkspace] = await Promise.all([open ?? chosenTeam(), getMemberships(user.id), getWorkspace(user.id)]);
  const me: Person = { id: user.id, name: user.name, email: user.email, image: user.image ?? null };
  const mine = (ownerId: string, workspace: Workspace | null): TeamContext => ({
    role: "owner",
    ownerId,
    adminId: user.id,
    owner: me,
    workspace,
    extensionConnected: Boolean(workspace?.extension_connected_at),
  });
  if (chosen !== user.id && (chosen ? isAdded(chosen) : !ownWorkspace)) {
    // One they added. Asked only when it can be: most people have none.
    const added = await addedOrganizations(user.id);
    const organization = added.find((o) => o.id === chosen);
    if (organization) return mine(organization.id, await getWorkspace(organization.id));
  }
  let membership = chosen && chosen !== user.id ? memberships.find((m) => m.owner_id === chosen) ?? null : null;
  if (!membership && chosen !== user.id && !ownWorkspace) {
    const [added] = await addedOrganizations(user.id);
    if (added) return mine(added.id, await getWorkspace(added.id));
    membership = memberships[0] ?? null;
  }
  if (membership) {
    const adminId = (await adminOf(membership.owner_id)) ?? membership.owner_id;
    const [workspace, owner] = await Promise.all([getWorkspace(membership.owner_id), getPerson(adminId)]);
    return {
      role: "member",
      ownerId: membership.owner_id,
      adminId,
      owner: owner ?? { id: adminId, name: "Your admin", email: "", image: null },
      workspace,
      extensionConnected: Boolean(membership.extension_connected_at),
    };
  }
  return mine(user.id, ownWorkspace);
}

/**
 * The organization a request names, or the open one when it names none. An upload says which one it
 * was started in, so files still waiting go there too when they've switched meanwhile. Null: it
 * names one they aren't in.
 */
export async function teamFor(user: Parameters<typeof getTeamContext>[0], sent: unknown): Promise<TeamContext | null> {
  if (typeof sent !== "string" || !sent) return getTeamContext(user);
  const team = await getTeamContext(user, sent);
  return team.ownerId === sent ? team : null;
}

/** First name for "Ask Harsh to update". */
export const firstName = (person: Person) => person.name.trim().split(/\s+/)[0] || person.email.split("@")[0] || "your admin";

export const TEAM_NAME_MAX = 60;

/** The name the admin gave their team, or null, as it is now: for the admin, who may have just changed it. */
export async function teamNameNow(ownerId: string): Promise<string | null> {
  if (isAdded(ownerId)) return (await getOrganization(ownerId))?.name ?? null;
  await ensureSchema();
  const { rows } = await pool.query<{ name: string | null }>("select name from team_setting where owner_id = $1", [ownerId]);
  return rows[0]?.name?.trim() || null;
}

/** The same, kept a minute (invites, share pages, what members see). */
export const getTeamName = memo(60_000, teamNameNow);

/** An added organization always has a name (lib/organizations.ts), so an empty one changes nothing there. */
export async function setTeamName(ownerId: string, name: string | null) {
  if (isAdded(ownerId)) {
    if (name) await renameOrganization(ownerId, name);
  } else {
    await ensureSchema();
    await pool.query(
      `insert into team_setting (owner_id, name) values ($1, $2)
       on conflict (owner_id) do update set name = excluded.name, updated_at = now()`,
      [ownerId, name],
    );
  }
  getTeamName.clear(ownerId);
}

/** What an organization is called: the name its admin gave it, or "Harsh’s organization". */
export const teamLabel = (owner: Person, name: string | null) => name || `${firstName(owner)}’s organization`;

// ---- The team ---------------------------------------------------------------------------------

export type Member = Person & { joinedAt: Date; extensionConnected: boolean };

export async function listMembers(ownerId: string): Promise<Member[]> {
  const t = await tablesOf(ownerId);
  const { rows } = await pool.query<MemberRow>(`select * from ${t.members} where ${t.org} = $1 order by joined_at`, [ownerId]);
  const found = await people(rows.map((r) => r.user_id));
  return rows.flatMap((r) => {
    const p = found.get(r.user_id);
    return p ? [{ ...p, joinedAt: r.joined_at, extensionConnected: Boolean(r.extension_connected_at) }] : [];
  });
}

/** Everyone in a team, admin first: for "who made this" and the sharing picker. */
export async function teamPeople(ownerId: string): Promise<Person[]> {
  const [owner, members] = await Promise.all([adminOf(ownerId).then((id) => (id ? getPerson(id) : null)), listMembers(ownerId)]);
  return [...(owner ? [owner] : []), ...members.map(({ id, name, email, image }) => ({ id, name, email, image }))];
}

export async function markMemberExtensionConnected(userId: string, ownerId: string) {
  const t = await tablesOf(ownerId);
  await pool.query(`update ${t.members} set extension_connected_at = now() where user_id = $1 and ${t.org} = $2`, [userId, ownerId]);
}

// ---- Invites ------------------------------------------------------------------------------------

export type Invite = { token: string; email: string; createdAt: Date };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validEmail = (email: string) => EMAIL.test(email) && email.length <= 200;

export async function listInvites(ownerId: string): Promise<Invite[]> {
  const t = await tablesOf(ownerId);
  const { rows } = await pool.query<{ token: string; email: string; created_at: Date }>(
    `select token, email, created_at from ${t.invites} where ${t.org} = $1 and accepted_at is null order by created_at desc`,
    [ownerId],
  );
  return rows.map((r) => ({ token: r.token, email: r.email, createdAt: r.created_at }));
}

/** An invite link for this email. Inviting the same email again returns the same link. */
export async function createInvite(ownerId: string, rawEmail: string): Promise<Invite | "bad_email" | "already_member" | "self"> {
  const t = await tablesOf(ownerId);
  const email = rawEmail.trim().toLowerCase();
  if (!validEmail(email)) return "bad_email";
  const { rows: me } = await pool.query<{ email: string }>('select email from "user" where id = $1', [await adminOf(ownerId)]);
  if (me[0]?.email.toLowerCase() === email) return "self";
  const { rows: member } = await pool.query(
    `select 1 from ${t.members} m join "user" u on u.id = m.user_id where m.${t.org} = $1 and lower(u.email) = $2`,
    [ownerId, email],
  );
  if (member.length) return "already_member";
  const { rows: existing } = await pool.query<{ token: string; created_at: Date }>(
    `select token, created_at from ${t.invites} where ${t.org} = $1 and lower(email) = $2 and accepted_at is null limit 1`,
    [ownerId, email],
  );
  if (existing[0]) return { token: existing[0].token, email, createdAt: existing[0].created_at };
  const token = randomBytes(18).toString("base64url");
  await pool.query(`insert into ${t.invites} (token, ${t.org}, email) values ($1, $2, $3)`, [token, ownerId, email]);
  return { token, email, createdAt: new Date() };
}

export async function revokeInvite(ownerId: string, token: string) {
  const t = await tablesOf(ownerId);
  await pool.query(`delete from ${t.invites} where ${t.org} = $1 and token = $2 and accepted_at is null`, [ownerId, token]);
}

/** `ownerId`: the organization it's for. `owner`: its admin. */
export type InviteDetails = { token: string; email: string; ownerId: string; owner: Person; accepted: boolean };

export async function getInvite(token: string): Promise<InviteDetails | null> {
  await Promise.all([ensureSchema(), ensureOrganizations()]);
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) return null;
  const { rows } = await pool.query<{ token: string; email: string; owner_id: string; accepted_at: Date | null }>(
    `select token, email, owner_id, accepted_at from team_invite where token = $1
     union all
     select token, email, org_id, accepted_at from organization_invite where token = $1`,
    [token],
  );
  const row = rows[0];
  const adminId = row && (await adminOf(row.owner_id));
  const owner = adminId ? await getPerson(adminId) : null;
  if (!owner) return null;
  return { token: row.token, email: row.email, ownerId: row.owner_id, owner, accepted: Boolean(row.accepted_at) };
}

/** An invite as the invited person sees it. */
export type WaitingInvite = { token: string; label: string; logo: string | null; from: string };

/**
 * Invites waiting for someone, newest first. Whoever knows the token can join, so `email` has to be one
 * they confirmed (lib/onboarding.ts, myInvites).
 */
export async function invitesTo(userId: string, email: string): Promise<WaitingInvite[]> {
  await Promise.all([ensureSchema(), ensureOrganizations()]);
  const { rows } = await pool.query<{ token: string; owner_id: string }>(
    `select token, owner_id from (
       select token, owner_id, email, created_at from team_invite where accepted_at is null
       union all
       select token, org_id, email, created_at from organization_invite where accepted_at is null
     ) i where lower(email) = $1 order by created_at desc limit 20`,
    [email.toLowerCase()],
  );
  if (!rows.length) return [];
  const joined = new Set((await getMemberships(userId)).map((m) => m.owner_id));
  const [adminIds, names, logos] = await Promise.all([
    Promise.all(rows.map((r) => adminOf(r.owner_id))),
    Promise.all(rows.map((r) => getTeamName(r.owner_id).catch(() => null))),
    logoUrls(rows.map((r) => r.owner_id)).catch(() => new Map<string, string>()),
  ]);
  const admins = await people(adminIds.filter((id) => id !== null));
  return rows.flatMap((r, i) => {
    const admin = admins.get(adminIds[i] ?? "");
    if (!admin || admin.id === userId || joined.has(r.owner_id)) return [];
    return [{ token: r.token, label: teamLabel(admin, names[i]), logo: logos.get(r.owner_id) ?? null, from: admin.name.trim() || firstName(admin) }];
  });
}

export type AcceptResult = "ok" | "not_found" | "used" | "wrong_email" | "own_invite" | "admin_needs_update" | "admin_not_connected";

/**
 * Joins the team behind an invite. The invite must be for this account's email. Being in
 * other teams, or having their own Cloudflare, is fine: the dashboard switches between them.
 */
export async function acceptInvite(token: string, user: { id: string; email: string }): Promise<AcceptResult> {
  const invite = await getInvite(token);
  if (!invite) return "not_found";
  if (await getMembership(user.id, invite.ownerId)) return "ok"; // already in this team
  if (invite.accepted) return "used";
  if (invite.owner.id === user.id) return "own_invite";
  if (invite.email.toLowerCase() !== user.email.toLowerCase()) return "wrong_email";
  const workspace = await getWorkspace(invite.ownerId);
  if (!workspace) return "admin_not_connected";
  if (!teamsEnabled(workspace)) return "admin_needs_update";

  const t = await tablesOf(invite.ownerId);
  const client = await pool.connect();
  try {
    await client.query("begin");
    const claimed = await client.query(
      `update ${t.invites} set accepted_at = now(), accepted_by = $2 where token = $1 and accepted_at is null`,
      [token, user.id],
    );
    if (!claimed.rowCount) {
      await client.query("rollback");
      return "used";
    }
    await client.query(`insert into ${t.members} (user_id, ${t.org}) values ($1, $2) on conflict (user_id, ${t.org}) do nothing`, [user.id, invite.ownerId]);
    await client.query("commit");
    return "ok";
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

// ---- Member keys (in the admin's video backend) -----------------------------------------------

async function workerMembers(ws: Workspace, init: { method: "POST" | "DELETE"; path?: string; body?: unknown }) {
  const res = await fetch(`${ws.worker_url}/api/members${init.path ?? ""}`, {
    method: init.method,
    headers: { authorization: `Bearer ${ws.upload_key}`, "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`The video backend answered ${res.status}`);
}

/**
 * The member's own extension key, made on first use and registered (as a hash) with the
 * admin's video backend. The same key is reused, so the extension can be connected on
 * several computers.
 */
export async function memberKey(ws: Workspace, userId: string): Promise<string> {
  const t = await tablesOf(ws.owner_id);
  const membership = await getMembership(userId, ws.owner_id);
  if (!membership) throw new Error("Not a member of this team");
  const key = membership.member_key ?? randomBytes(32).toString("base64url");
  // Registering again is harmless, and repairs a backend that lost it.
  await workerMembers(ws, { method: "POST", body: { userId, keyHash: createHash("sha256").update(key).digest("hex") } });
  if (!membership.member_key) await pool.query(`update ${t.members} set member_key = $3 where user_id = $1 and ${t.org} = $2`, [userId, ws.owner_id, seal(key)]);
  return key;
}

/** Takes someone out of a team and switches off their extension key. Their videos stay. */
export async function removeMember(ownerId: string, memberId: string): Promise<boolean> {
  const t = await tablesOf(ownerId);
  const { rowCount } = await pool.query(`delete from ${t.members} where ${t.org} = $1 and user_id = $2`, [ownerId, memberId]);
  if (!rowCount) return false;
  const ws = await getWorkspace(ownerId);
  if (ws && teamsEnabled(ws)) {
    await workerMembers(ws, { method: "DELETE", path: `/${encodeURIComponent(memberId)}` }).catch((err) =>
      console.error("Could not revoke the member's key", err),
    );
  }
  return true;
}
