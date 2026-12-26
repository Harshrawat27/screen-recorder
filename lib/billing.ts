import { createHmac, timingSafeEqual } from "node:crypto";
import { getMemberships, getPerson } from "@/lib/team";
import { after } from "next/server";
import { track } from "@/lib/analytics";
import { pool } from "@/lib/db";
import { WORKER_VERSION } from "@/lib/cloudflare";
import { BUSINESS_TIERS, type BusinessTier, MACS, MAC_CLAIMS, MAC_ONLY_TIERS, NO_TEAM_TIERS, type SalePlan, type Tier, type TierId, tierOf, tiers } from "@/lib/pricing";
import { purchasesChanged } from "@/lib/memo";
import { adminOf } from "@/lib/organizations";

// Payments with Dodo. A purchase row means the account has paid; that is what unlocks the
// dashboard and "Connect Cloudflare". Rows are written by the Dodo webhook, and also when the
// buyer comes back from checkout (so access opens even if the webhook is a few seconds late).

const globalForBilling = globalThis as unknown as { billingSchema?: Promise<void> };

const SCHEMA = `
create table if not exists purchase (
  payment_id text primary key,
  user_id text not null references "user"(id) on delete cascade,
  tier text not null,
  product_id text not null,
  amount integer not null,
  currency text not null,
  status text not null default 'paid',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists purchase_user_idx on purchase (user_id);
-- The last Worker version this purchase includes. Empty = every future version (early buyers).
alter table purchase add column if not exists updates_until integer;
`;

function ensureSchema() {
  globalForBilling.billingSchema ??= pool.query(SCHEMA).then(() => undefined);
  return globalForBilling.billingSchema.catch((err) => {
    globalForBilling.billingSchema = undefined;
    throw err;
  });
}

const apiBase = () =>
  (process.env.DODO_PAYMENTS_ENVIRONMENT ?? "").toLowerCase().startsWith("live") ? "https://live.dodopayments.com" : "https://test.dodopayments.com";

const productIds: Record<TierId, string | undefined> = {
  first20: process.env.DODO_FIRSTTWENTY_PRODUCT,
  first100: process.env.DODO_FIRSTHUNDRED_PRODUCT,
  // Never sold.
  launch: undefined,
  // On sale now. The IDs are the live products; set the variables to use others (e.g. test mode).
  individual: process.env.DODO_INDIVIDUAL_PRODUCT || "pdt_0NtqZWTY6lqUjvATGUHTV",
  team: process.env.DODO_TEAM_PRODUCT || "pdt_0NtqZG08kdxfSsXeIjRMr",
  upgrade: process.env.DODO_UPGRADE_PRODUCT || "pdt_0NtqZeuOaRvY6ctZDpmgX",
  // Business, and the two upgrades to it that cost only the difference. Each is a product with a
  // license key (Macs: 30, 23 and 27). While one isn't set, nobody is offered it.
  business: process.env.DODO_BUSINESS_PRODUCT || undefined,
  business_from_team: process.env.DODO_BUSINESS_FROM_TEAM_PRODUCT || undefined,
  business_from_individual: process.env.DODO_BUSINESS_FROM_INDIVIDUAL_PRODUCT || undefined,
  // The Mac app by itself ($19, a license key for 1 Mac).
  mac: process.env.DODO_MAC_PRODUCT || "pdt_0NuPBZglMHgAEhJE0irXz",
  // Free Mac licenses for earlier buyers (claimed from the dashboard). Each is a product with a
  // license key (Macs: early 7, AppSumo codes and Team 5, AppSumo Individual 3, upgrade 2); the
  // claim makes a single-use 100% code for it.
  mac_early: process.env.DODO_MAC_EARLY_PRODUCT || "pdt_0NuTlkzwUOP9kmJTvreJD",
  mac_appsumo: process.env.DODO_MAC_APPSUMO_PRODUCT || "pdt_0NuTlxaOPQvpkGmgeSYvg",
  // AppSumo Individual: 3 Macs.
  mac_appsumo_ind: process.env.DODO_MAC_APPSUMO_IND_PRODUCT || "pdt_0NucFDZHztA6SxDm0Hp9F",
  // AppSumo Individual buyers who upgrade to Team on AppSumo: 2 more Macs (3 + 2 = Team's 5).
  mac_appsumo_up: process.env.DODO_MAC_APPSUMO_UP_PRODUCT || "pdt_0NucFKe3k2yvGd5IeCk7u",
};

/** Whether a Business product can be bought yet (its Dodo product is set). */
export const onSale = (plan: BusinessTier) => Boolean(productIds[plan]);

