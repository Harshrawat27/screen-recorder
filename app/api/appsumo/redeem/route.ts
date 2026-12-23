import { NextResponse, after } from "next/server";
import { track } from "@/lib/analytics";
import { redeemCode } from "@/lib/appsumo";
import { licenseKeyIn, linkLicense } from "@/lib/appsumo-licensing";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// The form on /appsumo posts here, with either an older code (ST-...) or an AppSumo license key
// (for buyers who didn't finish through AppSumo's Activate button). Success: on to the dashboard to connect Cloudflare.
// Anything else: back to /appsumo with the reason, keeping what they typed.
export async function POST(request: Request) {
  const origin = await requestOrigin();
  const form = await request.formData().catch(() => null);
  const code = String(form?.get("code") ?? "").slice(0, 200);
  const back = (error: string) =>
    NextResponse.redirect(`${origin}/appsumo?error=${error}&code=${encodeURIComponent(code)}`, 303);

  const licenseKey = licenseKeyIn(code);
  const session = await getSession();
  // A license key stays out of the address here: they paste it again after signing in.
  if (!session && licenseKey) return NextResponse.redirect(`${origin}/appsumo`, 303);
  if (!session) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(`/appsumo?code=${code}`)}`, 303);

  if (licenseKey) {
    const linked = await linkLicense(session.user.id, licenseKey);
    if (!linked.ok) return back(linked.reason === "pending" ? "key_not_found" : linked.reason);
    if (linked.test) return back("test");
    after(() => track(session.user.id, "purchased", { tier: `appsumo_${linked.plan}`, revenue: 0, currency: "USD" }, `appsumo-lic-${licenseKey}`));
    return NextResponse.redirect(`${origin}/onboarding?redeemed=appsumo`, 303);
  }

  const result = await redeemCode(session.user.id, code);
  if (!result.ok) return back(result.reason);
  after(() => track(session.user.id, "purchased", { tier: "appsumo", revenue: 0, currency: "USD" }, `appsumo-${code}`));
  return NextResponse.redirect(`${origin}/onboarding?redeemed=appsumo`, 303);
}
