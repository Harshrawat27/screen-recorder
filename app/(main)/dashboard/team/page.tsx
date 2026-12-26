import type { Metadata } from "next";
import { InviteButton, InviteCard } from "@/components/app/invite-card";
import { PlaceLink } from "@/components/app/nav";
import { Page } from "@/components/app/page";
import { Empty, Face } from "@/components/app/ui";
import { LibraryView } from "@/components/library-ui";
import { LockedFeature } from "@/components/locked-feature";
import { syncPayment } from "@/lib/billing";
import { foldersOf, libraryOf } from "@/lib/dashboard-data";
import { pages } from "@/lib/dashboard-pages";
import { foldersEnabled } from "@/lib/folders";
import { toLibraryVideos, visibleTo } from "@/lib/library";
import { getPersonal, personalEnabled } from "@/lib/personal";
import { featuresFor, lockOf, ownerAccess } from "@/lib/plan";
import { requireSession } from "@/lib/session";
import { getViewer } from "@/lib/watch-access";
import { firstName, getTeamContext, teamPeople, teamsEnabled } from "@/lib/team";
import { recorderOf } from "@/lib/team-access";

export const metadata: Metadata = { title: pages.team.title, robots: { index: false } };

// Watching what the team recorded, and inviting someone. Removing people and who hasn't joined yet
// are in Settings, Members.
export default async function TeamPage({ searchParams }: PageProps<"/dashboard/team">) {
  const { user } = await requireSession();
  // Back from the upgrade checkout: confirm the payment with Dodo now rather than waiting for the webhook.
  const params = await searchParams;
  if (params.checkout === "done" && typeof params.payment_id === "string") {
    await syncPayment(params.payment_id, user.id).catch((err) => console.error("Could not confirm upgrade on return", err));
  }
  const team = await getTeamContext(user);
  const member = team.role === "member";
  const ws = team.workspace;
  const access = await ownerAccess(team.ownerId);
  const lock = lockOf(access, "team");
  const features = featuresFor(access);
  const frame = (body: React.ReactNode) => <Page>{body}</Page>;

  // A paid feature. Members of a team whose admin is on the free plan get a note; admins see the
  // page as it will be, and inviting offers the upgrade.
  if (lock && member) return frame(<LockedFeature feature="team" lock={lock} member />);
  if (!ws) {
    return frame(
      member ? (
        <Empty icon="users" title={`Waiting for ${firstName(team.owner)}`}>
          The team&rsquo;s videos show up here once Cloudflare is connected.
        </Empty>
      ) : (
        <Empty icon="cloud" title="Connect Cloudflare first">
          Your team records into your Cloudflare.
        </Empty>
      ),
    );
  }
  if (!teamsEnabled(ws)) {
    return frame(
      <Empty icon="refresh-cw" title="Update to add your team">
        {member ? `Ask ${firstName(team.owner)} to press Update.` : "Press Update in the sidebar. It takes about 30 seconds and keeps everything as it is."}
      </Empty>,
    );
  }

  const [people, library, folders, later, viewer] = await Promise.all([
    teamPeople(team.ownerId),
    libraryOf(ws),
    foldersOf(ws),
    personalEnabled(ws) ? getPersonal(ws, user.id, "watch_later") : null,
    getViewer(),
  ]);
  const others = people.filter((p) => p.id !== user.id);
  const seen = visibleTo(library.videos, ws, viewer).filter((v) => recorderOf(v, ws.owner_id) !== user.id);
  const count = (id: string) => seen.filter((v) => recorderOf(v, ws.owner_id) === id).length;

  if (!others.length) {
    return frame(
      <Empty icon="users" title="Your team’s videos show up here" action={<InviteButton />}>
        Everyone records with their own account, into your Cloudflare.
      </Empty>,
    );
  }
  return frame(
    <>
      <ul className="mb-8 grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-3">
        {others.map((p) => (
          <li key={p.id}>
            <PlaceLink href={`/dashboard/team/${encodeURIComponent(p.id)}`} className="flex items-center gap-3 rounded-card border border-line p-3.5 transition-colors duration-75 hover:border-line-strong">
              <Face name={p.name} image={p.image} size="lg" />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block text-small text-muted">
                  {count(p.id)} video{count(p.id) === 1 ? "" : "s"}
                </span>
              </span>
            </PlaceLink>
          </li>
        ))}
        {!member && (
          <li>
            <InviteCard />
          </li>
        )}
      </ul>
      <LibraryView
        heading={<h2 className="text-heading">New from the team</h2>}
        folderOptions={folders.map((f) => ({ id: f.id, name: f.name }))}
        foldersEnabled={foldersEnabled(ws)}
        foldersLocked={!features.folders}
        space={ws.space}
        watchLater={later?.filter((i) => i.space === ws.space).map((i) => i.videoId)}
        videos={toLibraryVideos(seen, ws, viewer, features.comments, features.screenshotDownload, features.editor, people)}
        team={{ people: people.map(({ id, name, email, image }) => ({ id, name, email, image })), ownerId: team.ownerId }}
        empty={
          <Empty icon="video" title="Nothing yet">
            What your team records shows up here.
          </Empty>
        }
      />
    </>,
  );
}
