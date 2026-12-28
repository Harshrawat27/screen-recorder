import type { LibraryVideo } from "@/components/library-ui";
import type { VideoSummary } from "@/lib/cloudflare";
import { shareLink } from "@/lib/custom-domain";
import type { Workspace } from "@/lib/db";
import { canManage, canSee, recorderOf } from "@/lib/team-access";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";
import { type Viewer, mayWatch, mediaBase } from "@/lib/watch-access";

// Turns what the Worker returns into the library's cards. Shared by the library and folder pages.

/** A video's length, "4:12". */
export function clock(sec: number | null) {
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
 * Library cards for a viewer, who's in this team: what they may change (their own recordings, or
 * everything for the admin), and the pictures and files of the locked videos they may watch.
 * `stats`: show views, comments and reactions (the workspace owner's plan includes them).
 * `downloads`: screenshots can be downloaded (paid plan).
 */
export function toLibraryVideos(
  videos: VideoSummary[],
  ws: Workspace,
  viewer: Viewer,
  stats = true,
  downloads = true,
  editing = true,
  people: { id: string; name: string }[] = [],
): LibraryVideo[] {
  // Several people's videos in one list: say whose each one is.
  const names = new Map(people.length > 1 ? people.map((p) => [p.id, p.name.trim().split(/\s+/)[0]]) : []);
  return videos.map((video) => {
    // A video with a password shows a teammate its name, and its picture once they've typed it.
    const base = mayWatch(ws, video, viewer, true) ? mediaBase(ws, video.id, video) : null;
    return {
      id: video.id,
      title: video.title || "Untitled recording",
      href: `/v/${ws.space}/${video.id}`,
      // On their own domain, the link to copy (lib/custom-domain.ts); otherwise the page's own address.
      link: ws.custom_domain && ws.custom_domain_active ? shareLink(ws, video.id, "") : undefined,
      thumb: base && `${base}/${videoFileNames(video.thumbnail).thumbSmall}`,
      src: base && `${base}/${videoFileNames(video.thumbnail).master}`,
      length: clock(video.durationSec),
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
      canManage: canManage(video, viewer.id ?? "", ws.admin_id),
      mine: recorderOf(video, ws.admin_id) === viewer.id,
      // Only the choice: who's on the list is for the popup.
      watch: { access: video.access ?? null, hasPassword: Boolean(video.hasPassword) },
      chosen: !video.access && video.visibility === "chosen",
      screenshot: isScreenshot(video),
      image: base && isScreenshot(video) ? `${base}/${SHOT_FILE}` : null,
      downloadLocked: !downloads,
      editLocked: !editing,
    };
  });
}

type Who = Pick<Viewer, "id" | "email">;

/** One person's recordings that a viewer is allowed to find in the dashboard. */
export function videosBy(videos: VideoSummary[], ws: Workspace, personId: string, viewer: Who): VideoSummary[] {
  return visibleTo(videos, ws, viewer).filter((v) => recorderOf(v, ws.admin_id) === personId);
}

/** Every recording a viewer is allowed to find (search, folders). */
export function visibleTo(videos: VideoSummary[], ws: Workspace, viewer: Who): VideoSummary[] {
  return videos.filter((v) => canSee(v, viewer.id ?? "", ws.admin_id, viewer.email));
}
