import { NextResponse } from "next/server";
import { can, ownerAccess, setHideBadge } from "@/lib/plan";
import { adminOrg } from "@/lib/organizations";
import { getSession } from "@/lib/session";
import { planRequired } from "@/lib/plan-response";

// Paid plan: hide or show "Recorded with Showthrough" on your own videos' share pages.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const input = (await request.json().catch(() => ({}))) as { hide?: unknown; org?: unknown };
  const org = await adminOrg(session.user.id, input.org);
  if (!org) return NextResponse.json({ error: "Only its admin can change this." }, { status: 403 });
  if (!can(await ownerAccess(org), "hideBadge")) return planRequired();
  await setHideBadge(org, input.hide === true);
  return NextResponse.json({ ok: true, hide: input.hide === true });
}
