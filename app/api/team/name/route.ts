import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { TEAM_NAME_MAX, setTeamName } from "@/lib/team";

// POST { name }: the admin names their own team (empty clears it, back to "Harsh's team").
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const input = (await request.json().catch(() => ({}))) as { name?: unknown };
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim();
  if (name.length > TEAM_NAME_MAX) return NextResponse.json({ error: `Keep it under ${TEAM_NAME_MAX} characters.` }, { status: 400 });
  await setTeamName(session.user.id, name || null);
  return NextResponse.json({ name: name || null });
}
