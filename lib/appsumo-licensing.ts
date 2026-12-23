import { createHmac, timingSafeEqual } from "node:crypto";
import { pool } from "@/lib/db";
import { purchasesChanged } from "@/lib/memo";

// AppSumo Licensing (docs.licensing.appsumo.com): AppSumo makes a license key when someone buys,
// tells us about it by webhook (/api/appsumo/webhook), and later sends the buyer here through
// OAuth (/api/appsumo/oauth), where we link the key to their Showthrough account.
//
// Plans: "Individual" (no team members) and "Team". Told apart by the plan name AppSumo saves on
// the license (partner_plan_name), falling back to the tier number (1 = Individual).
//
// The older code-based AppSumo buyers (lib/appsumo.ts) are untouched: their codes keep working.
//
// Env: APPSUMO_LICENSING_KEY (the private API key on the product's Redemption page; signs the
// webhooks), APPSUMO_CLIENT_ID and APPSUMO_CLIENT_SECRET (OAuth keys from the Partner Portal),
// APPSUMO_REDIRECT_URI (optional; defaults to https://www.showthrough.com/api/appsumo/oauth).

export type SumoPlan = "individual" | "team";
/** The purchase tier each plan unlocks. (Code buyers are "appsumo": same access as Team, 5 Macs.) */
export const SUMO_TIER: Record<SumoPlan, "appsumo_individual" | "appsumo_team"> = { individual: "appsumo_individual", team: "appsumo_team" };

const globalForSumo = globalThis as unknown as { sumoSchema?: Promise<void> };

const SCHEMA = `
create table if not exists appsumo_license (
  license_key text primary key,
  plan text not null,
  status text not null default 'inactive',
  tier int,
  plan_name text,
  prev_license_key text,
  user_id text references "user"(id) on delete set null,
  last_event_at bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists appsumo_license_user_idx on appsumo_license (user_id);
-- AppSumo's test events (test: true) are saved like real ones, so their checks can see the state,
-- but never give anyone access.
alter table appsumo_license add column if not exists is_test boolean not null default false;
-- Ties on created_at: purchase, then activate/upgrade/downgrade/migrate, then deactivate.
alter table appsumo_license add column if not exists last_event_rank int not null default 0;
create table if not exists appsumo_event (
  license_key text not null,
  event text not null,
  created_at bigint not null,
  body jsonb not null,
  received_at timestamptz not null default now(),
  primary key (license_key, event, created_at)
);
`;

function ensureSchema() {
  globalForSumo.sumoSchema ??= pool.query(SCHEMA).then(() => undefined);
  return globalForSumo.sumoSchema.catch((err) => {
    globalForSumo.sumoSchema = undefined;
    throw err;
  });
}

export function planFor(name: string | undefined, tier: number | undefined): SumoPlan {
  const n = (name ?? "").toLowerCase();
  if (n.includes("individual") || n.includes("solo") || n.includes("single")) return "individual";
  if (n.includes("team")) return "team";
  return tier === 1 ? "individual" : "team";
}

// ---- Webhook signature: HMAC-SHA256(private key, timestamp + raw body), lowercase hex. ----

export function verifyWebhook(raw: string, timestamp: string | null, signature: string | null) {
  const key = process.env.APPSUMO_LICENSING_KEY?.trim();
  if (!key || !timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() - Number(timestamp)) > 300_000) return false;
  const expected = createHmac("sha256", key).update(timestamp + raw).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

export type SumoEvent = {
  license_key: string;
  prev_license_key?: string;
  event: "purchase" | "activate" | "upgrade" | "downgrade" | "deactivate" | "migrate" | "renewed" | "past_due";
  created_at: number;
  license_status?: "inactive" | "active" | "deactivated";
  tier?: number;
  partner_plan_name?: string;
  test?: boolean;
};

type Client = import("pg").PoolClient;

const RANK: Record<string, number> = { purchase: 0, activate: 1, upgrade: 1, downgrade: 1, migrate: 1, deactivate: 2 };
const rankOf = (event: string) => RANK[event] ?? 1;

