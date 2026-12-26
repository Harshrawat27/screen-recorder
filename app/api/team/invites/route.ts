import { NextResponse } from "next/server";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { createInvite, getPerson, getTeamName, revokeInvite, teamLabel, teamsEnabled } from "@/lib/team";
import { emailConfigured, layout, sendEmail } from "@/lib/email";
import { getWorkspace } from "@/lib/db";
import { isSumoIndividual } from "@/lib/billing";
import { adminOf, adminOrg } from "@/lib/organizations";
import { lockOf, ownerAccess } from "@/lib/plan";
import { planRequired, upgradeRequired } from "@/lib/plan-response";

// The admin's invites. POST { email }: an invite link for that person (the same link if they
// were already invited). DELETE { token }: cancel an invite that hasn't been used. `org` says
// which organization.

export const dynamic = "force-dynamic";

async function admin(sent: unknown) {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  // Invites are always to an organization of your own: a paid feature of your own plan.
  const org = await adminOrg(session.user.id, sent);
  if (!org) return { error: NextResponse.json({ error: "Only its admin can invite people." }, { status: 403 }) };
  const access = await ownerAccess(org);
  const lock = lockOf(access, "team");
  if (lock === "upgrade") return { error: upgradeRequired(undefined, isSumoIndividual(access)) };
  if (lock) return { error: planRequired() };
  const ws = await getWorkspace(org);
  if (!ws) return { error: NextResponse.json({ error: "Connect Cloudflare first." }, { status: 409 }) };
  if (!teamsEnabled(ws)) return { error: NextResponse.json({ error: "Press Update in the sidebar to invite your team." }, { status: 409 }) };
  return { org };
}

export async function POST(request: Request) {
  const { email, org } = (await request.json().catch(() => ({}))) as { email?: unknown; org?: unknown };
  const me = await admin(org);
  if ("error" in me) return me.error;
  const result = await createInvite(me.org, String(email ?? ""));
  if (result === "bad_email") return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  if (result === "self") return NextResponse.json({ error: "That's your own email." }, { status: 400 });
  if (result === "already_member") return NextResponse.json({ error: "They're already on your team." }, { status: 409 });
  const origin = await requestOrigin();
  const link = `${origin}/join/${result.token}`;
  // Emailed too, when email is set up (the admin can still copy the link and send it).
  let emailed = false;
  if (emailConfigured()) {
    try {
      const admin = await getPerson((await adminOf(me.org)) ?? "");
      if (admin) {
        const team = teamLabel(admin, await getTeamName(me.org).catch(() => null));
        const { html, text } = layout({
          heading: `Join ${team} on Showthrough`,
          lines: [
            `${admin.name} (${admin.email}) invited you to record into the team's shared library.`,
            `Sign in with ${result.email} to join. Nothing to pay: the team's license covers you.`,
          ],
          button: { label: "Join the team", url: link },
          footer: "Not expecting this? You can ignore this email.",
        });
        await sendEmail({ to: result.email, subject: `${admin.name} invited you to ${team} on Showthrough`, html, text, replyTo: admin.email });
        emailed = true;
      }
    } catch (err) {
      console.error("Could not email the invite", err);
    }
  }
  return NextResponse.json({ invite: { ...result, link }, emailed });
}

export async function DELETE(request: Request) {
  const { token, org } = (await request.json().catch(() => ({}))) as { token?: unknown; org?: unknown };
  const me = await admin(org);
  if ("error" in me) return me.error;
  await revokeInvite(me.org, String(token ?? ""));
  return NextResponse.json({ ok: true });
}
