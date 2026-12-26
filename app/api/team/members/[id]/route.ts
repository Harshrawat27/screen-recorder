import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { adminOrg } from "@/lib/organizations";
import { removeMember } from "@/lib/team";

// DELETE { org }: the admin removes someone from their team. Their extension stops working at once;
// the videos they recorded stay in the admin's Cloudflare.

export const dynamic = "force-dynamic";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const input = (await request.json().catch(() => ({}))) as { org?: unknown };
  const org = await adminOrg(session.user.id, input.org);
  if (!org) return NextResponse.json({ error: "Only its admin can change this." }, { status: 403 });
  const removed = await removeMember(org, id);
  return removed ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "They're not on your team." }, { status: 404 });
}
