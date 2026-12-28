import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Page } from "@/components/app/page";
import { Empty, btn } from "@/components/app/ui";
import { Picture, cardMeta, cardTitle, videoGrid } from "@/components/app/video-card";
import { Opened, SharedBy } from "@/components/shared-with-me";
import { folderAccess, folderPath, inFolder } from "@/lib/folder-access";
import { clock } from "@/lib/library";
import { datesIn } from "@/lib/page-look";
import { requireSession } from "@/lib/session";
import { sharedWithMe } from "@/lib/shared-folders";
import { videoFileNames } from "@/lib/video-files-names";
import { mediaBase } from "@/lib/watch-access";

// A folder someone shared with you, in the dashboard and in our own theme. Only for watching: nothing
// here renames, moves or adds. Who may open it is checked each time, like on the folder's own page.

export const metadata: Metadata = { title: "Shared folder", robots: { index: false } };

export default async function SharedFolderPage({ params }: PageProps<"/dashboard/shared/[space]/[id]">) {
  const { space, id } = await params;
  await requireSession();
  const access = await folderAccess(space, id);
  if (!access.ok) {
    // With a password the folder's own page asks for it.
    if (access.reason === "password") redirect(folderPath(space, id));
    return (
      <Page>
        {access.reason === "unavailable" ? (
          <Empty icon="folder" title="This folder didn’t open">
            Try again in a moment.
          </Empty>
        ) : (
          <Empty
            icon="folder"
            title="You can’t open this folder"
            action={
              <Link href="/dashboard/shared" className={btn("secondary")}>
                Shared with me
              </Link>
            }
          >
            It was deleted, or it isn’t shared with you any more.
          </Empty>
        )}
      </Page>
    );
  }
  const { ws, folder, videos, member } = access;
  // Their own organization's folders are in its list, not here.
  if (member) redirect(folderPath(space, id));
  const [dated, item] = await Promise.all([datesIn(ws, id), sharedWithMe().then((all) => all.find((i) => i.space === space && i.id === id))]);
  return (
    <Page>
      <Opened space={space} id={folder.id} />
      {item && <SharedBy by={item.by} className="mb-4 sm:hidden" />}
      {videos.length ? (
        <ul className={videoGrid}>
          {videos.map((video) => (
            <li key={video.id} className="min-w-0">
              <Link href={inFolder(space, video.id, id)} prefetch={false} className="block rounded-card">
                <Picture src={video.ready ? `${mediaBase(ws, video.id, video)}/${videoFileNames(video.thumbnail).thumbSmall}` : null} length={clock(video.durationSec)} />
                <span className={cardTitle}>{video.title || "Untitled recording"}</span>
                {dated(video.id) && video.createdAt && <span className={cardMeta}>{new Date(video.createdAt).toLocaleDateString("en-US", { day: "numeric", month: "short" })}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon="folder" title="This folder is empty">
          Its videos show up here once there are any.
        </Empty>
      )}
    </Page>
  );
}
