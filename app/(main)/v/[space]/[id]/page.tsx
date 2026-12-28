import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { VideoSocial } from "@/components/video-social";
import { FrameToEmbed } from "@/components/frame-to-embed";
import { WatchGate } from "@/components/watch-gate";
import { MEDIA_URL } from "@/lib/config";
import { site } from "@/lib/site";
import { spaceForDomain } from "@/lib/custom-domain";
import { emailConfigured } from "@/lib/email";
import { folderAccess, folderPath, inFolder } from "@/lib/folder-access";
import { ReadyProvider } from "@/components/app/ready";
import { pageLook, shownAi } from "@/lib/page-look";
import { OUR_LOOK, lightLabel, schemeOf, themeVars } from "@/lib/page-theme";
import { featuresFor, getCaptionsOff, lockOf, ownerAccess, showsBadge } from "@/lib/plan";
import { standingOf } from "@/lib/standing";
import { TEAM_VERSION, firstName, getPerson, personCached } from "@/lib/team";
import { getSession } from "@/lib/session";
import { AI_VERSION, type AiMode } from "@/lib/video-ai";
import { readAi } from "@/lib/video-ai-server";
import { getVideo, managesVideo } from "@/lib/video-files";
import { SHOT_FILE, isScreenshot } from "@/lib/screenshots";
import { videoFileNames } from "@/lib/video-files-names";
import { WATCH_VERSION } from "@/lib/watch";
import { type WatchAccess, watchAccess } from "@/lib/watch-access";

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

/** A phone's browser takes the page's own color too. */
export async function generateViewport({ params }: PageProps<"/v/[space]/[id]">): Promise<Viewport> {
  const { space, id } = await params;
  const access = await watchAccess(space, id, "manager");
  const colors = access.ok ? (await pageLook(access.ws, id)).colors : null;
  return colors ? { themeColor: colors.background, colorScheme: schemeOf(colors) } : {};
}

/** Whoever recorded it. Workers from before "Who can watch" are asked for the video itself. */
async function recorder({ ws, watch }: Extract<WatchAccess, { ok: true }>, id: string) {
  const asked = !watch.recordedBy && ws.worker_version >= TEAM_VERSION && ws.worker_version < WATCH_VERSION;
  const by = asked ? (await getVideo(ws, id).catch(() => null))?.recordedBy : watch.recordedBy;
  const person = await personCached(by || ws.admin_id).catch(() => null);
  return person && { name: person.name, image: person.image };
}

