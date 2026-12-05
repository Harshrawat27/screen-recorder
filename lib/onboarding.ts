import { cookies } from "next/headers";
import type { TeamContext } from "@/lib/team";

// Onboarding (/onboarding): nobody sees the dashboard until they can record, meaning
// Cloudflare is connected (theirs, or their team admin's) and their Chrome extension is linked.
// The dashboard layout sends anyone who isn't there yet to /onboarding, which picks up at the
// step they still need.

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

/** Whether the dashboard can open: set up, or set up except for an extension they chose to skip. */
export async function readyForDashboard(team: Pick<TeamContext, "role" | "workspace" | "extensionConnected">) {
  const step = setupStep(team);
  return step === "ready" || (step === "extension" && (await skippedExtension()));
}
