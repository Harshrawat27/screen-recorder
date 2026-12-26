// The price ladder. Safe to import anywhere (no secrets): the Dodo product IDs live in
// environment variables and are only read on the server, in lib/billing.ts.
//
//   $29  the first buyers (closed)
//   $39  the old lifetime plan (closed; it came with teams)
//   Now on sale, each paid once with every future update:
//   $39  Individual: every feature but team members, 3 Mac licenses
//   $79  Team: every feature with unlimited team members, 7 Mac licenses
//   $40  Upgrade: Individual to Team (4 more Mac licenses), offered only to Individual buyers
//   $199 Business: everything in Team, with unlimited organizations, 30 Mac licenses. Team and
//        Individual buyers pay only the difference ($120, $160).
//   $19  Mac: the Mac app only (1 Mac license), sold on /mac. No paid features on the website.
//
// Everyone who bought before Individual and Team existed (the $29 and old $39 plans, AppSumo)
// keeps unlimited team members. The tier ids are stored on every purchase, so old ones stay.

/**
 * "mac_early" and "mac_appsumo": free Mac license keys claimed from the dashboard by people who
 * bought before Mac licenses came with plans ($29 and old $39 buyers, and AppSumo).
 */
export type TierId = "first20" | "first100" | "launch" | "individual" | "team" | "upgrade" | BusinessTier | "mac" | "mac_early" | "mac_appsumo" | "mac_appsumo_ind" | "mac_appsumo_up";
/** Business: the whole price, or the difference for someone who has Team or Individual. */
export type BusinessTier = "business" | "business_from_team" | "business_from_individual";
/** The plans on sale now. */
export type SalePlan = "individual" | "team" | "upgrade" | BusinessTier | "mac";

// The end of Black Friday in US Pacific time. Only the India offer still reads it (it ended with the sale).
export const EARLY_ENDS = "2026-11-27T23:59:59-08:00";
export const EARLY_ENDS_LABEL = "Black Friday, 27 November, 11:59 PM PT";
export const EARLY_ENDS_SHORT = "27 Nov";
/** Individual: every feature but team members. */
export const LIFETIME_PRICE = 39;
export const INDIVIDUAL_PRICE = LIFETIME_PRICE;
/** Team: every feature, unlimited team members. */
export const TEAM_PRICE = 79;
/** Individual to Team. */
export const UPGRADE_PRICE = TEAM_PRICE - INDIVIDUAL_PRICE;
/** Business: everything in Team, with unlimited organizations. */
export const BUSINESS_PRICE = 199;
/** Team (and the early $29 and $39 plans, which have Team's features) to Business. */
export const BUSINESS_FROM_TEAM_PRICE = BUSINESS_PRICE - TEAM_PRICE;
/** Individual to Business. */
export const BUSINESS_FROM_INDIVIDUAL_PRICE = BUSINESS_PRICE - INDIVIDUAL_PRICE;
/** Mac: the Mac app by itself (/mac). */
export const MAC_PRICE = 19;
/** Where the Mac app downloads from (NEXT_PUBLIC_MAC_DOWNLOAD_URL can point it elsewhere). */
export const MAC_DOWNLOAD_URL: string = process.env.NEXT_PUBLIC_MAC_DOWNLOAD_URL || "https://download.showthrough.com/Showthrough.dmg";
/** When the Mac app launches (the countdown on the home and pricing pages ends here). */
export const MAC_LAUNCH = "2026-12-20T17:00:00+05:30";
/** The prices shown struck through next to the real ones. */
export const WAS_PRICE = { individual: 59, team: 99 } as const;
/** Mac licenses each plan comes with (one license key; this many Macs can use it). */
const PLAN_MACS = { individual: 3, team: 7, business: 30 };
export const MACS = {
  ...PLAN_MACS,
  upgrade: PLAN_MACS.team - PLAN_MACS.individual,
  business_from_team: PLAN_MACS.business - PLAN_MACS.team,
  business_from_individual: PLAN_MACS.business - PLAN_MACS.individual,
  mac: 1,
  mac_early: 7,
  mac_appsumo: 5,
  mac_appsumo_ind: 3,
  mac_appsumo_up: 2,
};
/** Plans that can't add team members. Every other paid plan can (old ones included). */
export const NO_TEAM_TIERS: string[] = ["individual", "appsumo_individual"];
export const BUSINESS_TIERS: string[] = ["business", "business_from_team", "business_from_individual"];
/** Plans that are only a Mac license: they don't unlock the website's paid features. */
export const MAC_ONLY_TIERS: string[] = ["mac", "mac_early", "mac_appsumo", "mac_appsumo_ind", "mac_appsumo_up"];
/** Plans that came without a Mac license, and the free one each can claim: $29 and old $39 buyers 7 Macs, AppSumo 3. */
export const MAC_CLAIMS: Record<string, "mac_early" | "mac_appsumo" | "mac_appsumo_ind"> = {
  first20: "mac_early",
  first100: "mac_early",
  appsumo: "mac_appsumo", // AppSumo codes: 5 Macs
  appsumo_team: "mac_appsumo", // AppSumo Team license: 5 Macs
  appsumo_individual: "mac_appsumo_ind", // AppSumo Individual license: 3 Macs (+2 on upgrade)
};

