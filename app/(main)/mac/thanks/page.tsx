import type { Metadata } from "next";
import Link from "next/link";
import { FocusHead, FocusPage } from "@/components/app/focus";
import { Icon } from "@/components/app/icon";
import { btn } from "@/components/app/ui";
import { LicenseKey } from "@/components/license-key";
import { macPurchase } from "@/lib/billing";
import { MAC_DOWNLOAD_URL } from "@/lib/pricing";
import { site } from "@/lib/site";

// Where Dodo sends someone back after buying the Mac app (/buy?plan=mac). No account needed: the
// payment in the address is looked up at Dodo, and the license key is shown here as well as emailed.

export const metadata: Metadata = { title: "Thanks for buying Showthrough for Mac", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MacThanksPage({ searchParams }: PageProps<"/mac/thanks">) {
  const params = await searchParams;
  const paymentId = typeof params.payment_id === "string" ? params.payment_id : null;
  let purchase: Awaited<ReturnType<typeof macPurchase>> = null;
  let failed = false;
  if (paymentId) {
    try {
      purchase = await macPurchase(paymentId);
    } catch (err) {
      console.error("Could not look up the Mac purchase", err);
      failed = true;
    }
  }
  const paid = Boolean(purchase?.paid);

  if (!paid) {
    return (
      <FocusPage foot={false}>
        <FocusHead icon="circle-alert" title={purchase ? "The payment didn’t go through" : failed ? "We couldn’t load your purchase" : "Nothing to show here"}>
          {purchase
            ? "You haven’t been charged. You can try again."
            : failed
              ? "If you paid, your license key is in the email from Dodo Payments. Refresh this page to try again."
              : "This page shows your license key after you buy the Mac app."}
        </FocusHead>
        <div className="mt-7 flex flex-col gap-2">
          <Link href="/mac" className={btn("primary", "lg", "w-full")}>
            Back to the Mac app
          </Link>
          <a href={`mailto:${site.contactEmail}`} className={btn("quiet", "lg", "w-full")}>
            Write to us
          </a>
        </div>
      </FocusPage>
    );
  }

  const number = "grid size-7 shrink-0 place-items-center rounded-full bg-sunken text-xs font-semibold";
  return (
    <FocusPage foot={false}>
      <FocusHead title="Thanks for buying Showthrough for Mac">Two steps and you&rsquo;re recording. The key was also emailed to {purchase?.email ?? "you"}.</FocusHead>
      <ol className="mt-7 divide-y divide-line rounded-card border border-line">
        <li className="flex items-center gap-3 px-4 py-3.5">
          <span className={number}>1</span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Download the app</span>
            <span className="block text-small text-muted">{MAC_DOWNLOAD_URL ? "macOS 14 or later" : "It opens at launch. We’ll email you the link."}</span>
          </span>
          {MAC_DOWNLOAD_URL && (
            <a href={MAC_DOWNLOAD_URL} className={btn("primary")}>
              <Icon name="download" />
              Download
            </a>
          )}
        </li>
        <li className="flex gap-3 px-4 py-3.5">
          <span className={number}>2</span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Open it and paste your key</span>
            <span className="mt-2 block">
              {purchase?.key ? <LicenseKey value={purchase.key} /> : <span className="text-small text-muted">It&rsquo;s being made. Refresh this page in a minute to see it here.</span>}
            </span>
          </span>
        </li>
      </ol>
      <p className="mt-4 text-small text-muted">
        Something not right?{" "}
        <a href={`mailto:${site.contactEmail}`} className="font-medium text-text underline decoration-line-strong underline-offset-4 hover:decoration-current">
          Write to {site.contactEmail}
        </a>
      </p>
    </FocusPage>
  );
}
