import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdsConversionEvent } from "@/components/analytics";
import { FocusPage } from "@/components/app/focus";
import { getPurchases, syncPayment } from "@/lib/billing";
import { safeNext, withoutContinue } from "@/lib/safe-next";
import { getSession } from "@/lib/session";
import { PaidStatus } from "./status";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };
export const dynamic = "force-dynamic";

// Back from checkout for someone who was in the middle of something (/buy?back=…): saves the payment,
// then returns them there to go on with it. Every other checkout returns to setup or the dashboard.
export default async function PaidPage({ searchParams }: PageProps<"/buy/done">) {
  const params = await searchParams;
  const one = (name: string) => (Array.isArray(params[name]) ? params[name][0] : params[name]);
  const back = safeNext(one("back"));
  const paymentId = one("payment_id");
  if (one("status") === "failed" || one("status") === "cancelled") redirect(withoutContinue(back));

  const session = await getSession();
  if (!session) {
    const here = new URLSearchParams({ back, ...(paymentId ? { payment_id: paymentId } : {}) });
    redirect(`/login?next=${encodeURIComponent(`/buy/done?${here}`)}`);
  }
  // Asks Dodo right away rather than waiting for the webhook.
  const paid = paymentId
    ? await syncPayment(paymentId, session.user.id).catch((err) => {
        console.error("Could not confirm payment on return", err);
        return false;
      })
    : false;
  const purchase = paid ? (await getPurchases(session.user.id)).find((p) => p.payment_id === paymentId) : null;

  return (
    <FocusPage foot={false}>
      {purchase && <AdsConversionEvent kind="purchase" id={purchase.payment_id} amount={purchase.amount / 100} currency={purchase.currency} />}
      <PaidStatus paid={paid} back={back} />
    </FocusPage>
  );
}
