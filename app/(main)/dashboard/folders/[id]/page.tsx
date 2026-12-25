import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/app/page";
import { TopBar } from "@/components/app/top-bar";
import { Crumb, Empty, Notice } from "@/components/app/ui";
import { FolderMenu } from "@/components/folder-ui";
import { LibraryActions, LibraryView } from "@/components/library-ui";
import { foldersOf, libraryOf } from "@/lib/dashboard-data";
import { FOLDER_ID, foldersEnabled } from "@/lib/folders";
import { toLibraryVideos, visibleTo } from "@/lib/library";
import { getPersonal, personalEnabled } from "@/lib/personal";
import { ownerFeatures } from "@/lib/plan";
import { requireSession } from "@/lib/session";
import { getTeamContext, teamPeople, teamsEnabled } from "@/lib/team";

export const metadata: Metadata = { title: "Folder", robots: { index: false } };

export default async function FolderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!FOLDER_ID.test(id)) notFound();
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const workspace = team.workspace;
  const features = await ownerFeatures(team.ownerId);
  if (!workspace || !foldersEnabled(workspace)) notFound();

  const [folders, library, later, people] = await Promise.all([
    foldersOf(workspace),
    libraryOf(workspace),
    personalEnabled(workspace) ? getPersonal(workspace, user.id, "watch_later") : null,
    features.team && teamsEnabled(workspace) ? teamPeople(team.ownerId) : [],
  ]);
  const folder = folders.find((f) => f.id === id);
  if (!folder) notFound();
  const videos = visibleTo(library.videos, workspace, user.id).filter((v) => v.folderId === folder.id);
  const last = Math.max(0, ...videos.map((v) => v.createdAt ?? 0));

  return (
    <>
      <TopBar title={folder.name} before={<Crumb href="/dashboard" label="Library" />}>
        {/* A team's folders are shared; renaming or deleting them is for the admin. */}
        {team.role === "owner" && <FolderMenu id={folder.id} name={folder.name} videos={folder.videos} />}
        <LibraryActions />
      </TopBar>
      <Page>
        {!library.reachable && (
          <div className="mb-6">
            <Notice alert icon="triangle-alert">
              We couldn&rsquo;t reach your Cloudflare just now. Refresh in a moment.
            </Notice>
          </div>
        )}
        <LibraryView
          key={folder.id}
          heading={
            <p className="text-muted">
              {videos.length} video{videos.length === 1 ? "" : "s"}
              {last > 0 && `, newest from ${new Date(last).toLocaleDateString("en-US", { day: "numeric", month: "long" })}`}
            </p>
          }
          folderOptions={folders.map((f) => ({ id: f.id, name: f.name }))}
          foldersEnabled
          foldersLocked={!features.folders}
          scope={folder.id}
          space={workspace.space}
          watchLater={later?.filter((i) => i.space === workspace.space).map((i) => i.videoId)}
          videos={toLibraryVideos(videos, workspace, user.id, features.comments, features.screenshotDownload, features.editor, people)}
          team={people.length > 1 ? { people: people.map(({ id, name, email, image }) => ({ id, name, email, image })), ownerId: team.ownerId } : null}
          empty={
            <Empty icon="folder" title="This folder is empty">
              Open the menu on any video and choose Add to folder.
            </Empty>
          }
        />
      </Page>
    </>
  );
}
