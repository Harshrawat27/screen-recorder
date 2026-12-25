import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedPlayer } from "@/components/embed-player";
import { MEDIA_URL } from "@/lib/config";
import { getWorkspaceBySpace } from "@/lib/db";
import { showsBadge } from "@/lib/plan";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";

// The page inside an embed (<iframe>) on another website: just the player. Built once and kept for
// a minute, so a busy embed costs almost nothing to serve. Framing is allowed for this path
// only (next.config.ts).

export const revalidate = 60;
// No pages are built ahead of time; each is built the first time it's opened, then cached.
export async function generateStaticParams() {
  return [];
}

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;

type Params = { params: Promise<{ space: string; id: string }> };

type Meta = { title?: string | null; thumbnail?: string | null; kind?: string | null };

async function readMeta(base: string): Promise<Meta | null> {
  try {
    // Not "no-store": Next.js refuses that on a page it keeps, and answers with an error instead.
    const res = await fetch(`${base}/meta.json`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(2500) });
    return res.ok ? ((await res.json()) as Meta) : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { space, id } = await params;
  const title = SPACE.test(space) && ID.test(id) ? ((await readMeta(`${MEDIA_URL}/${space}/videos/${id}`))?.title ?? null) : null;
  return { title: title || "Video", robots: { index: false, follow: false } };
}

export default async function EmbedPage({ params }: Params) {
  const { space, id } = await params;
  if (!SPACE.test(space) || !ID.test(id)) notFound();
  const ws = await getWorkspaceBySpace(space).catch(() => null);
  if (!ws) notFound();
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
      <EmbedPlayer space={space} id={id} src={`${base}/${videoFileNames(meta?.thumbnail).master}`} poster={`${base}/${videoFileNames(meta?.thumbnail).thumb}`} badge={await showsBadge(ws.owner_id)} />
    </main>
  );
}
