import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/home-sections";
import { LicenseKey } from "@/components/license-key";
import { SiteNav } from "@/components/site-nav";
import { buttonClass } from "@/components/ui";
import { macPurchase } from "@/lib/billing";
import { MAC_DOWNLOAD_URL } from "@/lib/pricing";
import { site } from "@/lib/site";

// Where Dodo sends someone back after buying the Mac app (/buy?plan=mac). No account needed: the
// payment in the address is looked up at Dodo, and the license key is shown here as well as emailed.

export const metadata: Metadata = { title: "Thanks for buying Showthrough for Mac", robots: { index: false } };
export const dynamic = "force-dynamic";

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 py-6">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-text text-sm font-semibold text-canvas">{n}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-semibold">{title}</p>
        <div className="mt-2 text-[15px] leading-relaxed text-muted">{children}</div>
      </div>
    </li>
  );
}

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

  return (
    <>
      <div className="sky">
        <SiteNav />
      </div>
      <main className="mx-auto max-w-2xl px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
        {paid ? (
          <>
            <h1 className="text-[44px] leading-[1.02] sm:text-[60px]" style={{ letterSpacing: "-0.03em" }}>
              Thank you. It&rsquo;s yours.
            </h1>
            <p className="mt-5 text-lg text-muted">
              Your license key{purchase?.email ? <> was also emailed to {purchase.email}</> : <> was also emailed to you</>}. Keep it somewhere safe.
            </p>
            <ol className="mt-8 divide-y divide-line border-y border-line">
              <Step n={1} title="Your license key">
                {purchase?.key ? (
                  <LicenseKey value={purchase.key} />
                ) : (
                  <p>It&rsquo;s being made and will be in your inbox in a minute. Refresh this page to see it here.</p>
                )}
              </Step>
              <Step n={2} title="Download the app">
                {MAC_DOWNLOAD_URL ? (
                  <a href={MAC_DOWNLOAD_URL} className={buttonClass("primary", "md")}>
                    Download for Mac
                  </a>
                ) : (
                  <p>The download opens at launch. We&rsquo;ll email you the link the moment it&rsquo;s out.</p>
                )}
                <p className="mt-2 text-sm">macOS 14 or later.</p>
              </Step>
              <Step n={3} title="Open it and paste your key">
                <p>Showthrough lives in your menu bar. Paste the key when it asks, and you&rsquo;re ready to record.</p>
              </Step>
            </ol>
            <p className="mt-8 text-sm text-muted">
              Something not right?{" "}
              <a href={`mailto:${site.contactEmail}`} className="font-medium text-text underline underline-offset-2">
                Email {site.contactEmail}
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <h1 className="text-[40px] leading-[1.04] sm:text-[52px]" style={{ letterSpacing: "-0.03em" }}>
              {purchase ? "The payment didn\u2019t go through." : failed ? "We couldn\u2019t load your purchase." : "Nothing to show here."}
            </h1>
            <p className="mt-5 text-lg text-muted">
              {purchase
                ? "You haven\u2019t been charged. You can try again."
                : failed
                  ? "If you paid, your license key is in the email from Dodo Payments. Refresh this page to try again."
                  : "This page shows your license key after you buy the Mac app."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/mac" className={buttonClass("primary", "lg")}>
                Back to the Mac app
              </Link>
              <a href={`mailto:${site.contactEmail}`} className={buttonClass("secondary", "lg")}>
                Email us
              </a>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
