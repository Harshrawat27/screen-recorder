import Link from "next/link";
import { Page } from "@/components/app/page";
import { Empty, Rows, Section, btn } from "@/components/app/ui";
import { SetupBox, SharedList } from "@/components/shared-with-me";
import { WaitingInviteRow } from "@/components/team-ui";
import { myInvites } from "@/lib/onboarding";
import { sharedWithMe } from "@/lib/shared-folders";

// The dashboard of someone who didn't set up recording (lib/onboarding.ts, mustSetUp): the teams they're
// invited to and the folders shared with them. On a team already, and looking at their own empty account,
// there's neither: then only the way to record there too.
export async function GuestHome() {
  const [invites, items] = await Promise.all([myInvites(), sharedWithMe()]);
  if (!invites.length && !items.length)
    return (
      <Page>
        <Empty
          icon="video"
          title="Record your own videos"
          action={
            <Link href="/onboarding" className={btn("primary")}>
              Set up
            </Link>
          }
        >
          Free, kept in your own Cloudflare.
        </Empty>
      </Page>
    );
  return (
    <Page>
      <div className="mx-auto flex max-w-[720px] flex-col gap-8">
        {invites.length > 0 && (
          <Section title="Invites">
            <Rows card>
              {invites.map((invite) => (
                <WaitingInviteRow key={invite.token} invite={invite} />
              ))}
            </Rows>
          </Section>
        )}
        {items.length > 0 && (
          <Section title="Shared with me">
            <SharedList items={items} />
          </Section>
        )}
        {/* With a sidebar it's there. */}
        <SetupBox className="lg:hidden" />
      </div>
    </Page>
  );
}
