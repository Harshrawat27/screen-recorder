import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Page } from "@/components/app/page";
import { RecordButton, TopBar } from "@/components/app/top-bar";
import { Crumb, Empty, Face, Notice } from "@/components/app/ui";
import { LibraryView } from "@/components/library-ui";
import { foldersOf, libraryOf } from "@/lib/dashboard-data";
import { foldersEnabled } from "@/lib/folders";
import { toLibraryVideos, videosBy } from "@/lib/library";
import { getPersonal, personalEnabled } from "@/lib/personal";
import { ownerFeatures } from "@/lib/plan";
import { requireSession } from "@/lib/session";
import { firstName, getTeamContext, teamPeople, teamsEnabled } from "@/lib/team";

export const metadata: Metadata = { title: "Team member", robots: { index: false } };

// One person's recordings, as the viewer is allowed to see them: everything for the admin,
// what's shared with the team (or with the viewer) for members.
export default async function TeamMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireSession();
  if (id === user.id) redirect("/dashboard");
  const team = await getTeamContext(user);
  const ws = team.workspace;
  const features = await ownerFeatures(team.ownerId);
  if (!ws || !teamsEnabled(ws) || !features.team) notFound();
  const people = await teamPeople(team.ownerId);
  const person = people.find((p) => p.id === id);
  if (!person) notFound();

  const [library, folders, later] = await Promise.all([libraryOf(ws), foldersOf(ws), personalEnabled(ws) ? getPersonal(ws, user.id, "watch_later") : null]);
  const videos = videosBy(library.videos, ws, person.id, user.id);
  const heading = (
    <div className="flex min-w-0 items-center gap-4">
      <Face name={person.name} image={person.image} size="xl" />
      <div className="min-w-0">
        <h2 className="truncate text-title">{person.name}</h2>
        <p className="truncate text-muted">{person.email}</p>
      </div>
    </div>
  );

  return (
    <>
      <TopBar title={person.name} before={<Crumb href="/dashboard/team" label="Team" />}>
        <RecordButton />
      </TopBar>
      <Page>
        {!library.reachable && (
          <div className="mb-6">
            <Notice alert icon="triangle-alert">
              We couldn&rsquo;t reach the team&rsquo;s Cloudflare just now. Refresh in a moment.
            </Notice>
          </div>
        )}
        <LibraryView
          key={person.id}
          heading={heading}
          folderOptions={folders.map((f) => ({ id: f.id, name: f.name }))}
          foldersEnabled={foldersEnabled(ws)}
          foldersLocked={!features.folders}
          space={ws.space}
          watchLater={later?.filter((i) => i.space === ws.space).map((i) => i.videoId)}
          videos={toLibraryVideos(videos, ws, user.id, true, features.screenshotDownload, features.editor)}
          team={{ people: people.map(({ id: pid, name, email, image }) => ({ id: pid, name, email, image })), ownerId: team.ownerId }}
          empty={
            <Empty icon="video" title="No videos yet">
              {team.role === "owner" ? `${firstName(person)} hasn’t recorded anything yet.` : `${firstName(person)} hasn’t shared any videos with you yet.`}
            </Empty>
          }
        />
      </Page>
    </>
  );
}