/** Gives (or takes back) the account's access for one license key. */
async function setPurchase(client: Client, licenseKey: string, userId: string, plan: SumoPlan, paid: boolean) {
  await client.query(
    `insert into purchase (payment_id, user_id, tier, product_id, amount, currency, updates_until, status)
     values ($1, $2, $3, 'appsumo', 0, 'USD', null, $4)
     on conflict (payment_id) do update set tier = excluded.tier, status = excluded.status, updated_at = now()`,
    [`appsumo_lic_${licenseKey}`, userId, SUMO_TIER[plan], paid ? "paid" : "refunded"],
  );
}

/** Applies one webhook event. Duplicates and out-of-date events are ignored. */
export async function applyEvent(e: SumoEvent) {
  await ensureSchema();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const fresh = await client.query(
      "insert into appsumo_event (license_key, event, created_at, body) values ($1, $2, $3, $4) on conflict do nothing returning 1",
      [e.license_key, e.event, e.created_at, JSON.stringify(e)],
    );
    if (!fresh.rowCount) {
      await client.query("rollback");
      return; // already applied
    }

    const { rows } = await client.query<{ user_id: string | null; last_event_at: string; last_event_rank: number; plan: SumoPlan }>(
      "select user_id, last_event_at, last_event_rank, plan from appsumo_license where license_key = $1 for update",
      [e.license_key],
    );
    const row = rows[0];
    const ordered = e.event !== "renewed" && e.event !== "past_due";
    const last = row ? Number(row.last_event_at) : 0;
    const stale = e.created_at < last || (e.created_at === last && rankOf(e.event) < row!.last_event_rank);
    if (row && ordered && stale) {
      await client.query("commit"); // keep the log, change nothing
      return;
    }

    const plan = row && !e.partner_plan_name && e.tier === undefined ? row.plan : planFor(e.partner_plan_name, e.tier);
    const status = e.event === "deactivate" ? "deactivated" : e.license_status ?? (e.event === "activate" ? "active" : "inactive");

    // Upgrade/downgrade on a lifetime deal: a new key replaces the old one; the account moves over.
    const test = e.test === true;
    let userId = test ? null : (row?.user_id ?? null);
    if (!test && !userId && e.prev_license_key && e.prev_license_key !== e.license_key) {
      const prev = await client.query<{ user_id: string | null }>("select user_id from appsumo_license where license_key = $1 for update", [e.prev_license_key]);
      userId = prev.rows[0]?.user_id ?? null;
    }

    await client.query(
      `insert into appsumo_license (license_key, plan, status, tier, plan_name, prev_license_key, user_id, last_event_at, last_event_rank, is_test)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       on conflict (license_key) do update set plan = excluded.plan, status = excluded.status, tier = coalesce(excluded.tier, appsumo_license.tier),
         plan_name = coalesce(excluded.plan_name, appsumo_license.plan_name), prev_license_key = coalesce(excluded.prev_license_key, appsumo_license.prev_license_key),
         user_id = coalesce(appsumo_license.user_id, excluded.user_id), last_event_at = excluded.last_event_at,
         last_event_rank = excluded.last_event_rank, is_test = appsumo_license.is_test or excluded.is_test, updated_at = now()`,
      [e.license_key, plan, status, e.tier ?? null, e.partner_plan_name ?? null, e.prev_license_key ?? null, userId, e.created_at, rankOf(e.event), test],
    );

    // The replaced key is finished right away, so it can't be used again on /appsumo.
    if ((e.event === "upgrade" || e.event === "downgrade") && e.prev_license_key && e.prev_license_key !== e.license_key) {
      await client.query("update appsumo_license set status = 'deactivated', updated_at = now() where license_key = $1", [e.prev_license_key]);
    }

    if (userId) {
      if (e.event === "deactivate") await setPurchase(client, e.license_key, userId, plan, false);
      else if (e.event === "upgrade" || e.event === "downgrade") {
        await setPurchase(client, e.license_key, userId, plan, true);
        if (e.prev_license_key && e.prev_license_key !== e.license_key) {
          // The old key's access ends now; AppSumo's deactivate for it follows.
          await client.query("update purchase set status = 'refunded', updated_at = now() where payment_id = $1", [`appsumo_lic_${e.prev_license_key}`]);
        }
      } else if (e.event === "purchase" || e.event === "activate") await setPurchase(client, e.license_key, userId, plan, true);
    }
    await client.query("commit");
    if (userId) purchasesChanged.emit();
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export type LinkResult = { ok: true; plan: SumoPlan; test: boolean } | { ok: false; reason: "pending" | "used" | "refunded" | "failed" };

const KEY_SHAPE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The license key in what someone pasted (AppSumo's keys are UUIDs), or null: then it's an older code. */
export function licenseKeyIn(raw: string) {
  return raw.match(KEY_SHAPE)?.[0].toLowerCase() ?? null;
}

/** Links a license key (from OAuth, or pasted on /appsumo) to a Showthrough account. Safe to repeat. */
export async function linkLicense(userId: string, licenseKey: string): Promise<LinkResult> {
  await ensureSchema();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const { rows } = await client.query<{ user_id: string | null; status: string; plan: SumoPlan; is_test: boolean }>(
      "select user_id, status, plan, is_test from appsumo_license where license_key = $1 for update",
      [licenseKey],
    );
    const row = rows[0];
    if (!row) {
      await client.query("rollback");
      return { ok: false, reason: "pending" }; // the purchase webhook hasn't arrived yet
    }
    // AppSumo's test license: the activation works end to end, but gives nobody access.
    if (row.is_test) {
      await client.query("rollback");
      return { ok: true, plan: row.plan, test: true };
    }
    if (row.status === "deactivated") {
      await client.query("rollback");
      return { ok: false, reason: "refunded" };
    }
    if (row.user_id && row.user_id !== userId) {
      await client.query("rollback");
      return { ok: false, reason: "used" };
    }
    await client.query("update appsumo_license set user_id = $2, updated_at = now() where license_key = $1", [licenseKey, userId]);
    await setPurchase(client, licenseKey, userId, row.plan, true);
    await client.query("commit");
    purchasesChanged.emit();
    return { ok: true, plan: row.plan, test: false };
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    console.error("Could not link AppSumo license", err);
    return { ok: false, reason: "failed" };
  } finally {
    client.release();
  }
}

// ---- OAuth: exchange the code for a token, then read the buyer's license key. ----

export function redirectUri() {
  return process.env.APPSUMO_REDIRECT_URI?.trim() || "https://www.showthrough.com/api/appsumo/oauth";
}

export async function licenseFromCode(code: string): Promise<string | null> {
  const id = process.env.APPSUMO_CLIENT_ID?.trim();
  const secret = process.env.APPSUMO_CLIENT_SECRET?.trim();
  if (!id || !secret) throw new Error("APPSUMO_CLIENT_ID / APPSUMO_CLIENT_SECRET are not set");
  const tokenRes = await fetch("https://appsumo.com/openid/token/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: id, client_secret: secret, redirect_uri: redirectUri(), code, grant_type: "authorization_code" }),
  });
  const token = (await tokenRes.json().catch(() => null)) as { access_token?: string } | null;
  if (!tokenRes.ok || !token?.access_token) return null;
  const keyRes = await fetch(`https://appsumo.com/openid/license_key/?access_token=${encodeURIComponent(token.access_token)}`);
  const data = (await keyRes.json().catch(() => null)) as { license_key?: string } | null;
  return keyRes.ok && data?.license_key ? data.license_key : null;
}

// ---- A short-lived signed cookie carries the key from OAuth to sign-in and back. ----

export const LICENSE_COOKIE = "appsumo_license";
const cookieSecret = () => process.env.BETTER_AUTH_SECRET ?? "";

export function sealKey(key: string) {
  const sig = createHmac("sha256", cookieSecret()).update(`appsumo.${key}`).digest("hex");
  return `${key}.${sig}`;
}

export function openKey(value: string | undefined) {
  if (!value || !cookieSecret()) return null;
  const i = value.lastIndexOf(".");
  if (i < 1) return null;
  const key = value.slice(0, i);
  const a = Buffer.from(sealKey(key));
  const b = Buffer.from(value);
  return a.length === b.length && timingSafeEqual(a, b) ? key : null;
}
