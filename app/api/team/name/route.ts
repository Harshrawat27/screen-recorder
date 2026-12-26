import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { adminOrg, cleanName } from "@/lib/organizations";
import { isAdded } from "@/lib/org-id";
import { TEAM_NAME_MAX, setTeamName } from "@/lib/team";

// POST { name, org }: the admin names their organization (empty clears it, back to "Harsh's
// organization"; one they added always keeps a name).
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const input = (await request.json().catch(() => ({}))) as { name?: unknown; org?: unknown };
  const org = await adminOrg(session.user.id, input.org);
  if (!org) return NextResponse.json({ error: "Only its admin can change this." }, { status: 403 });
  const name = cleanName(input.name);
  if (name.length > TEAM_NAME_MAX) return NextResponse.json({ error: `Keep it under ${TEAM_NAME_MAX} characters.` }, { status: 400 });
  if (!name && isAdded(org)) return NextResponse.json({ error: "Give it a name." }, { status: 400 });
  await setTeamName(org, name || null);
  return NextResponse.json({ name: name || null });
}
