import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SwitchOrg } from "@/components/app/org-switcher";
import { Badge, OrgMark, Row, Rows, Section } from "@/components/app/ui";
import { OrgName } from "@/components/team-name";
import { requireSession } from "@/lib/session";
import { getTeamContext, getTeamName, teamChoices, teamLabel } from "@/lib/team";

export const metadata: Metadata = { title: "General", robots: { index: false } };

export default async function GeneralPage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  if (team.role === "member") redirect("/dashboard/team-members"); // the name is the admin's to change
  const [name, choices] = await Promise.all([getTeamName(team.ownerId).catch(() => null), teamChoices(user, true)]);
  return (
    <>
      <Section title="Organization">
        <Rows>
          <Row title="Name" note="At the top left, on invites and in emails." left={<OrgMark name={teamLabel(team.owner, name)} size="lg" />}>
            <OrgName initial={name} fallback={teamLabel(team.owner, null)} />
          </Row>
        </Rows>
      </Section>
      {choices.length > 1 && (
        <Section title="Your organizations">
          <Rows>
            {choices.map((c) => (
              <Row key={c.ownerId} title={c.label} note={c.personal ? "Yours" : "Member"} left={<OrgMark name={c.label} size="lg" />}>
                {c.ownerId === team.ownerId ? <Badge>You&rsquo;re here</Badge> : <SwitchOrg ownerId={c.ownerId} />}
              </Row>
            ))}
          </Rows>
        </Section>
      )}
    </>
  );
}
