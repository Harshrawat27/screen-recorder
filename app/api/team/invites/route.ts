import { NextResponse } from "next/server";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { createInvite, getPerson, getTeamName, revokeInvite, teamLabel, teamsEnabled } from "@/lib/team";
import { emailConfigured, layout, sendEmail } from "@/lib/email";
import { getWorkspace } from "@/lib/db";
import { isSumoIndividual } from "@/lib/billing";
import { lockOf, ownerAccess } from "@/lib/plan";
import { planRequired, upgradeRequired } from "@/lib/plan-response";

// The admin's invites. POST { email }: an invite link for that person (the same link if they
// were already invited). DELETE { token }: cancel an invite that hasn't been used.

export const dynamic = "force-dynamic";

async function admin() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  // Invites are always to your own team: a paid feature of your own plan.
  const access = await ownerAccess(session.user.id);
  const lock = lockOf(access, "team");
  if (lock === "upgrade") return { error: upgradeRequired(undefined, isSumoIndividual(access)) };
  if (lock) return { error: planRequired() };
  const ws = await getWorkspace(session.user.id);
  if (!ws) return { error: NextResponse.json({ error: "Connect Cloudflare first." }, { status: 409 }) };
  if (!teamsEnabled(ws)) return { error: NextResponse.json({ error: "Press Update in the sidebar to invite your team." }, { status: 409 }) };
  return { userId: session.user.id };
}

export async function POST(request: Request) {
  const me = await admin();
  if ("error" in me) return me.error;
  const { email } = (await request.json().catch(() => ({}))) as { email?: unknown };
  const result = await createInvite(me.userId, String(email ?? ""));
  if (result === "bad_email") return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  if (result === "self") return NextResponse.json({ error: "That's your own email." }, { status: 400 });
  if (result === "already_member") return NextResponse.json({ error: "They're already on your team." }, { status: 409 });
  const origin = await requestOrigin();
  const link = `${origin}/join/${result.token}`;
  // Emailed too, when email is set up (the admin can still copy the link and send it).
  let emailed = false;
  if (emailConfigured()) {
    try {
      const admin = await getPerson(me.userId);
      if (admin) {
        const team = teamLabel(admin, await getTeamName(me.userId).catch(() => null));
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
  const me = await admin();
  if ("error" in me) return me.error;
  const { token } = (await request.json().catch(() => ({}))) as { token?: unknown };
  await revokeInvite(me.userId, String(token ?? ""));
  return NextResponse.json({ ok: true });
}
