import type { Metadata } from "next";
import { AccountRows, SignOutButton, ThemeChoice } from "@/components/account-settings";
import { Row, Rows, Section } from "@/components/app/ui";
import { AvatarEditor } from "@/components/avatar-editor";
import { avatarEnabled, getAvatar } from "@/lib/avatar";
import { emailConfigured } from "@/lib/email";
import { requireSession } from "@/lib/session";
import { firstName, getTeamContext } from "@/lib/team";

export const metadata: Metadata = { title: "Profile", robots: { index: false } };

export default async function ProfilePage() {
  const { user } = await requireSession();
  const team = await getTeamContext(user);
  const ws = team.workspace;
  const ready = avatarEnabled(ws);
  // Why a photo can't be added yet, if it can't: it's kept in the Cloudflare the videos are in.
  const wait = ready ? null : !ws ? "You can add one once Cloudflare is connected." : team.role === "member" ? `Ask ${firstName(team.owner)} to press Update first.` : "Press Update in the sidebar first.";
  return (
    <>
      <Section title="You">
        <Rows>
          <AvatarEditor name={user.name} email={user.email} userId={user.id} googleImage={user.image ?? null} initial={ready ? await getAvatar(ws, user.id) : null} wait={wait} />
          <AccountRows name={user.name} email={user.email} canChangeEmail={emailConfigured()} />
        </Rows>
      </Section>
      <Section title="Appearance">
        <Rows>
          <Row title="Theme" note="System follows your computer.">
            <ThemeChoice />
          </Row>
        </Rows>
      </Section>
      <Section title="Session">
        <Rows>
          <Row title="Signed in on this browser" note="Your videos stay where they are when you sign out.">
            <SignOutButton />
          </Row>
        </Rows>
      </Section>
    </>
  );
}
