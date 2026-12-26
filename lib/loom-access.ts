import { NextResponse } from "next/server";
import type { Workspace } from "@/lib/db";
import { lockOf, ownerAccess } from "@/lib/plan";
import { planRequired } from "@/lib/plan-response";
import { getSession } from "@/lib/session";
import { teamFor } from "@/lib/team";

/** Version of the customer's Worker that can fetch Loom videos for the browser. */
export const LOOM_IMPORT_VERSION = 9;

/**
 * Who may import from Loom: signed in, Cloudflare connected, a paid plan whose updates include
 * version 9, and a Worker updated to it. Same rules as uploading (it's the same pipeline). `org`: the
 * organization the import was started in; nothing means the open one.
 */
export async function loomImportAccess(org?: unknown): Promise<{ ws: Workspace; userId: string } | { error: NextResponse }> {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Sign in first." }, { status: 401 }) };
  const team = await teamFor(session.user, org);
  if (!team) return { error: NextResponse.json({ error: "You’re not in that organization any more." }, { status: 403 }) };
  const ws = team.workspace;
  const member = team.role === "member";
  if (!ws) {
    return {
      error: NextResponse.json(
        { error: member ? "Your team's admin hasn't connected Cloudflare yet." : "Connect Cloudflare first, from the Library page." },
        { status: 409 },
      ),
    };
  }
  const lock = lockOf(await ownerAccess(team.ownerId), "loomImport");
  if (lock === "plan") return { error: planRequired("Importing from Loom comes with the paid plan.") };
  if (lock === "update") {
    return { error: NextResponse.json({ error: "Importing from Loom is in a newer update than your purchase includes. See Billing." }, { status: 402 }) };
  }
  if (ws.worker_version < LOOM_IMPORT_VERSION) {
    return {
      error: NextResponse.json(
        { error: member ? "Your team's video backend needs an update first. Ask your admin to press Update." : "Press Update in the sidebar first. It takes about 30 seconds.", update: true },
        { status: 409 },
      ),
    };
  }
  return { ws, userId: session.user.id };
}
