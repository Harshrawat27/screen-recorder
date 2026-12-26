import { NextResponse, after } from "next/server";
import { track } from "@/lib/analytics";
import { markExtensionConnected } from "@/lib/db";
import { adminOf } from "@/lib/organizations";
import { getMembership, getTeamContext, markMemberExtensionConnected } from "@/lib/team";
import { getSession } from "@/lib/session";

// POST { org }: the extension was just connected to this organization.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { org: sent } = (await request.json().catch(() => ({}))) as { org?: unknown };
  // Pages opened before organizations don't say which: the one the dashboard shows.
  const org = typeof sent === "string" ? sent : (await getTeamContext(session.user)).ownerId;
  // Admins' connection is noted on their workspace; members' on their team membership.
  if ((await adminOf(org)) === session.user.id) await markExtensionConnected(org);
  else if (await getMembership(session.user.id, org)) await markMemberExtensionConnected(session.user.id, org);
  else return NextResponse.json({ error: "You're not in this organization." }, { status: 403 });
  after(() => track(session.user.id, "extension_connected", {}, `extension-${session.user.id}`));
  return NextResponse.json({ ok: true });
}
