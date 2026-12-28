import Link from "next/link";
import { Suspense } from "react";
import { AccountMenu } from "@/components/account-menu";
import { Icon } from "@/components/app/icon";
import { FolderLinks, NewFolderIcon, PlaceLink, SharedLinks, SidebarNav } from "@/components/app/nav";
import { type OrgChoice, OrgSwitcher } from "@/components/app/org-switcher";
import { Meter } from "@/components/app/ui";
import { DashboardSearch } from "@/components/dashboard-search";
import { NotificationBell } from "@/components/notification-bell";
import { SetupBox } from "@/components/shared-with-me";
import { LogoMark } from "@/components/ui";
import { UpdateBox } from "@/components/update-box";
import { folderListOf, libraryOf, storageOf } from "@/lib/dashboard-data";
import type { Workspace } from "@/lib/db";
import { videosBy } from "@/lib/library";
import { myInvites } from "@/lib/onboarding";
import { sharedWithMe } from "@/lib/shared-folders";
import { site } from "@/lib/site";
import { type Person, type TeamContext, firstName, teamPeople } from "@/lib/team";
import type { UpdateInfo } from "@/lib/updates";
import { FREE, money, size, storageCost } from "@/lib/usage";

// The left side of the dashboard, the same on every page: where you are (the organization), search,
// the five places, folders, whose Cloudflare the videos are in, and you. What comes from their
// Cloudflare fills in when it arrives, so the page never waits for it.

const aside = "hidden border-r border-line bg-ground px-2.5 pb-2.5 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col";

type Me = { id: string; name: string; email: string; image?: string | null };

export function Sidebar({
  user,
  team,
  choices,
  update,
  adminBehind,
  ready,
  guest,
  hasTeam,
}: {
  user: Me;
  team: TeamContext;
  choices: OrgChoice[];
  update: UpdateInfo;
  adminBehind: boolean;
  /** Set up to record. Before that only On this device works. */
  ready: boolean;
  /** Not set up, and here for a team or a folder someone shared: only that, and a way to set up. */
  guest: boolean;
  /** The plan has team members and the Cloudflare part supports them. */
  hasTeam: boolean;
}) {
  const member = team.role === "member";
  const ws = team.workspace;
  const me = { id: user.id, name: user.name, image: user.image ?? null };
  const top = (
    <div className="flex h-14 shrink-0 items-center gap-1 pl-0.5">
      <PlaceLink href="/dashboard" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control pl-1.5 text-heading font-bold tracking-[-0.02em]">
        <LogoMark className="size-6 shrink-0" />
        {site.name}
      </PlaceLink>
      <NotificationBell />
    </div>
  );
  if (guest) {
    return (
      <aside className={aside}>
        {top}
        {choices.length > 1 && <OrgSwitcher choices={choices} current={team.ownerId} admin={!member} />}
        <div className={`-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-4 ${choices.length > 1 ? "" : "[&>:first-child]:mt-0"}`}>
          <Suspense>
            <Shared />
          </Suspense>
        </div>
        <div className="flex shrink-0 flex-col gap-2">
          <Suspense>
            <Setup />
          </Suspense>
          <AccountMenu name={user.name} email={user.email} image={user.image} />
        </div>
      </aside>
    );
  }
  return (
    <aside className={aside}>
      {top}
      <OrgSwitcher choices={choices} current={team.ownerId} admin={!member} />
      <div className="pb-3 pt-2">
        <DashboardSearch member={member} />
      </div>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-4">
        <Suspense fallback={<SidebarNav people={[me]} canInvite={false} limited={!ready} />}>
          <Places user={me} team={team} ready={ready} hasTeam={hasTeam} />
        </Suspense>
        {ready && (
          <>
            <div className="mt-5 flex h-7 items-center pl-2 text-small font-medium text-faint">
              Folders
              <NewFolderIcon />
            </div>
            <Suspense>
              <Folders ws={ws} />
            </Suspense>
          </>
        )}
        <Suspense>
          <Shared />
        </Suspense>
      </div>

      <div className="flex shrink-0 flex-col gap-2">
        {update && <UpdateBox org={team.ownerId} {...update} />}
        {adminBehind && (
          <div className="rounded-card border border-line bg-canvas p-3">
            <p className="font-medium">A new version is out</p>
            <p className="mt-1 text-small text-muted">Ask {firstName(team.owner)} to update.</p>
          </div>
        )}
        {ws && (member ? <TheirCloudflare owner={team.owner} /> : <Suspense fallback={<Slip note="&nbsp;" />}><Storage ws={ws} /></Suspense>)}
        <AccountMenu name={user.name} email={user.email} image={user.image} />
      </div>
    </aside>
  );
}

