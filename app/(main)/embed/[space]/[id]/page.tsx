import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedPlayer } from "@/components/embed-player";
import { MEDIA_URL } from "@/lib/config";
import { type Workspace, getWorkspaceBySpace } from "@/lib/db";
import { memo } from "@/lib/memo";
import { showsBadge } from "@/lib/plan";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";
import { WATCH_VERSION } from "@/lib/watch";

// The page inside an embed (<iframe>) on another website: just the player. What it needs is kept
// in memory for a moment, so a busy embed costs almost nothing. Framing is allowed for this path
// only (next.config.ts).
//
// The page is the same for everyone, so for a locked video it has nothing about it: the browser asks
// whether this viewer may watch (components/embed-player.tsx).

export const dynamic = "force-dynamic";

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;

type Params = { params: Promise<{ space: string; id: string }> };

type Meta = { title?: string | null; thumbnail?: string | null; kind?: string | null };

const metaOf = memo(60_000, async (base: string): Promise<Meta | null> => {
  const res = await fetch(`${base}/meta.json`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
  return res.ok ? ((await res.json()) as Meta) : null;
});
const readMeta = (base: string) => metaOf(base).catch(() => null);

const lockAt = memo(10_000, async (url: string): Promise<boolean> => {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4000) });
  if (res.status === 404) return false; // still an older Worker
  if (!res.ok) throw new Error(`The Worker answered ${res.status}`);
  return ((await res.json()) as { locked?: boolean }).locked !== false;
});

/** Whether not everyone may watch it. If the Worker doesn't say, the browser finds out. */
async function isLocked(ws: Workspace, id: string) {
  if (ws.worker_version < WATCH_VERSION) return false;
  return lockAt(`${ws.worker_url}/lock/${id}`).catch(() => true);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { space, id } = await params;
  const robots = { index: false, follow: false };
  const ws = SPACE.test(space) && ID.test(id) ? await getWorkspaceBySpace(space).catch(() => null) : null;
  if (!ws) return { title: "Video", robots };
  if (await isLocked(ws, id)) return { title: "Private video", robots };
  return { title: (await readMeta(`${MEDIA_URL}/${space}/videos/${id}`))?.title || "Video", robots };
}

export default async function EmbedPage({ params }: Params) {
  const { space, id } = await params;
  if (!SPACE.test(space) || !ID.test(id)) notFound();
  const ws = await getWorkspaceBySpace(space).catch(() => null);
  if (!ws) notFound();
  if (await isLocked(ws, id)) {
    return (
      <main data-ui="app" data-lights="off" className="h-dvh overflow-hidden bg-black">
        <EmbedPlayer space={space} id={id} open={null} badge={await showsBadge(ws.owner_id)} />
      </main>
    );
  }
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  const meta = await readMeta(base);
  if (isScreenshot(meta)) {
    return (
      <main data-ui="app" data-lights="off" className="grid h-dvh place-items-center overflow-hidden bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element -- served from the sender's own Cloudflare */}
        <img src={`${base}/${SHOT_FILE}`} alt={meta?.title || "Screenshot"} className="max-h-full max-w-full object-contain" />
      </main>
    );
  }
  return (
    <main data-ui="app" data-lights="off" className="h-dvh overflow-hidden bg-black">
      <EmbedPlayer space={space} id={id} open={{ src: `${base}/${videoFileNames(meta?.thumbnail).master}`, poster: `${base}/${videoFileNames(meta?.thumbnail).thumb}` }} badge={await showsBadge(ws.owner_id)} />
    </main>
  );
}
