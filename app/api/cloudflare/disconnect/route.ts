import { NextResponse } from "next/server";
import { deleteWorkspace } from "@/lib/db";
import { adminOrg } from "@/lib/organizations";
import { getSession } from "@/lib/session";

// { org }: forget one organization's Cloudflare connection. Only our record goes: its videos,
// bucket, database and worker stay in their own Cloudflare, untouched. Connecting the same
// Cloudflare account again finds all of it, at the same addresses. Their other organizations
// aren't touched, on the same Cloudflare account or not.

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const input = (await request.json().catch(() => ({}))) as { org?: unknown };
  const org = await adminOrg(session.user.id, input.org);
  if (!org) return NextResponse.json({ error: "Only its admin can do this." }, { status: 403 });
  await deleteWorkspace(org);
  return NextResponse.json({ ok: true });
}
