import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StudioEditor } from "@/components/studio-editor";
import { VideoEditor } from "@/components/video-editor";
import { Empty, btn } from "@/components/app/ui";
import { editAccess } from "@/lib/edit-access";
import { ownerFeatures } from "@/lib/plan";
import { isScreenshot } from "@/lib/screenshots";
import { requireSession } from "@/lib/session";
import { petAllowed } from "@/lib/pet-access";
import { videoFileNames } from "@/lib/video-files-names";
import { filesPath, mediaBase as filesBase, currentWatchRules } from "@/lib/watch-access";

export const metadata: Metadata = { title: "Edit video", robots: { index: false } };

// The video editor (paid plan), full screen: trim, cut, mute parts and pick the cover. The work
// happens in the browser (components/video-editor.tsx, lib/edit-video.ts); this page checks who
// may edit and loads the video's details.

function Message({ title, body }: { title: string; body: string }) {
  return (
    <main data-ui="app" className="grid min-h-dvh place-items-center">
      <Empty icon="video" title={title} action={<Link href="/dashboard" className={btn("secondary")}>Back to the library</Link>}>
        {body}
      </Empty>
    </main>
  );
}

export default async function EditorPage({ params }: { params: Promise<{ space: string; id: string }> }) {
  const { space, id } = await params;
  const { user } = await requireSession();
  const access = await editAccess(user.id, space, id);
  if (!access.ok) {
    if (access.status === 403) return <Message title="You can't edit this video" body={access.error} />;
    notFound();
  }
  const { ws } = access;

  // Whoever may edit it may watch it. The pass for a locked video lasts a working day here.
  const watch = await currentWatchRules(ws.space, id).catch(() => null);
  if (!watch) return <Message title="Your Cloudflare didn’t answer" body="Try again in a moment." />;
  const mediaBase = filesBase(ws, id, watch, 12);
  const res = await fetch(`${ws.worker_url}/${filesPath(ws, id, watch, 12)}/meta.json`, { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) notFound();
  const meta = (await res.json()) as { title?: string | null; durationSec?: number | null; thumbnail?: string | null; createdAt?: number | null; kind?: string };
  if (isScreenshot(meta)) return <Message title="Screenshots can't be edited here" body="Take a new screenshot from the extension to mark it up again." />;
  if (!meta.durationSec) return <Message title="This video isn't ready yet" body="Give it a moment to finish uploading, then try again." />;

  const locked = !(await ownerFeatures(ws.owner_id)).editor;
  // Made in Studio mode: edited again in the Studio editor, from the originals kept next to it.
  if (meta.kind === "studio") {
    const saved = await fetch(`${mediaBase}/studio.json`, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(4000) }).catch(() => null);
    if (saved?.ok) {
      if (locked) return <Message title="Editing comes with the paid plan" body="Upgrade to edit this Studio video again." />;
      return <StudioEditor source={{ kind: "cloud", base: mediaBase, space: ws.space, id }} watermark={false} initialTitle={meta.title || undefined} pet={petAllowed(user.email)} />;
    }
  }
  const names = videoFileNames(meta.thumbnail);
  // New recordings also keep the voice and the tab/system sound apart (tracks.json).
  const stems = await fetch(`${mediaBase}/tracks.json`, { cache: "no-store", signal: AbortSignal.timeout(4000) })
    .then(async (r) => (r.ok ? ((await r.json()) as { file?: unknown; tracks?: unknown }) : null))
    .then((t) =>
      t && typeof t.file === "string" && /^[A-Za-z0-9._-]{1,100}$/.test(t.file) && Array.isArray(t.tracks) && t.tracks.every((x) => typeof x === "string")
        ? { file: t.file, tracks: t.tracks as string[] }
        : null,
    )
    .catch(() => null);

  // Read through media.showthrough.com: every version has its own file names, so caching is safe.
  return (
    <VideoEditor
      id={id}
      space={ws.space}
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
