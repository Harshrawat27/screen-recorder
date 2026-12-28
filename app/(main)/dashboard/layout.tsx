import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { AdsConversionEvent, AnalyticsIdentify } from '@/components/analytics';
import { AppActions } from '@/components/app/actions';
import { PhoneTabs, PlaceLink, PlaceProvider } from '@/components/app/nav';
import { ReadyProvider } from '@/components/app/ready';
import { OrgSwitcher } from '@/components/app/org-switcher';
import { OrganizationsProvider } from '@/components/app/organizations';
import { AccountMenu } from '@/components/account-menu';
import { Sidebar } from '@/components/app/sidebar';
import { Toaster } from '@/components/app/toast';
import { TopBar } from '@/components/app/top-bar';
import { DashboardSearch } from '@/components/dashboard-search';
import { NotificationBell } from '@/components/notification-bell';
import { LogoMark } from '@/components/ui';
import { VideoUploads } from '@/components/video-upload';
import { NEW_ACCOUNT_MS } from '@/lib/ads';
import { getAccess, isSumoIndividual, ownAccess } from '@/lib/billing';
import { WORKER_VERSION } from '@/lib/cloudflare';
import { folderListOf } from '@/lib/dashboard-data';
import { foldersEnabled } from '@/lib/folders';
import { markSeen } from '@/lib/last-seen';
import { newOrganization } from '@/lib/new-organization';
import { sharedWithMe } from '@/lib/shared-folders';
import { mustSetUp, readyForDashboard } from '@/lib/onboarding';
import { featuresFor, lockOf, ownerAccess } from '@/lib/plan';
import { site } from '@/lib/site';
import { standingOf } from '@/lib/standing';
import { requireSession } from '@/lib/session';
import { firstName, getTeamContext, teamChoices, teamPeople, teamsEnabled } from '@/lib/team';
import { availableUpdate } from '@/lib/updates';

export const metadata: Metadata = { robots: { index: false } };

// The dashboard frame: the sidebar and the top bar (the same on every page, so neither is drawn
// again when the page changes), the page, and settings, which opens as a window over all of it (@settings). The sidebar is exactly the height of the window and stays
// put; only the page scrolls. On phones the sidebar becomes a bar on top and one at the bottom.
export default async function DashboardLayout({ children, settings }: { children: React.ReactNode; settings: React.ReactNode }) {
  const { user } = await requireSession();
  // "Opened today" for the admin panel; after the response, so it never slows the page.
  after(() => markSeen(user.id).catch((err) => console.error('Could not record last seen', err)));
  const [access, team] = await Promise.all([getAccess(user), getTeamContext(user)]);
  // Not ready to record yet (no Cloudflare, or no extension): the full-page setup first, except for
  // someone who came for a team or a shared folder. Their dashboard is only that (guest-home.tsx), and
  // setting up is one press away. Two pages need no Cloudflare, so they open for everyone: videos on
  // this device, and folders other people shared with them. What the frame looks like never depends on
  // the page: it's kept while pages change.
  const ready = await readyForDashboard(team);
  const path = (await headers()).get('x-pathname') ?? '';
  const offline = path === '/dashboard/offline';
  const shared = path === '/dashboard/shared' || path.startsWith('/dashboard/shared/');
  const guest = !ready && !(await mustSetUp(user, team));
  if (!ready && !offline && !shared) {
    if (!guest) redirect('/onboarding');
    if (path !== '/dashboard') redirect('/dashboard');
  }
  const member = team.role === 'member';
  // Their own organizations, plus any they're a member of.
  const [all, adding] = await Promise.all([teamChoices(user, true), newOrganization(user, team)]);
  const choices = all.map(({ ownerId, label, logo }) => ({ ownerId, label, logo }));
  // Only the admin can update the video backend (it needs their Cloudflare); members see a note.
  // Free accounts don't see it (paid features need an upgrade, not an update).
  const update = member ? null : availableUpdate(team.workspace, access.viaTeam ? await ownAccess(user) : access);
  const adminBehind = Boolean(member && team.workspace && team.workspace.worker_version < WORKER_VERSION);
  // Paid features are decided by the plan of whoever owns this organization.
  const plan = await ownerAccess(team.ownerId);
  const features = featuresFor(plan);
  const teamLock = lockOf(plan, 'team');
  const me = { id: user.id, name: user.name, image: user.image ?? null };
  const hasTeam = features.team && teamsEnabled(team.workspace);
  // Names for the top bar. Not waited for: the frame shows at once and they follow.
  const folders = folderListOf(team.workspace);
  const people = hasTeam ? teamPeople(team.ownerId).then((all) => all.map(({ id, name }) => ({ id, name }))) : Promise.resolve([]);

  return (
    <VideoUploads org={team.ownerId} locked={!features.upload} connected={Boolean(team.workspace)}>
      <ReadyProvider standing={standingOf(team.workspace, plan, member ? firstName(team.owner) : null)}>
        <AppActions
          org={team.ownerId}
          space={team.workspace?.space ?? ''}
          admin={!member}
          foldersLocked={!features.folders}
          foldersHint={foldersEnabled(team.workspace) ? undefined : member ? `${firstName(team.owner)} needs to install an update first` : 'Press Update in the sidebar to use folders'}
          teamLock={teamLock === 'upgrade' ? (isSumoIndividual(plan) ? 'upgrade-appsumo' : 'upgrade') : teamLock && 'team'}
        >
          <OrganizationsProvider current={team.ownerId} state={adding}>
            <PlaceProvider>
              <div data-ui='app' className='lg:flex'>
                <AnalyticsIdentify id={user.id} />
                {/* Google Ads "Sign-up": only for an account created in the last few minutes, once per browser. */}
                {Date.now() - new Date(user.createdAt).getTime() < NEW_ACCOUNT_MS && <AdsConversionEvent kind='signup' id={user.id} />}

                <Sidebar
                  user={user}
                  team={team}
                  choices={choices}
                  update={update}
                  adminBehind={adminBehind}
                  ready={ready}
                  guest={guest}
                  hasTeam={hasTeam}
                />

                <header className='sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-line bg-canvas pl-4 pr-2 lg:hidden'>
                  {guest && choices.length < 2 ? (
                    <span className='flex flex-1'>
                      <PlaceLink href='/dashboard' className='flex items-center gap-2.5 text-heading font-bold tracking-[-0.02em]'>
                        <LogoMark className='size-6 shrink-0' />
                        {site.name}
                      </PlaceLink>
                    </span>
                  ) : (
                    <>
                      <OrgSwitcher phone choices={choices} current={team.ownerId} admin={!member} />
                      <span className='flex-1' />
                      {!guest && <DashboardSearch compact member={member} />}
                    </>
                  )}
                  <NotificationBell phone />
                  {guest && <AccountMenu phone name={user.name} email={user.email} image={user.image} />}
                </header>

                <div className='min-w-0 flex-1 pb-20 lg:pb-0'>
                  <TopBar folders={folders} people={people} shared={sharedWithMe()} admin={!member} guest={guest} />
                  {children}
                </div>
                {!guest && <PhoneTabs me={me} />}
                {settings}
              </div>
              <Toaster tabs={!guest} />
            </PlaceProvider>
          </OrganizationsProvider>
        </AppActions>
      </ReadyProvider>
    </VideoUploads>
  );
}
