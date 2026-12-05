// Google Ads conversion tracking. The tag loads only with the visitor's consent, through the same
// cookie banner as PostHog (components/analytics.tsx). No remarketing or ad personalisation.
//
// Conversion actions live in Google Ads under Goals → All conversions.

export const ADS_ID = "AW-18602416908";

export const ADS_LABELS = {
  /** "Sign-up": a new account, counted once per person. */
  signup: "vDkfCOmT4MEdEIy2qaZF",
  /** "Purchase": a paid checkout, with the amount paid. */
  purchase: "ekyvCJqa4sEdEIy2qaZF",
} as const;

export type AdsConversion = keyof typeof ADS_LABELS;

/** A signup counts as new for this long after the account was created. */
export const NEW_ACCOUNT_MS = 30 * 60 * 1000;

/** Whether an account was created in the last few minutes (for the one-time "Sign-up" conversion). */
export function isNewAccount(createdAt: Date | string) {
  return Date.now() - new Date(createdAt).getTime() < NEW_ACCOUNT_MS;
}
