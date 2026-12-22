import { NextResponse, after, type NextRequest } from "next/server";
import { track } from "@/lib/analytics";
import { LICENSE_COOKIE, linkLicense, openKey } from "@/lib/appsumo-licensing";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Links the AppSumo license from the cookie to the signed-in account. Not signed in yet: to
// /appsumo to sign in, which comes back here.
export async function GET(request: NextRequest) {
  const origin = await requestOrigin();
  const key = openKey(request.cookies.get(LICENSE_COOKIE)?.value);
  if (!key) return NextResponse.redirect(`${origin}/appsumo?error=expired`, 303);
  const session = await getSession();
  if (!session) return NextResponse.redirect(`${origin}/appsumo?license=1`, 303);

  const result = await linkLicense(session.user.id, key);
  if (!result.ok) return NextResponse.redirect(`${origin}/appsumo?license=1&error=${result.reason}`, 303);
  if (result.test) {
    const res = NextResponse.redirect(`${origin}/appsumo?license=1&error=test`, 303);
    res.cookies.delete(LICENSE_COOKIE);
    return res;
  }
  after(() => track(session.user.id, "purchased", { tier: `appsumo_${result.plan}`, revenue: 0, currency: "USD" }, `appsumo-lic-${key}`));
  const res = NextResponse.redirect(`${origin}/onboarding?redeemed=appsumo`, 303);
  res.cookies.delete(LICENSE_COOKIE);
  return res;
}
