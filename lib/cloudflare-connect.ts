import {
  type CloudflareAccount,
  NameTaken,
  type Provisioned,
  SetupError,
  WORKER_VERSION,
  listAccounts,
  namesAreFree,
  provision,
  readSubdomain,
  waitForWorker,
} from "@/lib/cloudflare";
import { SPACE_MAX, firstSlug, namesFor, slugAttempt, slugFrom, slugOfBucket, spaceFor } from "@/lib/cloudflare-names";
import { type Workspace, ensureOrganizations, ensureSchema, getWorkspace, pool, saveWorkspace } from "@/lib/db";
import { isAdded } from "@/lib/org-id";
import { getOrganization, releaseSlug, reserveSlug } from "@/lib/organizations";
import { isSealed, open, seal, sealingEnabled } from "@/lib/secret-box";

// Which Cloudflare account and which names an organization gets. The rules, so that connecting one
// can never replace another's Worker, storage or key:
//
//   Connected already   the same account and the same names as before, and the same key.
//   Added, new          names of its own, checked to be free in that account and kept in our
//                       database first. A second try carries on with the names it kept.
//   Added, reconnect    only the account its videos are in. Its names and links never change.
//   A first one, new    the plain names, unless another Showthrough login already uses them there.
//
// More than one account in the login: the person chooses.

/** What the person chose in "Where should its videos live?". */
export type Where = "same" | "another" | null;

export type ConnectResult =
  | { kind: "done"; workspace: Provisioned; ready: boolean; updated: boolean }
  /** `same`: they asked for another account and it's the one they use. `not-there`: they asked for the same and it isn't in this login. */
  | { kind: "choose"; why: "several" | "same" | "not-there"; accounts: (CloudflareAccount & { usedBy: string | null })[]; ticket: string };

type Known = { org: string; name: string; account: string; bucket: string };

/** Every organization of this admin that has a Cloudflare account, with its name. */
async function knownAccounts(userId: string): Promise<Known[]> {
  await Promise.all([ensureSchema(), ensureOrganizations()]);
  const { rows } = await pool.query<Known>(
    `select owner_id as org, '' as name, cf_account_id as account, bucket from workspace where owner_id = $1
     union all
     select o.id, o.name, w.cf_account_id, w.bucket from organization_workspace w join organization o on o.id = w.org_id where o.admin_id = $1`,
    [userId],
  );
  return rows;
}

// ---- Keeping the permission while they choose ---------------------------------------------------
// The Allow screen's token isn't stored anywhere. When there's something to choose, it goes back to
// that browser encrypted (lib/secret-box.ts), for this person and organization, for ten minutes.

const TICKET_MS = 10 * 60 * 1000;

const makeTicket = (token: string, userId: string, orgId: string) => seal(JSON.stringify({ token, userId, orgId, until: Date.now() + TICKET_MS }));

export function readTicket(ticket: unknown, userId: string, orgId: string): string | null {
  if (typeof ticket !== "string" || !isSealed(ticket)) return null;
  try {
    const t = JSON.parse(open(ticket)) as { token: string; userId: string; orgId: string; until: number };
    return t.userId === userId && t.orgId === orgId && t.until > Date.now() ? t.token : null;
  } catch {
    return null;
  }
}

// ---- Connecting -----------------------------------------------------------------------------------

