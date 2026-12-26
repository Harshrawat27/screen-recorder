import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SwitchOrg } from "@/components/app/org-switcher";
import { NewOrganizationButton } from "@/components/app/organizations";
import { Badge, OrgMark, Row, Rows, Section } from "@/components/app/ui";
import { OrgLogo } from "@/components/org-logo";
import { OrgName } from "@/components/team-name";
import { libraryOf } from "@/lib/dashboard-data";
import { getWorkspace } from "@/lib/db";
import { newOrganization } from "@/lib/new-organization";
import { isAdded } from "@/lib/org-id";
import { requireSession } from "@/lib/session";
import { getTeamContext, listMembers, teamChoices, teamLabel, teamNameNow } from "@/lib/team";
import { canSee } from "@/lib/team-access";
import { confirmedEmail } from "@/lib/watch";

export const metadata: Metadata = { title: "General", robots: { index: false } };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "5 people, 48 videos". The videos are the ones this person can see, asked of its Cloudflare. */
async function Size({ org, user }: { org: string; user: { id: string; email: string; emailVerified?: boolean | null } }) {
  const [members, ws] = await Promise.all([listMembers(org), getWorkspace(org)]);
  const people = plural(members.length + 1, "person", "people");
  if (!ws) return `${people}, Cloudflare isn’t connected`;
  const library = await libraryOf(ws).catch(() => null);
  if (!library?.reachable) return people;
  return `${people}, ${plural(library.videos.filter((v) => canSee(v, user.id, ws.admin_id, confirmedEmail(user))).length, "video")}`;
}

export default async function GeneralPage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  if (team.role === "member") redirect("/dashboard/team-members"); // the name is the admin's to change
  const [name, choices, adding] = await Promise.all([teamNameNow(team.ownerId).catch(() => null), teamChoices(user, true), newOrganization(user, team)]);
  const canAdd = adding.step !== "hidden";
  return (
    <>
      <Section title="Organization">
        {/* Keyed, so moving to another organization never leaves the last one's name in the field. */}
        <Rows key={team.ownerId}>
          <OrgLogo org={team.ownerId} name={teamLabel(team.owner, name)} logo={choices.find((c) => c.ownerId === team.ownerId)?.logo ?? null} />
          <Row title="Name" note="At the top left, on invites and in emails.">
            <OrgName org={team.ownerId} initial={name} fallback={teamLabel(team.owner, null)} required={isAdded(team.ownerId)} />
          </Row>
        </Rows>
      </Section>
      {(choices.length > 1 || canAdd) && (
        <Section title="Your organizations">
          <Rows>
            {choices.map((c) => (
              <Row
                key={c.ownerId}
                title={c.label}
                note={
                  <Suspense fallback={c.admin ? "Yours" : "Member"}>
                    <Size org={c.ownerId} user={user} />
                  </Suspense>
                }
                left={<OrgMark name={c.label} logo={c.logo} size="lg" />}
              >
                {c.ownerId === team.ownerId ? <Badge>You&rsquo;re here</Badge> : <SwitchOrg ownerId={c.ownerId} />}
              </Row>
            ))}
          </Rows>
          {canAdd && (
            <div className="mt-3.5">
              <NewOrganizationButton full />
            </div>
          )}
        </Section>
      )}
    </>
  );
}
