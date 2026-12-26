import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { Face, OrgMark, btn } from "@/components/app/ui";
import { logoUrl } from "@/lib/organizations";
import { JoinTeamButton, SwitchAccountButton } from "@/components/team-ui";
import { getSession } from "@/lib/session";
import { getInvite, getMembership, getTeamName, teamLabel } from "@/lib/team";

export const metadata: Metadata = { title: "Join a team", robots: { index: false } };

// An invite link: /join/<token>. Sign in first, then join with one click.
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/join/${token}`)}`);
  const invite = await getInvite(token);
  const alreadyIn = Boolean(invite && (await getMembership(session.user.id, invite.ownerId)));
  // "Acme Inc." when the admin named their team, otherwise "Harsh's team".
  const label = invite ? teamLabel(invite.owner, await getTeamName(invite.ownerId).catch(() => null)) : "";
  const logo = invite ? await logoUrl(invite.ownerId).catch(() => null) : null;
  const back = `/join/${token}`;

  const wrongEmail = invite && invite.email.toLowerCase() !== session.user.email.toLowerCase();

  return (
    <FocusPage>
      {!invite ? (
        <>
          <FocusHead icon="link-2-off" title="This invite doesn’t work">
            It may have been cancelled. Ask the person who invited you for a new one.
          </FocusHead>
          <Link href="/dashboard" className={btn("primary", "lg", "mt-7 w-full")}>
            Go to your library
          </Link>
        </>
      ) : alreadyIn ? (
        <>
          <FocusHead icon="check" tone="ok" title={`You’re already in ${label}`}>
            Your recordings go to the team&rsquo;s library.
          </FocusHead>
          <Link href="/dashboard" className={btn("primary", "lg", "mt-7 w-full")}>
            Go to the library
          </Link>
        </>
      ) : (
        <>
          <div className="mb-6 flex items-center gap-3">
            <Face name={invite.owner.name} image={invite.owner.image} size="xl" />
            {logo && <OrgMark name={label} logo={logo} size="2xl" />}
          </div>
          <FocusHead title={`${invite.owner.name} invited you to ${label}`}>
            Record into one shared library. Your videos are saved in the team&rsquo;s storage, and there&rsquo;s nothing to pay.
          </FocusHead>
          <div className="mt-7">
            {wrongEmail ? (
              <>
                <p role="alert" className="mb-4 rounded-card bg-ground px-4 py-3">
                  This invite is for <span className="font-medium">{invite.email}</span>. You&rsquo;re signed in as <span className="font-medium">{session.user.email}</span>.
                </p>
                <SwitchAccountButton back={back} label={`Sign in as ${invite.email}`} />
              </>
            ) : (
              <>
                <JoinTeamButton token={invite.token} label={`Join ${label}`} />
                <p className="mt-4 text-small text-muted">Signed in as {session.user.email}. Your own library stays; you switch between them at the top left.</p>
              </>
            )}
          </div>
        </>
      )}
    </FocusPage>
  );
}
