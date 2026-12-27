import { NextResponse } from "next/server";
import { adminOrg } from "@/lib/organizations";
import { can, ownerAccess, setCaptionsOff } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";

// Paid plan: whether captions, titles and summaries are written for an organization's videos, and
// shown on their pages.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const input = (await request.json().catch(() => ({}))) as { off?: unknown; org?: unknown };
  const org = await adminOrg(session.user.id, input.org);
  if (!org) return NextResponse.json({ error: "Only its admin can change this." }, { status: 403 });
  if (!can(await ownerAccess(org), "ai")) return planRequired();
  await setCaptionsOff(org, input.off === true);
  return NextResponse.json({ ok: true, off: input.off === true });
}
