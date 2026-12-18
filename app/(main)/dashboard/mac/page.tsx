import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard-ui";
import { LicenseKey } from "@/components/license-key";
import { MAC_KEY_TIERS, type MacLicense, getPurchases, macLicenses, syncPayment } from "@/lib/billing";
import { pages } from "@/lib/dashboard-pages";
import { MACS } from "@/lib/pricing";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: pages.mac.title, robots: { index: false } };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { individual: "Individual", team: "Team", upgrade: "Upgrade to Team", mac: "Mac app" };

// The Mac app's license keys. Only accounts that bought Individual, Team or the upgrade see this
// for now; everyone who bought earlier gets keys when the Mac app launches.
export default async function MacLicensesPage({ searchParams }: PageProps<"/dashboard/mac">) {
  const { user } = await requireSession();
  // Back from checkout (the Mac-only plan): save the payment now, in case the webhook is a few seconds late.
  const params = await searchParams;
  if (typeof params.payment_id === "string") await syncPayment(params.payment_id, user.id).catch((err) => console.error("Could not confirm payment on return", err));
  const purchases = (await getPurchases(user.id)).filter((p) => MAC_KEY_TIERS.includes(p.tier));
  if (!purchases.length) notFound();

  let licenses: MacLicense[] | null = null;
  try {
    licenses = await macLicenses(purchases);
  } catch (err) {
    console.error("Could not load license keys from Dodo", err);
  }
  const total = purchases.reduce((n, p) => n + (MACS[p.tier as keyof typeof MACS] ?? 0), 0);

  return (
    <main className="px-5 py-8 sm:px-10 sm:py-10">
      <PageHeader title={pages.mac.title} description={pages.mac.description} />

      <section className="mt-10 max-w-2xl overflow-hidden rounded-panel border border-line bg-surface">
        <div
          className="relative px-6 py-7 sm:px-8"
          style={{ backgroundImage: "radial-gradient(color-mix(in srgb, currentColor 16%, transparent) 1px, transparent 1.2px)", backgroundSize: "16px 16px" }}
        >
          <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold">
            <span className="size-1.5 rounded-full bg-[#F35733]" />
            Coming soon
          </p>
          <h2 className="mt-3 text-xl">The Mac app is on its way</h2>
          <p className="mt-1.5 text-muted">
            When it&rsquo;s out, open it and enter your key. It works on {total} Macs. Moving to a new Mac frees one up.
          </p>
        </div>
      </section>

      <div className="mt-6 max-w-2xl space-y-4">
        {purchases.map((p) => {
          const license = licenses?.find((l) => l.paymentId === p.payment_id);
          const limit = license?.limit ?? MACS[p.tier as keyof typeof MACS];
          return (
            <section key={p.payment_id} className="rounded-panel border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold">{NAMES[p.tier] ?? "License"}</h3>
                <p className="text-sm tabular-nums text-muted">
                  {license?.used ?? 0} of {limit} Macs used
                </p>
              </div>
              <div className="mt-4">
                {license?.key ? (
                  <LicenseKey value={license.key} />
                ) : (
                  <p className="rounded-control border border-dashed border-line px-4 py-3 text-[15px] text-muted">
                    {licenses
                      ? `Your key is on its way. Dodo Payments also emails it to ${user.email}.`
                      : `Your key couldn't load just now. It's also in the email Dodo Payments sent to ${user.email}.`}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
