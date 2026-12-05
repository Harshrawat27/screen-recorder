import { NextResponse } from "next/server";
import { getTeamContext } from "@/lib/team";
import { getSession } from "@/lib/session";

// Where the extension sends people who haven't linked it yet. Each visit lands on the next
// step they still need: sign in → pay → connect Cloudflare → link the extension.

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const to = (path: string) =>
    NextResponse.redirect(new URL(path, request.url));
  const session = await getSession();
  if (!session) return to("/login?next=/onboarding");
  // Setup picks up at the step still missing (Cloudflare, then the extension).
  if (!(await getTeamContext(session.user)).workspace) return to("/onboarding");
  return to("/extension/connect");
}
