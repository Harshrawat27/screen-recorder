import type { Metadata } from "next";
import Link from "next/link";
import { AvatarEditor } from "@/components/avatar-editor";
import { PageHeader } from "@/components/dashboard-ui";
import { DisconnectCloudflare } from "@/components/disconnect-cloudflare";
import { buttonClass } from "@/components/ui";
import { avatarEnabled, getAvatar } from "@/lib/avatar";
import { pages } from "@/lib/dashboard-pages";
import { firstName, getTeamContext } from "@/lib/team";
import { requireSession } from "@/lib/session";
import { BadgeSetting } from "@/components/badge-setting";
import { AccountSettings } from "@/components/account-settings";
import { emailConfigured } from "@/lib/email";
import { getHideBadge, lockOf, ownerAccess } from "@/lib/plan";
import { DomainSetting } from "@/components/domain-setting";
import { DOMAIN_TARGET, getDomain } from "@/lib/custom-domain";

export const metadata: Metadata = { title: pages.profile.title, robots: { index: false } };

function Message({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <section className="mt-10 max-w-2xl rounded-panel border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl">{title}</h2>
      <p className="mt-2 text-muted">{body}</p>
      {action}
    </section>
  );
}

export default async function ProfilePage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const member = team.role === "member";
  const workspace = team.workspace;
  const header = (
    <>
      <PageHeader title={pages.profile.title} description={pages.profile.description} />
      <AccountSettings name={user.name} email={user.email} canChangeEmail={emailConfigured()} />
    </>
  );
  // Only the admin owns the Cloudflare connection.
  const disconnect = workspace && !member && <DisconnectCloudflare accountName={workspace.cf_account_name} email={user.email} space={workspace.space} />;

  if (!workspace) {
    return (
      <main className="px-5 py-8 sm:px-10 sm:py-10">
        {header}
        <Message
          title="Connect Cloudflare first"
          body={
            member
              ? `Your photo is kept in your team's Cloudflare, next to your videos, so you can add one once ${firstName(team.owner)} connects it.`
              : "Your photo is kept in your own Cloudflare, next to your videos, so you can add one once it's connected. Connecting is one click from your library, and we handle the rest."
          }
          action={
            <Link href="/dashboard" className={buttonClass("primary", "md", "mt-6")}>
              Go to your library
            </Link>
          }
        />
      </main>
    );
  }
  // Hiding our name on share pages is paid; free accounts see the switch, and turning it off
  // opens the upgrade popup.
  const badge = member ? null : (
    <>
      <BadgeSetting initialHidden={!lockOf(await ownerAccess(team.ownerId), "hideBadge") && (await getHideBadge(user.id).catch(() => false))} />
      <DomainSetting initial={await getDomain(user.id).catch(() => null)} target={DOMAIN_TARGET} />
    </>
  );
  if (!avatarEnabled(workspace)) {
    return (
      <main className="px-5 py-8 sm:px-10 sm:py-10">
        {header}
        <Message
          title="Update to add a photo"
          body={
            member
              ? `Profile photos come with the latest version of your team's video backend. Ask ${firstName(team.owner)}, your admin, to update.`
              : "Profile photos come with the latest version of your video backend. Press Update in the sidebar; it takes about 30 seconds and keeps everything as it is."
          }
        />
        {badge}
        {disconnect}
      </main>
    );
  }

  const avatar = await getAvatar(workspace, user.id);
  return (
    <main className="px-5 py-8 sm:px-10 sm:py-10">
      {header}
      <AvatarEditor name={user.name} email={user.email} userId={user.id} googleImage={user.image ?? null} initial={avatar} />
      {badge}
      {disconnect}
    </main>
  );
}