export type Tier = {
  id: TierId;
  name: string;
  price: number;
  updates: string;
  note: string;
};

export const tiers: Tier[] = [
  { id: "first20", name: "First buyers", price: 29, updates: "Lifetime updates", note: "Closed." },
  { id: "first100", name: "Lifetime", price: LIFETIME_PRICE, updates: "Lifetime updates", note: "One payment. Every future update included." },
  { id: "launch", name: "After the Mac app", price: TEAM_PRICE, updates: "Future updates may be paid", note: "Never sold." },
  { id: "individual", name: "Individual", price: INDIVIDUAL_PRICE, updates: "Lifetime updates", note: "Every feature for one person." },
  { id: "team", name: "Team", price: TEAM_PRICE, updates: "Lifetime updates", note: "Every feature, with your whole team." },
  { id: "upgrade", name: "Upgrade to Team", price: UPGRADE_PRICE, updates: "Lifetime updates", note: "Individual to Team." },
  { id: "business", name: "Business", price: BUSINESS_PRICE, updates: "Lifetime updates", note: "Everything in Team, with unlimited organizations." },
  { id: "business_from_team", name: "Upgrade to Business", price: BUSINESS_FROM_TEAM_PRICE, updates: "Lifetime updates", note: "Team to Business." },
  { id: "business_from_individual", name: "Upgrade to Business", price: BUSINESS_FROM_INDIVIDUAL_PRICE, updates: "Lifetime updates", note: "Individual to Business." },
  { id: "mac", name: "Mac app", price: MAC_PRICE, updates: "Lifetime updates", note: "The Mac app, on one Mac." },
  { id: "mac_early", name: "Mac app (early buyers)", price: 0, updates: "Lifetime updates", note: "Free Mac license for $29 and $39 buyers." },
  { id: "mac_appsumo", name: "Mac app (AppSumo)", price: 0, updates: "Lifetime updates", note: "Free Mac license for AppSumo buyers." },
  { id: "mac_appsumo_ind", name: "Mac app (AppSumo Individual)", price: 0, updates: "Lifetime updates", note: "Free Mac license for AppSumo Individual buyers." },
  { id: "mac_appsumo_up", name: "Mac app (AppSumo upgrade)", price: 0, updates: "Lifetime updates", note: "2 more Macs for AppSumo Individual buyers who upgrade to Team." },
];

/** Discount codes a "Buy" link may pre-apply at checkout (/buy?code=...). Create each one in Dodo. */
export const PUBLIC_CODES = ["INDIA50", "INDIA30", "XMAS30"] as const;
/** 30% off for visitors in India (components/india-sale.tsx), until `ends`. Create the code in Dodo for Individual and Team. */
export const INDIA_SALE = { code: "INDIA30", percent: 30, ends: "2026-12-15T16:00:00+05:30" } as const;
export const INDIA_CODE = "INDIA50";
/**
 * The Christmas sale, until `ends`: Individual and Team stay at $39 and $79 (then $59 and $99,
 * WAS_PRICE: change the Dodo prices and INDIVIDUAL_PRICE / TEAM_PRICE when it ends). The Mac app
 * gets `code` (30% off), applied by itself on /buy?plan=mac. A bar above the navbar shows the sale.
 */
export const XMAS_SALE = { code: "XMAS30", percent: 30, ends: "2026-12-31T23:59:59+05:30" } as const;
export const xmasOn = (now = Date.now()) => now < Date.parse(XMAS_SALE.ends);

export type TierState = "closed" | "open" | "ended" | "later";

export const earlyOpen = (now = Date.now()) => now < Date.parse(EARLY_ENDS);

/** The state of each tier: Individual, Team and Business are on sale; the old ones are closed. */
export function tierStates() {
  const open: TierId[] = ["individual", "team", "upgrade", "business", "business_from_team", "business_from_individual", "mac"];
  return tiers.map((tier) => ({ tier, state: (open.includes(tier.id) ? "open" : "closed") as TierState }));
}

export const tierOf = (id: TierId) => tiers.find((t) => t.id === id)!;

/** The tier on sale right now. */
export function openTier(): Tier | null {
  return tierStates().find((t) => t.state === "open")?.tier ?? null;
}
