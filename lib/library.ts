import type { LibraryVideo } from "@/components/library-ui";
import type { VideoSummary } from "@/lib/cloudflare";
import { MEDIA_URL } from "@/lib/config";
import { shareLink } from "@/lib/custom-domain";
import type { Workspace } from "@/lib/db";
import { canManage, canSee, recorderOf } from "@/lib/team-access";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";

// Turns what the Worker returns into the library's cards. Shared by the library and folder pages.

function duration(sec: number | null) {
  if (!sec) return null;
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function when(ms: number | null) {
  if (!ms) return "";
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * Library cards for a viewer. `viewerId` decides what they may change (their own recordings, or
 * everything for the admin); leave it out for the admin's own pages.
 */
/**
 * `stats`: show views, comments and reactions (the workspace owner's plan includes them).
 * `downloads`: screenshots can be downloaded (paid plan).
 */
export function toLibraryVideos(
  videos: VideoSummary[],
  ws: Workspace,
  viewerId: string = ws.admin_id,
  stats = true,
  downloads = true,
  editing = true,
  people: { id: string; name: string }[] = [],
): LibraryVideo[] {
  // Several people's videos in one list: say whose each one is.
  const names = new Map(people.length > 1 ? people.map((p) => [p.id, p.name.trim().split(/\s+/)[0]]) : []);
  return videos.map((video) => ({
    id: video.id,
    title: video.title || "Untitled recording",
    href: `/v/${ws.space}/${video.id}`,
    // On their own domain, the link to copy (lib/custom-domain.ts); otherwise the page's own address.
    link: ws.custom_domain && ws.custom_domain_active ? shareLink(ws, video.id, "") : undefined,
    thumb: `${MEDIA_URL}/${ws.space}/videos/${video.id}/${videoFileNames(video.thumbnail).thumbSmall}`,
    src: `${MEDIA_URL}/${ws.space}/videos/${video.id}/${videoFileNames(video.thumbnail).master}`,
    length: duration(video.durationSec),
    seconds: video.durationSec,
    when: when(video.createdAt),
    createdAt: video.createdAt,
    ready: video.ready,
    // From the Worker's database (version 2+); 0 on older Workers.
    views: video.views ?? 0,
    comments: video.comments ?? 0,
    reactions: video.reactions ?? 0,
    stats,
    folderId: video.folderId ?? null,
    recordedBy: recorderOf(video, ws.admin_id),
    by: names.get(recorderOf(video, ws.admin_id)),
    canManage: canManage(video, viewerId, ws.admin_id),
    visibility: video.visibility ?? "team",
    sharedWith: video.sharedWith ?? [],
    image: isScreenshot(video) ? `${MEDIA_URL}/${ws.space}/videos/${video.id}/${SHOT_FILE}` : null,
    downloadLocked: !downloads,
    editLocked: !editing,
  }));
}

/** One person's recordings that a viewer is allowed to find in the dashboard. */
export function videosBy(videos: VideoSummary[], ws: Workspace, personId: string, viewerId: string): VideoSummary[] {
  return videos.filter((v) => recorderOf(v, ws.admin_id) === personId && canSee(v, viewerId, ws.admin_id));
}

/** Every recording a viewer is allowed to find (search, folders). */
export function visibleTo(videos: VideoSummary[], ws: Workspace, viewerId: string): VideoSummary[] {
  return videos.filter((v) => canSee(v, viewerId, ws.admin_id));
}
