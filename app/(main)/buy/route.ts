import { NextResponse } from "next/server";
import { MAC_KEY_TIERS, canUpgrade, createCheckout, getPurchases, ownAccess } from "@/lib/billing";
import { requestOrigin } from "@/lib/origin";
import { getSession } from "@/lib/session";
import { PUBLIC_CODES, type SalePlan } from "@/lib/pricing";

export const dynamic = "force-dynamic";

// Every "Buy" button points here: /buy (Individual), /buy?plan=team, /buy?plan=upgrade.
// Signed out: sign in first and come back. Individual buyers asking for Team get the $40 upgrade.
// Anyone else who already bought: straight to the dashboard. Otherwise: open a Dodo checkout.
// /buy?plan=mac is the Mac app by itself ($19, sold on /mac).
const PLANS: SalePlan[] = ["individual", "team", "upgrade", "mac"];

export async function GET(request: Request) {
  const origin = await requestOrigin();
  const url = new URL(request.url);
  // An optional discount code, e.g. /buy?code=INDIA50. Only codes we publish are passed on.
  const asked = url.searchParams.get("code")?.toUpperCase() ?? null;
  const code = asked && (PUBLIC_CODES as readonly string[]).includes(asked) ? asked : null;
  const wanted = url.searchParams.get("plan") as SalePlan | null;
  let plan: SalePlan = wanted && PLANS.includes(wanted) ? wanted : "individual";
  const query = new URLSearchParams();
  if (plan !== "individual") query.set("plan", plan);
  if (code) query.set("code", code);
  const back = query.size ? `/buy?${query}` : "/buy";
  const session = await getSession();
  if (!session) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(back)}`);

  if (plan === "mac") {
    // Anyone who already has a Mac license (from any plan): straight to their keys.
    if ((await getPurchases(session.user.id)).some((p) => MAC_KEY_TIERS.includes(p.tier))) return NextResponse.redirect(`${origin}/dashboard/mac`);
    try {
      const checkout = await createCheckout(session.user, origin, code, "mac");
      if (!checkout) return NextResponse.redirect(`${origin}/mac?error=checkout`);
      return NextResponse.redirect(checkout.url);
    } catch (err) {
      console.error("Could not start the Mac checkout", err);
      return NextResponse.redirect(`${origin}/mac?error=checkout`);
    }
  }

  // Only their own purchase counts here: someone covered by a team may still want a plan of their own.
  const access = await ownAccess(session.user);
  if (access.paid) {
    if (canUpgrade(access) && plan !== "individual") plan = "upgrade";
    else return NextResponse.redirect(`${origin}/dashboard`);
  } else if (plan === "upgrade") {
    // Nothing to upgrade from yet.
    return NextResponse.redirect(`${origin}/pricing`);
  }

  try {
    const checkout = await createCheckout(session.user, origin, code, plan);
    if (!checkout) return NextResponse.redirect(`${origin}/pricing?soldout=1`);
    return NextResponse.redirect(checkout.url);
  } catch (err) {
    console.error("Could not start checkout", err);
    return NextResponse.redirect(`${origin}/pricing?error=checkout`);
  }
}
