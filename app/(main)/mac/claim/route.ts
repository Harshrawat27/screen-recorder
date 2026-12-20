import { NextResponse } from "next/server";
import { createMacClaim } from "@/lib/billing";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// "Get my Mac key" on Mac licenses: earlier buyers ($29, old $39, AppSumo) claim a free license.
// Each click opens a new checkout with its own single-use code (lib/billing.ts, createMacClaim).
export async function GET() {
  const origin = await requestOrigin();
  const session = await getSession();
  if (!session) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent("/dashboard/mac")}`);
  try {
    const url = await createMacClaim(session.user, origin);
    return NextResponse.redirect(url ?? `${origin}/dashboard/mac`);
  } catch (err) {
    console.error("Could not open the Mac license claim", err);
    return NextResponse.redirect(`${origin}/dashboard/mac?error=claim`);
  }
}
