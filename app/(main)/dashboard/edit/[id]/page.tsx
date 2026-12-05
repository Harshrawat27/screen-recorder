import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState, emptyIcon } from "@/components/dashboard-ui";
import { VideoEditor } from "@/components/video-editor";
import { MEDIA_URL } from "@/lib/config";
import { ownerFeatures } from "@/lib/plan";
import { isScreenshot } from "@/lib/screenshots";
import { requireSession } from "@/lib/session";
import { getTeamContext } from "@/lib/team";
import { canManage } from "@/lib/team-access";
import { VIDEO_ID, getVideo } from "@/lib/video-files";
import { videoFileNames } from "@/lib/video-files-names";

export const metadata: Metadata = { title: "Edit video", robots: { index: false } };

// The video editor (paid plan): trim, cut and pick the cover. The work happens in the browser
// (components/video-editor.tsx, lib/edit-video.ts); this page checks who may edit and loads the
// video's details from its meta.json.

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!VIDEO_ID.test(id)) notFound();
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const ws = team.workspace;
  const icon = emptyIcon(<path d="M6 4v16M18 4v16M6 12h12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />);
  const message = (title: string, body: string) => (
    <main className="px-5 py-8 sm:px-10 sm:py-10">
      <EmptyState icon={icon} title={title} body={body} />
    </main>
  );
  if (!ws) return message("Connect Cloudflare first", "Your videos live in your own Cloudflare. Connect it from your library.");

  if (team.role === "member") {
    const video = await getVideo(ws, id).catch(() => null);
    if (!video) notFound();
    if (!canManage(video, user.id, ws.owner_id)) return message("Only whoever recorded it can edit it", "You can watch and share this video, but changes are up to the person who recorded it.");
  }

  const fileBase = `${ws.worker_url}/videos/${id}`;
  const res = await fetch(`${fileBase}/meta.json`, { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) notFound();
  const meta = (await res.json()) as { title?: string | null; durationSec?: number | null; thumbnail?: string | null; createdAt?: number | null };
  if (isScreenshot(meta)) return message("Screenshots can't be edited here", "Take a new screenshot from the extension to mark it up again.");
  if (!meta.durationSec) return message("This video isn't ready yet", "Give it a moment to finish uploading, then try again.");

  const locked = !(await ownerFeatures(team.ownerId)).editor;
  const names = videoFileNames(meta.thumbnail);
  // Read through media.showthrough.com: every version has its own file names, so caching is safe.
  const mediaBase = `${MEDIA_URL}/${ws.space}/videos/${id}`;
  // New recordings also keep the voice and the tab/system sound apart (tracks.json).
  const stems = await fetch(`${mediaBase}/tracks.json`, { cache: "no-store", signal: AbortSignal.timeout(4000) })
    .then(async (r) => (r.ok ? ((await r.json()) as { file?: unknown; tracks?: unknown }) : null))
    .then((t) =>
      t && typeof t.file === "string" && /^[A-Za-z0-9._-]{1,100}$/.test(t.file) && Array.isArray(t.tracks) && t.tracks.every((x) => typeof x === "string")
        ? { file: t.file, tracks: t.tracks as string[] }
        : null,
    )
    .catch(() => null);
  return (
    <VideoEditor
      id={id}
      locked={locked}
      title={meta.title || "Untitled recording"}
      duration={meta.durationSec}
      meta={meta}
      src={`${mediaBase}/${names.master}`}
      poster={`${mediaBase}/${names.thumb}`}
      fileBase={mediaBase}
      shareUrl={`/v/${ws.space}/${id}`}
      stems={stems}
    />
  );
}
