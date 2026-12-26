import { NextResponse } from "next/server";
import { canUpgrade, createCheckout, ownAccess } from "@/lib/billing";
import { requestOrigin } from "@/lib/origin";
import { safeNext } from "@/lib/safe-next";
import { getSession } from "@/lib/session";
import { PUBLIC_CODES, type SalePlan, XMAS_SALE, xmasOn } from "@/lib/pricing";

export const dynamic = "force-dynamic";

// Every "Buy" button points here: /buy (Individual), /buy?plan=team, /buy?plan=upgrade.
// Signed out: sign in first and come back. Individual buyers asking for Team get the $40 upgrade.
// Anyone else who already bought: straight to the dashboard. Otherwise: open a Dodo checkout.
// &back=/path (the upgrade popup): they return there afterwards and go on with what they pressed.
// /buy?plan=mac is the Mac app by itself ($19, sold on /mac).
const PLANS: SalePlan[] = ["individual", "team", "upgrade", "mac"];

export async function GET(request: Request) {
  const origin = await requestOrigin();
  const url = new URL(request.url);
  // An optional discount code, e.g. /buy?code=INDIA50. Only codes we publish are passed on.
  const asked = url.searchParams.get("code")?.toUpperCase() ?? null;
  const wanted = url.searchParams.get("plan") as SalePlan | null;
  // During the Christmas sale the Mac app gets its code (30% off), even without one in the link.
  const code = asked && (PUBLIC_CODES as readonly string[]).includes(asked) ? asked : wanted === "mac" && xmasOn() ? XMAS_SALE.code : null;
  let plan: SalePlan = wanted && PLANS.includes(wanted) ? wanted : "individual";
  const query = new URLSearchParams();
  if (plan !== "individual") query.set("plan", plan);
  if (code) query.set("code", code);
  const from = safeNext(url.searchParams.get("back"), "");
  if (from) query.set("back", from);
  const back = query.size ? `/buy?${query}` : "/buy";
  const session = await getSession();
  if (plan === "mac") {
    // The Mac app by itself needs no account: Dodo asks for an email and sends the license key there.
    // Signed in: the purchase is also saved to the account, so the key shows under Mac licenses.
    try {
      const checkout = await createCheckout(session?.user ?? null, origin, code, "mac");
      if (!checkout) return NextResponse.redirect(`${origin}/mac?error=checkout`);
      return NextResponse.redirect(checkout.url);
    } catch (err) {
      console.error("Could not start the Mac checkout", err);
      return NextResponse.redirect(`${origin}/mac?error=checkout`);
    }
  }
  if (!session) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(back)}`);

  // Only their own purchase counts here: someone covered by a team may still want a plan of their own.
  const access = await ownAccess(session.user);
  if (access.paid) {
    if (canUpgrade(access) && plan !== "individual") plan = "upgrade";
    else return NextResponse.redirect(`${origin}${from || "/dashboard"}`);
  } else if (plan === "upgrade") {
    // Nothing to upgrade from yet.
    return NextResponse.redirect(`${origin}/pricing`);
  }

  try {
    const checkout = await createCheckout(session.user, origin, code, plan, from || undefined);
    if (!checkout) return NextResponse.redirect(`${origin}/pricing?soldout=1`);
    return NextResponse.redirect(checkout.url);
  } catch (err) {
    console.error("Could not start checkout", err);
    return NextResponse.redirect(`${origin}/pricing?error=checkout`);
  }
}
