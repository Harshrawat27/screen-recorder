import { WORKER_VERSION } from "@/lib/cloudflare";
import type { Access } from "@/lib/billing";
import type { Workspace } from "@/lib/db";

// What each version of the user's Worker adds. Shown in the "New version available" box.
export const WORKER_RELEASES: Record<number, string> = {
  2: "Comments, reactions and view counts on your videos.",
  3: "Instant search and a faster library. Deleting a video also removes its comments and views.",
  4: "Folders, and a Usage page that shows how much of Cloudflare's free plan you use.",
  5: "Recent and Watch later: find videos you watched or saved for later.",
  6: "Use your photo instead of your camera when recording.",
  7: "Team members: invite your team to record into your library, each with their own account. Live notifications: see who watched, commented on or reacted to your videos, the moment it happens.",
  8: "Replies: answer any comment on your videos, in threads.",
  9: "Import from Loom: paste your public Loom links and bring the videos into your library.",
  10: "Who can watch: put a password on a video, or keep it to your team or the people you add.",
  11: "Captions, a title, a summary and chapters for every video, written while you record.",
  12: "Folders you can share: one link for all the videos in a folder, and who can open it.",
};

/**
 * Who each version is for. "paid": only paid features (free accounts aren't shown the update box
 * for it). "free": something every account gets (fixes, recording). "required": the site needs it,
 * so everyone is asked. For now free accounts never see the box; this is here so that can be built.
 */
export const RELEASE_FOR: Record<number, "paid" | "free" | "required"> = { 2: "paid", 3: "paid", 4: "paid", 5: "paid", 6: "paid", 7: "paid", 8: "paid", 9: "paid", 10: "paid", 11: "paid", 12: "paid" };

/** Whether this account's purchase includes a given Worker version. */
export function includesVersion(access: Access, version = WORKER_VERSION) {
  if (access.free) return true;
  if (!access.purchase) return false;
  return access.purchase.updates_until === null || access.purchase.updates_until >= version;
}

export type UpdateInfo = { version: number; notes: string; included: boolean } | null;

/** A newer Worker than the one this workspace runs, if there is one. */
export function availableUpdate(workspace: Workspace | null, access: Access): UpdateInfo {
  if (!workspace || !access.paid || workspace.worker_version >= WORKER_VERSION) return null;
  return {
    version: WORKER_VERSION,
    // Everything new since the version this workspace runs, oldest first.
    notes:
      Object.entries(WORKER_RELEASES)
        .filter(([version]) => Number(version) > workspace.worker_version)
        .map(([, note]) => note)
        .join(" ") || "Improvements to your video backend.",
    included: includesVersion(access),
  };
}
