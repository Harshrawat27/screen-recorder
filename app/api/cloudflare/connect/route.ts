import { NextResponse, after } from "next/server";
import { track } from "@/lib/analytics";
import { SetupError, WORKER_VERSION, exchangeCode } from "@/lib/cloudflare";
import { type Where, connectOrganization, readTicket } from "@/lib/cloudflare-connect";
import { getWorkspace } from "@/lib/db";
import { isAdded } from "@/lib/org-id";
import { adminOrg, getOrganization, openOrganization } from "@/lib/organizations";
import { can } from "@/lib/plan";
import { includesVersion } from "@/lib/updates";
import { getSession } from "@/lib/session";
import { getAccess, ownAccess } from "@/lib/billing";
import { openTeam, teamLabel, teamNameNow } from "@/lib/team";

export const maxDuration = 60;

type Body = {
  /** Which organization this is for. Nothing: their first one. */
  org?: string;
  code?: string;
  verifier?: string;
  redirectUri?: string;
  /** "Where should its videos live?", for a new organization, and the one "Same Cloudflare" named. */
  where?: string;
  like?: string;
  /** Leave the dashboard on the organization it shows: updating from a share page. */
  stay?: boolean;
  /** The second half, after choosing an account: what we sent back, and the choice. */
  ticket?: string;
  account?: string;
};

// Finishes "Connect Cloudflare": swaps the one-time code for an access token, sets up
// the organization's storage and video backend, then forgets the token. When there's something to
// choose first (several accounts, or the one it's already on), it answers { choose } and changes
// nothing; the same request then comes again with the choice.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Body | null;
  const org = await adminOrg(session.user.id, body?.org);
  if (!org) return NextResponse.json({ error: "Only its admin can connect this organization." }, { status: 403 });
  const access = await getAccess(session.user);
  // Anyone can connect their own Cloudflare: the free plan records and shares there, and paid
  // features are locked by plan on this website (lib/plan.ts), not in the Worker. Being on
  // someone's team doesn't change what your own Cloudflare gets: that's your own plan.
  const own = access.viaTeam ? await ownAccess(session.user) : access;
  // Already set up: connecting again updates the video backend to the latest version. Free
  // accounts may (it adds nothing they can use without upgrading); paid ones need the update to
  // be included in their purchase (early buyers: always).
  const current = await getWorkspace(org);
  if (current && current.worker_version < WORKER_VERSION && own.paid && !includesVersion(own)) {
    return NextResponse.json({ error: "This update isn't included in your purchase." }, { status: 402 });
  }
  // A new organization comes with Business. One that's already open keeps updating and connecting.
  const organization = isAdded(org) ? await getOrganization(org) : null;
  if (organization && !organization.opened_at && !can(own, "organizations")) {
    return NextResponse.json({ error: "New organizations come with the Business plan." }, { status: 403 });
  }

  try {
    let token: string | null;
    if (body?.ticket) {
      token = readTicket(body.ticket, session.user.id, org);
      if (!token) return NextResponse.json({ error: "That took a while, so Cloudflare’s permission ran out. Connect again." }, { status: 400 });
    } else {
      if (!body?.code || !body.verifier || !body.redirectUri) {
        return NextResponse.json({ error: "The Cloudflare response was incomplete. Connect again." }, { status: 400 });
      }
      token = await exchangeCode({ code: body.code, verifier: body.verifier, redirectUri: body.redirectUri });
    }
    const where: Where = body.where === "same" || body.where === "another" ? body.where : null;
    const result = await connectOrganization({
      userId: session.user.id,
      orgId: org,
      token,
      where,
      like: typeof body.like === "string" ? body.like : null,
      chosen: typeof body.account === "string" ? body.account : null,
      firstName: teamLabel({ ...session.user, image: null }, await teamNameNow(session.user.id).catch(() => null)),
    });
    if (result.kind === "choose") {
      const { why, accounts, ticket } = result;
      return NextResponse.json({ choose: { why, accounts, ticket } });
    }
    if (organization) await openOrganization(org);
    if (body?.stay !== true) await openTeam(org); // the dashboard opens on the one just connected
    if (!current && !organization) after(() => track(session.user.id, "cloudflare_connected"));
    if (organization && !organization.opened_at) after(() => track(session.user.id, "organization_added", {}, `organization-${org}`));
    const { workspace, ready, updated } = result;
    return NextResponse.json({ ok: true, space: workspace.space, accountName: workspace.accountName, ready, updated });
  } catch (err) {
    if (err instanceof SetupError) {
      console.error("Cloudflare setup failed", err.step, err.detail);
      return NextResponse.json({ error: err.message, step: err.step, detail: err.detail }, { status: 502 });
    }
    console.error("Cloudflare setup crashed", err);
    return NextResponse.json({ error: "Setup failed unexpectedly. Try again in a minute." }, { status: 500 });
  }
}