function tierForProduct(productId: string): TierId | null {
  return (Object.keys(productIds) as TierId[]).find((id) => productIds[id] === productId) ?? null;
}

export type Purchase = {
  payment_id: string;
  user_id: string;
  /** "appsumo" = an AppSumo code (lib/appsumo.ts); "appsumo_team" / "appsumo_individual" = an
   *  AppSumo license (lib/appsumo-licensing.ts). */
  tier: TierId | "appsumo" | "appsumo_team" | "appsumo_individual";
  product_id: string;
  amount: number;
  currency: string;
  status: "paid" | "refunded";
  /** Last Worker version included; null = all future versions (early buyers). */
  updates_until: number | null;
  created_at: Date;
};

/**
 * How many accounts have bought on the site so far (refunds give the spot back). AppSumo
 * redemptions don't count, so they never use up the early-bird spots.
 */
export async function soldCount(): Promise<number> {
  await ensureSchema();
  const { rows } = await pool.query<{ n: string }>(
    "select count(distinct user_id) as n from purchase where status = 'paid' and tier not in ('appsumo', 'appsumo_individual', 'appsumo_team', 'mac', 'mac_early', 'mac_appsumo', 'mac_appsumo_ind', 'mac_appsumo_up')",
  );
  return Number(rows[0]?.n ?? 0);
}

export async function getPurchase(userId: string): Promise<Purchase | null> {
  await ensureSchema();
  const { rows } = await pool.query<Purchase>(
    "select * from purchase where user_id = $1 and status = 'paid' and tier not in ('mac', 'mac_early', 'mac_appsumo', 'mac_appsumo_ind', 'mac_appsumo_up') order by created_at asc limit 1",
    [userId],
  );
  return rows[0] ?? null;
}

