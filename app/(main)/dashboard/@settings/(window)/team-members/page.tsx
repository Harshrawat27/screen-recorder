import type { Metadata } from "next";
import Link from "next/link";
import { InviteButton } from "@/components/app/invite-card";
import { Face, Row, Rows, Section, btn } from "@/components/app/ui";
import { InviteRow, LeaveTeamButton, MemberMenu } from "@/components/team-ui";
import { libraryOf } from "@/lib/dashboard-data";
import { requestOrigin } from "@/lib/origin";
import { lockOf, ownerAccess } from "@/lib/plan";
import { requireSession } from "@/lib/session";
import { confirmedEmail } from "@/lib/watch";
import { type Person, firstName, getTeamContext, getTeamName, listInvites, listMembers, teamLabel, teamPeople, teamsEnabled } from "@/lib/team";
import { canSee, recorderOf } from "@/lib/team-access";

export const metadata: Metadata = { title: "Members", robots: { index: false } };

const DAY = 864e5;
function invited(at: Date, now: number) {
  const days = Math.floor((now - at.getTime()) / DAY);
  if (days < 1) return "Invited today";
  if (days < 2) return "Invited yesterday";
  return `Invited ${at.toLocaleDateString("en-US", { day: "numeric", month: "long" })}`;
}

function PersonRow({ person, you, note, videos, children }: { person: Person; you: boolean; note?: string; videos: number | null; children?: React.ReactNode }) {
  return (
    <Row
      left={<Face name={person.name} image={person.image} size="lg" />}
      title={
        <span className="block truncate">
          {person.name}
          {you && <span className="ml-1.5 font-normal text-faint">You</span>}
        </span>
      }
      note={<span className="block truncate">{person.email}</span>}
    >
      {note && <span className="mr-2 text-small text-muted">{note}</span>}
      {videos !== null && (
        <Link href={`/dashboard/team/${encodeURIComponent(person.id)}`} className={btn("quiet", "sm")}>
          {videos} video{videos === 1 ? "" : "s"}
        </Link>
      )}
      {children}
    </Row>
  );
}

// Who's on the team, who was invited, and removing people. Watching what they recorded is the
// Team page.
export default async function MembersPage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const member = team.role === "member";
  const ws = team.workspace;
  // The plan has no team members, or the Cloudflare part is too old for them: just you for now.
  const on = teamsEnabled(ws) && !lockOf(await ownerAccess(team.ownerId), "team");

  const [members, people, library, invites, origin, name] = await Promise.all([
    on ? listMembers(team.ownerId) : [],
    on ? teamPeople(team.ownerId) : [],
    on && ws ? libraryOf(ws) : { videos: [] },
    on && !member ? listInvites(team.ownerId) : [],
    requestOrigin(),
    getTeamName(team.ownerId).catch(() => null),
  ]);
  const count = (id: string) => (ws ? library.videos.filter((v) => recorderOf(v, ws.admin_id) === id && canSee(v, user.id, ws.admin_id, confirmedEmail(user))).length : 0);
  const admin = people.find((p) => p.id === team.adminId) ?? team.owner;
  // eslint-disable-next-line react-hooks/purity -- a server component: runs once per request
  const now = Date.now();

  return (
    <>
      <Section title="People" note={member ? `You’re in ${teamLabel(team.owner, name)}. You see what people share with the team or with you.` : undefined}>
        <Rows>
          <PersonRow person={admin} you={admin.id === user.id} note="Admin" videos={admin.id === user.id ? null : count(admin.id)} />
          {members.map((m) => (
            <PersonRow key={m.id} person={m} you={m.id === user.id} note={m.extensionConnected ? undefined : "Hasn’t connected the extension"} videos={m.id === user.id ? null : count(m.id)}>
              {!member && <MemberMenu org={team.ownerId} id={m.id} name={firstName(m)} videos={count(m.id)} />}
            </PersonRow>
          ))}
          {invites.map((i) => (
            <InviteRow key={i.token} org={team.ownerId} invite={{ token: i.token, email: i.email, link: `${origin}/join/${i.token}` }} sent={invited(new Date(i.createdAt), now)} />
          ))}
        </Rows>
        {!member && (
          <div className="mt-3.5">
            {ws && !teamsEnabled(ws) ? <p className="text-small text-muted">Press Update in the sidebar to invite your team.</p> : <InviteButton full />}
          </div>
        )}
      </Section>
      {member && ws && (
        <Section title="Leave">
          <Rows>
            <Row title={`Leave ${teamLabel(team.owner, name)}`} note="Your recordings stay in the team’s Cloudflare.">
              <LeaveTeamButton admin={firstName(team.owner)} ownerId={team.ownerId} space={ws.space} />
            </Row>
          </Rows>
        </Section>
      )}
    </>
  );
}
