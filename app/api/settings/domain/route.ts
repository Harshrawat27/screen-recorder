import { NextResponse } from "next/server";
import { addDomain, cleanDomain, refreshDomain, removeDomain } from "@/lib/custom-domain";
import { getWorkspace } from "@/lib/db";
import { isSumoIndividual } from "@/lib/billing";
import { lockOf, ownerAccess } from "@/lib/plan";
import { planRequired, upgradeRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";

// Paid plan: share links on your own domain (lib/custom-domain.ts). Only whoever connected the
// Cloudflare (the admin) sets it; it applies to the whole team's links.

async function owner() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  const ws = await getWorkspace(session.user.id);
  if (!ws) return { error: NextResponse.json({ error: "Connect Cloudflare first." }, { status: 400 }) };
  return { userId: session.user.id };
}

/** The domain and whether it works yet (checked with Cloudflare while it doesn't). */
export async function GET() {
  const me = await owner();
  if ("error" in me) return me.error;
  return NextResponse.json({ state: await refreshDomain(me.userId) });
}

export async function POST(request: Request) {
  const me = await owner();
  if ("error" in me) return me.error;
  // Team plan (and older plans, and AppSumo). Individual buyers are offered the upgrade.
  const access = await ownerAccess(me.userId);
  const lock = lockOf(access, "customDomain");
  if (lock === "upgrade") return upgradeRequired("Your own domain comes with the Team plan.", isSumoIndividual(access));
  if (lock) return planRequired();
  const input = (await request.json().catch(() => ({}))) as { domain?: unknown };
  const clean = cleanDomain(typeof input.domain === "string" ? input.domain : "");
  if ("error" in clean) return NextResponse.json({ error: clean.error }, { status: 400 });
  try {
    const added = await addDomain(me.userId, clean.domain);
    if ("error" in added) return NextResponse.json({ error: added.error }, { status: 400 });
    return NextResponse.json({ state: added.state });
  } catch (err) {
    console.error("Could not add a custom domain", err);
    return NextResponse.json({ error: "Couldn’t add that domain. Try again." }, { status: 500 });
  }
}

export async function DELETE() {
  const me = await owner();
  if ("error" in me) return me.error;
  await removeDomain(me.userId);
  return NextResponse.json({ state: null });
}