/** Accounts that get full access without paying (comma-separated emails in FREE_ACCESS_EMAILS), e.g. your own. */
function hasFreeAccess(email: string) {
  return (process.env.FREE_ACCESS_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

/** Every paid purchase of an account, oldest first (an Individual buyer who upgraded has two). */
export async function getPurchases(userId: string): Promise<Purchase[]> {
  await ensureSchema();
  const { rows } = await pool.query<Purchase>("select * from purchase where user_id = $1 and status = 'paid' order by created_at asc", [userId]);
  return rows;
}

/**
 * `viaTeam`: covered by the admin's purchase, as a member of their team.
 * `teams`: can add team members. Every paid plan can except Individual (until it's upgraded).
 * `organizations`: can add organizations (Business). Only ever about someone's own purchase.
 */
export type Access = { paid: boolean; purchase: Purchase | null; free: boolean; viaTeam?: boolean; teams?: boolean; organizations?: boolean };

const isBusiness = (p: Purchase) => BUSINESS_TIERS.includes(p.tier);

/**
 * Business: bought whole, or as an upgrade while the plan it was the difference to is still paid
 * for. After a refund of either, no organizations can be added; the ones there keep working.
 */
const hasBusiness = (purchases: Purchase[]) =>
  purchases.some((p) => p.tier === "business") || (purchases.some(isBusiness) && purchases.some((p) => !isBusiness(p) && !p.tier.startsWith("appsumo")));

export async function ownAccess(user: { id: string; email: string }): Promise<Access> {
  if (hasFreeAccess(user.email)) return { paid: true, purchase: null, free: true, teams: true, organizations: true };
  // A Mac-only license is not a paid plan on the website.
  const purchases = (await getPurchases(user.id)).filter((p) => !MAC_ONLY_TIERS.includes(p.tier));
  const purchase = purchases[0] ?? null;
  return { paid: Boolean(purchase), purchase, free: false, teams: purchases.some((p) => !NO_TEAM_TIERS.includes(p.tier)), organizations: hasBusiness(purchases) };
}

/** An AppSumo Individual buyer (no Team): their upgrade to Team happens on AppSumo. */
export const isSumoIndividual = (access: Access) => !access.teams && access.purchase?.tier === "appsumo_individual";

// Individual buyers who haven't upgraded yet: they're the ones offered the upgrade to Team.
// AppSumo Individual buyers upgrade on AppSumo, not with our $40 upgrade.
export const canUpgrade = (access: Access) =>
  access.paid && !access.free && !access.teams && !String(access.purchase?.tier ?? "").startsWith("appsumo");

/**
 * How someone gets Business, from their own purchases.
 *   included   they have it
 *   plans      no plan yet: they choose one
 *   upgrade    they pay the difference. Early buyers ($29 and $39) have Team's features, so theirs is Team's.
 *   write      bought on AppSumo: there's no checkout, they write to us
 */
export type BusinessOffer = { kind: "included" } | { kind: "plans" } | { kind: "write" } | { kind: "upgrade"; plan: "business_from_team" | "business_from_individual"; price: number; macs: number };

export async function businessOffer(user: { id: string; email: string }): Promise<BusinessOffer> {
  const access = await ownAccess(user);
  if (access.organizations) return { kind: "included" };
  if (!access.paid) return { kind: "plans" };
  // A Business upgrade left over after its first plan was refunded doesn't count as a plan here.
  const plans = (await getPurchases(user.id)).filter((p) => !MAC_ONLY_TIERS.includes(p.tier) && !isBusiness(p));
  const site = plans.filter((p) => !p.tier.startsWith("appsumo"));
  const upgrade = (plan: "business_from_team" | "business_from_individual"): BusinessOffer => ({ kind: "upgrade", plan, price: tierOf(plan).price, macs: MACS[plan] });
  if (site.some((p) => !NO_TEAM_TIERS.includes(p.tier))) return upgrade("business_from_team");
  if (site.length !== plans.length) return { kind: "write" };
  if (site.length) return upgrade("business_from_individual");
  return { kind: "write" };
}

/** Whether someone can use Showthrough: their own purchase, or the admin's of any team they're in. */
export async function getAccess(user: { id: string; email: string }): Promise<Access> {
  const own = await ownAccess(user);
  if (own.paid) return own;
  for (const membership of await getMemberships(user.id)) {
    const adminId = await adminOf(membership.owner_id);
    const admin = adminId ? await getPerson(adminId) : null;
    if (!admin) continue;
    const team = await ownAccess(admin);
    if (team.paid) return { ...team, viaTeam: true, organizations: false };
  }
  return own;
}

async function dodo<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env.DODO_PAYMENTS_API_KEY;
  if (!key) throw new Error("DODO_PAYMENTS_API_KEY is not set");
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Dodo ${path} failed: ${res.status} ${await res.text().catch(() => "")}`);
  return (await res.json()) as T;
}

/** Starts a Dodo checkout for a plan on sale. */
export async function createCheckout(
  /** Null: no account (the Mac app by itself). Dodo asks for their email and sends the license key there. */
  user: { id: string; email: string; name: string } | null,
  origin: string,
  code?: string | null,
  plan: SalePlan = "individual",
  /** Where to go after paying or giving up, instead of the usual pages (paths on this site). */
  to?: { done: string; cancel: string } | null,
): Promise<{ url: string; tier: Tier } | null> {
  const tier = tierOf(plan);
  const productId = productIds[tier.id];
  if (!productId) throw new Error(`No Dodo product ID set for the ${tier.id} tier`);

  const open = (codes: string[]) =>
    dodo<{ session_id: string; checkout_url: string | null }>("/checkouts", {
      method: "POST",
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        ...(user ? { customer: { email: user.email, name: user.name || user.email } } : {}),
        // An upgrade is for someone already set up: back to their team page. Everyone else: onboarding.
        return_url: to
          ? `${origin}${to.done}`
          : plan === "mac" ? `${origin}/mac/thanks` : plan === "upgrade" ? `${origin}/dashboard/team?checkout=done` : `${origin}/onboarding?checkout=done`,
        cancel_url: to ? `${origin}${to.cancel}` : plan === "mac" ? `${origin}/mac` : `${origin}/pricing`,
        metadata: { ...(user ? { user_id: user.id } : {}), tier: tier.id },
        ...(codes.length ? { discount_codes: codes } : {}),
      }),
    });
  // A code from a "Buy" link is applied for them. If Dodo rejects it (expired, not created yet),
  // open checkout without it rather than failing; they can still type a code there.
  let session;
  try {
    session = await open(code ? [code] : []);
  } catch (err) {
    if (!code) throw err;
    console.warn(`Discount code ${code} was not accepted; opening checkout without it`, err);
    session = await open([]);
  }
  if (!session.checkout_url) throw new Error("Dodo returned no checkout URL");
  return { url: session.checkout_url, tier };
}

type DodoPayment = {
  payment_id: string;
  status?: string | null;
  total_amount?: number;
  currency?: string;
  metadata?: Record<string, unknown> | null;
  product_cart?: { product_id: string; quantity: number }[] | null;
  customer?: { email?: string | null } | null;
};

/** Saves a successful payment as a purchase. Ignores payments that aren't for Showthrough access. */
export async function recordPayment(payment: DodoPayment) {
  await ensureSchema();
  let userId = typeof payment.metadata?.user_id === "string" ? payment.metadata.user_id : null;
  // Fallback: match the account by the email used at checkout.
  if (!userId && payment.customer?.email) {
    const { rows } = await pool.query<{ id: string }>('select id from "user" where lower(email) = lower($1) limit 1', [payment.customer.email]);
    userId = rows[0]?.id ?? null;
  }
  const productId = payment.product_cart?.[0]?.product_id ?? "";
  const tier = tierForProduct(productId) ?? (typeof payment.metadata?.tier === "string" ? (payment.metadata.tier as TierId) : null);
  if (!userId || !tier || !tiers.some((t) => t.id === tier)) {
    // The Mac app can be bought without an account: nothing to save then (Dodo holds the license).
    if (tier !== "mac") console.warn("Dodo payment without a Showthrough user or product", payment.payment_id);
    return false;
  }
  // Early buyers ($29 and $39) get every future version; later buyers get the version available today.
  const updatesUntil = tiers.find((t) => t.id === tier)?.updates.startsWith("Lifetime") ? null : WORKER_VERSION;
  const inserted = await pool.query(
    `insert into purchase (payment_id, user_id, tier, product_id, amount, currency, updates_until)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (payment_id) do nothing`,
    [payment.payment_id, userId, tier, productId, payment.total_amount ?? 0, payment.currency ?? "USD", updatesUntil],
  );
  // Counted once, the first time this payment is saved (the webhook and the return page can both get here).
  if (inserted.rowCount) {
    purchasesChanged.emit();
    const buyer = userId;
    after(() =>
      track(buyer, "purchased", { tier, revenue: (payment.total_amount ?? 0) / 100, currency: payment.currency ?? "USD" }, payment.payment_id),
    );
  }
  return true;
}

export async function markRefunded(paymentId: string) {
  await ensureSchema();
  await pool.query("update purchase set status = 'refunded', updated_at = now() where payment_id = $1", [paymentId]);
  purchasesChanged.emit();
}

/**
 * When a buyer lands back from checkout, ask Dodo directly whether their payment went
 * through, so access opens straight away instead of waiting for the webhook.
 */
export async function syncPayment(paymentId: string, userId: string) {
  const payment = await dodo<DodoPayment>(`/payments/${encodeURIComponent(paymentId)}`);
  if (payment.metadata?.user_id !== userId) return false;
  if (payment.status !== "succeeded") return false;
  return recordPayment(payment);
}

/** Checks a Dodo webhook signature (Standard Webhooks format). */
export function verifyWebhook(body: string, headers: Headers): boolean {
  const secret = process.env.DODO_WEBHOOK_KEY;
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!secret || !id || !timestamp || !signatures) return false;

  // Reject old or future-dated deliveries (5 minutes either way).
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;

  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest();
  return signatures.split(" ").some((part) => {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) return false;
    const given = Buffer.from(value, "base64");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** For the marketing pages: how many have sold and what's on sale now. Never throws. */
export async function currentOffer(): Promise<{ sold: number; tier: Tier | null; price: number }> {
  let sold = 0;
  try {
    sold = await soldCount();
  } catch (err) {
    console.error("Could not count purchases", err);
  }
  const tier = tierOf("individual");
  return { sold, tier, price: tier.price };
}

// ---- Mac license keys ----------------------------------------------------------------------
// Individual, Team, Upgrade and Business purchases come with a Dodo license key (Dodo emails it). We don't
// store keys: the Mac licenses page asks Dodo for them, with how many Macs each one is on.

/** Purchases that come with a Mac license key. Older purchases get theirs when the Mac app launches. */
export const MAC_KEY_TIERS: string[] = ["individual", "team", "upgrade", ...BUSINESS_TIERS, "mac", "mac_early", "mac_appsumo", "mac_appsumo_ind", "mac_appsumo_up"];

/** The free Mac license this account can still claim (it bought before plans came with one), or null. */
export type MacClaim = "mac_early" | "mac_appsumo" | "mac_appsumo_ind" | "mac_appsumo_up";
export function macClaimFor(purchases: Purchase[]): MacClaim | null {
  const has = (tier: string) => purchases.some((p) => p.tier === tier);
  if (has("mac_early") || has("mac_appsumo") || has("mac_appsumo_up")) return null;
  // AppSumo Individual (3 Macs) who has since upgraded to Team on AppSumo: the 2 more Macs.
  if (has("mac_appsumo_ind")) return has("appsumo_team") && productIds.mac_appsumo_up ? "mac_appsumo_up" : null;
  // Early buyers first: they get more Macs than AppSumo.
  if (purchases.some((p) => MAC_CLAIMS[p.tier] === "mac_early")) return productIds.mac_early ? "mac_early" : null;
  if (purchases.some((p) => MAC_CLAIMS[p.tier] === "mac_appsumo")) return productIds.mac_appsumo ? "mac_appsumo" : null;
  if (purchases.some((p) => MAC_CLAIMS[p.tier] === "mac_appsumo_ind")) return productIds.mac_appsumo_ind ? "mac_appsumo_ind" : null;
  return null;
}

/**
 * Opens a $0 checkout for an earlier buyer's free Mac license. Each claim gets its own 100% code
 * that works once, on that product only, for two hours: a forwarded link can't be used twice.
 */
export async function createMacClaim(user: { id: string; email: string; name: string }, origin: string): Promise<string | null> {
  const tier = macClaimFor(await getPurchases(user.id));
  if (!tier) return null;
  const productId = productIds[tier]!;
  const discount = await dodo<{ code: string }>("/discounts", {
    method: "POST",
    body: JSON.stringify({
      amount: 10000, // basis points: 100%
      type: "percentage",
      usage_limit: 1,
      restricted_to: [productId],
      expires_at: new Date(Date.now() + 2 * 3600_000).toISOString(),
      name: `Mac license claim for ${user.email}`,
    }),
  });
  const session = await dodo<{ checkout_url: string | null }>("/checkouts", {
    method: "POST",
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: { email: user.email, name: user.name || user.email },
      discount_codes: [discount.code],
      return_url: `${origin}/dashboard/mac?checkout=done`,
      cancel_url: `${origin}/dashboard/mac`,
      metadata: { user_id: user.id, tier },
    }),
  });
  return session.checkout_url;
}

/**
 * A Mac-only purchase, looked up by its payment (for the page shown after checkout, which needs
 * no account): whether it was paid, the buyer's email and their license key once Dodo has made it.
 */
export async function macPurchase(paymentId: string): Promise<{ paid: boolean; email: string | null; key: string | null } | null> {
  type Payment = DodoPayment & { customer?: { email?: string | null; customer_id?: string } | null };
  const payment = await dodo<Payment>(`/payments/${encodeURIComponent(paymentId)}`);
  if (tierForProduct(payment.product_cart?.[0]?.product_id ?? "") !== "mac") return null;
  const email = payment.customer?.email ?? null;
  if (payment.status !== "succeeded") return { paid: false, email, key: null };
  // Bought while signed in (or with an account's email): it also shows under Mac licenses.
  await recordPayment(payment).catch(() => false);
  let key: string | null = null;
  const customerId = payment.customer?.customer_id;
  if (customerId) {
    type Grant = { payment_id: string | null; license_key: { key: string } | null };
    const res = await dodo<{ items: Grant[] }>(`/customers/${encodeURIComponent(customerId)}/entitlement-grants?integration_type=license_key&page_size=100`).catch(() => null);
    key = res?.items?.find((g) => g.payment_id === paymentId && g.license_key)?.license_key?.key ?? null;
  }
  return { paid: true, email, key };
}

export type MacLicense = { paymentId: string; tier: TierId; key: string | null; used: number; limit: number | null; status: string };

export async function macLicenses(purchases: Purchase[]): Promise<MacLicense[]> {
  const keyed = purchases.filter((p) => MAC_KEY_TIERS.includes(p.tier));
  if (!keyed.length) return [];
  // The Dodo customer, from any of their payments.
  type Grant = { payment_id: string | null; license_key: { key: string; status: string; activations_used: number; activations_limit: number | null } | null };
  const payment = await dodo<{ customer?: { customer_id?: string } }>(`/payments/${encodeURIComponent(keyed[0].payment_id)}`);
  const customerId = payment.customer?.customer_id;
  const grants: Grant[] = [];
  if (customerId) {
    const res = await dodo<{ items: Grant[] }>(`/customers/${encodeURIComponent(customerId)}/entitlement-grants?integration_type=license_key&page_size=100`);
    grants.push(...(res.items ?? []));
  }
  return keyed.map((p) => {
    const grant = grants.find((g) => g.payment_id === p.payment_id && g.license_key);
    return {
      paymentId: p.payment_id,
      tier: p.tier as TierId,
      key: grant?.license_key?.key ?? null,
      used: grant?.license_key?.activations_used ?? 0,
      limit: grant?.license_key?.activations_limit ?? null,
      status: grant?.license_key?.status ?? "pending",
    };
  });
}
