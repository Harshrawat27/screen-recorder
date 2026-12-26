// An organization's id. Everyone's first organization uses their account id, so everything saved
// before organizations existed (videos, links, invites, cookies) still points at it. Ones added
// later (Business plan) have an id of their own that starts with "org_", which no account id does.
// Safe to import anywhere.

export const ADDED = "org_";

/** An organization added on the Business plan, not someone's first one. */
export const isAdded = (orgId: string) => orgId.startsWith(ADDED);
