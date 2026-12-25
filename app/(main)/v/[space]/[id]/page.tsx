import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { VideoSocial } from "@/components/video-social";
import { FrameToEmbed } from "@/components/frame-to-embed";
import { MEDIA_URL } from "@/lib/config";
import { site } from "@/lib/site";
import { getWorkspaceBySpace } from "@/lib/db";
import { spaceForDomain } from "@/lib/custom-domain";
import { emailConfigured } from "@/lib/email";
import { ownerFeatures, showsBadge } from "@/lib/plan";
import { getSession } from "@/lib/session";
import { managesVideo } from "@/lib/video-files";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";

const SPACE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ID = /^[a-z0-9]{8,64}$/;

type Meta = { title?: string | null; description?: string | null; thumbnail?: string | null; createdAt?: number | null; durationSec?: number | null; kind?: string | null };

async function readMeta(base: string): Promise<Meta | null> {
  try {
    // Not cached: a video replaced in the editor has new file names, and the old ones are gone.
    const res = await fetch(`${base}/meta.json`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    return res.ok ? ((await res.json()) as Meta) : null;
  } catch {
    return null;
  }
}

// Link previews (Slack, WhatsApp, X, iMessage): the recording's title and thumbnail.
export async function generateMetadata({ params }: PageProps<"/v/[space]/[id]">): Promise<Metadata> {
  const { space, id } = await params;
  const robots = { index: false, follow: false };
  if (!SPACE.test(space) || !ID.test(id)) return { title: "Video", robots };
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  const meta = await readMeta(base);
  const shot = isScreenshot(meta);
  const title = meta?.title || (shot ? "Screenshot" : "Screen recording");
  // Screenshots: the 16:9 thumbnail, which suits link previews better than the full picture.
  const image = meta?.thumbnail ? `${base}/${shot ? "thumb.jpg" : meta.thumbnail}` : undefined;
  const description = shot
    ? "A screenshot shared with Showthrough. Opens in your browser, no account needed."
    : "A screen recording shared with Showthrough. Opens in your browser, no account needed.";
  // Pasting the link into Notion, Medium and the like embeds the player (app/api/oembed).
  const oembed = `${site.url}/api/oembed?url=${encodeURIComponent(`${site.url}/v/${space}/${id}`)}`;
  return {
    title,
    description,
    robots,
    alternates: { types: { "application/json+oembed": oembed } },
    openGraph: { title, description, type: shot ? "website" : "video.other", siteName: "Showthrough", images: image ? [{ url: image, width: 1280, height: 720 }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

// Short share links: /v/<space>/<id>. The video streams from media.showthrough.com,
// which fetches it from the sender's own Cloudflare account.
export default async function SharedVideoPage({ params, searchParams }: PageProps<"/v/[space]/[id]">) {
  const { space, id } = await params;
  // Opened by the extension the moment recording finished: the last seconds may still be uploading.
  const finishing = (await searchParams).finishing !== undefined;
  if (!SPACE.test(space) || !ID.test(id)) notFound();
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  // Read on the server so the page arrives with its title and its final layout: comments need
  // version 2 of the owner's Worker.
  const [meta, ws] = await Promise.all([readMeta(base), getWorkspaceBySpace(space).catch(() => null)]);
  // What the sender's plan includes: comments (paid), and whether "Recorded with" shows.
  const [features, badge] = ws ? await Promise.all([ownerFeatures(ws.owner_id), showsBadge(ws.owner_id)]) : [null, true];
  // On the free plan only the sender sees the comments panel (locked: using it offers the upgrade).
  const shot = isScreenshot(meta);
  const files = videoFileNames(meta?.thumbnail);
  const viewer = ws ? (await getSession())?.user.id : undefined;
  const owner = Boolean(ws && viewer && (await managesVideo(ws, id, viewer)));
  const ownerOnFree = Boolean(ws && features && !features.comments && owner);
  // Opened on the sender's own domain (through ../domain-proxy). Signing in only works on
  // showthrough.com, so the sign-in button opens this video there.
  const domain = (await headers()).get("x-showthrough-domain");
  const onDomain = Boolean(domain && (await spaceForDomain(domain).catch(() => null)) === space);

  return (
    <div data-ui="app" className="min-h-dvh">
      {!shot && <FrameToEmbed space={space} id={id} />}
      <VideoSocial
        space={space}
        id={id}
        src={`${base}/${files.master}`}
        metaUrl={`${base}/meta.json`}
        poster={`${base}/${files.thumb}`}
        finishing={finishing}
        durationSec={typeof meta?.durationSec === "number" ? meta.durationSec : null}
        title={meta?.title || null}
        description={typeof meta?.description === "string" ? meta.description : null}
        createdAt={typeof meta?.createdAt === "number" ? meta.createdAt : null}
        commentsOn={Boolean(ws && ws.worker_version >= 2 && (features?.comments || ownerOnFree))}
        badge={badge}
        image={shot ? `${base}/${SHOT_FILE}` : null}
        downloadLocked={!features?.screenshotDownload}
        editLocked={!features?.editor}
        aiOn={Boolean(ws && ws.worker_version >= 8 && features?.ai)}
        owner={owner}
        signInUrl={onDomain ? `${site.url}/v/${space}/${id}` : null}
        emailSignIn={emailConfigured()}
      />
    </div>
  );
}
