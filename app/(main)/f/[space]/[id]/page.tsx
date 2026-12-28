import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { SharedFolder } from "@/components/shared-folder";
import { WatchGate } from "@/components/watch-gate";
import { emailConfigured } from "@/lib/email";
import { folderAccess, inFolder } from "@/lib/folder-access";
import { clock } from "@/lib/library";
import { folderPageLook } from "@/lib/page-look";
import { lightLabel, schemeOf, themeVars } from "@/lib/page-theme";
import { showsBadge } from "@/lib/plan";
import { byEmailOnly, isSharedWith, sharer } from "@/lib/shared-folders";
import { site } from "@/lib/site";
import { videoFileNames } from "@/lib/video-files-names";
import { isLocked } from "@/lib/watch";
import { getViewer, mediaBase } from "@/lib/watch-access";

// A folder's own link: /f/<space>/<folder>. Every video in it that this person may watch, in the
// folder's own look. Only on showthrough.com for now: ../domain-proxy sends this address back here.

type Props = PageProps<"/f/[space]/[id]">;

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { space, id } = await params;
  const access = await folderAccess(space, id);
  const colors = access.ok ? (await folderPageLook(access.ws, id)).colors : null;
  return colors ? { themeColor: colors.background, colorScheme: schemeOf(colors) } : {};
}

// Link previews. For a locked folder they say "Private folder" with a lock, also for someone who may
// open it: only the tab has its name.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { space, id } = await params;
  const robots = { index: false, follow: false };
  const access = await folderAccess(space, id);
  if (!access.ok && access.reason === "not_found") return { title: "Folder", robots };
  const card = (title: string, description: string, url?: string): Metadata => {
    const images = url ? [{ url, width: 1280, height: 720 }] : undefined;
    return {
      title,
      description,
      robots,
      openGraph: { title, description, type: "website", siteName: site.name, images },
      twitter: { card: images ? "summary_large_image" : "summary", title, description, images },
    };
  };
  if (!access.ok || access.locked) {
    const hidden = card("Private folder", "Shared with Showthrough. Only some people can open it.", `${site.url}/private-video.png`);
    return access.ok ? { ...hidden, title: access.folder.name } : hidden;
  }
  const { ws, folder, videos } = access;
  // Only a picture that everyone may see: the preview is kept by the app the link was sent in.
  const first = videos.find((v) => v.thumbnail && !isLocked(v));
  return card(
    folder.name,
    `${videos.length} video${videos.length === 1 ? "" : "s"}, shared with Showthrough. Opens in your browser, no account needed.`,
    first && `${mediaBase(ws, first.id, first)}/${videoFileNames(first.thumbnail).thumb}`,
  );
}

export default async function SharedFolderPage({ params }: Props) {
  const { space, id } = await params;
  const access = await folderAccess(space, id);
  if (!access.ok) {
    if (access.reason === "not_found") notFound();
    return <WatchGate folder space={space} id={id} reason={access.reason} team={access.folder?.access === "team"} email={access.email} emailSignIn={emailConfigured()} />;
  }
  const { ws, folder, videos, member } = access;
  const viewer = await getViewer();
  const shared = isSharedWith(folder, viewer, member);
  const [{ logo, colors }, badge, by] = await Promise.all([folderPageLook(ws, id, member), showsBadge(ws.owner_id), shared ? sharer(ws) : null]);
  return (
    // Painted here on the server, like a video's page: popups and menus stay in our theme.
    <div
      data-ui="app"
      data-look={colors ? (lightLabel(colors) ? "light-label" : "dark-label") : undefined}
      style={colors ? { ...themeVars(colors), colorScheme: schemeOf(colors) } : undefined}
      className="min-h-dvh bg-canvas text-text"
    >
      {/* What shows when the page is pulled past its end. */}
      {colors && <style>{`html{background:${colors.background}}`}</style>}
      <SharedFolder
        space={space}
        id={folder.id}
        name={folder.name}
        logo={logo}
        colors={colors}
        badge={badge}
        known={Boolean(viewer.id && viewer.email)}
        mine={by && { by, offList: byEmailOnly(folder, viewer.email ?? "") }}
        videos={videos.map((video) => ({
          id: video.id,
          title: video.title || "Untitled recording",
          href: inFolder(space, video.id, id),
          thumb: `${mediaBase(ws, video.id, video)}/${videoFileNames(video.thumbnail).thumbSmall}`,
          length: clock(video.durationSec),
        }))}
      />
    </div>
  );
}