// Link previews (Slack, WhatsApp, X, iMessage): the recording's title and thumbnail. For a locked
// video they say "Private video" with a lock, also for someone who may watch: only the tab has its title.
export async function generateMetadata({ params }: PageProps<"/v/[space]/[id]">): Promise<Metadata> {
  const { space, id } = await params;
  const robots = { index: false, follow: false };
  if (!SPACE.test(space) || !ID.test(id)) return { title: "Video", robots };
  const access = await watchAccess(space, id, "manager");
  const oembed = `${site.url}/api/oembed?url=${encodeURIComponent(`${site.url}/v/${space}/${id}`)}`;
  // Pasting the link into Notion, Medium and the like embeds the player (app/api/oembed).
  const alternates = { types: { "application/json+oembed": oembed } };
  if (access.ok ? access.locked : access.reason !== "not_found") {
    const title = "Private video";
    const description = "Shared with Showthrough. Only some people can watch it.";
    const images = [{ url: `${site.url}/private-video.png`, width: 1280, height: 720 }];
    return {
      title: (access.ok && (await readMeta(access.base))?.title) || title,
      description,
      robots,
      alternates,
      openGraph: { title, description, type: "website", siteName: "Showthrough", images },
      twitter: { card: "summary_large_image", title, description, images },
    };
  }
  const base = `${MEDIA_URL}/${space}/videos/${id}`;
  const meta = await readMeta(base);
  const shot = isScreenshot(meta);
  const title = meta?.title || (shot ? "Screenshot" : "Screen recording");
  // Screenshots: the 16:9 thumbnail, which suits link previews better than the full picture.
  const image = meta?.thumbnail ? `${base}/${shot ? "thumb.jpg" : meta.thumbnail}` : undefined;
  const description = shot
    ? "A screenshot shared with Showthrough. Opens in your browser, no account needed."
    : "A screen recording shared with Showthrough. Opens in your browser, no account needed.";
  return {
    title,
    description,
    robots,
    alternates,
    openGraph: { title, description, type: shot ? "website" : "video.other", siteName: "Showthrough", images: image ? [{ url: image, width: 1280, height: 720 }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

// Short share links: /v/<space>/<id>. The video streams from media.showthrough.com,
// which fetches it from the sender's own Cloudflare account.
export default async function SharedVideoPage({ params, searchParams }: PageProps<"/v/[space]/[id]">) {
  const { space, id } = await params;
  // Opened by the extension the moment recording finished: the last seconds may still be uploading.
  const { finishing: late, folder: from } = await searchParams;
  const finishing = late !== undefined;
  if (!SPACE.test(space) || !ID.test(id)) notFound();
  // Opened on the sender's own domain (through ../domain-proxy). Signing in only works on
  // showthrough.com, so the sign-in button opens this video there.
  const domain = (await headers()).get("x-showthrough-domain");
  const onDomain = Boolean(domain && (await spaceForDomain(domain).catch(() => null)) === space);
  // Whether this person may watch it. Nothing below runs, or is sent, for anyone else.
  const access = await watchAccess(space, id, "manager");
  if (!access.ok && access.reason !== "not_found") {
    // A password works on their domain too; being signed in doesn't.
    if (onDomain && (access.reason === "sign_in" || access.reason === "not_shared")) redirect(`${site.url}/v/${space}/${id}`);
    return (
      <>
        <FrameToEmbed space={space} id={id} />
        <WatchGate space={space} id={id} reason={access.reason} team={access.watch?.access === "team"} email={access.email} emailSignIn={emailConfigured()} />
      </>
    );
  }
  // Opened from a shared folder: the way back and the videos next to it. Nothing about the folder for
  // someone who can't open it.
  const folder = typeof from === "string" && !onDomain ? await folderAccess(space, from) : null;
  const videos = folder?.ok ? folder.videos : [];
  const at = videos.findIndex((v) => v.id === id);
  const beside = (index: number) => (videos[index] ? inFolder(space, videos[index].id, String(from)) : null);
  const place = folder?.ok && at >= 0 ? { name: folder.folder.name, href: folderPath(space, folder.folder.id), here: inFolder(space, id, folder.folder.id), at: at + 1, of: videos.length, previous: beside(at - 1), next: beside(at + 1) } : null;
  const ws = access.ws;
  const base = access.ok ? access.base : `${MEDIA_URL}/${space}/videos/${id}`;
  // Read on the server so the page arrives with its title and its final layout: comments need
  // version 2 of the owner's Worker.
  // Its captions and summary come along too, so nothing moves when they appear.
  const captions = Boolean(ws && access.ok && ws.worker_version >= AI_VERSION);
  // What the sender's plan includes: comments (paid), and whether "Recorded with" shows.
  const [meta, stored, plan, badge, off] = await Promise.all([
    readMeta(base),
    captions && access.ok ? readAi(access, true) : null,
    ws ? ownerAccess(ws.owner_id) : null,
    ws ? showsBadge(ws.owner_id) : true,
    ws ? getCaptionsOff(ws.owner_id).catch(() => false) : false,
  ]);
  const features = plan && featuresFor(plan);
  // On the free plan only the sender sees the comments panel (locked: using it offers the upgrade).
  const shot = isScreenshot(meta);
  const files = videoFileNames(meta?.thumbnail);
  const viewer = ws ? (await getSession())?.user.id : undefined;
  const owner = Boolean(ws && viewer && (await managesVideo(ws, id, viewer)));
  const ownerOnFree = Boolean(ws && features && !features.comments && owner);
  // Captions: only whoever may change the video sees what's missing for them.
  const locked = plan ? lockOf(plan, "ai") : "plan";
  // Someone who may have just switched them on or off sees that at once, not in a minute.
  if (ws && owner) getCaptionsOff.clear(ws.owner_id);
  const captionsOff = ws && owner ? await getCaptionsOff(ws.owner_id).catch(() => off) : off;
  const aiMode: AiMode = shot || !ws ? "none" : locked === "plan" ? (owner ? "plan" : "none") : ws.worker_version < AI_VERSION || locked ? (owner ? "update" : "none") : captionsOff ? "none" : "on";
  const written = aiMode !== "on" || !stored ? null : owner || stored.captions || stored.status === "working" ? stored : null;
  // Its own logo, colors and parts ("Customize page"). What's off is never sent; whoever may change it
  // sees the same page, straight after a change.
  const look = ws ? await pageLook(ws, id, owner) : OUR_LOOK;
  const ai = written && shownAi(written, look.show);
  const video = (
    <VideoSocial
      // Other parts on the page: it starts again with what's sent now.
      key={Object.values(look.show).join()}
      space={space}
      id={id}
      src={`${base}/${files.master}`}
      metaUrl={`${base}/meta.json`}
      poster={`${base}/${files.thumb}`}
      finishing={finishing}
      durationSec={typeof meta?.durationSec === "number" ? meta.durationSec : null}
      title={meta?.title || null}
      description={typeof meta?.description === "string" ? meta.description : null}
      createdAt={typeof meta?.createdAt === "number" && (owner || look.show.date) ? meta.createdAt : null}
      look={look}
      lookLocked={!features?.pageLook}
      recorder={access.ok && !look.show.comments ? await recorder(access, id) : null}
      commentsOn={Boolean(ws && ws.worker_version >= 2 && (features?.comments || ownerOnFree))}
      badge={badge}
      image={shot ? `${base}/${SHOT_FILE}` : null}
      downloadLocked={!features?.screenshotDownload}
      editLocked={!features?.editor}
      aiMode={aiMode}
      ai={ai && !owner && ai.status !== "working" ? { ...ai, status: "done", again: false } : ai}
      owner={owner}
      watch={owner && access.ok ? { access: access.watch.access, hasPassword: access.watch.hasPassword } : undefined}
      folder={place}
      signInUrl={onDomain ? `${site.url}/v/${space}/${id}` : null}
      emailSignIn={emailConfigured()}
    />
  );
  // Whoever manages it may press something that needs an update or an upgrade first.
  const admin = ws && owner && viewer !== ws.admin_id ? await getPerson(ws.admin_id) : null;
  const { colors } = look;
  return (
    // Painted here on the server, so the page never shows our colors first. Only what's inside: popups
    // and menus are drawn outside this element and stay in our theme.
    <div
      data-ui="app"
      data-look={colors ? (lightLabel(colors) ? "light-label" : "dark-label") : undefined}
      style={colors ? { ...themeVars(colors), colorScheme: schemeOf(colors) } : undefined}
      className={`min-h-dvh ${colors ? "bg-canvas text-text" : ""}`}
    >
      {/* What shows when the page is pulled past its end. */}
      {colors && <style>{`html{background:${colors.background}}`}</style>}
      {!shot && <FrameToEmbed space={space} id={id} />}
      {ws && owner ? <ReadyProvider standing={standingOf(ws, await ownerAccess(ws.owner_id), admin && firstName(admin))}>{video}</ReadyProvider> : video}
    </div>
  );
}
