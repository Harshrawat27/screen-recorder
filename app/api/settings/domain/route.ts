import { NextResponse } from "next/server";
import { addDomain, cleanDomain, refreshDomain, removeDomain } from "@/lib/custom-domain";
import { getWorkspace } from "@/lib/db";
import { isSumoIndividual } from "@/lib/billing";
import { adminOrg } from "@/lib/organizations";
import { lockOf, ownerAccess } from "@/lib/plan";
import { planRequired, upgradeRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";

// Paid plan: share links on your own domain (lib/custom-domain.ts). Only whoever connected the
// Cloudflare (the admin) sets it; it applies to the whole organization's links. `org` says which
// organization: in the address for GET, in the body otherwise.

async function owner(sent: unknown) {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  const org = await adminOrg(session.user.id, sent);
  if (!org) return { error: NextResponse.json({ error: "Only its admin can change this." }, { status: 403 }) };
  const ws = await getWorkspace(org);
  if (!ws) return { error: NextResponse.json({ error: "Connect Cloudflare first." }, { status: 400 }) };
  return { org };
}

/** The domain and whether it works yet (checked with Cloudflare while it doesn't). */
export async function GET(request: Request) {
  const me = await owner(new URL(request.url).searchParams.get("org"));
  if ("error" in me) return me.error;
  return NextResponse.json({ state: await refreshDomain(me.org) });
}

export async function POST(request: Request) {
  const input = (await request.json().catch(() => ({}))) as { domain?: unknown; org?: unknown };
  const me = await owner(input.org);
  if ("error" in me) return me.error;
  // Team plan (and older plans, and AppSumo). Individual buyers are offered the upgrade.
  const access = await ownerAccess(me.org);
  const lock = lockOf(access, "customDomain");
  if (lock === "upgrade") return upgradeRequired("Your own domain comes with the Team plan.", isSumoIndividual(access));
  if (lock) return planRequired();
  const clean = cleanDomain(typeof input.domain === "string" ? input.domain : "");
  if ("error" in clean) return NextResponse.json({ error: clean.error }, { status: 400 });
  try {
    const added = await addDomain(me.org, clean.domain);
    if ("error" in added) return NextResponse.json({ error: added.error }, { status: 400 });
    return NextResponse.json({ state: added.state });
  } catch (err) {
    console.error("Could not add a custom domain", err);
    return NextResponse.json({ error: "Couldn’t add that domain. Try again." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const input = (await request.json().catch(() => ({}))) as { org?: unknown };
  const me = await owner(input.org);
  if ("error" in me) return me.error;
  await removeDomain(me.org);
  return NextResponse.json({ state: null });
}