export async function connectOrganization({
  userId,
  orgId,
  token,
  where,
  like,
  chosen,
  firstName,
}: {
  userId: string;
  orgId: string;
  token: string;
  where: Where;
  /** The organization "Same Cloudflare as…" named. */
  like: string | null;
  /** The account picked in the choice step. */
  chosen: string | null;
  /** What their first organization is called, for "used by". */
  firstName: string;
}): Promise<ConnectResult> {
  const [current, known, accounts] = await Promise.all([getWorkspace(orgId), knownAccounts(userId), listAccounts(token)]);
  const others = known.filter((k) => k.org !== orgId);
  const inUse = (id: string) => known.some((k) => k.account === id);
  const choose = (why: "several" | "same" | "not-there"): ConnectResult => {
    if (!sealingEnabled()) throw new SetupError("Your Cloudflare login has more than one account. Allow only the one you want to use, then try again.", "account");
    return {
      kind: "choose",
      why,
      accounts: accounts.map((a) => {
        const by = others.find((k) => k.account === a.id);
        return { id: a.id, name: a.name, usedBy: by ? by.name || firstName : null };
      }),
      ticket: makeTicket(token, userId, orgId),
    };
  };
  const pick = chosen ? accounts.find((a) => a.id === chosen) : undefined;
  if (chosen && !pick) throw new SetupError("That Cloudflare account isn’t in this login any more. Try again.", "account");

  const finish = async (workspace: Provisioned): Promise<ConnectResult> => {
    const ready = await waitForWorker(workspace.workerUrl, 25_000, WORKER_VERSION);
    await saveWorkspace({
      owner_id: orgId,
      cf_account_id: workspace.accountId,
      cf_account_name: workspace.accountName,
      space: workspace.space,
      worker_url: workspace.workerUrl,
      bucket: workspace.bucket,
      upload_key: workspace.uploadKey,
      worker_version: WORKER_VERSION,
    });
    return { kind: "done", workspace, ready, updated: Boolean(current) };
  };

  // Already connected: its own account, names and key.
  const own = current && accounts.find((a) => a.id === current.cf_account_id);
  if (current && own) return finish(await provision(token, { account: own, slug: slugOfBucket(current.bucket), uploadKey: current.upload_key, inUse: true }));

  if (!isAdded(orgId)) {
    const account = pick ?? (accounts.length === 1 || !sealingEnabled() ? accounts[0] : null);
    if (!account) return choose("several");
    await notSomeoneElses(userId, account.id);
    const slug = firstSlug(await readSubdomain(token, account.id, inUse(account.id)));
    return finish(await provision(token, { account, slug, uploadKey: null, inUse: inUse(account.id) }));
  }

  const organization = await getOrganization(orgId);
  if (!organization) throw new SetupError("This organization doesn’t exist any more.", "account");

  // Opened before: its videos and links are in one account, so it goes back to that one.
  if (organization.opened_at) {
    const account = accounts.find((a) => a.id === organization.cf_account_id);
    if (!account || !organization.slug) {
      throw new SetupError(`${organization.name}’s videos are in another Cloudflare account${current?.cf_account_name ? ` (${current.cf_account_name})` : ""}. Sign in to that one, then try again.`, "account");
    }
    return finish(await provision(token, { account, slug: organization.slug, uploadKey: null, inUse: inUse(account.id) }));
  }

  // New: which account.
  let account = pick;
  if (!account && where === "same") {
    const wanted = others.find((k) => k.org === like)?.account ?? others[0]?.account;
    account = accounts.find((a) => a.id === wanted);
    if (!account) return choose("not-there");
  } else if (!account && where === "another") {
    if (accounts.every((a) => others.some((k) => k.account === a.id))) return choose("same");
    if (accounts.length > 1) return choose("several");
  }
  account ??= accounts.length === 1 ? accounts[0] : undefined;
  if (!account) return choose("several");

  // A try that stopped halfway: these names are already its own.
  if (organization.slug && organization.cf_account_id === account.id) {
    return finish(await provision(token, { account, slug: organization.slug, uploadKey: null, inUse: inUse(account.id) }));
  }

  const subdomain = await readSubdomain(token, account.id, inUse(account.id));
  const base = slugFrom(organization.name, subdomain?.length);
  for (let attempt = 0; attempt < 30; attempt++) {
    const slug = slugAttempt(base, attempt);
    if (subdomain && spaceFor(subdomain, slug).length > SPACE_MAX) continue; // its links wouldn't play
    if (!(await namesAreFree(token, account.id, namesFor(slug)))) continue;
    if (subdomain && (await spaceIsUsed(spaceFor(subdomain, slug)))) continue;
    if (!(await reserveSlug(orgId, account.id, slug))) continue; // another of our organizations just took it
    try {
      return finish(await provision(token, { account, slug, uploadKey: null, fresh: true, inUse: inUse(account.id) }));
    } catch (err) {
      if (!(err instanceof NameTaken)) throw err;
      // Someone made that bucket in the last second. Forget the name, so a second try never takes it for ours.
      await releaseSlug(orgId);
    }
  }
  throw new SetupError("We couldn’t find a free name for this in your Cloudflare account. Try another name.", "names");
}

/** Someone's first organization uses the plain names. Another Showthrough login may already have them there. */
async function notSomeoneElses(userId: string, accountId: string) {
  const { rows } = await pool.query<Pick<Workspace, "owner_id">>("select owner_id from workspace where cf_account_id = $1 and owner_id <> $2 limit 1", [accountId, userId]);
  if (rows.length) {
    throw new SetupError("This Cloudflare account is already connected to another Showthrough account. Connecting it here would stop that one from recording. Sign in to Showthrough with the other account, or use another Cloudflare account.", "account");
  }
}

/** An old link space that happens to look like this one ("harsh--halden" as a workers.dev name). */
async function spaceIsUsed(space: string) {
  const { rows } = await pool.query("select 1 from workspace where space = $1 union all select 1 from organization_workspace where space = $1 limit 1", [space]);
  return rows.length > 0;
}
