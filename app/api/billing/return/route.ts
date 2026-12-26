import { NextResponse } from "next/server";
import { businessOffer, syncPayment } from "@/lib/billing";
import { requestOrigin } from "@/lib/origin";
import { dashboardPath } from "@/lib/paths";
import { getSession } from "@/lib/session";

// Back from paying for Business: asks Dodo whether the payment went through (rather than waiting
// for the webhook), then returns to the page they were on. `new=1`: they were adding an
// organization, so its popup opens again there (components/app/organizations.tsx).

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = await requestOrigin();
  const url = new URL(request.url);
  const session = await getSession();
  if (!session) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(url.pathname + url.search)}`);

  const back = new URL(dashboardPath(url.searchParams.get("back")), origin);
  const paymentId = url.searchParams.get("payment_id");
  if (paymentId) await syncPayment(paymentId, session.user.id).catch((err) => console.error("Could not confirm the Business payment on return", err));
  const paid = (await businessOffer(session.user)).kind === "included";
  const failed = /fail|cancel/i.test(url.searchParams.get("status") ?? "");
  if (paid) {
    // Their first purchase: the library says thank you and reports it, as for the other plans.
    if (url.searchParams.get("first") === "1") back.searchParams.set("checkout", "done");
    if (url.searchParams.get("new") === "1") back.searchParams.set("new", "organization");
  } else if (!failed) {
    // Dodo is still confirming. The page says so and offers to look again, here.
    const again = new URLSearchParams([...url.searchParams].filter(([k]) => ["back", "new", "first", "payment_id"].includes(k)));
    back.searchParams.set("confirming", again.toString());
  }
  return NextResponse.redirect(back);
}
