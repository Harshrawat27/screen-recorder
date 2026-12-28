// Who can see and change which recordings in a team. Plain functions (no server code), so the
// dashboard's server pages and its client components share the same rules. `ownerId` here is the
// admin's account id (Workspace.admin_id), never an organization's id.
//
//   The admin (the account owner, who connected Cloudflare) sees and manages everything.
//   Members see their own recordings, plus teammates' recordings shared with the team, plus
//   any shared with them by name. They manage only their own.
//
// From version 10, who can watch a video (lib/watch.ts) also decides who finds it: videos for anyone
// with the link, with a password or for the team show for every member; videos for people on a list
// only for members on that list. Folders are the same from version 12. Until that's chosen for a video, visibility and sharedWith below
// apply, and anyone with its link can watch it.

import { type WatchRules, onList } from "@/lib/watch";

export type Visibility = "team" | "chosen";

export type TeamVideo = {
  recordedBy?: string | null;
  visibility?: Visibility;
  sharedWith?: string[];
} & WatchRules;

/** Who made a recording. Recordings without a recorder were made by the admin. */
export const recorderOf = (video: TeamVideo, ownerId: string) => video.recordedBy || ownerId;

/** `email`: the viewer's, if confirmed. Without it, nobody is on a list. */
export function canSee(video: TeamVideo, viewerId: string, ownerId: string, email: string | null) {
  if (viewerId === ownerId || recorderOf(video, ownerId) === viewerId) return true;
  // "people" is saved with visibility "chosen" too. Without it, it's from "Who can see this", also when
  // the video follows its folder since.
  const own = video.ownAccess === undefined ? video.access : video.ownAccess;
  if (video.visibility === "chosen" && own !== "people") return (video.sharedWith ?? []).includes(viewerId);
  return video.access !== "people" || onList(email, video.accessList);
}

/** Whether someone in the team finds a folder: not one for people on a list that they aren't on. */
export const canFind = (folder: WatchRules, viewerId: string, ownerId: string, email: string | null) =>
  viewerId === ownerId || folder.access !== "people" || onList(email, folder.accessList);

export function canManage(video: TeamVideo, viewerId: string, ownerId: string) {
  return viewerId === ownerId || recorderOf(video, ownerId) === viewerId;
}
