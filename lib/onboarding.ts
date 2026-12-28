import { cookies } from "next/headers";
import { cache } from "react";
import { isAdded } from "@/lib/org-id";
import { addedOrganizations } from "@/lib/organizations";
import { hasShares } from "@/lib/shared-folders";
import { type TeamContext, getMemberships, invitesTo } from "@/lib/team";
import { getViewer } from "@/lib/watch-access";

// Onboarding (/onboarding): someone who came to record sets that up first, meaning Cloudflare is
// connected (theirs, or their team admin's) and their Chrome extension is linked. The dashboard
// layout sends them to /onboarding, which picks up at the step they still need.
//
// Someone who came for something else isn't sent there: invited to a team, on one already, or with a
// folder shared with them (mustSetUp). Their dashboard opens with that on it, and Record starts the setup.

/** Set by "Skip for now" on the extension step (not on Chrome, or only using the Mac app). */
export const SKIP_EXTENSION_COOKIE = "st_skip_ext";

export type SetupStep = "cloudflare" | "waiting-admin" | "extension" | "ready";

export function setupStep(team: Pick<TeamContext, "role" | "workspace" | "extensionConnected">): SetupStep {
  if (!team.workspace) return team.role === "member" ? "waiting-admin" : "cloudflare";
  return team.extensionConnected ? "ready" : "extension";
}

export async function skippedExtension() {
  return (await cookies()).get(SKIP_EXTENSION_COOKIE)?.value === "1";
}

/**
 * Whether the dashboard can open: set up, or set up except for an extension they chose to skip.
 * An organization someone added opens as soon as it has its storage: they know Showthrough by
 * then, and its library tells them the extension isn't connected to it yet.
 */
export async function readyForDashboard(team: Pick<TeamContext, "role" | "ownerId" | "workspace" | "extensionConnected">) {
  const step = setupStep(team);
  if (team.role === "owner" && isAdded(team.ownerId) && team.workspace) return true;
  return step === "ready" || (step === "extension" && (await skippedExtension()));
}

/** Invites waiting for whoever is signed in. Only by an email they confirmed. */
export const myInvites = cache(async () => {
  const viewer = await getViewer();
  if (!viewer.id || !viewer.email) return [];
  return invitesTo(viewer.id, viewer.email).catch((err) => {
    console.error("Could not read someone's invites", err);
    return [];
  });
});

/** For someone who isn't ready (above): whether the setup comes first, or the dashboard opens without it. */
export async function mustSetUp(user: { id: string }, team: Pick<TeamContext, "role" | "ownerId" | "workspace" | "extensionConnected">) {
  // Only the extension is left, and that step can be skipped.
  if (team.workspace) return true;
  if (team.role === "owner") {
    // One they added, whose Cloudflare was disconnected: there's only that to connect again.
    if (isAdded(team.ownerId)) return true;
    // Their own, and they have another one: they may never want to record here.
    const [memberships, added] = await Promise.all([getMemberships(user.id), addedOrganizations(user.id)]);
    if (memberships.length || added.length) return false;
  }
  const [invites, shares] = await Promise.all([myInvites(), hasShares()]);
  return !invites.length && !shares;
}
