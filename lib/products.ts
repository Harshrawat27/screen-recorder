import type { BusinessTier, TierId } from "@/lib/pricing";

// The Dodo product behind each plan. The IDs are the live products and aren't secret; set the
// variables to use others (e.g. test mode). A file of its own, without the database, so the root
// layout can ask what's on sale and static pages stay static. Server only.

export const productIds: Record<TierId, string | undefined> = {
  first20: process.env.DODO_FIRSTTWENTY_PRODUCT,
  first100: process.env.DODO_FIRSTHUNDRED_PRODUCT,
  // Never sold.
  launch: undefined,
  individual: process.env.DODO_INDIVIDUAL_PRODUCT || "pdt_0NtqZWTY6lqUjvATGUHTV",
  team: process.env.DODO_TEAM_PRODUCT || "pdt_0NtqZG08kdxfSsXeIjRMr",
  upgrade: process.env.DODO_UPGRADE_PRODUCT || "pdt_0NtqZeuOaRvY6ctZDpmgX",
  // Business, and the two upgrades to it that cost only the difference. Each is a product with a
  // license key (Macs: 30, 23 and 27).
  business: process.env.DODO_BUSINESS_PRODUCT || "pdt_0NuqcUhnYnFXOjN85tVFa",
  business_from_team: process.env.DODO_BUSINESS_FROM_TEAM_PRODUCT || "pdt_0NuuOZRhTxSTIVUYwEkZL",
  business_from_individual: process.env.DODO_BUSINESS_FROM_INDIVIDUAL_PRODUCT || "pdt_0NuuOnuv2b0u6Mmc6KUPp",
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

/** Whether a Business product can be bought (its Dodo product is set). */
export const onSale = (plan: BusinessTier) => Boolean(productIds[plan]);