/** You first, then the rest of the team, with how many videos you have. */
async function Places({ user, team, ready, hasTeam }: { user: { id: string; name: string; image: string | null }; team: TeamContext; ready: boolean; hasTeam: boolean }) {
  const ws = team.workspace;
  const [library, people] = await Promise.all([ws ? libraryOf(ws) : null, hasTeam ? teamPeople(team.ownerId) : []]);
  const others = people.filter((p) => p.id !== user.id).map(({ id, name, image }) => ({ id, name, image }));
  return (
    <SidebarNav
      videos={ws && library ? videosBy(library.videos, ws, user.id, { id: user.id, email: null }).length : 0}
      people={[user, ...others]}
      canInvite={team.role === "owner"}
      limited={!ready}
    />
  );
}

/** What they opened. What's waiting for them is in the bell. */
async function Shared() {
  return <SharedLinks items={(await sharedWithMe()).filter((item) => !item.fresh)} />;
}

/** With nothing else for them here, the page says this itself. */
async function Setup() {
  const [invites, items] = await Promise.all([myInvites(), sharedWithMe()]);
  return invites.length || items.length ? <SetupBox /> : null;
}

async function Folders({ ws }: { ws: Workspace | null }) {
  return <FolderLinks folders={await folderListOf(ws)} />;
}

const slip = "block rounded-card border border-line bg-canvas p-3";

function Slip({ children, note, warn = false }: { children?: React.ReactNode; note: React.ReactNode; warn?: boolean }) {
  return (
    <Link href="/dashboard/usage" className={`${slip} transition-colors duration-75 hover:border-line-strong`}>
      <span className="flex items-center gap-2 text-small font-medium">
        <Icon name="cloud" />
        Your Cloudflare
      </span>
      {children ?? <span className="mt-2.5 block h-1.5 rounded-full bg-sunken" />}
      <span className={`mt-2 block text-small ${warn ? "text-signal-text" : "text-muted"}`}>{note}</span>
    </Link>
  );
}

async function Storage({ ws }: { ws: Workspace }) {
  const storage = await storageOf(ws);
  if (!storage) return <Slip note="Your videos are kept here." />;
  const { bytes, shared } = storage;
  const over = bytes > FREE.storageBytes;
  const used = over ? `${size(bytes)}, ${money(storageCost(bytes))} a month` : bytes ? `${size(bytes)} of the free 10 GB` : "Nothing used of the free 10 GB";
  return (
    // The free 10 GB is per Cloudflare account, so organizations in the same one show the same number.
    <Slip note={shared ? `${used}, shared` : used}>
      <Meter value={over ? 100 : (bytes / FREE.storageBytes) * 100} calm={over} label="Storage used" className="mt-2.5" />
    </Slip>
  );
}

function TheirCloudflare({ owner }: { owner: Person }) {
  return (
    <div className={slip}>
      <span className="flex items-center gap-2 text-small font-medium">
        <Icon name="cloud" />
        {firstName(owner)}&rsquo;s Cloudflare
      </span>
      <span className="mt-1.5 block text-small text-muted">Your team&rsquo;s videos are kept here.</span>
    </div>
  );
}
